'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const ENV_PATH = path.join(ROOT_DIR, '.env');

function loadEnvFile() {
  if (!fs.existsSync(ENV_PATH)) return;
  const content = fs.readFileSync(ENV_PATH, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

function slugify(str) {
  return String(str || 'cliente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'cliente';
}

function generateShareToken() {
  return crypto.randomBytes(12).toString('base64url');
}

function generateId(prefix = 'cli') {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function normalizeAdAccountId(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean.startsWith('act_')) return clean;
  const digits = clean.replace(/\D/g, '');
  return digits ? `act_${digits}` : clean;
}

function maskToken(token) {
  const t = String(token || '').trim();
  if (!t) return '';
  if (t.length <= 12) return `${t.slice(0, 3)}***${t.slice(-2)}`;
  return `${t.slice(0, 6)}••••••${t.slice(-4)}`;
}

function buildDefaultStore() {
  return {
    settings: {
      agencyName: 'ProAgncy',
      dataMode: process.env.DATA_MODE === 'live' ? 'live' : 'demo',
      metaApiVersion: process.env.META_API_VERSION || 'v21.0',
      pollIntervalSec: Math.max(30, Number(process.env.META_POLL_INTERVAL_SEC) || 120),
      metaAccessToken: process.env.META_ACCESS_TOKEN || '',
      agencyPin: process.env.AGENCY_PIN || '',
      updatedAt: new Date().toISOString(),
    },
    clients: [
      {
        id: 'cli_vertice',
        name: 'Vértice Sneakers',
        slug: 'vertice-sneakers',
        niche: 'E-commerce · Streetwear',
        adAccountId: 'act_294810542188301',
        currency: 'BRL',
        objective: 'sales',
        monthlyBudget: 45000,
        targetRoas: 4.2,
        targetCpa: 48,
        accentColor: '#ff5000',
        dataSource: 'inherit',
        customAccessToken: '',
        shareToken: generateShareToken(),
        demoProfile: 'ecommerce_star',
        active: true,
        notes: 'Escala em Advantage+ Shopping com foco em lançamentos.',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'cli_lumina',
        name: 'Clínica Lumina Odonto',
        slug: 'clinica-lumina',
        niche: 'Saúde · Implantes & Lentes',
        adAccountId: 'act_738291044512908',
        currency: 'BRL',
        objective: 'leads',
        monthlyBudget: 18000,
        targetRoas: 0,
        targetCpa: 26,
        accentColor: '#22c55e',
        dataSource: 'inherit',
        customAccessToken: '',
        shareToken: generateShareToken(),
        demoProfile: 'leads_healthy',
        active: true,
        notes: 'Campanhas de WhatsApp + Formulário Instantâneo (Zona Sul).',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'cli_krona',
        name: 'Krona Suplementos',
        slug: 'krona-suplementos',
        niche: 'E-commerce · Nutrição Esportiva',
        adAccountId: 'act_519024831902311',
        currency: 'BRL',
        objective: 'sales',
        monthlyBudget: 62000,
        targetRoas: 3.8,
        targetCpa: 42,
        accentColor: '#f59e0b',
        dataSource: 'inherit',
        customAccessToken: '',
        shareToken: generateShareToken(),
        demoProfile: 'ecommerce_attention',
        active: true,
        notes: 'Acompanhar ROAS do kit Whey + Creatina e ritmo de gasto.',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'cli_horizonte',
        name: 'Horizonte Imóveis',
        slug: 'horizonte-imoveis',
        niche: 'Imobiliário · Alto Padrão',
        adAccountId: 'act_883920174612095',
        currency: 'BRL',
        objective: 'leads',
        monthlyBudget: 32000,
        targetRoas: 0,
        targetCpa: 65,
        accentColor: '#ef4444',
        dataSource: 'inherit',
        customAccessToken: '',
        shareToken: generateShareToken(),
        demoProfile: 'leads_billing_alert',
        active: true,
        notes: 'Lançamento Residencial Mirante — validar cartão de cobrança.',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'cli_nordica',
        name: 'Nórdica Home & Design',
        slug: 'nordica-home',
        niche: 'E-commerce · Móveis & Decor',
        adAccountId: 'act_610294857301928',
        currency: 'BRL',
        objective: 'sales',
        monthlyBudget: 38000,
        targetRoas: 4.5,
        targetCpa: 135,
        accentColor: '#38bdf8',
        dataSource: 'inherit',
        customAccessToken: '',
        shareToken: generateShareToken(),
        demoProfile: 'ecommerce_high_ticket',
        active: true,
        notes: 'Catálogo dinâmico DPA + remarketing de carrinho 14 dias.',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'cli_apex',
        name: 'Apex Energia Solar',
        slug: 'apex-energia-solar',
        niche: 'B2B / Residencial · Energia',
        adAccountId: 'act_440918273645109',
        currency: 'BRL',
        objective: 'leads',
        monthlyBudget: 24000,
        targetRoas: 0,
        targetCpa: 45,
        accentColor: '#a855f7',
        dataSource: 'inherit',
        customAccessToken: '',
        shareToken: generateShareToken(),
        demoProfile: 'leads_fatigue',
        active: true,
        notes: 'Testando novos criativos UGC para reduzir frequência e CPL.',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

class Store {
  constructor() {
    this.state = this._load();
  }

  _load() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = buildDefaultStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (!parsed.settings) parsed.settings = buildDefaultStore().settings;
      if (!Array.isArray(parsed.clients)) parsed.clients = buildDefaultStore().clients;
      // If env provides token and store token is empty, hydrate it
      if (!parsed.settings.metaAccessToken && process.env.META_ACCESS_TOKEN) {
        parsed.settings.metaAccessToken = process.env.META_ACCESS_TOKEN;
      }
      return parsed;
    } catch (err) {
      console.error('[store] Falha ao ler store.json, restaurando padrão:', err.message);
      const fallback = buildDefaultStore();
      this._save(fallback);
      return fallback;
    }
  }

  _save(state = this.state) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_PATH);
  }

  getSettings() {
    return { ...this.state.settings };
  }

  getPublicSettings() {
    const s = this.state.settings;
    return {
      agencyName: s.agencyName || 'ProAgncy',
      dataMode: s.dataMode || 'demo',
      metaApiVersion: s.metaApiVersion || 'v21.0',
      pollIntervalSec: s.pollIntervalSec || 120,
      hasMetaToken: Boolean(s.metaAccessToken),
      tokenPreview: maskToken(s.metaAccessToken),
      hasAgencyPin: Boolean(s.agencyPin),
      updatedAt: s.updatedAt,
    };
  }

  updateSettings(patch) {
    const s = this.state.settings;
    if (typeof patch.agencyName === 'string' && patch.agencyName.trim()) {
      s.agencyName = patch.agencyName.trim().slice(0, 60);
    }
    if (patch.dataMode === 'demo' || patch.dataMode === 'live') {
      s.dataMode = patch.dataMode;
    }
    if (typeof patch.metaApiVersion === 'string' && /^v\d+\.\d+$/.test(patch.metaApiVersion.trim())) {
      s.metaApiVersion = patch.metaApiVersion.trim();
    }
    if (patch.pollIntervalSec !== undefined) {
      const val = Math.round(Number(patch.pollIntervalSec));
      if (Number.isFinite(val) && val >= 30 && val <= 3600) {
        s.pollIntervalSec = val;
      }
    }
    if (typeof patch.metaAccessToken === 'string') {
      if (patch.clearToken === true) {
        s.metaAccessToken = '';
      } else if (patch.metaAccessToken.trim()) {
        s.metaAccessToken = patch.metaAccessToken.trim();
      }
    } else if (patch.clearToken === true) {
      s.metaAccessToken = '';
    }
    if (typeof patch.agencyPin === 'string') {
      s.agencyPin = patch.agencyPin.trim();
    }
    s.updatedAt = new Date().toISOString();
    this._save();
    return this.getPublicSettings();
  }

  getClients() {
    return this.state.clients.map((c) => ({ ...c }));
  }

  sanitizeClientForAgency(client) {
    const { customAccessToken, ...rest } = client;
    return {
      ...rest,
      hasCustomToken: Boolean(customAccessToken),
      customTokenPreview: maskToken(customAccessToken),
    };
  }

  sanitizeClientForPortal(client) {
    return {
      id: client.id,
      name: client.name,
      slug: client.slug,
      niche: client.niche,
      adAccountId: client.adAccountId,
      currency: client.currency,
      objective: client.objective,
      monthlyBudget: client.monthlyBudget,
      targetRoas: client.targetRoas,
      targetCpa: client.targetCpa,
      accentColor: client.accentColor,
    };
  }

  findClientById(id) {
    return this.state.clients.find((c) => c.id === id) || null;
  }

  findClientBySlug(slug) {
    return this.state.clients.find((c) => c.slug === slug) || null;
  }

  verifyClientShareToken(slug, token) {
    const client = this.findClientBySlug(slug);
    if (!client || !token || !client.shareToken) return null;
    const a = Buffer.from(String(client.shareToken));
    const b = Buffer.from(String(token));
    if (a.length !== b.length) return null;
    if (!crypto.timingSafeEqual(a, b)) return null;
    return client;
  }

  createClient(input) {
    const name = String(input.name || '').trim();
    if (!name) throw new Error('Nome do cliente é obrigatório.');

    let baseSlug = slugify(input.slug || name);
    let slug = baseSlug;
    let suffix = 2;
    while (this.state.clients.some((c) => c.slug === slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const objective = input.objective === 'leads' ? 'leads' : 'sales';
    const client = {
      id: generateId('cli'),
      name: name.slice(0, 80),
      slug,
      niche: String(input.niche || (objective === 'sales' ? 'E-commerce' : 'Geração de Leads')).trim().slice(0, 80),
      adAccountId: normalizeAdAccountId(input.adAccountId || ''),
      currency: String(input.currency || 'BRL').toUpperCase().slice(0, 6),
      objective,
      monthlyBudget: Math.max(0, Number(input.monthlyBudget) || 15000),
      targetRoas: objective === 'sales' ? Math.max(0, Number(input.targetRoas) || 3.5) : 0,
      targetCpa: Math.max(0, Number(input.targetCpa) || (objective === 'leads' ? 35 : 55)),
      accentColor: /^#[0-9a-fA-F]{6}$/.test(String(input.accentColor || '')) ? input.accentColor : '#ff5000',
      dataSource: ['inherit', 'live', 'demo'].includes(input.dataSource) ? input.dataSource : 'inherit',
      customAccessToken: String(input.customAccessToken || '').trim(),
      shareToken: generateShareToken(),
      demoProfile: objective === 'leads' ? 'leads_healthy' : 'ecommerce_star',
      active: true,
      notes: String(input.notes || '').trim().slice(0, 300),
      createdAt: new Date().toISOString(),
    };

    this.state.clients.push(client);
    this._save();
    return client;
  }

  updateClient(id, patch) {
    const client = this.findClientById(id);
    if (!client) return null;

    if (typeof patch.name === 'string' && patch.name.trim()) {
      client.name = patch.name.trim().slice(0, 80);
    }
    if (typeof patch.niche === 'string') {
      client.niche = patch.niche.trim().slice(0, 80);
    }
    if (typeof patch.adAccountId === 'string') {
      client.adAccountId = normalizeAdAccountId(patch.adAccountId);
    }
    if (typeof patch.currency === 'string' && patch.currency.trim()) {
      client.currency = patch.currency.trim().toUpperCase().slice(0, 6);
    }
    if (patch.objective === 'sales' || patch.objective === 'leads') {
      client.objective = patch.objective;
    }
    if (patch.monthlyBudget !== undefined) {
      client.monthlyBudget = Math.max(0, Number(patch.monthlyBudget) || 0);
    }
    if (patch.targetRoas !== undefined) {
      client.targetRoas = Math.max(0, Number(patch.targetRoas) || 0);
    }
    if (patch.targetCpa !== undefined) {
      client.targetCpa = Math.max(0, Number(patch.targetCpa) || 0);
    }
    if (typeof patch.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.accentColor)) {
      client.accentColor = patch.accentColor;
    }
    if (['inherit', 'live', 'demo'].includes(patch.dataSource)) {
      client.dataSource = patch.dataSource;
    }
    if (patch.clearCustomToken === true) {
      client.customAccessToken = '';
    } else if (typeof patch.customAccessToken === 'string' && patch.customAccessToken.trim()) {
      client.customAccessToken = patch.customAccessToken.trim();
    }
    if (typeof patch.notes === 'string') {
      client.notes = patch.notes.trim().slice(0, 300);
    }
    if (typeof patch.active === 'boolean') {
      client.active = patch.active;
    }

    this._save();
    return client;
  }

  regenerateShareToken(id) {
    const client = this.findClientById(id);
    if (!client) return null;
    client.shareToken = generateShareToken();
    this._save();
    return client;
  }

  deleteClient(id) {
    const idx = this.state.clients.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    this.state.clients.splice(idx, 1);
    this._save();
    return true;
  }

  getEffectiveTokenForClient(client) {
    return (client && client.customAccessToken) || this.state.settings.metaAccessToken || '';
  }

  getEffectiveModeForClient(client) {
    if (client.dataSource === 'demo') return 'demo';
    const token = this.getEffectiveTokenForClient(client);
    const wantsLive = client.dataSource === 'live' || this.state.settings.dataMode === 'live';
    if (wantsLive && token && client.adAccountId) return 'live';
    return 'demo';
  }
}

module.exports = {
  Store,
  slugify,
  normalizeAdAccountId,
  maskToken,
};
