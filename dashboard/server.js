'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const { Store } = require('./lib/store');
const { LiveSimulator } = require('./lib/simulator');
const { fetchClientLiveSnapshot, testConnection } = require('./lib/metaApi');
const { aggregateAgencySummary, PERIOD_META } = require('./lib/analytics');

const PORT = Number(process.env.PORT) || 3030;
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');
const LOGO_PATH = path.resolve(__dirname, '..', 'proagncy-logo.webp');

const store = new Store();
const simulator = new LiveSimulator();

// Live Meta API cache: key -> { data, fetchedAt }
const liveCache = new Map();
// Active SSE subscribers: Set<{ res, scope, slug, period, lastSent }>
const sseClients = new Set();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function normalizePeriod(raw) {
  return PERIOD_META[raw] ? raw : 'last_7d';
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        reject(new Error('Payload muito grande (máx 1MB).'));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON inválido no corpo da requisição.'));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(res, filePath) {
  if (!fs.existsSync(filePath)) return false;
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) return false;
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
  });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

async function getSnapshotForClient(client, period, { forceRefresh = false, forPortal = false } = {}) {
  const safePeriod = normalizePeriod(period);
  const mode = store.getEffectiveModeForClient(client);
  const settings = store.getSettings();
  let snapshot;

  if (mode === 'live') {
    const cacheKey = `${client.id}:${safePeriod}`;
    const ttlMs = Math.max(30, settings.pollIntervalSec || 120) * 1000;
    const cached = liveCache.get(cacheKey);

    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < ttlMs) {
      snapshot = { ...cached.data };
    } else {
      try {
        const token = store.getEffectiveTokenForClient(client);
        const fresh = await fetchClientLiveSnapshot(client, safePeriod, token, settings.metaApiVersion);
        liveCache.set(cacheKey, { data: fresh, fetchedAt: Date.now() });
        snapshot = { ...fresh };
      } catch (err) {
        if (cached) {
          snapshot = {
            ...cached.data,
            liveError: `Usando último cache válido (${err.message})`,
          };
        } else {
          snapshot = {
            ...simulator.buildClientSnapshot(client, safePeriod),
            source: 'demo_fallback',
            liveError: err.message,
          };
        }
      }
    }
  } else {
    snapshot = simulator.buildClientSnapshot(client, safePeriod);
  }

  return {
    ...snapshot,
    client: forPortal
      ? store.sanitizeClientForPortal(client)
      : store.sanitizeClientForAgency(client),
  };
}

async function buildAgencyOverview(period = 'last_7d', forceRefresh = false) {
  const safePeriod = normalizePeriod(period);
  const clients = store.getClients().filter((c) => c.active !== false);
  const snapshots = await Promise.all(
    clients.map((client) => getSnapshotForClient(client, safePeriod, { forceRefresh, forPortal: false }))
  );

  const summary = aggregateAgencySummary(snapshots);
  const hasAnyLive = snapshots.some((s) => s.source === 'live');
  const hasAnyFallback = snapshots.some((s) => s.source === 'demo_fallback');

  return {
    period: safePeriod,
    periodLabel: PERIOD_META[safePeriod].label,
    updatedAt: new Date().toISOString(),
    settings: store.getPublicSettings(),
    effectiveMode: hasAnyLive ? 'live' : hasAnyFallback ? 'fallback' : 'demo',
    summary,
    clients: snapshots,
    liveEvents: simulator.getGlobalEvents(18),
  };
}

function sendSseEvent(res, eventName, data) {
  try {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Connection closed
  }
}

async function broadcastUpdates({ forceRefresh = false } = {}) {
  if (sseClients.size === 0) return;

  // Group agency subscribers by period to avoid duplicate computation
  const agencyByPeriod = new Map();
  const portalTasks = [];

  for (const sub of sseClients) {
    if (sub.scope === 'agency') {
      if (!agencyByPeriod.has(sub.period)) agencyByPeriod.set(sub.period, []);
      agencyByPeriod.get(sub.period).push(sub);
    } else if (sub.scope === 'portal') {
      portalTasks.push(sub);
    }
  }

  for (const [period, subs] of agencyByPeriod.entries()) {
    try {
      const payload = await buildAgencyOverview(period, forceRefresh);
      for (const sub of subs) {
        sendSseEvent(sub.res, 'overview', payload);
      }
    } catch (err) {
      console.error('[sse] erro broadcast agency:', err.message);
    }
  }

  for (const sub of portalTasks) {
    try {
      const client = store.verifyClientShareToken(sub.slug, sub.token);
      if (!client) {
        sendSseEvent(sub.res, 'revoked', { message: 'Link de acesso revogado.' });
        sub.res.end();
        sseClients.delete(sub);
        continue;
      }
      const snap = await getSnapshotForClient(client, sub.period, { forceRefresh, forPortal: true });
      sendSseEvent(sub.res, 'portal', {
        agencyName: store.getPublicSettings().agencyName,
        snapshot: snap,
      });
    } catch (err) {
      console.error('[sse] erro broadcast portal:', err.message);
    }
  }
}

// Live demo tick every 5 seconds
const demoTicker = setInterval(() => {
  const demoClients = store.getClients().filter((c) => store.getEffectiveModeForClient(c) === 'demo');
  if (demoClients.length > 0) {
    simulator.tick(demoClients);
    if (sseClients.size > 0) {
      broadcastUpdates({ forceRefresh: false });
    }
  }
}, 5000);
demoTicker.unref();

// SSE keep-alive heartbeat every 25s
const heartbeatTimer = setInterval(() => {
  for (const sub of sseClients) {
    try {
      sub.res.write(': heartbeat\n\n');
    } catch {
      sseClients.delete(sub);
    }
  }
}, 25000);
heartbeatTimer.unref();

// Initial seed ticks so live feed starts populated immediately
simulator.tick(store.getClients());
simulator.tick(store.getClients());
simulator.tick(store.getClients());

function checkAgencyPin(req) {
  const pin = store.getSettings().agencyPin;
  if (!pin) return true;
  const provided = req.headers['x-agency-pin'] || '';
  return String(provided) === String(pin);
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    const method = req.method || 'GET';

    // Serve ProAgncy official logo from parent folder without duplicating it
    if (method === 'GET' && pathname === '/brand/proagncy-logo.webp') {
      if (serveStaticFile(res, LOGO_PATH)) return;
      res.writeHead(404);
      return res.end('Logo not found');
    }

    // Healthcheck
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        service: 'proagncy-meta-ads-dashboard',
        uptimeSec: Math.round(process.uptime()),
        sseSubscribers: sseClients.size,
        settings: store.getPublicSettings(),
        timestamp: new Date().toISOString(),
      });
    }

    // SSE Live Stream
    if (method === 'GET' && pathname === '/api/stream') {
      const scope = parsedUrl.searchParams.get('scope') === 'portal' ? 'portal' : 'agency';
      const period = normalizePeriod(parsedUrl.searchParams.get('period'));
      const slug = parsedUrl.searchParams.get('slug') || '';
      const token = parsedUrl.searchParams.get('k') || '';

      if (scope === 'portal') {
        const client = store.verifyClientShareToken(slug, token);
        if (!client) {
          return sendJson(res, 403, { error: 'Link do cliente inválido ou expirado.' });
        }
      }

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write(': connected\n\n');

      const subscriber = { res, scope, slug, token, period };
      sseClients.add(subscriber);

      req.on('close', () => {
        sseClients.delete(subscriber);
      });

      // Push initial snapshot right away
      if (scope === 'agency') {
        const overview = await buildAgencyOverview(period, false);
        sendSseEvent(res, 'overview', overview);
      } else {
        const client = store.verifyClientShareToken(slug, token);
        const snap = await getSnapshotForClient(client, period, { forPortal: true });
        sendSseEvent(res, 'portal', {
          agencyName: store.getPublicSettings().agencyName,
          snapshot: snap,
        });
      }
      return;
    }

    // Client Portal isolated endpoint
    const portalMatch = pathname.match(/^\/api\/portal\/([a-z0-9-]+)$/i);
    if (method === 'GET' && portalMatch) {
      const slug = portalMatch[1];
      const token = parsedUrl.searchParams.get('k') || '';
      const period = normalizePeriod(parsedUrl.searchParams.get('period'));
      const client = store.verifyClientShareToken(slug, token);
      if (!client) {
        return sendJson(res, 403, {
          error: 'Acesso não autorizado. Verifique o link compartilhado pela agência.',
        });
      }
      const snapshot = await getSnapshotForClient(client, period, { forPortal: true });
      return sendJson(res, 200, {
        agencyName: store.getPublicSettings().agencyName,
        snapshot,
      });
    }

    // Agency API endpoints
    if (pathname.startsWith('/api/agency/')) {
      if (!checkAgencyPin(req)) {
        return sendJson(res, 401, { error: 'PIN da agência inválido.' });
      }

      if (method === 'GET' && pathname === '/api/agency/overview') {
        const period = normalizePeriod(parsedUrl.searchParams.get('period'));
        const force = parsedUrl.searchParams.get('refresh') === '1';
        const data = await buildAgencyOverview(period, force);
        return sendJson(res, 200, data);
      }

      if (method === 'POST' && pathname === '/api/agency/sync') {
        liveCache.clear();
        simulator.tick(store.getClients());
        const period = normalizePeriod(parsedUrl.searchParams.get('period'));
        const data = await buildAgencyOverview(period, true);
        broadcastUpdates({ forceRefresh: false });
        return sendJson(res, 200, { ok: true, overview: data });
      }

      if (method === 'GET' && pathname === '/api/agency/settings') {
        return sendJson(res, 200, store.getPublicSettings());
      }

      if (method === 'PUT' && pathname === '/api/agency/settings') {
        const body = await readJsonBody(req);
        const updated = store.updateSettings(body);
        liveCache.clear();
        broadcastUpdates({ forceRefresh: false });
        return sendJson(res, 200, { ok: true, settings: updated });
      }

      if (method === 'POST' && pathname === '/api/agency/meta/test') {
        const body = await readJsonBody(req);
        const settings = store.getSettings();
        const token = (body.accessToken && String(body.accessToken).trim()) || settings.metaAccessToken;
        const apiVersion = body.apiVersion || settings.metaApiVersion || 'v21.0';
        if (!token) {
          return sendJson(res, 400, { error: 'Informe um Access Token da Meta Marketing API para testar.' });
        }
        try {
          const result = await testConnection(token, apiVersion);
          return sendJson(res, 200, result);
        } catch (err) {
          return sendJson(res, 400, { ok: false, error: err.message });
        }
      }

      if (method === 'POST' && pathname === '/api/agency/meta/import') {
        const body = await readJsonBody(req);
        const accounts = Array.isArray(body.accounts) ? body.accounts : [];
        if (accounts.length === 0) {
          return sendJson(res, 400, { error: 'Selecione ao menos uma conta de anúncios para importar.' });
        }
        const existing = store.getClients();
        const created = [];
        for (const acc of accounts) {
          const exists = existing.some((c) => c.adAccountId === acc.adAccountId);
          if (exists) continue;
          const cli = store.createClient({
            name: acc.name || acc.adAccountId,
            niche: acc.businessName || 'Meta Ads',
            adAccountId: acc.adAccountId,
            currency: acc.currency || 'BRL',
            objective: acc.objective === 'leads' ? 'leads' : 'sales',
            monthlyBudget: Number(acc.monthlyBudget) || 20000,
            targetRoas: acc.objective === 'leads' ? 0 : 3.5,
            targetCpa: acc.objective === 'leads' ? 35 : 55,
            dataSource: 'inherit',
          });
          created.push(store.sanitizeClientForAgency(cli));
        }
        broadcastUpdates({ forceRefresh: false });
        return sendJson(res, 201, { ok: true, importedCount: created.length, clients: created });
      }

      // Create client
      if (method === 'POST' && pathname === '/api/agency/clients') {
        const body = await readJsonBody(req);
        const client = store.createClient(body);
        liveCache.clear();
        broadcastUpdates({ forceRefresh: false });
        return sendJson(res, 201, { ok: true, client: store.sanitizeClientForAgency(client) });
      }

      // Regenerate client share token
      const regenMatch = pathname.match(/^\/api\/agency\/clients\/([^/]+)\/regenerate-token$/);
      if (method === 'POST' && regenMatch) {
        const client = store.regenerateShareToken(regenMatch[1]);
        if (!client) return sendJson(res, 404, { error: 'Cliente não encontrado.' });
        return sendJson(res, 200, { ok: true, client: store.sanitizeClientForAgency(client) });
      }

      // Single client GET / PUT / DELETE
      const clientMatch = pathname.match(/^\/api\/agency\/clients\/([^/]+)$/);
      if (clientMatch) {
        const id = clientMatch[1];
        if (method === 'GET') {
          const client = store.findClientById(id);
          if (!client) return sendJson(res, 404, { error: 'Cliente não encontrado.' });
          const period = normalizePeriod(parsedUrl.searchParams.get('period'));
          const snapshot = await getSnapshotForClient(client, period, { forPortal: false });
          return sendJson(res, 200, snapshot);
        }
        if (method === 'PUT') {
          const body = await readJsonBody(req);
          const updated = store.updateClient(id, body);
          if (!updated) return sendJson(res, 404, { error: 'Cliente não encontrado.' });
          liveCache.clear();
          broadcastUpdates({ forceRefresh: false });
          return sendJson(res, 200, { ok: true, client: store.sanitizeClientForAgency(updated) });
        }
        if (method === 'DELETE') {
          const removed = store.deleteClient(id);
          if (!removed) return sendJson(res, 404, { error: 'Cliente não encontrado.' });
          liveCache.clear();
          broadcastUpdates({ forceRefresh: false });
          return sendJson(res, 200, { ok: true });
        }
      }

      return sendJson(res, 404, { error: 'Endpoint não encontrado.' });
    }

    // Static assets in public/
    if (method === 'GET') {
      const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
      const candidate = path.join(PUBLIC_DIR, safePath === '/' ? 'index.html' : safePath);
      if (candidate.startsWith(PUBLIC_DIR) && serveStaticFile(res, candidate)) {
        return;
      }
      // SPA fallback for / and /cliente/:slug
      if (pathname === '/' || pathname.startsWith('/cliente/')) {
        if (serveStaticFile(res, path.join(PUBLIC_DIR, 'index.html'))) return;
      }
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
  } catch (err) {
    console.error('[server] Erro:', err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: err.message || 'Erro interno no servidor.' });
    }
  }
});

server.listen(PORT, HOST, () => {
  const s = store.getPublicSettings();
  console.log('');
  console.log(`  ProAgncy Ads Live — Dashboard Meta Ads`);
  console.log(`  ─────────────────────────────────────────────────────`);
  console.log(`  Painel da Agência : http://${HOST}:${PORT}`);
  console.log(`  Modo de Dados     : ${s.dataMode.toUpperCase()} ${s.hasMetaToken ? '(Token Meta configurado)' : '(Modo Demonstração ao Vivo)'}`);
  console.log(`  Clientes ativos   : ${store.getClients().length}`);
  console.log('');
});
