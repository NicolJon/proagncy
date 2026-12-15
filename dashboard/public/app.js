(() => {
  'use strict';

  const portalMatch = window.location.pathname.match(/^\/cliente\/([a-z0-9-]+)$/i);
  const urlParams = new URLSearchParams(window.location.search);

  const state = {
    isPortal: Boolean(portalMatch),
    portalSlug: portalMatch ? portalMatch[1] : null,
    portalToken: urlParams.get('k') || '',
    period: 'last_7d',
    selectedClientId: null, // Agency drill-down
    overview: null,
    portalData: null,
    portalDenied: null,
    eventSource: null,
    connected: false,
    lastUpdatedAt: null,
    // UI preferences
    chartMode: 'spend_revenue',
    feedTab: 'alerts', // 'alerts' | 'events'
    viewMode: 'cards', // 'cards' | 'table'
    searchQuery: '',
    healthFilter: 'all', // 'all' | 'critical' | 'warning' | 'healthy' | 'sales' | 'leads'
    sortBy: 'spend_desc',
    campaignFilter: 'ALL',
    campaignSearch: '',
    syncing: false,
    discoveredAccounts: [],
    modalOpen: false,
  };

  // ================= FORMATTERS =================
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(val, currency = 'BRL') {
    try {
      return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: currency || 'BRL',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(val) || 0);
    } catch {
      return `R$ ${(Number(val) || 0).toFixed(2)}`;
    }
  }

  function fmtMoneyCompact(val) {
    const n = Number(val) || 0;
    if (n >= 100000) {
      return `R$ ${(n / 1000).toFixed(1).replace('.', ',')}k`;
    }
    return fmtMoney(n);
  }

  function fmtInt(val) {
    return new Intl.NumberFormat('pt-BR').format(Math.round(Number(val) || 0));
  }

  function fmtPct(val) {
    return `${(Number(val) || 0).toFixed(2).replace('.', ',')}%`;
  }

  function fmtRoas(val) {
    return `${(Number(val) || 0).toFixed(2).replace('.', ',')}x`;
  }

  function fmtRelativeTime(iso) {
    if (!iso) return '';
    const diff = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
    if (diff < 5) return 'agora';
    if (diff < 60) return `há ${diff}s`;
    const mins = Math.floor(diff / 60);
    if (mins < 60) return `há ${mins}m`;
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function fmtClock(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function initials(name) {
    return String(name || 'CL')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }

  function healthBadge(health) {
    const map = {
      healthy: ['badge-healthy', 'Saudável'],
      warning: ['badge-warning', 'Atenção'],
      critical: ['badge-critical', 'Crítico'],
      paused: ['badge-paused', 'Pausado'],
    };
    const [cls, label] = map[health] || map.healthy;
    return `<span class="badge ${cls}">${label}</span>`;
  }

  function objectiveBadge(obj) {
    return obj === 'leads'
      ? '<span class="badge badge-leads">Leads</span>'
      : '<span class="badge badge-sales">Vendas</span>';
  }

  function getClientShareUrl(client) {
    return `${window.location.origin}/cliente/${encodeURIComponent(client.slug)}?k=${encodeURIComponent(client.shareToken)}`;
  }

  // ================= TOASTS =================
  function toast(message, type = 'info') {
    const stack = document.getElementById('toastStack');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  async function copyToClipboard(text, successMsg = 'Link copiado!') {
    try {
      await navigator.clipboard.writeText(text);
      toast(successMsg, 'success');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast(successMsg, 'success');
    }
  }

  // ================= API HELPERS =================
  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Erro HTTP ${res.status}`);
    }
    return data;
  }

  // ================= SSE CONNECTION =================
  function connectStream() {
    if (state.eventSource) {
      state.eventSource.close();
      state.eventSource = null;
    }

    const params = new URLSearchParams({
      scope: state.isPortal ? 'portal' : 'agency',
      period: state.period,
    });

    if (state.isPortal) {
      params.set('slug', state.portalSlug || '');
      params.set('k', state.portalToken || '');
    }

    const es = new EventSource(`/api/stream?${params.toString()}`);
    state.eventSource = es;

    es.onopen = () => {
      state.connected = true;
      updateLivePill();
    };

    es.addEventListener('overview', (evt) => {
      try {
        state.overview = JSON.parse(evt.data);
        state.connected = true;
        state.lastUpdatedAt = state.overview.updatedAt;
        updateLivePill();
        renderApp();
      } catch (err) {
        console.error('Erro ao processar SSE overview:', err);
      }
    });

    es.addEventListener('portal', (evt) => {
      try {
        state.portalData = JSON.parse(evt.data);
        state.portalDenied = null;
        state.connected = true;
        state.lastUpdatedAt = state.portalData.snapshot?.updatedAt;
        updateLivePill();
        renderApp();
      } catch (err) {
        console.error('Erro ao processar SSE portal:', err);
      }
    });

    es.addEventListener('revoked', () => {
      state.portalDenied = 'Este link compartilhado foi revogado pela agência. Solicite um novo link.';
      es.close();
      renderApp();
    });

    es.onerror = () => {
      state.connected = false;
      updateLivePill();
    };
  }

  async function loadInitialData() {
    try {
      if (state.isPortal) {
        const data = await apiFetch(
          `/api/portal/${encodeURIComponent(state.portalSlug)}?k=${encodeURIComponent(state.portalToken)}&period=${encodeURIComponent(state.period)}`
        );
        state.portalData = data;
        state.portalDenied = null;
        state.lastUpdatedAt = data.snapshot?.updatedAt;
        // Default chart mode according to client objective
        state.chartMode = data.snapshot?.client?.objective === 'leads' ? 'spend_conversions' : 'spend_revenue';
        renderApp();
        connectStream();
      } else {
        const data = await apiFetch(`/api/agency/overview?period=${encodeURIComponent(state.period)}`);
        state.overview = data;
        state.lastUpdatedAt = data.updatedAt;
        renderApp();
        connectStream();
      }
    } catch (err) {
      if (state.isPortal) {
        state.portalDenied = err.message || 'Acesso não autorizado a este relatório.';
        renderApp();
      } else {
        document.getElementById('appRoot').innerHTML = `
          <div class="portal-denied">
            <h2>Erro ao conectar ao servidor</h2>
            <p style="color:var(--muted)">${esc(err.message)}</p>
            <button class="btn btn-primary" onclick="location.reload()">Tentar novamente</button>
          </div>
        `;
      }
    }
  }

  // ================= TOPBAR =================
  function updateLivePill() {
    const pill = document.getElementById('livePill');
    const label = document.getElementById('liveLabel');
    const time = document.getElementById('liveTime');
    if (!pill) return;

    pill.classList.remove('offline', 'demo');

    if (!state.connected) {
      pill.classList.add('offline');
      label.textContent = 'RECONECTANDO';
    } else if (state.isPortal) {
      const src = state.portalData?.snapshot?.source;
      if (src !== 'live') pill.classList.add('demo');
      label.textContent = src === 'live' ? 'AO VIVO · META ADS' : 'AO VIVO · DEMO';
    } else {
      const eff = state.overview?.effectiveMode;
      if (eff !== 'live') pill.classList.add('demo');
      label.textContent = eff === 'live' ? 'AO VIVO · META API' : 'AO VIVO · DEMO';
    }

    time.textContent = state.lastUpdatedAt ? `· ${fmtRelativeTime(state.lastUpdatedAt)}` : '';
  }

  setInterval(updateLivePill, 2000);

  function renderTopbar() {
    const brandTag = document.getElementById('brandTag');
    const breadcrumb = document.getElementById('breadcrumb');
    const actions = document.getElementById('topbarActions');
    const brandLink = document.getElementById('brandLink');

    if (state.isPortal) {
      brandTag.textContent = 'PORTAL DO CLIENTE';
      brandLink.setAttribute('href', window.location.href);
      const cliName = state.portalData?.snapshot?.client?.name || '';
      breadcrumb.innerHTML = cliName ? `<span>/</span><strong>${esc(cliName)}</strong>` : '';
      actions.innerHTML = `
        <button type="button" class="btn btn-primary btn-sm" id="btnPrintReport">Exportar PDF / Imprimir</button>
      `;
      document.getElementById('btnPrintReport')?.addEventListener('click', () => window.print());
      return;
    }

    brandTag.textContent = 'ADS LIVE';
    brandLink.onclick = (e) => {
      e.preventDefault();
      state.selectedClientId = null;
      renderApp();
    };

    const selectedSnap = getSelectedClientSnapshot();
    breadcrumb.innerHTML = selectedSnap
      ? `<span>/</span><strong>${esc(selectedSnap.client.name)}</strong>`
      : `<span>/</span><span>Painel da Agência</span>`;

    actions.innerHTML = `
      <button type="button" class="btn btn-sm" id="btnSyncNow" ${state.syncing ? 'disabled' : ''}>
        <span class="${state.syncing ? 'spin' : ''}" style="display:inline-block">↻</span>
        ${state.syncing ? 'Sincronizando...' : 'Sincronizar'}
      </button>
      <button type="button" class="btn btn-sm" id="btnOpenMetaSettings">Meta API</button>
      <button type="button" class="btn btn-primary btn-sm" id="btnNewClient">+ Novo Cliente</button>
    `;

    document.getElementById('btnSyncNow')?.addEventListener('click', handleManualSync);
    document.getElementById('btnOpenMetaSettings')?.addEventListener('click', openMetaSettingsModal);
    document.getElementById('btnNewClient')?.addEventListener('click', () => openClientModal(null));
  }

  async function handleManualSync() {
    if (state.syncing) return;
    state.syncing = true;
    renderTopbar();
    try {
      const res = await apiFetch(`/api/agency/sync?period=${encodeURIComponent(state.period)}`, {
        method: 'POST',
      });
      if (res.overview) {
        state.overview = res.overview;
        state.lastUpdatedAt = res.overview.updatedAt;
      }
      toast('Contas sincronizadas com sucesso!', 'success');
    } catch (err) {
      toast(`Falha na sincronização: ${err.message}`, 'error');
    } finally {
      state.syncing = false;
      renderApp();
    }
  }

  // ================= AGGREGATE SERIES FOR AGENCY =================
  function buildAgencyConsolidatedSeries(clients) {
    const byDate = new Map();
    for (const snap of clients) {
      for (const pt of snap.timeSeries || []) {
        if (!byDate.has(pt.date)) {
          byDate.set(pt.date, {
            date: pt.date,
            label: pt.label,
            spend: 0,
            revenue: 0,
            conversions: 0,
            clicks: 0,
            impressions: 0,
          });
        }
        const agg = byDate.get(pt.date);
        agg.spend += pt.spend;
        agg.revenue += pt.revenue;
        agg.conversions += pt.conversions;
        agg.clicks += pt.clicks;
        agg.impressions += pt.impressions;
      }
    }
    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({
        ...d,
        roas: d.spend > 0 ? d.revenue / d.spend : 0,
        cpa: d.conversions > 0 ? d.spend / d.conversions : 0,
        ctr: d.impressions > 0 ? (d.clicks / d.impressions) * 100 : 0,
      }));
  }

  function getSelectedClientSnapshot() {
    if (!state.selectedClientId || !state.overview) return null;
    return state.overview.clients.find((c) => c.client.id === state.selectedClientId) || null;
  }

  // ================= MAIN RENDER =================
  function renderApp() {
    renderTopbar();
    updateLivePill();

    // Update active period button
    document.querySelectorAll('.period-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.period === state.period);
    });

    const root = document.getElementById('appRoot');

    // Don't interrupt user typing inside search input on background SSE tick
    const activeEl = document.activeElement;
    const activeId = activeEl && (activeEl.id === 'clientSearchInput' || activeEl.id === 'campaignSearchInput') ? activeEl.id : null;
    const selStart = activeId ? activeEl.selectionStart : null;

    if (state.isPortal) {
      if (state.portalDenied) {
        root.innerHTML = `
          <div class="portal-denied">
            <div style="font-size:34px;margin-bottom:10px">🔒</div>
            <h2 style="margin:0 0 8px;font-family:var(--font-display)">Acesso Restrito</h2>
            <p style="color:var(--muted);line-height:1.5;margin:0">${esc(state.portalDenied)}</p>
          </div>
        `;
        return;
      }
      if (!state.portalData?.snapshot) return;
      document.title = `${state.portalData.snapshot.client.name} · Relatório ao Vivo | ${state.portalData.agencyName || 'ProAgncy'}`;
      renderClientView(root, state.portalData.snapshot, { isPortal: true });
    } else {
      if (!state.overview) return;
      const selectedSnap = getSelectedClientSnapshot();
      if (selectedSnap) {
        document.title = `${selectedSnap.client.name} · ProAgncy Ads Live`;
        renderClientView(root, selectedSnap, { isPortal: false });
      } else {
        document.title = `ProAgncy Ads Live — Painel da Agência`;
        renderAgencyOverview(root, state.overview);
      }
    }

    if (activeId) {
      const restored = document.getElementById(activeId);
      if (restored) {
        restored.focus();
        if (typeof selStart === 'number') restored.setSelectionRange(selStart, selStart);
      }
    }
  }

  // ================= AGENCY OVERVIEW VIEW =================
  function renderAgencyOverview(root, data) {
    const { summary, clients, liveEvents, settings, effectiveMode, periodLabel } = data;
    const m = summary.metrics;
    const p = summary.pacing;
    const c = summary.counts;

    const filteredClients = filterAndSortClients(clients);
    const agencySeries = buildAgencyConsolidatedSeries(clients);

    const demoBannerHtml =
      effectiveMode === 'demo'
        ? `
          <div class="mode-banner">
            <div class="mode-banner-text">
              <strong>Modo Demonstração ao Vivo ativo</strong>
              <span>Os números estão atualizando em tempo real a cada 5s para simulação. Quando quiser puxar os dados reais das contas dos clientes, conecte seu System User Token da Meta Ads.</span>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btnBannerMeta">Conectar Meta Marketing API</button>
          </div>
        `
        : effectiveMode === 'fallback'
        ? `
          <div class="mode-banner error">
            <div class="mode-banner-text">
              <strong>Atenção na conexão Meta API</strong>
              <span>Uma ou mais contas retornaram erro na Meta Graph API e estão exibindo fallback seguro. Verifique o token em "Meta API".</span>
            </div>
            <button type="button" class="btn btn-sm" id="btnBannerMeta">Verificar Token</button>
          </div>
        `
        : '';

    root.innerHTML = `
      ${demoBannerHtml}

      <section class="kpi-grid">
        <div class="kpi-card accent">
          <div class="kpi-top">
            <span class="kpi-label">Investimento (${esc(periodLabel)})</span>
            <span class="badge badge-mono">${c.totalClients} contas</span>
          </div>
          <div class="kpi-value">${fmtMoneyCompact(m.spend)}</div>
          <div class="kpi-sub">
            <span>Mês: ${fmtMoneyCompact(p.monthlySpend)} / ${fmtMoneyCompact(p.monthlyBudget)}</span>
            <strong>${p.actualPct}%</strong>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Receita Atribuída</span>
            <span class="badge badge-sales">ROAS ${fmtRoas(m.blendedSalesRoas)}</span>
          </div>
          <div class="kpi-value">${fmtMoneyCompact(m.revenue)}</div>
          <div class="kpi-sub">
            <span>E-commerces ativos</span>
            <span>${fmtInt(m.salesCount)} vendas</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Conversões Totais</span>
            <span class="badge badge-leads">${fmtInt(m.leadsCount)} leads</span>
          </div>
          <div class="kpi-value">${fmtInt(m.conversions)}</div>
          <div class="kpi-sub">
            <span>Taxa conv: ${fmtPct(m.convRate)}</span>
            <span>${fmtInt(m.salesCount)} vendas</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">CPA / CPL Médio</span>
          </div>
          <div class="kpi-value">${fmtMoney(m.cpa)}</div>
          <div class="kpi-sub">
            <span>CPC: ${fmtMoney(m.cpc)}</span>
            <span>CPM: ${fmtMoney(m.cpm)}</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">CTR Médio · Cliques</span>
          </div>
          <div class="kpi-value">${fmtPct(m.ctr)}</div>
          <div class="kpi-sub">
            <span>${fmtInt(m.clicks)} cliques</span>
            <span>${fmtInt(m.impressions)} impr.</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Saúde das Contas</span>
            <span class="badge ${c.critical > 0 ? 'badge-critical' : c.warning > 0 ? 'badge-warning' : 'badge-healthy'}">
              ${c.critical > 0 ? `${c.critical} crítica` : c.warning > 0 ? `${c.warning} atenção` : '100% OK'}
            </span>
          </div>
          <div class="kpi-value">${c.activeCampaigns} <span style="font-size:14px;color:var(--muted);font-weight:500">campanhas</span></div>
          <div class="kpi-sub">
            <span style="color:#86efac">● ${c.healthy} ok</span>
            <span style="color:#fcd34d">● ${c.warning} atenção</span>
            <span style="color:#fca5a5">● ${c.critical} crítico</span>
          </div>
        </div>
      </section>

      <section class="grid-main">
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Evolução Consolidada da Carteira</h2>
              <p class="panel-subtitle">Passe o mouse nas datas para detalhar investimento, retorno e conversões</p>
            </div>
            <div class="segmented" id="agencyChartModes">
              <button type="button" class="seg-btn ${state.chartMode === 'spend_revenue' ? 'active' : ''}" data-mode="spend_revenue">Gasto × Receita</button>
              <button type="button" class="seg-btn ${state.chartMode === 'spend_conversions' ? 'active' : ''}" data-mode="spend_conversions">Gasto × Conversões</button>
              <button type="button" class="seg-btn ${state.chartMode === 'clicks_ctr' ? 'active' : ''}" data-mode="clicks_ctr">Cliques × CTR</button>
            </div>
          </div>
          <div class="chart-wrap" id="agencyMainChart"></div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${state.feedTab === 'alerts' ? 'Central de Alertas' : 'Telemetria ao Vivo'}</h2>
              <p class="panel-subtitle">${state.feedTab === 'alerts' ? 'Monitoramento de saldo, ROAS, CPA e pacing' : 'Eventos de conversão chegando em tempo real'}</p>
            </div>
            <div class="segmented" id="feedTabSwitcher">
              <button type="button" class="seg-btn ${state.feedTab === 'alerts' ? 'active' : ''}" data-tab="alerts">Alertas (${summary.alerts.length})</button>
              <button type="button" class="seg-btn ${state.feedTab === 'events' ? 'active' : ''}" data-tab="events">Ao Vivo (${liveEvents.length})</button>
            </div>
          </div>
          <div class="feed-list" id="agencyFeedList">
            ${state.feedTab === 'alerts' ? renderAlertsList(summary.alerts) : renderEventsList(liveEvents)}
          </div>
        </div>
      </section>

      <section>
        <div class="section-bar">
          <div>
            <h2 class="panel-title" style="font-size:19px">Contas de Anúncios dos Clientes</h2>
            <p class="panel-subtitle">Clique em uma conta para abrir campanhas, criativos e gerar link individual compartilhável</p>
          </div>

          <div class="filter-group">
            <input type="search" id="clientSearchInput" class="input search-input" placeholder="Buscar cliente, nicho ou act_..." value="${esc(state.searchQuery)}" />

            <select id="healthFilterSelect" class="select" aria-label="Filtrar contas">
              <option value="all" ${state.healthFilter === 'all' ? 'selected' : ''}>Todas as contas</option>
              <option value="critical" ${state.healthFilter === 'critical' ? 'selected' : ''}>Críticas</option>
              <option value="warning" ${state.healthFilter === 'warning' ? 'selected' : ''}>Em atenção</option>
              <option value="healthy" ${state.healthFilter === 'healthy' ? 'selected' : ''}>Saudáveis</option>
              <option value="sales" ${state.healthFilter === 'sales' ? 'selected' : ''}>Objetivo: Vendas</option>
              <option value="leads" ${state.healthFilter === 'leads' ? 'selected' : ''}>Objetivo: Leads</option>
            </select>

            <select id="sortClientsSelect" class="select" aria-label="Ordenar contas">
              <option value="spend_desc" ${state.sortBy === 'spend_desc' ? 'selected' : ''}>Maior investimento</option>
              <option value="alerts_desc" ${state.sortBy === 'alerts_desc' ? 'selected' : ''}>Mais alertas primeiro</option>
              <option value="roas_desc" ${state.sortBy === 'roas_desc' ? 'selected' : ''}>Melhor ROAS</option>
              <option value="cpa_asc" ${state.sortBy === 'cpa_asc' ? 'selected' : ''}>Menor CPA/CPL</option>
              <option value="name_asc" ${state.sortBy === 'name_asc' ? 'selected' : ''}>Ordem alfabética</option>
            </select>

            <div class="segmented" id="viewModeSwitcher">
              <button type="button" class="seg-btn ${state.viewMode === 'cards' ? 'active' : ''}" data-view="cards">Cards</button>
              <button type="button" class="seg-btn ${state.viewMode === 'table' ? 'active' : ''}" data-view="table">Tabela</button>
            </div>
          </div>
        </div>

        ${
          filteredClients.length === 0
            ? '<div class="empty-state">Nenhuma conta encontrada com os filtros aplicados.</div>'
            : state.viewMode === 'cards'
            ? `<div class="clients-grid">${filteredClients.map(renderClientCard).join('')}</div>`
            : renderClientsTable(filteredClients)
        }
      </section>
    `;

    // Render chart
    window.AdsCharts.renderPerformanceChart(
      document.getElementById('agencyMainChart'),
      agencySeries,
      { mode: state.chartMode }
    );

    // Wire events
    document.getElementById('btnBannerMeta')?.addEventListener('click', openMetaSettingsModal);

    document.querySelectorAll('#agencyChartModes .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.chartMode = btn.dataset.mode;
        renderApp();
      });
    });

    document.querySelectorAll('#feedTabSwitcher .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.feedTab = btn.dataset.tab;
        renderApp();
      });
    });

    document.querySelectorAll('#viewModeSwitcher .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.view;
        renderApp();
      });
    });

    document.getElementById('clientSearchInput')?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderApp();
    });

    document.getElementById('healthFilterSelect')?.addEventListener('change', (e) => {
      state.healthFilter = e.target.value;
      renderApp();
    });

    document.getElementById('sortClientsSelect')?.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderApp();
    });

    // Alert click -> drill-down
    root.querySelectorAll('[data-open-client]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.openClient;
        const snap = clients.find((c) => c.client.id === id);
        if (snap) {
          state.selectedClientId = id;
          state.chartMode = snap.client.objective === 'leads' ? 'spend_conversions' : 'spend_revenue';
          state.campaignFilter = 'ALL';
          state.campaignSearch = '';
          window.scrollTo({ top: 0, behavior: 'smooth' });
          renderApp();
        }
      });
    });

    // Copy share link
    root.querySelectorAll('[data-copy-share]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const snap = clients.find((c) => c.client.id === btn.dataset.copyShare);
        if (snap) {
          copyToClipboard(
            getClientShareUrl(snap.client),
            `Link exclusivo de ${snap.client.name} copiado!`
          );
        }
      });
    });

    // Edit client
    root.querySelectorAll('[data-edit-client]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const snap = clients.find((c) => c.client.id === btn.dataset.editClient);
        if (snap) openClientModal(snap.client);
      });
    });
  }

  function filterAndSortClients(clients) {
    const q = state.searchQuery.trim().toLowerCase();
    let list = clients.filter((snap) => {
      const cli = snap.client;
      if (q) {
        const hay = `${cli.name} ${cli.niche} ${cli.adAccountId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (state.healthFilter === 'critical' && snap.health !== 'critical') return false;
      if (state.healthFilter === 'warning' && snap.health !== 'warning') return false;
      if (state.healthFilter === 'healthy' && snap.health !== 'healthy') return false;
      if (state.healthFilter === 'sales' && cli.objective !== 'sales') return false;
      if (state.healthFilter === 'leads' && cli.objective !== 'leads') return false;
      return true;
    });

    const severityScore = (s) => (s.health === 'critical' ? 3 : s.health === 'warning' ? 2 : 1);

    list = [...list].sort((a, b) => {
      if (state.sortBy === 'alerts_desc') {
        return severityScore(b) - severityScore(a) || b.alerts.length - a.alerts.length;
      }
      if (state.sortBy === 'roas_desc') return b.metrics.roas - a.metrics.roas;
      if (state.sortBy === 'cpa_asc') return (a.metrics.cpa || 999999) - (b.metrics.cpa || 999999);
      if (state.sortBy === 'name_asc') return a.client.name.localeCompare(b.client.name);
      return b.metrics.spend - a.metrics.spend;
    });

    return list;
  }

  function renderAlertsList(alerts) {
    if (!alerts || alerts.length === 0) {
      return '<div class="empty-state" style="padding:26px">Nenhum alerta ativo. Todas as contas estão dentro das metas!</div>';
    }
    return alerts
      .map(
        (a) => `
        <div class="alert-item ${esc(a.severity)}" data-open-client="${esc(a.clientId)}">
          <div class="alert-head">
            <span class="alert-client">${esc(a.clientName)}</span>
            <span class="badge ${a.severity === 'critical' ? 'badge-critical' : a.severity === 'warning' ? 'badge-warning' : 'badge-leads'}">
              ${a.severity === 'critical' ? 'Crítico' : a.severity === 'warning' ? 'Atenção' : 'Insight'}
            </span>
          </div>
          <div class="alert-title">${esc(a.title)}</div>
          <div class="alert-detail">${esc(a.detail)}</div>
        </div>
      `
      )
      .join('');
  }

  function renderEventsList(events) {
    if (!events || events.length === 0) {
      return '<div class="empty-state" style="padding:26px">Aguardando novos eventos de conversão ao vivo...</div>';
    }
    return events
      .map(
        (ev) => `
        <div class="event-item" style="cursor:pointer" data-open-client="${esc(ev.clientId)}">
          <span class="event-dot" style="background:${esc(ev.accentColor || '#ff5000')}"></span>
          <div class="event-body">
            <div class="event-top">
              <strong>${esc(ev.clientName)}</strong>
              <span style="font-family:var(--font-mono);font-size:11px;color:var(--muted-2)">${fmtClock(ev.timestamp)}</span>
            </div>
            <div class="event-msg">${esc(ev.message)}</div>
            <div class="event-camp">${esc(ev.campaignName)}</div>
          </div>
        </div>
      `
      )
      .join('');
  }

  function renderClientCard(snap) {
    const cli = snap.client;
    const m = snap.metrics;
    const p = snap.pacing;
    const ah = snap.accountHealth;
    const isSales = cli.objective === 'sales';
    const sparkMetric = isSales ? 'revenue' : 'conversions';
    const sparkSvg = window.AdsCharts.buildSparklineSvg(snap.timeSeries, cli.accentColor || '#ff5000', sparkMetric);
    const shareUrl = getClientShareUrl(cli);

    const primaryStat2 = isSales
      ? {
          label: 'ROAS',
          val: fmtRoas(m.roas),
          sub: cli.targetRoas > 0 ? `Meta ${cli.targetRoas.toFixed(1)}x` : fmtMoneyCompact(m.revenue),
          color: cli.targetRoas > 0 && m.roas < cli.targetRoas * 0.9 ? 'var(--amber)' : '#86efac',
        }
      : {
          label: 'Leads',
          val: fmtInt(m.conversions),
          sub: `CTR ${fmtPct(m.ctr)}`,
          color: '#7dd3fc',
        };

    const primaryStat3 = isSales
      ? {
          label: 'Receita',
          val: fmtMoneyCompact(m.revenue),
          sub: `${fmtInt(m.conversions)} vendas`,
          color: 'var(--ink)',
        }
      : {
          label: 'CPL',
          val: fmtMoney(m.cpa),
          sub: cli.targetCpa > 0 ? `Meta ${fmtMoney(cli.targetCpa)}` : `CPC ${fmtMoney(m.cpc)}`,
          color: cli.targetCpa > 0 && m.cpa > cli.targetCpa * 1.15 ? 'var(--amber)' : '#86efac',
        };

    return `
      <article class="client-card health-${esc(snap.health)}">
        <div class="client-card-head">
          <div class="client-identity">
            <div class="client-avatar" style="background:${esc(cli.accentColor || '#ff5000')}">${esc(initials(cli.name))}</div>
            <div style="min-width:0">
              <h3 class="client-name">${esc(cli.name)}</h3>
              <div class="client-meta">
                <span>${esc(cli.niche)}</span>
                <span class="badge badge-mono">${esc(cli.adAccountId || 'Sem ID')}</span>
              </div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px">
            ${healthBadge(snap.health)}
            ${objectiveBadge(cli.objective)}
          </div>
        </div>

        <div class="client-metrics-row">
          <div>
            <div class="mini-stat-label">Investido</div>
            <div class="mini-stat-val">${fmtMoneyCompact(m.spend)}</div>
            <div class="mini-stat-sub">${ah.activeCampaigns} camp. ativas</div>
          </div>
          <div>
            <div class="mini-stat-label">${primaryStat2.label}</div>
            <div class="mini-stat-val" style="color:${primaryStat2.color}">${primaryStat2.val}</div>
            <div class="mini-stat-sub">${primaryStat2.sub}</div>
          </div>
          <div>
            <div class="mini-stat-label">${primaryStat3.label}</div>
            <div class="mini-stat-val" style="color:${primaryStat3.color}">${primaryStat3.val}</div>
            <div class="mini-stat-sub">${primaryStat3.sub}</div>
          </div>
        </div>

        <div class="sparkline-row">
          <div style="font-size:11.5px;color:var(--muted)">
            <div>Conta: <strong style="color:${ah.statusCode === 1 ? '#86efac' : '#fca5a5'}">${esc(ah.statusLabel)}</strong></div>
            ${
              typeof ah.balanceRemaining === 'number'
                ? `<div>Saldo/Lim: <strong>${fmtMoney(ah.balanceRemaining)}</strong></div>`
                : `<div>Fonte: <strong>${snap.source === 'live' ? 'Meta API' : 'Demo'}</strong></div>`
            }
          </div>
          ${sparkSvg}
        </div>

        <div class="pacing-block">
          <div class="pacing-top">
            <span>Pacing mensal (${p.actualPct}% · esp. ${p.expectedPct}%)</span>
            <strong>${fmtMoneyCompact(p.monthlySpend)} / ${fmtMoneyCompact(p.monthlyBudget)}</strong>
          </div>
          <div class="pacing-track" title="Linha branca indica o ritmo esperado do mês">
            <div class="pacing-fill ${esc(p.status)}" style="width:${Math.min(100, p.actualPct)}%"></div>
            <div class="pacing-marker" style="left:${Math.min(100, p.expectedPct)}%"></div>
          </div>
        </div>

        <div class="client-card-footer">
          <button type="button" class="btn btn-primary btn-xs" data-open-client="${esc(cli.id)}">Abrir Painel</button>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-xs" data-copy-share="${esc(cli.id)}" title="Copiar link compartilhável do cliente">Copiar Link</button>
            <a class="btn btn-xs" href="${esc(shareUrl)}" target="_blank" rel="noopener" title="Abrir visão isolada do cliente em nova aba">Portal ↗</a>
            <button type="button" class="btn btn-ghost btn-xs" data-edit-client="${esc(cli.id)}">Editar</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderClientsTable(clients) {
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Status</th>
              <th>Objetivo</th>
              <th class="num">Investimento</th>
              <th class="num">Receita</th>
              <th class="num">ROAS</th>
              <th class="num">Conv.</th>
              <th class="num">CPA / CPL</th>
              <th class="num">CTR</th>
              <th class="num">Pacing Mês</th>
              <th style="text-align:right">Ações</th>
            </tr>
          </thead>
          <tbody>
            ${clients
              .map((snap) => {
                const cli = snap.client;
                const m = snap.metrics;
                const p = snap.pacing;
                return `
                  <tr>
                    <td>
                      <div style="font-weight:700;cursor:pointer" data-open-client="${esc(cli.id)}">${esc(cli.name)}</div>
                      <div style="font-size:11px;color:var(--muted-2);font-family:var(--font-mono)">${esc(cli.adAccountId || 'Sem ID')}</div>
                    </td>
                    <td>${healthBadge(snap.health)}</td>
                    <td>${objectiveBadge(cli.objective)}</td>
                    <td class="num">${fmtMoney(m.spend)}</td>
                    <td class="num">${cli.objective === 'sales' ? fmtMoney(m.revenue) : '—'}</td>
                    <td class="num" style="font-weight:700;color:${m.roas >= (cli.targetRoas || 0) ? '#86efac' : '#fcd34d'}">${cli.objective === 'sales' ? fmtRoas(m.roas) : '—'}</td>
                    <td class="num">${fmtInt(m.conversions)}</td>
                    <td class="num">${fmtMoney(m.cpa)}</td>
                    <td class="num">${fmtPct(m.ctr)}</td>
                    <td class="num">${p.actualPct}%</td>
                    <td style="text-align:right;white-space:nowrap">
                      <button type="button" class="btn btn-primary btn-xs" data-open-client="${esc(cli.id)}">Detalhes</button>
                      <button type="button" class="btn btn-xs" data-copy-share="${esc(cli.id)}">Link</button>
                      <button type="button" class="btn btn-ghost btn-xs" data-edit-client="${esc(cli.id)}">Editar</button>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ================= CLIENT DRILL-DOWN & CLIENT PORTAL VIEW =================
  function renderClientView(root, snap, { isPortal }) {
    const cli = snap.client;
    const m = snap.metrics;
    const p = snap.pacing;
    const ah = snap.accountHealth;
    const isSales = cli.objective === 'sales';

    const filteredCampaigns = (snap.campaigns || []).filter((camp) => {
      if (state.campaignFilter !== 'ALL' && camp.status !== state.campaignFilter) return false;
      if (state.campaignSearch.trim()) {
        if (!camp.name.toLowerCase().includes(state.campaignSearch.trim().toLowerCase())) return false;
      }
      return true;
    });

    const shareUrl = !isPortal ? getClientShareUrl(cli) : '';

    root.innerHTML = `
      ${
        snap.liveError
          ? `<div class="mode-banner error"><div class="mode-banner-text"><strong>Aviso Meta API:</strong> <span>${esc(snap.liveError)}</span></div></div>`
          : ''
      }

      <section class="detail-hero">
        <div style="display:flex;align-items:flex-start;gap:14px">
          <div class="client-avatar" style="width:48px;height:48px;font-size:18px;background:${esc(cli.accentColor || '#ff5000')}">${esc(initials(cli.name))}</div>
          <div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <h1 class="detail-title">${esc(cli.name)}</h1>
              ${healthBadge(snap.health)}
              ${objectiveBadge(cli.objective)}
            </div>
            <div class="detail-sub">
              <span>${esc(cli.niche)}</span>
              <span class="badge badge-mono">${esc(cli.adAccountId || 'Meta Ads')}</span>
              <span>Status da conta: <strong style="color:${ah.statusCode === 1 ? '#86efac' : '#fca5a5'}">${esc(ah.statusLabel)}</strong></span>
              <span>${ah.activeCampaigns} campanhas ativas</span>
            </div>
          </div>
        </div>

        ${
          !isPortal
            ? `
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-sm" id="btnBackAgency">← Voltar à Agência</button>
              <button type="button" class="btn btn-sm" id="btnCopyDetailLink">Copiar Link do Cliente</button>
              <a class="btn btn-primary btn-sm" href="${esc(shareUrl)}" target="_blank" rel="noopener">Abrir Portal do Cliente ↗</a>
              <button type="button" class="btn btn-ghost btn-sm" id="btnEditDetailClient">Editar</button>
            </div>
            `
            : `
            <div style="text-align:right;font-size:12px;color:var(--muted)">
              <div>Relatório exclusivo ao vivo</div>
              <div style="font-family:var(--font-mono);color:var(--ink);margin-top:3px">Período: ${esc(snap.periodLabel)}</div>
            </div>
            `
        }
      </section>

      <section class="kpi-grid">
        <div class="kpi-card accent">
          <div class="kpi-top"><span class="kpi-label">Investimento</span></div>
          <div class="kpi-value">${fmtMoney(m.spend, cli.currency)}</div>
          <div class="kpi-sub"><span>Média/dia: ${fmtMoney(p.dailyAvg)}</span></div>
        </div>

        ${
          isSales
            ? `
            <div class="kpi-card">
              <div class="kpi-top"><span class="kpi-label">Receita Atribuída</span></div>
              <div class="kpi-value" style="color:#86efac">${fmtMoney(m.revenue, cli.currency)}</div>
              <div class="kpi-sub"><span>Ticket médio: ${fmtMoney(m.conversions > 0 ? m.revenue / m.conversions : 0)}</span></div>
            </div>
            <div class="kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">ROAS</span>
                ${cli.targetRoas > 0 ? `<span class="badge badge-mono">Meta ${cli.targetRoas.toFixed(1)}x</span>` : ''}
              </div>
              <div class="kpi-value" style="color:${cli.targetRoas > 0 && m.roas < cli.targetRoas ? 'var(--amber)' : '#86efac'}">${fmtRoas(m.roas)}</div>
              <div class="kpi-sub"><span>${fmtInt(m.conversions)} vendas atribuídas</span></div>
            </div>
            `
            : `
            <div class="kpi-card">
              <div class="kpi-top"><span class="kpi-label">Leads Gerados</span></div>
              <div class="kpi-value" style="color:#7dd3fc">${fmtInt(m.conversions)}</div>
              <div class="kpi-sub"><span>Taxa conv.: ${fmtPct(m.convRate)}</span></div>
            </div>
            <div class="kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">Custo por Lead (CPL)</span>
                ${cli.targetCpa > 0 ? `<span class="badge badge-mono">Meta ${fmtMoney(cli.targetCpa)}</span>` : ''}
              </div>
              <div class="kpi-value" style="color:${cli.targetCpa > 0 && m.cpa > cli.targetCpa ? 'var(--amber)' : '#86efac'}">${fmtMoney(m.cpa)}</div>
              <div class="kpi-sub"><span>CPC médio: ${fmtMoney(m.cpc)}</span></div>
            </div>
            `
        }

        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">${isSales ? 'CPA (Custo/Venda)' : 'Cliques no Link'}</span></div>
          <div class="kpi-value">${isSales ? fmtMoney(m.cpa) : fmtInt(m.clicks)}</div>
          <div class="kpi-sub">
            ${isSales ? `<span>Meta: ${cli.targetCpa > 0 ? fmtMoney(cli.targetCpa) : '—'}</span>` : `<span>CPC: ${fmtMoney(m.cpc)}</span>`}
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">CTR · CPM</span></div>
          <div class="kpi-value">${fmtPct(m.ctr)}</div>
          <div class="kpi-sub"><span>CPM: ${fmtMoney(m.cpm)}</span><span>${fmtInt(m.clicks)} cliques</span></div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Alcance · Frequência</span></div>
          <div class="kpi-value">${fmtInt(m.reach)}</div>
          <div class="kpi-sub"><span>Freq: ${m.frequency.toFixed(2)}</span><span>${fmtInt(m.impressions)} impr.</span></div>
        </div>
      </section>

      <!-- Monthly Budget Pacing Panel -->
      <section class="panel" style="margin-bottom:18px">
        <div class="panel-header" style="margin-bottom:10px">
          <div>
            <h2 class="panel-title">Ritmo do Orçamento Mensal (Pacing)</h2>
            <p class="panel-subtitle">Dia ${p.elapsedDays} de ${p.totalDays} · Faturamento: ${esc(ah.fundingSource)}</p>
          </div>
          <span class="badge ${p.status === 'on_track' ? 'badge-healthy' : p.status === 'overspending' ? 'badge-warning' : 'badge-leads'}">
            ${p.status === 'on_track' ? 'No ritmo ideal' : p.status === 'overspending' ? 'Acima do ritmo' : 'Abaixo do ritmo'}
          </span>
        </div>

        <div class="pacing-block" style="margin-bottom:14px">
          <div class="pacing-top">
            <span>Executado: <strong>${p.actualPct}%</strong> (esperado até hoje: ${p.expectedPct}%)</span>
            <strong>${fmtMoney(p.monthlySpend)} de ${fmtMoney(p.monthlyBudget)}</strong>
          </div>
          <div class="pacing-track" style="height:10px">
            <div class="pacing-fill ${esc(p.status)}" style="width:${Math.min(100, p.actualPct)}%"></div>
            <div class="pacing-marker" style="left:${Math.min(100, p.expectedPct)}%"></div>
          </div>
        </div>

        <div class="kpi-grid cols-4" style="margin-bottom:0">
          <div class="kpi-card" style="background:var(--surface-2)">
            <span class="kpi-label">Saldo Restante do Mês</span>
            <div class="kpi-value" style="font-size:20px">${fmtMoney(p.remainingBudget)}</div>
          </div>
          <div class="kpi-card" style="background:var(--surface-2)">
            <span class="kpi-label">Projeção de Fechamento</span>
            <div class="kpi-value" style="font-size:20px">${fmtMoney(p.projectedMonthSpend)}</div>
          </div>
          <div class="kpi-card" style="background:var(--surface-2)">
            <span class="kpi-label">Verba Recomendada / Dia</span>
            <div class="kpi-value" style="font-size:20px">${fmtMoney(p.recommendedDaily)}</div>
          </div>
          <div class="kpi-card" style="background:var(--surface-2)">
            <span class="kpi-label">Limite / Saldo na Conta Meta</span>
            <div class="kpi-value" style="font-size:20px">${typeof ah.balanceRemaining === 'number' ? fmtMoney(ah.balanceRemaining) : 'Sem limite'}</div>
          </div>
        </div>
      </section>

      <section class="grid-main">
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Evolução Diária da Conta</h2>
              <p class="panel-subtitle">Histórico dia a dia no período selecionado</p>
            </div>
            <div class="segmented" id="detailChartModes">
              ${
                isSales
                  ? `<button type="button" class="seg-btn ${state.chartMode === 'spend_revenue' ? 'active' : ''}" data-mode="spend_revenue">Gasto × Receita</button>`
                  : ''
              }
              <button type="button" class="seg-btn ${state.chartMode === 'spend_conversions' ? 'active' : ''}" data-mode="spend_conversions">Gasto × ${isSales ? 'Vendas' : 'Leads'}</button>
              <button type="button" class="seg-btn ${state.chartMode === 'clicks_ctr' ? 'active' : ''}" data-mode="clicks_ctr">Cliques × CTR</button>
            </div>
          </div>
          <div class="chart-wrap" id="detailMainChart"></div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Alertas & Atividade ao Vivo</h2>
              <p class="panel-subtitle">Monitoramento automático desta conta</p>
            </div>
          </div>
          <div class="feed-list">
            ${
              snap.alerts && snap.alerts.length > 0
                ? snap.alerts
                    .map(
                      (a) => `
                  <div class="alert-item ${esc(a.severity)}" style="cursor:default">
                    <div class="alert-title">${esc(a.title)}</div>
                    <div class="alert-detail">${esc(a.detail)}</div>
                  </div>
                `
                    )
                    .join('')
                : '<div class="alert-item" style="border-left-color:var(--green);cursor:default"><div class="alert-title">Conta operando dentro das metas</div><div class="alert-detail">Nenhum ponto crítico detectado no momento.</div></div>'
            }
            ${(snap.recentEvents || [])
              .slice(0, 6)
              .map(
                (ev) => `
              <div class="event-item">
                <span class="event-dot" style="background:${esc(cli.accentColor || '#ff5000')}"></span>
                <div class="event-body">
                  <div class="event-top">
                    <strong>${esc(ev.message)}</strong>
                    <span style="font-family:var(--font-mono);font-size:11px;color:var(--muted-2)">${fmtClock(ev.timestamp)}</span>
                  </div>
                  <div class="event-camp">${esc(ev.campaignName)}</div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </section>

      <!-- Campaigns Table -->
      <section style="margin-bottom:24px">
        <div class="section-bar">
          <div>
            <h2 class="panel-title" style="font-size:18px">Campanhas (${filteredCampaigns.length})</h2>
            <p class="panel-subtitle">Desempenho por campanha no Meta Ads Manager</p>
          </div>
          <div class="filter-group">
            <input type="search" id="campaignSearchInput" class="input" style="width:220px" placeholder="Filtrar campanha..." value="${esc(state.campaignSearch)}" />
            <div class="segmented" id="campaignStatusFilter">
              <button type="button" class="seg-btn ${state.campaignFilter === 'ALL' ? 'active' : ''}" data-status="ALL">Todas</button>
              <button type="button" class="seg-btn ${state.campaignFilter === 'ACTIVE' ? 'active' : ''}" data-status="ACTIVE">Ativas</button>
              <button type="button" class="seg-btn ${state.campaignFilter === 'PAUSED' ? 'active' : ''}" data-status="PAUSED">Pausadas</button>
            </div>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Campanha</th>
                <th>Status</th>
                <th class="num">Verba/Dia</th>
                <th class="num">Investido</th>
                <th class="num">${isSales ? 'Vendas' : 'Leads'}</th>
                <th class="num">${isSales ? 'CPA' : 'CPL'}</th>
                ${isSales ? '<th class="num">Receita</th><th class="num">ROAS</th>' : ''}
                <th class="num">CTR</th>
                <th class="num">CPC</th>
              </tr>
            </thead>
            <tbody>
              ${
                filteredCampaigns.length === 0
                  ? `<tr><td colspan="${isSales ? 10 : 8}" style="text-align:center;color:var(--muted);padding:26px">Nenhuma campanha encontrada.</td></tr>`
                  : filteredCampaigns
                      .map(
                        (camp) => `
                    <tr>
                      <td>
                        <div style="font-weight:600">${esc(camp.name)}</div>
                        <div style="font-size:11px;color:var(--muted-2);font-family:var(--font-mono)">${esc(camp.objective)}</div>
                      </td>
                      <td>
                        <span class="badge ${camp.status === 'ACTIVE' ? 'badge-healthy' : 'badge-paused'}">
                          ${camp.status === 'ACTIVE' ? 'Ativa' : 'Pausada'}
                        </span>
                      </td>
                      <td class="num">${camp.dailyBudget > 0 ? fmtMoney(camp.dailyBudget) : 'CBO/ABO'}</td>
                      <td class="num">${fmtMoney(camp.spend)}</td>
                      <td class="num" style="font-weight:700">${fmtInt(camp.conversions)}</td>
                      <td class="num">${fmtMoney(camp.cpa)}</td>
                      ${
                        isSales
                          ? `<td class="num">${fmtMoney(camp.revenue)}</td><td class="num" style="font-weight:700;color:${camp.roas >= (cli.targetRoas || 3) ? '#86efac' : '#fcd34d'}">${fmtRoas(camp.roas)}</td>`
                          : ''
                      }
                      <td class="num">${fmtPct(camp.ctr)}</td>
                      <td class="num">${fmtMoney(camp.cpc)}</td>
                    </tr>
                  `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- Top Creatives -->
      <section>
        <div class="section-bar">
          <div>
            <h2 class="panel-title" style="font-size:18px">Top Criativos / Anúncios</h2>
            <p class="panel-subtitle">Anúncios com maior entrega e resultado no período</p>
          </div>
        </div>
        <div class="ads-grid">
          ${(snap.topAds || [])
            .map(
              (ad) => `
            <div class="ad-card">
              <div class="ad-card-top">
                ${
                  ad.thumbnailUrl
                    ? `<img src="${esc(ad.thumbnailUrl)}" alt="" class="ad-thumb" />`
                    : `<div class="ad-thumb">${esc((ad.format || 'AD').slice(0, 5).toUpperCase())}</div>`
                }
                <div style="min-width:0">
                  <div style="font-weight:600;font-size:13px;line-height:1.3">${esc(ad.name)}</div>
                  <div style="font-size:11px;color:var(--muted);margin-top:3px">${esc(ad.format || 'Meta Ads')} · CTR ${fmtPct(ad.ctr)}</div>
                </div>
              </div>
              <div class="ad-metrics">
                <div>
                  <div class="mini-stat-label">Gasto</div>
                  <div style="font-weight:700;font-size:13.5px;margin-top:2px">${fmtMoneyCompact(ad.spend)}</div>
                </div>
                <div>
                  <div class="mini-stat-label">${isSales ? 'ROAS' : 'Leads'}</div>
                  <div style="font-weight:700;font-size:13.5px;margin-top:2px;color:#86efac">${isSales ? fmtRoas(ad.roas) : fmtInt(ad.conversions)}</div>
                </div>
                <div>
                  <div class="mini-stat-label">${isSales ? 'CPA' : 'CPL'}</div>
                  <div style="font-weight:700;font-size:13.5px;margin-top:2px">${fmtMoney(ad.cpa)}</div>
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `;

    // Render client chart
    const effectiveChartMode = !isSales && state.chartMode === 'spend_revenue' ? 'spend_conversions' : state.chartMode;
    window.AdsCharts.renderPerformanceChart(
      document.getElementById('detailMainChart'),
      snap.timeSeries || [],
      { mode: effectiveChartMode, objective: cli.objective }
    );

    // Events
    document.getElementById('btnBackAgency')?.addEventListener('click', () => {
      state.selectedClientId = null;
      renderApp();
    });
    document.getElementById('btnCopyDetailLink')?.addEventListener('click', () => {
      copyToClipboard(shareUrl, `Link exclusivo de ${cli.name} copiado!`);
    });
    document.getElementById('btnEditDetailClient')?.addEventListener('click', () => {
      openClientModal(cli);
    });

    document.querySelectorAll('#detailChartModes .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.chartMode = btn.dataset.mode;
        renderApp();
      });
    });

    document.getElementById('campaignSearchInput')?.addEventListener('input', (e) => {
      state.campaignSearch = e.target.value;
      renderApp();
    });

    document.querySelectorAll('#campaignStatusFilter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.campaignFilter = btn.dataset.status;
        renderApp();
      });
    });
  }

  // ================= MODALS =================
  function openModal(html) {
    state.modalOpen = true;
    const backdrop = document.getElementById('modalBackdrop');
    const panel = document.getElementById('modalPanel');
    panel.innerHTML = html;
    backdrop.classList.remove('hidden');
  }

  function closeModal() {
    state.modalOpen = false;
    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('modalPanel').innerHTML = '';
  }

  document.getElementById('modalBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.modalOpen) closeModal();
  });

  // ---- Modal: Create / Edit Client ----
  function openClientModal(client) {
    const isEdit = Boolean(client);
    const shareUrl = isEdit ? getClientShareUrl(client) : '';

    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${isEdit ? `Editar Cliente · ${esc(client.name)}` : 'Adicionar Nova Conta de Cliente'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="btnCloseModal">✕</button>
      </div>

      <form id="clientForm" class="form-grid">
        <div class="form-field">
          <label class="form-label">Nome do Cliente *</label>
          <input class="input" name="name" required placeholder="Ex: Loja Alpha" value="${esc(client?.name || '')}" />
        </div>

        <div class="form-field">
          <label class="form-label">Nicho / Segmento</label>
          <input class="input" name="niche" placeholder="Ex: E-commerce · Moda" value="${esc(client?.niche || '')}" />
        </div>

        <div class="form-field">
          <label class="form-label">ID da Conta Meta Ads (Ad Account ID)</label>
          <input class="input" name="adAccountId" placeholder="act_123456789012345" value="${esc(client?.adAccountId || '')}" style="font-family:var(--font-mono)" />
          <span class="form-hint">Pode colar só os números que o sistema adiciona "act_" automaticamente.</span>
        </div>

        <div class="form-field">
          <label class="form-label">Objetivo Principal</label>
          <select class="select" name="objective">
            <option value="sales" ${(client?.objective || 'sales') === 'sales' ? 'selected' : ''}>E-commerce / Vendas (ROAS + Receita)</option>
            <option value="leads" ${client?.objective === 'leads' ? 'selected' : ''}>Geração de Leads (Leads + CPL)</option>
          </select>
        </div>

        <div class="form-field">
          <label class="form-label">Orçamento Mensal (R$)</label>
          <input class="input" type="number" step="100" min="0" name="monthlyBudget" value="${esc(client?.monthlyBudget ?? 20000)}" />
        </div>

        <div class="form-field">
          <label class="form-label">Fonte de Dados desta Conta</label>
          <select class="select" name="dataSource">
            <option value="inherit" ${(client?.dataSource || 'inherit') === 'inherit' ? 'selected' : ''}>Seguir configuração global da agência</option>
            <option value="live" ${client?.dataSource === 'live' ? 'selected' : ''}>Forçar Meta Marketing API ao vivo</option>
            <option value="demo" ${client?.dataSource === 'demo' ? 'selected' : ''}>Forçar Modo Demonstração</option>
          </select>
        </div>

        <div class="form-field">
          <label class="form-label">Meta de ROAS (apenas Vendas)</label>
          <input class="input" type="number" step="0.1" min="0" name="targetRoas" value="${esc(client?.targetRoas ?? 3.8)}" />
        </div>

        <div class="form-field">
          <label class="form-label">Meta de CPA / CPL Máximo (R$)</label>
          <input class="input" type="number" step="1" min="0" name="targetCpa" value="${esc(client?.targetCpa ?? 45)}" />
        </div>

        <div class="form-field">
          <label class="form-label">Cor de Identificação</label>
          <input class="input" type="color" name="accentColor" value="${esc(client?.accentColor || '#ff5000')}" style="height:40px;padding:4px 8px" />
        </div>

        <div class="form-field">
          <label class="form-label">Token Meta Exclusivo (Opcional)</label>
          <input class="input" type="password" name="customAccessToken" placeholder="${client?.hasCustomToken ? `Configurado (${client.customTokenPreview})` : 'Deixe vazio para usar o token da agência'}" />
        </div>

        <div class="form-field full">
          <label class="form-label">Notas internas da agência (não aparece no portal do cliente)</label>
          <textarea class="input" name="notes" rows="2" placeholder="Observações de otimização, contato, criativos...">${esc(client?.notes || '')}</textarea>
        </div>

        ${
          isEdit
            ? `
            <div class="form-field full">
              <div class="share-box">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <strong style="font-size:13px">Link Compartilhável Exclusivo do Cliente</strong>
                  <button type="button" class="btn btn-xs" id="btnRegenShareToken">Gerar Novo Link (Revogar atual)</button>
                </div>
                <div class="share-url-row">
                  <input class="input" id="shareUrlInput" readonly value="${esc(shareUrl)}" />
                  <button type="button" class="btn btn-primary btn-sm" id="btnModalCopyShare">Copiar</button>
                  <a class="btn btn-sm" href="${esc(shareUrl)}" target="_blank" rel="noopener">Abrir ↗</a>
                </div>
                <span class="form-hint">O cliente acessa apenas os dados desta conta, sem ver outros clientes nem configurações da agência.</span>
              </div>
            </div>
            `
            : ''
        }

        <div class="modal-footer full">
          <div>
            ${isEdit ? '<button type="button" class="btn btn-danger btn-sm" id="btnDeleteClient">Excluir Conta</button>' : ''}
          </div>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-sm" id="btnCancelModal">Cancelar</button>
            <button type="submit" class="btn btn-primary btn-sm">${isEdit ? 'Salvar Alterações' : 'Criar Conta'}</button>
          </div>
        </div>
      </form>
    `);

    document.getElementById('btnCloseModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeModal);

    document.getElementById('btnModalCopyShare')?.addEventListener('click', () => {
      const val = document.getElementById('shareUrlInput')?.value;
      if (val) copyToClipboard(val, 'Link compartilhável copiado!');
    });

    document.getElementById('btnRegenShareToken')?.addEventListener('click', async () => {
      try {
        const res = await apiFetch(`/api/agency/clients/${encodeURIComponent(client.id)}/regenerate-token`, {
          method: 'POST',
        });
        const newUrl = getClientShareUrl(res.client);
        const inp = document.getElementById('shareUrlInput');
        if (inp) inp.value = newUrl;
        toast('Novo link gerado! O link anterior foi revogado.', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    document.getElementById('btnDeleteClient')?.addEventListener('click', async () => {
      if (!confirm(`Remover "${client.name}" do dashboard?`)) return;
      try {
        await apiFetch(`/api/agency/clients/${encodeURIComponent(client.id)}`, { method: 'DELETE' });
        if (state.selectedClientId === client.id) state.selectedClientId = null;
        closeModal();
        toast('Cliente removido com sucesso.', 'success');
        loadInitialData();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    document.getElementById('clientForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        name: fd.get('name'),
        niche: fd.get('niche'),
        adAccountId: fd.get('adAccountId'),
        objective: fd.get('objective'),
        monthlyBudget: Number(fd.get('monthlyBudget')),
        targetRoas: Number(fd.get('targetRoas')),
        targetCpa: Number(fd.get('targetCpa')),
        accentColor: fd.get('accentColor'),
        dataSource: fd.get('dataSource'),
        customAccessToken: fd.get('customAccessToken'),
        notes: fd.get('notes'),
      };

      try {
        if (isEdit) {
          await apiFetch(`/api/agency/clients/${encodeURIComponent(client.id)}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          toast('Conta atualizada!', 'success');
        } else {
          await apiFetch('/api/agency/clients', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          toast('Nova conta adicionada ao dashboard!', 'success');
        }
        closeModal();
        loadInitialData();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  // ---- Modal: Meta Marketing API Settings & Auto-Discovery ----
  async function openMetaSettingsModal() {
    let settings = state.overview?.settings || {};
    try {
      settings = await apiFetch('/api/agency/settings');
    } catch {
      // use cached settings
    }
    state.discoveredAccounts = [];

    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">Integração Meta Marketing API (Facebook & Instagram)</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="btnCloseModal">✕</button>
      </div>

      <form id="metaSettingsForm" class="form-grid">
        <div class="form-field">
          <label class="form-label">Modo de Operação Global</label>
          <select class="select" name="dataMode">
            <option value="demo" ${settings.dataMode !== 'live' ? 'selected' : ''}>Modo Demonstração ao Vivo (Simulado)</option>
            <option value="live" ${settings.dataMode === 'live' ? 'selected' : ''}>Meta Marketing API Oficial (Ao Vivo)</option>
          </select>
        </div>

        <div class="form-field">
          <label class="form-label">Nome da Agência (Exibido nos Portais)</label>
          <input class="input" name="agencyName" value="${esc(settings.agencyName || 'ProAgncy')}" />
        </div>

        <div class="form-field">
          <label class="form-label">Versão Graph API</label>
          <select class="select" name="metaApiVersion">
            <option value="v21.0" ${(settings.metaApiVersion || 'v21.0') === 'v21.0' ? 'selected' : ''}>v21.0 (Recomendado)</option>
            <option value="v22.0" ${settings.metaApiVersion === 'v22.0' ? 'selected' : ''}>v22.0</option>
            <option value="v20.0" ${settings.metaApiVersion === 'v20.0' ? 'selected' : ''}>v20.0</option>
          </select>
        </div>

        <div class="form-field">
          <label class="form-label">Intervalo de Cache / Polling Meta API (seg)</label>
          <input class="input" type="number" min="30" max="3600" name="pollIntervalSec" value="${esc(settings.pollIntervalSec || 120)}" />
        </div>

        <div class="form-field full">
          <label class="form-label">Meta Access Token (System User Token do Business Manager)</label>
          <input class="input" type="password" id="metaTokenInput" name="metaAccessToken" placeholder="${
            settings.hasMetaToken
              ? `Token salvo com segurança (${settings.tokenPreview}) — cole um novo para substituir`
              : 'Cole aqui seu token EAA... (salvo apenas no servidor local)'
          }" style="font-family:var(--font-mono)" />
          <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm" id="btnTestMetaConnection">Testar Conexão & Listar Contas Meta</button>
            ${
              settings.hasMetaToken
                ? '<button type="button" class="btn btn-danger btn-sm" id="btnClearMetaToken">Remover Token Salvo</button>'
                : ''
            }
          </div>
          <div id="metaTestResult" style="margin-top:8px"></div>
        </div>

        <div class="form-field full">
          <div class="guide-box">
            <strong style="color:var(--ink)">Como gerar seu Token Permanente da Meta Ads (3 minutos):</strong>
            <ol>
              <li>Acesse o <strong>Meta Business Suite → Configurações do Negócio → Usuários → Usuários do Sistema</strong>.</li>
              <li>Crie um usuário do sistema (ex: <code>ProAgncy Dashboard</code>) com função <strong>Administrador</strong> e clique em <strong>Adicionar ativos</strong> selecionando todas as Contas de Anúncios dos seus clientes.</li>
              <li>Clique em <strong>Gerar novo token</strong>, selecione seu App do <code>developers.facebook.com</code> (com Marketing API ativada) e marque as permissões <code>ads_read</code> e <code>read_insights</code>.</li>
              <li>Cole o token acima, clique em <strong>Testar Conexão</strong> para importar as contas automaticamente e mude o modo global para <strong>Meta Marketing API Oficial</strong>.</li>
            </ol>
          </div>
        </div>

        <div class="modal-footer full">
          <span class="form-hint">O token nunca é enviado ao navegador dos clientes.</span>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-sm" id="btnCancelModal">Fechar</button>
            <button type="submit" class="btn btn-primary btn-sm">Salvar Configurações</button>
          </div>
        </div>
      </form>
    `);

    document.getElementById('btnCloseModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeModal);

    document.getElementById('btnClearMetaToken')?.addEventListener('click', async () => {
      try {
        await apiFetch('/api/agency/settings', {
          method: 'PUT',
          body: JSON.stringify({ clearToken: true, dataMode: 'demo' }),
        });
        toast('Token removido e modo retornado para Demo.', 'success');
        closeModal();
        loadInitialData();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    document.getElementById('btnTestMetaConnection')?.addEventListener('click', async () => {
      const btn = document.getElementById('btnTestMetaConnection');
      const box = document.getElementById('metaTestResult');
      const tokenVal = document.getElementById('metaTokenInput')?.value || '';
      const apiVer = document.querySelector('#metaSettingsForm [name="metaApiVersion"]')?.value || 'v21.0';

      btn.disabled = true;
      btn.textContent = 'Testando conexão na Meta Graph API...';
      box.innerHTML = '';

      try {
        const result = await apiFetch('/api/agency/meta/test', {
          method: 'POST',
          body: JSON.stringify({ accessToken: tokenVal, apiVersion: apiVer }),
        });
        state.discoveredAccounts = result.accounts || [];

        box.innerHTML = `
          <div style="padding:12px;border-radius:10px;background:var(--green-soft);border:1px solid rgba(34,197,94,0.35);font-size:12.5px">
            <strong style="color:#86efac">✓ Conectado como ${esc(result.user.name)} (${result.accountsCount} contas encontradas)</strong>
            ${
              state.discoveredAccounts.length > 0
                ? `
                <div class="discovered-list">
                  ${state.discoveredAccounts
                    .map(
                      (acc, idx) => `
                    <label class="discovered-item">
                      <span style="display:flex;align-items:center;gap:8px">
                        <input type="checkbox" class="import-acc-chk" data-idx="${idx}" checked />
                        <span>
                          <strong>${esc(acc.name)}</strong>
                          <span style="display:block;font-family:var(--font-mono);font-size:11px;color:var(--muted)">${esc(acc.adAccountId)} · ${esc(acc.currency)} · ${esc(acc.statusLabel)}</span>
                        </span>
                      </span>
                      <select class="select import-acc-obj" data-idx="${idx}" style="padding:4px 8px;font-size:11.5px">
                        <option value="sales">Vendas</option>
                        <option value="leads">Leads</option>
                      </select>
                    </label>
                  `
                    )
                    .join('')}
                </div>
                <button type="button" class="btn btn-primary btn-sm" id="btnImportDiscovered" style="margin-top:10px">Importar Contas Selecionadas</button>
              `
                : '<p style="margin:6px 0 0;color:var(--muted)">Nenhuma conta de anúncios vinculada a este token.</p>'
            }
          </div>
        `;

        document.getElementById('btnImportDiscovered')?.addEventListener('click', async () => {
          const selected = [];
          box.querySelectorAll('.import-acc-chk:checked').forEach((chk) => {
            const idx = Number(chk.dataset.idx);
            const acc = state.discoveredAccounts[idx];
            const obj = box.querySelector(`.import-acc-obj[data-idx="${idx}"]`)?.value || 'sales';
            if (acc) selected.push({ ...acc, objective: obj });
          });
          if (selected.length === 0) {
            toast('Selecione ao menos uma conta para importar.', 'error');
            return;
          }
          try {
            const imp = await apiFetch('/api/agency/meta/import', {
              method: 'POST',
              body: JSON.stringify({ accounts: selected }),
            });
            toast(`${imp.importedCount} conta(s) importada(s) com sucesso!`, 'success');
            loadInitialData();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      } catch (err) {
        box.innerHTML = `
          <div style="padding:11px 13px;border-radius:10px;background:var(--red-soft);border:1px solid rgba(239,68,68,0.35);font-size:12.5px;color:#fca5a5">
            ✕ ${esc(err.message)}
          </div>
        `;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Testar Conexão & Listar Contas Meta';
      }
    });

    document.getElementById('metaSettingsForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        dataMode: fd.get('dataMode'),
        agencyName: fd.get('agencyName'),
        metaApiVersion: fd.get('metaApiVersion'),
        pollIntervalSec: Number(fd.get('pollIntervalSec')),
        metaAccessToken: fd.get('metaAccessToken'),
      };

      try {
        await apiFetch('/api/agency/settings', {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast('Configurações salvas! Atualizando dashboard...', 'success');
        closeModal();
        loadInitialData();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  // ================= PERIOD SWITCHER =================
  document.querySelectorAll('.period-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextPeriod = btn.dataset.period;
      if (!nextPeriod || nextPeriod === state.period) return;
      state.period = nextPeriod;
      loadInitialData();
    });
  });

  // Boot
  loadInitialData();
})();
