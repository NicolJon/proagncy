'use strict';

/**
 * Realistic live Meta Ads telemetry engine for Demo Mode.
 * Generates coherent period metrics, daily time-series, campaigns, top ads,
 * and emits realistic real-time micro-ticks (impressions, clicks, spend, leads/sales).
 */

const {
  getPeriodMeta,
  computeDerivedMetrics,
  computePacing,
  evaluateClientAlerts,
  computeHealthStatus,
  round,
} = require('./analytics');

const PROFILES = {
  ecommerce_star: {
    dailySpendFactor: 1.02,
    ctrBase: 2.35,
    cpmBase: 26.5,
    convRateBase: 3.1,
    aovBase: 345,
    frequencyBase: 1.85,
    statusCode: 1,
    balanceRemaining: 8420,
    fundingSource: 'Mastercard •••• 8421 (Automático)',
    campaigns: [
      { name: '[ASC] Advantage+ Shopping — Lançamentos Q4', objective: 'OUTCOME_SALES', share: 0.44, mult: 1.18, status: 'ACTIVE' },
      { name: '[TOF] Reels UGC — Sneaker Drop Carbon', objective: 'OUTCOME_SALES', share: 0.28, mult: 0.96, status: 'ACTIVE' },
      { name: '[RMK] Catálogo Dinâmico DPA — Carrinho 7D', objective: 'OUTCOME_SALES', share: 0.19, mult: 1.48, status: 'ACTIVE' },
      { name: '[TEST] Carrossel Lookbook Inverno', objective: 'OUTCOME_SALES', share: 0.09, mult: 0.72, status: 'PAUSED' },
    ],
    ads: [
      { name: 'AD01 · Reels Unboxing Carbon X', format: 'Reels 9:16', share: 0.36, ctrBoost: 1.24, roasBoost: 1.22 },
      { name: 'AD04 · Prova Social + Cupom 10%', format: 'Stories', share: 0.28, ctrBoost: 1.08, roasBoost: 1.15 },
      { name: 'AD09 · Carrossel Comparativo Solado', format: 'Carrossel', share: 0.21, ctrBoost: 0.94, roasBoost: 0.98 },
      { name: 'AD12 · Estático Oferta Relâmpago', format: 'Feed 4:5', share: 0.15, ctrBoost: 0.82, roasBoost: 0.85 },
    ],
  },
  leads_healthy: {
    dailySpendFactor: 0.98,
    ctrBase: 1.95,
    cpmBase: 22.0,
    convRateBase: 11.4,
    aovBase: 0,
    frequencyBase: 2.05,
    statusCode: 1,
    balanceRemaining: 3950,
    fundingSource: 'Visa Corporate •••• 3019',
    campaigns: [
      { name: '[WPP] Avaliação Lentes em Porcelana — Zona Sul', objective: 'OUTCOME_LEADS', share: 0.48, mult: 1.15, status: 'ACTIVE' },
      { name: '[FORM] Implante Carga Imediata — Público Aberto', objective: 'OUTCOME_LEADS', share: 0.34, mult: 1.04, status: 'ACTIVE' },
      { name: '[RMK] Depoimentos Pacientes 30D', objective: 'OUTCOME_LEADS', share: 0.18, mult: 1.32, status: 'ACTIVE' },
    ],
    ads: [
      { name: 'VID02 · Dra. Camila explicando Lentes', format: 'Reels 9:16', share: 0.41, ctrBoost: 1.28, roasBoost: 1.2 },
      { name: 'VID05 · Antes & Depois (Autorizado)', format: 'Feed 4:5', share: 0.33, ctrBoost: 1.05, roasBoost: 1.08 },
      { name: 'IMG03 · Condição Especial Avaliação', format: 'Stories', share: 0.26, ctrBoost: 0.88, roasBoost: 0.92 },
    ],
  },
  ecommerce_attention: {
    dailySpendFactor: 1.21,
    ctrBase: 1.62,
    cpmBase: 31.4,
    convRateBase: 2.15,
    aovBase: 218,
    frequencyBase: 2.75,
    statusCode: 1,
    balanceRemaining: 2150,
    fundingSource: 'Mastercard •••• 5510',
    campaigns: [
      { name: '[ASC] Kit Hipertrofia Whey + Creatina', objective: 'OUTCOME_SALES', share: 0.46, mult: 0.94, status: 'ACTIVE' },
      { name: '[TOF] Influenciadores Fitness — Escala', objective: 'OUTCOME_SALES', share: 0.31, mult: 0.78, status: 'ACTIVE' },
      { name: '[RMK] Recuperação Checkout + Frete Grátis', objective: 'OUTCOME_SALES', share: 0.23, mult: 1.38, status: 'ACTIVE' },
    ],
    ads: [
      { name: 'UGC07 · Rotina Pré-Treino 15s', format: 'Reels 9:16', share: 0.39, ctrBoost: 1.18, roasBoost: 1.16 },
      { name: 'IMG11 · Combo 3 Potes Desconto', format: 'Feed 4:5', share: 0.34, ctrBoost: 0.92, roasBoost: 0.88 },
      { name: 'VID14 · Comparativo Tabela Nutricional', format: 'Stories', share: 0.27, ctrBoost: 0.81, roasBoost: 0.74 },
    ],
  },
  leads_billing_alert: {
    dailySpendFactor: 0.92,
    ctrBase: 1.48,
    cpmBase: 34.8,
    convRateBase: 6.4,
    aovBase: 0,
    frequencyBase: 2.6,
    statusCode: 3, // Pagamento pendente!
    balanceRemaining: 240,
    fundingSource: 'Amex •••• 1004 (Falha na última cobrança)',
    campaigns: [
      { name: '[FORM] Residencial Mirante — 3 Suítes', objective: 'OUTCOME_LEADS', share: 0.52, mult: 0.95, status: 'ACTIVE' },
      { name: '[WPP] Plantão Decorado Fim de Semana', objective: 'OUTCOME_LEADS', share: 0.32, mult: 0.86, status: 'ACTIVE' },
      { name: '[VIDEO] Tour Aéreo Drone Condomínio', objective: 'OUTCOME_AWARENESS', share: 0.16, mult: 0.75, status: 'PAUSED' },
    ],
    ads: [
      { name: 'DRONE01 · Vista Panorâmica 360', format: 'Reels 9:16', share: 0.45, ctrBoost: 1.15, roasBoost: 1.12 },
      { name: 'CAR03 · Plantas 142m² e Lazer', format: 'Carrossel', share: 0.35, ctrBoost: 0.98, roasBoost: 0.95 },
      { name: 'IMG08 · Entrada Facilitada Direto', format: 'Feed 4:5', share: 0.2, ctrBoost: 0.82, roasBoost: 0.79 },
    ],
  },
  ecommerce_high_ticket: {
    dailySpendFactor: 1.01,
    ctrBase: 2.08,
    cpmBase: 28.9,
    convRateBase: 1.55,
    aovBase: 1180,
    frequencyBase: 2.1,
    statusCode: 1,
    balanceRemaining: 6890,
    fundingSource: 'Visa Infinite •••• 7742',
    campaigns: [
      { name: '[DPA] Catálogo Sofás & Poltronas Escandinavas', objective: 'OUTCOME_SALES', share: 0.42, mult: 1.24, status: 'ACTIVE' },
      { name: '[TOF] Reels Decoração Sala Minimalista', objective: 'OUTCOME_SALES', share: 0.35, mult: 1.05, status: 'ACTIVE' },
      { name: '[RMK] Visitantes Produto 14D + Cupom Arquitetos', objective: 'OUTCOME_SALES', share: 0.23, mult: 1.44, status: 'ACTIVE' },
    ],
    ads: [
      { name: 'REEL03 · Transformação Sala em 20s', format: 'Reels 9:16', share: 0.42, ctrBoost: 1.26, roasBoost: 1.25 },
      { name: 'DPA01 · Carrossel Automático Best-Sellers', format: 'Carrossel', share: 0.34, ctrBoost: 1.06, roasBoost: 1.12 },
      { name: 'IMG06 · Detalhe Madeira Maciça', format: 'Feed 4:5', share: 0.24, ctrBoost: 0.9, roasBoost: 0.91 },
    ],
  },
  leads_fatigue: {
    dailySpendFactor: 0.76,
    ctrBase: 1.22,
    cpmBase: 29.2,
    convRateBase: 5.2,
    aovBase: 0,
    frequencyBase: 3.72,
    statusCode: 1,
    balanceRemaining: 4200,
    fundingSource: 'Boleto Pré-pago Meta',
    campaigns: [
      { name: '[FORM] Simulação Economia Conta de Luz > R$600', objective: 'OUTCOME_LEADS', share: 0.56, mult: 0.78, status: 'ACTIVE' },
      { name: '[WPP] Projetos Comerciais & Agro', objective: 'OUTCOME_LEADS', share: 0.29, mult: 0.92, status: 'ACTIVE' },
      { name: '[RMK] Case Redução 92% na Fatura', objective: 'OUTCOME_LEADS', share: 0.15, mult: 1.08, status: 'ACTIVE' },
    ],
    ads: [
      { name: 'VID01 · Fatura R$1.400 → R$98', format: 'Reels 9:16', share: 0.46, ctrBoost: 1.14, roasBoost: 1.1 },
      { name: 'IMG04 · Financiamento 100% Solar', format: 'Feed 4:5', share: 0.32, ctrBoost: 0.89, roasBoost: 0.84 },
      { name: 'CAR02 · Passo a Passo Instalação', format: 'Carrossel', share: 0.22, ctrBoost: 0.78, roasBoost: 0.76 },
    ],
  },
};

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededNoise(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function getIsoDateOffset(daysAgo) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return { iso: `${y}-${m}-${day}`, label: `${day}/${m}` };
}

class LiveSimulator {
  constructor() {
    this.liveDeltas = new Map();
    this.globalEvents = [];
  }

  _getProfile(client) {
    if (client.demoProfile && PROFILES[client.demoProfile]) {
      return PROFILES[client.demoProfile];
    }
    return client.objective === 'leads' ? PROFILES.leads_healthy : PROFILES.ecommerce_star;
  }

  _ensureDelta(clientId) {
    if (!this.liveDeltas.has(clientId)) {
      this.liveDeltas.set(clientId, {
        spend: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        conversions: 0,
        revenue: 0,
        events: [],
      });
    }
    return this.liveDeltas.get(clientId);
  }

  /**
   * Advances real-time counters slightly across demo clients and creates live feed events.
   */
  tick(clients) {
    const newEvents = [];
    const nowIso = new Date().toISOString();

    for (const client of clients) {
      const profile = this._getProfile(client);
      // Paused or billing-error accounts tick much slower
      const throttle = profile.statusCode === 3 ? 0.15 : 1;
      const delta = this._ensureDelta(client.id);

      const expectedDailySpend = (client.monthlyBudget / 30) * profile.dailySpendFactor;
      // 5 seconds is ~1/17280 of a day, accelerated slightly (x18) so user can visibly watch live movement
      const spendStep = (expectedDailySpend / 960) * (0.65 + Math.random() * 0.75) * throttle;
      const imprStep = Math.max(8, Math.round((spendStep / profile.cpmBase) * 1000));
      const reachStep = Math.max(5, Math.round(imprStep * 0.76));
      const clickStep = Math.max(0, Math.round(imprStep * (profile.ctrBase / 100) * (0.7 + Math.random() * 0.6)));

      delta.spend += spendStep;
      delta.impressions += imprStep;
      delta.reach += reachStep;
      delta.clicks += clickStep;

      // Probabilistic conversion event
      const convProb = Math.min(0.45, Math.max(0.06, clickStep * (profile.convRateBase / 100) * 0.65)) * throttle;
      if (Math.random() < convProb) {
        delta.conversions += 1;
        let revenueAdded = 0;
        let msg = '';
        let type = 'lead';

        if (client.objective === 'sales') {
          revenueAdded = round(profile.aovBase * (0.68 + Math.random() * 0.75), 2);
          delta.revenue += revenueAdded;
          type = 'sale';
          msg = `Nova venda atribuída · R$ ${revenueAdded.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
        } else {
          type = 'lead';
          const channels = ['WhatsApp', 'Formulário Meta', 'Landing Page'];
          const channel = channels[Math.floor(Math.random() * channels.length)];
          msg = `Novo lead qualificado via ${channel}`;
        }

        const camp = profile.campaigns.find((c) => c.status === 'ACTIVE') || profile.campaigns[0];
        const eventObj = {
          id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          clientId: client.id,
          clientName: client.name,
          clientSlug: client.slug,
          accentColor: client.accentColor,
          type,
          message: msg,
          campaignName: camp ? camp.name : 'Campanha Principal',
          value: revenueAdded,
          timestamp: nowIso,
        };

        delta.events.unshift(eventObj);
        if (delta.events.length > 20) delta.events.length = 20;
        newEvents.push(eventObj);
      }
    }

    if (newEvents.length > 0) {
      this.globalEvents.unshift(...newEvents);
      if (this.globalEvents.length > 40) this.globalEvents.length = 40;
    }

    return newEvents;
  }

  getGlobalEvents(limit = 16) {
    return this.globalEvents.slice(0, limit);
  }

  buildClientSnapshot(client, period = 'last_7d') {
    const profile = this._getProfile(client);
    const periodMeta = getPeriodMeta(period);
    const baseSeed = hashSeed(client.id + client.slug);
    const delta = this._ensureDelta(client.id);

    const now = new Date();
    const hourProgress = Math.max(0.18, (now.getHours() + now.getMinutes() / 60) / 24);
    const totalDaysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dailyBaseSpend = (client.monthlyBudget / totalDaysInMonth) * profile.dailySpendFactor;

    // Build daily series for requested period
    let daysCount = periodMeta.days;
    let startOffset = daysCount - 1;
    let endOffset = 0;

    if (period === 'yesterday') {
      daysCount = 1;
      startOffset = 1;
      endOffset = 1;
    } else if (period === 'today') {
      daysCount = 1;
      startOffset = 0;
      endOffset = 0;
    }

    const timeSeries = [];
    const totals = { spend: 0, impressions: 0, reach: 0, clicks: 0, conversions: 0, revenue: 0 };

    for (let offset = startOffset; offset >= endOffset; offset--) {
      const { iso, label } = getIsoDateOffset(offset);
      const daySeed = baseSeed + offset * 97 + iso.charCodeAt(iso.length - 1) * 13;
      const variance = 0.84 + seededNoise(daySeed) * 0.34;
      const isToday = offset === 0;
      const dayFraction = isToday ? hourProgress : 1;

      let spend = dailyBaseSpend * variance * dayFraction;
      let cpm = profile.cpmBase * (0.9 + seededNoise(daySeed + 3) * 0.22);
      let impressions = (spend / cpm) * 1000;
      let reach = impressions / (profile.frequencyBase * (0.88 + seededNoise(daySeed + 5) * 0.24));
      let ctr = profile.ctrBase * (0.86 + seededNoise(daySeed + 7) * 0.28);
      let clicks = impressions * (ctr / 100);
      let convRate = profile.convRateBase * (0.82 + seededNoise(daySeed + 11) * 0.36);
      let conversions = Math.max(0, Math.round(clicks * (convRate / 100)));
      let revenue =
        client.objective === 'sales'
          ? conversions * profile.aovBase * (0.88 + seededNoise(daySeed + 17) * 0.26)
          : 0;

      // Add live accumulated delta to "today"
      if (isToday) {
        spend += delta.spend;
        impressions += delta.impressions;
        reach += delta.reach;
        clicks += delta.clicks;
        conversions += delta.conversions;
        revenue += delta.revenue;
      }

      const dayMetrics = computeDerivedMetrics({
        spend,
        impressions,
        reach,
        clicks,
        conversions,
        revenue,
      });

      totals.spend += dayMetrics.spend;
      totals.impressions += dayMetrics.impressions;
      totals.reach += dayMetrics.reach;
      totals.clicks += dayMetrics.clicks;
      totals.conversions += dayMetrics.conversions;
      totals.revenue += dayMetrics.revenue;

      timeSeries.push({
        date: iso,
        label,
        spend: dayMetrics.spend,
        revenue: dayMetrics.revenue,
        conversions: dayMetrics.conversions,
        clicks: dayMetrics.clicks,
        impressions: dayMetrics.impressions,
        roas: dayMetrics.roas,
        cpa: dayMetrics.cpa,
        ctr: dayMetrics.ctr,
      });
    }

    // Deduplicate reach roughly across multi-day window so frequency stays realistic
    const adjustedReach =
      daysCount > 1
        ? Math.round(totals.impressions / Math.max(1.25, profile.frequencyBase * (0.95 + Math.min(daysCount, 30) * 0.012)))
        : totals.reach;

    const metrics = computeDerivedMetrics({
      ...totals,
      reach: adjustedReach,
    });

    // Monthly spend for pacing
    const elapsedDays = Math.max(1, now.getDate());
    const monthlySpend = round(dailyBaseSpend * (elapsedDays - 1 + hourProgress) + delta.spend, 2);
    const pacing = computePacing(monthlySpend, client.monthlyBudget, now);

    // Campaigns breakdown
    const campaigns = profile.campaigns.map((cfg, idx) => {
      const cSeed = baseSeed + idx * 31;
      const cSpend = totals.spend * cfg.share;
      const cImpr = totals.impressions * cfg.share * (0.94 + seededNoise(cSeed) * 0.14);
      const cReach = cImpr / Math.max(1.3, profile.frequencyBase * 0.92);
      const cClicks = totals.clicks * cfg.share * (0.9 + cfg.mult * 0.12);
      const cConvs = Math.max(0, Math.round(totals.conversions * cfg.share * cfg.mult));
      const cRev = client.objective === 'sales' ? totals.revenue * cfg.share * cfg.mult : 0;
      const derived = computeDerivedMetrics({
        spend: cSpend,
        impressions: cImpr,
        reach: cReach,
        clicks: cClicks,
        conversions: cConvs,
        revenue: cRev,
      });
      return {
        id: `${client.id}_cmp_${idx + 1}`,
        name: cfg.name,
        status: cfg.status,
        objective: cfg.objective,
        dailyBudget: round((client.monthlyBudget / 30) * cfg.share, 2),
        ...derived,
      };
    });

    // Top Ads breakdown
    const topAds = profile.ads.map((ad, idx) => {
      const aSpend = totals.spend * ad.share;
      const aImpr = totals.impressions * ad.share;
      const aReach = aImpr / Math.max(1.2, profile.frequencyBase * 0.88);
      const aClicks = totals.clicks * ad.share * ad.ctrBoost;
      const aConvs = Math.max(0, Math.round(totals.conversions * ad.share * ad.roasBoost));
      const aRev = client.objective === 'sales' ? totals.revenue * ad.share * ad.roasBoost : 0;
      const derived = computeDerivedMetrics({
        spend: aSpend,
        impressions: aImpr,
        reach: aReach,
        clicks: aClicks,
        conversions: aConvs,
        revenue: aRev,
      });
      return {
        id: `${client.id}_ad_${idx + 1}`,
        name: ad.name,
        status: 'ACTIVE',
        format: ad.format,
        thumbnailUrl: '',
        headline: ad.name,
        ...derived,
      };
    });

    const activeCampaigns = campaigns.filter((c) => c.status === 'ACTIVE').length;
    const balanceRemaining = Math.max(0, round(profile.balanceRemaining - delta.spend, 2));

    const accountHealth = {
      statusCode: profile.statusCode,
      statusLabel: profile.statusCode === 3 ? 'Pagamento Pendente' : 'Ativa',
      currency: client.currency || 'BRL',
      fundingSource: profile.fundingSource,
      balanceDue: profile.statusCode === 3 ? 1480.5 : 0,
      balanceRemaining,
      spendCap: round(client.monthlyBudget * 1.15, 2),
      activeCampaigns,
      totalCampaigns: campaigns.length,
    };

    const snapshot = {
      source: 'demo',
      period,
      periodLabel: periodMeta.label,
      updatedAt: new Date().toISOString(),
      client,
      metrics,
      pacing,
      accountHealth,
      timeSeries,
      campaigns,
      topAds,
      recentEvents: delta.events.slice(0, 10),
      apiUsage: null,
    };

    snapshot.alerts = evaluateClientAlerts(client, snapshot);
    snapshot.health = computeHealthStatus(snapshot.alerts, accountHealth);
    return snapshot;
  }
}

module.exports = {
  LiveSimulator,
};
