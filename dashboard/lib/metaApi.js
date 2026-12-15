'use strict';

/**
 * Meta Marketing API (Graph API v21.0+) integration
 * Zero external dependencies — uses Node's built-in fetch().
 */

const {
  getPeriodMeta,
  computeDerivedMetrics,
  computePacing,
  evaluateClientAlerts,
  computeHealthStatus,
  round,
} = require('./analytics');

const ACCOUNT_STATUS_LABELS = {
  1: 'Ativa',
  2: 'Desativada',
  3: 'Pagamento Pendente',
  7: 'Em Revisão de Risco',
  8: 'Em Liquidação',
  9: 'Em Período de Carência',
  100: 'Encerramento Pendente',
  101: 'Encerrada',
  201: 'Qualquer Ativa',
  202: 'Qualquer Encerrada',
};

const PURCHASE_ACTION_TYPES = [
  'omni_purchase',
  'purchase',
  'offsite_conversion.fb_pixel_purchase',
  'onsite_web_purchase',
];

const LEAD_ACTION_TYPES = [
  'lead',
  'onsite_conversion.lead_grouped',
  'offsite_conversion.fb_pixel_lead',
  'onsite_conversion.messaging_conversation_started_7d',
  'complete_registration',
];

function extractActionMetric(list, preferredTypes) {
  if (!Array.isArray(list)) return 0;
  for (const type of preferredTypes) {
    const found = list.find((item) => item.action_type === type);
    if (found && Number(found.value) > 0) {
      return Number(found.value);
    }
  }
  return 0;
}

function parseMetaRow(row, objective) {
  if (!row) {
    return computeDerivedMetrics({});
  }
  const spend = Number(row.spend) || 0;
  const impressions = Number(row.impressions) || 0;
  const reach = Number(row.reach) || 0;
  const clicks = Number(row.inline_link_clicks || row.clicks) || 0;

  let conversions = 0;
  let revenue = 0;

  if (objective === 'sales') {
    conversions = extractActionMetric(row.actions, PURCHASE_ACTION_TYPES);
    revenue = extractActionMetric(row.action_values, PURCHASE_ACTION_TYPES);
    if (!revenue && Array.isArray(row.purchase_roas) && row.purchase_roas.length > 0) {
      const roasVal = Number(row.purchase_roas[0].value) || 0;
      revenue = spend * roasVal;
    }
  } else {
    conversions = extractActionMetric(row.actions, LEAD_ACTION_TYPES);
    revenue = 0;
  }

  return computeDerivedMetrics({
    spend,
    impressions,
    reach,
    clicks,
    conversions,
    revenue,
  });
}

async function graphRequest(endpoint, params, accessToken, apiVersion = 'v21.0') {
  if (!accessToken) {
    throw new Error('Token da Meta Marketing API não configurado.');
  }
  const url = new URL(`https://graph.facebook.com/${apiVersion}/${endpoint.replace(/^\//, '')}`);
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.set(k, String(v));
    }
  }
  url.searchParams.set('access_token', accessToken);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    const usageHeader = res.headers.get('x-ad-account-usage') || res.headers.get('x-business-use-case-usage') || null;

    if (!res.ok || data.error) {
      const msg = data?.error?.message || `HTTP ${res.status} ao consultar Meta Graph API`;
      const code = data?.error?.code;
      const err = new Error(code ? `Meta API (#${code}): ${msg}` : msg);
      err.metaCode = code;
      err.status = res.status;
      throw err;
    }

    return { data, usageHeader };
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Tempo limite excedido ao conectar na Meta Graph API (15s).');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

async function testConnection(accessToken, apiVersion = 'v21.0') {
  const [meRes, accRes] = await Promise.all([
    graphRequest('me', { fields: 'id,name' }, accessToken, apiVersion),
    graphRequest(
      'me/adaccounts',
      {
        fields: 'id,account_id,name,account_status,currency,balance,amount_spent,spend_cap,business_name',
        limit: 50,
      },
      accessToken,
      apiVersion
    ),
  ]);

  const accounts = (accRes.data?.data || []).map((acc) => ({
    adAccountId: acc.id,
    name: acc.name || acc.id,
    businessName: acc.business_name || '',
    currency: acc.currency || 'BRL',
    statusCode: Number(acc.account_status) || 1,
    statusLabel: ACCOUNT_STATUS_LABELS[Number(acc.account_status)] || 'Desconhecido',
    amountSpent: round((Number(acc.amount_spent) || 0) / 100, 2),
    balance: round((Number(acc.balance) || 0) / 100, 2),
    spendCap: round((Number(acc.spend_cap) || 0) / 100, 2),
  }));

  return {
    ok: true,
    user: {
      id: meRes.data?.id || '',
      name: meRes.data?.name || 'System User',
    },
    apiVersion,
    accountsCount: accounts.length,
    accounts,
    testedAt: new Date().toISOString(),
  };
}

async function fetchClientLiveSnapshot(client, period, accessToken, apiVersion = 'v21.0') {
  const periodMeta = getPeriodMeta(period);
  const preset = periodMeta.metaPreset;
  const actId = client.adAccountId;

  const insightFields = 'spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,frequency,actions,action_values,purchase_roas';

  const [accountRes, summaryRes, seriesRes, monthRes, campaignsRes, adsRes] = await Promise.all([
    graphRequest(
      actId,
      { fields: 'id,name,account_status,currency,balance,amount_spent,spend_cap,funding_source_details' },
      accessToken,
      apiVersion
    ),
    graphRequest(
      `${actId}/insights`,
      { date_preset: preset, fields: insightFields, level: 'account' },
      accessToken,
      apiVersion
    ),
    graphRequest(
      `${actId}/insights`,
      { date_preset: preset, time_increment: 1, fields: insightFields, level: 'account', limit: 60 },
      accessToken,
      apiVersion
    ),
    graphRequest(
      `${actId}/insights`,
      { date_preset: 'this_month', fields: 'spend', level: 'account' },
      accessToken,
      apiVersion
    ),
    graphRequest(
      `${actId}/campaigns`,
      {
        fields: `id,name,status,effective_status,objective,daily_budget,lifetime_budget,insights.date_preset(${preset}){${insightFields}}`,
        limit: 40,
      },
      accessToken,
      apiVersion
    ),
    graphRequest(
      `${actId}/ads`,
      {
        fields: `id,name,effective_status,creative{thumbnail_url,title,body},insights.date_preset(${preset}){${insightFields}}`,
        limit: 16,
      },
      accessToken,
      apiVersion
    ),
  ]);

  const acc = accountRes.data || {};
  const statusCode = Number(acc.account_status) || 1;
  const spendCap = (Number(acc.spend_cap) || 0) / 100;
  const amountSpent = (Number(acc.amount_spent) || 0) / 100;
  const balanceRaw = (Number(acc.balance) || 0) / 100;
  const balanceRemaining = spendCap > 0 ? Math.max(0, spendCap - amountSpent) : null;

  const summaryRow = (summaryRes.data?.data || [])[0] || null;
  const metrics = parseMetaRow(summaryRow, client.objective);

  const monthRow = (monthRes.data?.data || [])[0] || null;
  const monthlySpend = Number(monthRow?.spend) || metrics.spend;
  const pacing = computePacing(monthlySpend, client.monthlyBudget);

  const timeSeries = (seriesRes.data?.data || []).map((row) => {
    const m = parseMetaRow(row, client.objective);
    return {
      date: row.date_start,
      label: formatShortDate(row.date_start),
      spend: m.spend,
      revenue: m.revenue,
      conversions: m.conversions,
      clicks: m.clicks,
      impressions: m.impressions,
      roas: m.roas,
      cpa: m.cpa,
      ctr: m.ctr,
    };
  });

  const campaigns = (campaignsRes.data?.data || [])
    .map((camp) => {
      const ins = camp.insights?.data?.[0] || null;
      const m = parseMetaRow(ins, client.objective);
      const dailyBudget = (Number(camp.daily_budget) || 0) / 100;
      const status = camp.effective_status || camp.status || 'PAUSED';
      return {
        id: camp.id,
        name: camp.name,
        status: status === 'ACTIVE' ? 'ACTIVE' : status === 'PAUSED' ? 'PAUSED' : status,
        objective: camp.objective || (client.objective === 'sales' ? 'OUTCOME_SALES' : 'OUTCOME_LEADS'),
        dailyBudget: round(dailyBudget, 2),
        ...m,
      };
    })
    .sort((a, b) => b.spend - a.spend);

  const topAds = (adsRes.data?.data || [])
    .map((ad) => {
      const ins = ad.insights?.data?.[0] || null;
      const m = parseMetaRow(ins, client.objective);
      return {
        id: ad.id,
        name: ad.name,
        status: ad.effective_status || 'ACTIVE',
        format: 'Criativo Meta',
        thumbnailUrl: ad.creative?.thumbnail_url || '',
        headline: ad.creative?.title || ad.name,
        ...m,
      };
    })
    .filter((a) => a.spend > 0 || a.impressions > 0)
    .sort((a, b) => b.spend - a.spend)
    .slice(0, 6);

  const activeCampaigns = campaigns.filter((c) => c.status === 'ACTIVE').length;
  const accountHealth = {
    statusCode,
    statusLabel: ACCOUNT_STATUS_LABELS[statusCode] || 'Desconhecido',
    currency: acc.currency || client.currency || 'BRL',
    fundingSource: acc.funding_source_details?.display_string || 'Cartão / Faturamento Meta',
    balanceDue: round(balanceRaw, 2),
    balanceRemaining: balanceRemaining !== null ? round(balanceRemaining, 2) : null,
    spendCap: round(spendCap, 2),
    activeCampaigns,
    totalCampaigns: campaigns.length,
  };

  const snapshot = {
    source: 'live',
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
    recentEvents: [],
    apiUsage: accountRes.usageHeader || summaryRes.usageHeader || null,
  };

  snapshot.alerts = evaluateClientAlerts(client, snapshot);
  snapshot.health = computeHealthStatus(snapshot.alerts, accountHealth);
  return snapshot;
}

function formatShortDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

module.exports = {
  ACCOUNT_STATUS_LABELS,
  testConnection,
  fetchClientLiveSnapshot,
};
