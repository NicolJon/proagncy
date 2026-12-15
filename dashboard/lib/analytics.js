'use strict';

/**
 * Analytics, pacing, health scoring and automated alerts engine
 */

const PERIOD_META = {
  today: { label: 'Hoje', days: 1, metaPreset: 'today' },
  yesterday: { label: 'Ontem', days: 1, metaPreset: 'yesterday' },
  last_7d: { label: 'Últimos 7 dias', days: 7, metaPreset: 'last_7d' },
  last_14d: { label: 'Últimos 14 dias', days: 14, metaPreset: 'last_14d' },
  last_30d: { label: 'Últimos 30 dias', days: 30, metaPreset: 'last_30d' },
  this_month: { label: 'Este mês', days: new Date().getDate(), metaPreset: 'this_month' },
};

function getPeriodMeta(period) {
  return PERIOD_META[period] || PERIOD_META.last_7d;
}

function round(val, decimals = 2) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
}

function safeDiv(num, den) {
  const a = Number(num) || 0;
  const b = Number(den) || 0;
  return b > 0 ? a / b : 0;
}

function computeDerivedMetrics(raw) {
  const spend = Number(raw.spend) || 0;
  const impressions = Math.round(Number(raw.impressions) || 0);
  const reach = Math.round(Number(raw.reach) || 0);
  const clicks = Math.round(Number(raw.clicks) || 0);
  const conversions = Math.round(Number(raw.conversions) || 0);
  const revenue = Number(raw.revenue) || 0;

  const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const cpc = safeDiv(spend, clicks);
  const cpm = impressions > 0 ? (spend / impressions) * 1000 : 0;
  const cpa = safeDiv(spend, conversions);
  const roas = safeDiv(revenue, spend);
  const frequency = safeDiv(impressions, reach);
  const convRate = clicks > 0 ? (conversions / clicks) * 100 : 0;

  return {
    spend: round(spend, 2),
    impressions,
    reach,
    clicks,
    conversions,
    revenue: round(revenue, 2),
    ctr: round(ctr, 2),
    cpc: round(cpc, 2),
    cpm: round(cpm, 2),
    cpa: round(cpa, 2),
    roas: round(roas, 2),
    frequency: round(frequency, 2),
    convRate: round(convRate, 2),
  };
}

function computePacing(monthlySpend, monthlyBudget, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const elapsedDays = Math.max(1, now.getDate());
  const expectedPct = (elapsedDays / totalDays) * 100;
  const actualPct = monthlyBudget > 0 ? (monthlySpend / monthlyBudget) * 100 : 0;
  const deltaPct = actualPct - expectedPct;
  const projectedMonthSpend = elapsedDays > 0 ? (monthlySpend / elapsedDays) * totalDays : 0;
  const dailyAvg = elapsedDays > 0 ? monthlySpend / elapsedDays : 0;
  const remainingBudget = Math.max(0, monthlyBudget - monthlySpend);
  const remainingDays = Math.max(1, totalDays - elapsedDays + 1);
  const recommendedDaily = remainingBudget / remainingDays;

  let status = 'on_track';
  if (actualPct > expectedPct + 14) status = 'overspending';
  else if (actualPct < expectedPct - 18) status = 'underspending';

  return {
    monthlyBudget: round(monthlyBudget, 2),
    monthlySpend: round(monthlySpend, 2),
    remainingBudget: round(remainingBudget, 2),
    actualPct: round(actualPct, 1),
    expectedPct: round(expectedPct, 1),
    deltaPct: round(deltaPct, 1),
    projectedMonthSpend: round(projectedMonthSpend, 2),
    dailyAvg: round(dailyAvg, 2),
    recommendedDaily: round(recommendedDaily, 2),
    elapsedDays,
    totalDays,
    status,
  };
}

function evaluateClientAlerts(client, snapshot) {
  const alerts = [];
  const { metrics, accountHealth, pacing, campaigns } = snapshot;

  // 1. Account status / billing check
  if (accountHealth.statusCode === 2 || accountHealth.statusCode === 3) {
    alerts.push({
      id: `${client.id}-account-status`,
      clientId: client.id,
      clientName: client.name,
      clientSlug: client.slug,
      severity: 'critical',
      category: 'billing',
      title: accountHealth.statusCode === 3 ? 'Pagamento pendente na conta' : 'Conta de anúncios desativada',
      detail: accountHealth.statusCode === 3
        ? `Conta ${client.adAccountId} com cobrança pendente. Veiculação em risco imediato.`
        : `Conta ${client.adAccountId} está desativada no Meta Ads Manager.`,
      timestamp: snapshot.updatedAt,
    });
  } else if (accountHealth.statusCode === 101 || accountHealth.statusCode === 7) {
    alerts.push({
      id: `${client.id}-account-review`,
      clientId: client.id,
      clientName: client.name,
      clientSlug: client.slug,
      severity: 'warning',
      category: 'account',
      title: 'Conta em revisão ou encerramento',
      detail: `Verifique o status da conta ${client.adAccountId} no Business Manager.`,
      timestamp: snapshot.updatedAt,
    });
  }

  // 2. Low remaining balance / spend cap warning
  if (typeof accountHealth.balanceRemaining === 'number' && accountHealth.balanceRemaining >= 0) {
    const daysLeft = pacing.dailyAvg > 0 ? accountHealth.balanceRemaining / pacing.dailyAvg : 99;
    if (accountHealth.balanceRemaining <= 350 || daysLeft < 2.2) {
      alerts.push({
        id: `${client.id}-low-balance`,
        clientId: client.id,
        clientName: client.name,
        clientSlug: client.slug,
        severity: daysLeft < 1.2 ? 'critical' : 'warning',
        category: 'billing',
        title: 'Saldo / limite disponível baixo',
        detail: `Restam R$ ${round(accountHealth.balanceRemaining, 2).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} (~${round(daysLeft, 1)} dias no ritmo atual).`,
        timestamp: snapshot.updatedAt,
      });
    }
  }

  // 3. Performance vs targets
  if (client.objective === 'sales' && client.targetRoas > 0 && metrics.spend > 50) {
    if (metrics.roas < client.targetRoas * 0.72) {
      alerts.push({
        id: `${client.id}-roas-critical`,
        clientId: client.id,
        clientName: client.name,
        clientSlug: client.slug,
        severity: 'critical',
        category: 'performance',
        title: `ROAS abaixo da meta (${metrics.roas.toFixed(2)}x vs ${client.targetRoas.toFixed(1)}x)`,
        detail: `Retorno atual está ${Math.round((1 - metrics.roas / client.targetRoas) * 100)}% abaixo do alvo definido.`,
        timestamp: snapshot.updatedAt,
      });
    } else if (metrics.roas < client.targetRoas * 0.92) {
      alerts.push({
        id: `${client.id}-roas-warn`,
        clientId: client.id,
        clientName: client.name,
        clientSlug: client.slug,
        severity: 'warning',
        category: 'performance',
        title: `ROAS em atenção (${metrics.roas.toFixed(2)}x vs meta ${client.targetRoas.toFixed(1)}x)`,
        detail: 'Revise criativos com maior gasto e conjuntos com CPA elevado.',
        timestamp: snapshot.updatedAt,
      });
    }
  }

  if (client.targetCpa > 0 && metrics.conversions > 0 && metrics.cpa > client.targetCpa * 1.25) {
    alerts.push({
      id: `${client.id}-cpa-high`,
      clientId: client.id,
      clientName: client.name,
      clientSlug: client.slug,
      severity: metrics.cpa > client.targetCpa * 1.45 ? 'critical' : 'warning',
      category: 'performance',
      title: `${client.objective === 'leads' ? 'CPL' : 'CPA'} acima da meta (R$ ${metrics.cpa.toFixed(2)})`,
      detail: `Meta definida em R$ ${client.targetCpa.toFixed(2)}. Otimize lances ou teste novos ganchos.`,
      timestamp: snapshot.updatedAt,
    });
  }

  // 4. Budget pacing
  if (pacing.status === 'overspending') {
    alerts.push({
      id: `${client.id}-pacing-over`,
      clientId: client.id,
      clientName: client.name,
      clientSlug: client.slug,
      severity: 'warning',
      category: 'budget',
      title: `Ritmo acelerado (${pacing.actualPct}% do orçamento mensal)`,
      detail: `Esperado para hoje: ${pacing.expectedPct}%. Projeção de fechamento em R$ ${pacing.projectedMonthSpend.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
      timestamp: snapshot.updatedAt,
    });
  } else if (pacing.status === 'underspending') {
    alerts.push({
      id: `${client.id}-pacing-under`,
      clientId: client.id,
      clientName: client.name,
      clientSlug: client.slug,
      severity: 'info',
      category: 'budget',
      title: `Sub-entrega de orçamento (${pacing.actualPct}% vs ${pacing.expectedPct}%)`,
      detail: `Espaço para escalar para ~R$ ${pacing.recommendedDaily.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/dia.`,
      timestamp: snapshot.updatedAt,
    });
  }

  // 5. Creative fatigue (high frequency)
  if (metrics.frequency >= 3.4) {
    alerts.push({
      id: `${client.id}-frequency`,
      clientId: client.id,
      clientName: client.name,
      clientSlug: client.slug,
      severity: 'info',
      category: 'creative',
      title: `Frequência elevada (${metrics.frequency.toFixed(2)})`,
      detail: 'Possível fadiga de criativo no público principal. Considere renovar anúncios.',
      timestamp: snapshot.updatedAt,
    });
  }

  // 6. Active campaigns check
  const activeCount = (campaigns || []).filter((c) => c.status === 'ACTIVE').length;
  if (activeCount === 0) {
    alerts.push({
      id: `${client.id}-no-active-campaigns`,
      clientId: client.id,
      clientName: client.name,
      clientSlug: client.slug,
      severity: 'warning',
      category: 'delivery',
      title: 'Nenhuma campanha ativa veiculando',
      detail: 'Todas as campanhas desta conta estão pausadas ou sem entrega.',
      timestamp: snapshot.updatedAt,
    });
  }

  return alerts;
}

function computeHealthStatus(alerts, accountHealth) {
  if (accountHealth.statusCode === 2 || accountHealth.statusCode === 3) return 'critical';
  if (alerts.some((a) => a.severity === 'critical')) return 'critical';
  if (alerts.some((a) => a.severity === 'warning')) return 'warning';
  if (accountHealth.activeCampaigns === 0) return 'paused';
  return 'healthy';
}

function aggregateAgencySummary(clientSnapshots) {
  const totals = {
    spend: 0,
    impressions: 0,
    reach: 0,
    clicks: 0,
    conversions: 0,
    revenue: 0,
    monthlyBudget: 0,
    monthlySpend: 0,
    activeCampaigns: 0,
    totalCampaigns: 0,
    salesSpend: 0,
    salesRevenue: 0,
    leadsCount: 0,
    salesCount: 0,
  };

  let healthyCount = 0;
  let warningCount = 0;
  let criticalCount = 0;
  let pausedCount = 0;
  const allAlerts = [];

  for (const snap of clientSnapshots) {
    const m = snap.metrics;
    totals.spend += m.spend;
    totals.impressions += m.impressions;
    totals.reach += m.reach;
    totals.clicks += m.clicks;
    totals.conversions += m.conversions;
    totals.revenue += m.revenue;
    totals.monthlyBudget += snap.pacing.monthlyBudget;
    totals.monthlySpend += snap.pacing.monthlySpend;
    totals.activeCampaigns += snap.accountHealth.activeCampaigns || 0;
    totals.totalCampaigns += (snap.campaigns || []).length;

    if (snap.client.objective === 'sales') {
      totals.salesSpend += m.spend;
      totals.salesRevenue += m.revenue;
      totals.salesCount += m.conversions;
    } else {
      totals.leadsCount += m.conversions;
    }

    if (snap.health === 'healthy') healthyCount++;
    else if (snap.health === 'warning') warningCount++;
    else if (snap.health === 'critical') criticalCount++;
    else pausedCount++;

    allAlerts.push(...snap.alerts);
  }

  const derived = computeDerivedMetrics(totals);
  const blendedSalesRoas = round(safeDiv(totals.salesRevenue, totals.salesSpend), 2);
  const agencyPacing = computePacing(totals.monthlySpend, totals.monthlyBudget);

  // Sort alerts: critical -> warning -> info
  const order = { critical: 0, warning: 1, info: 2 };
  allAlerts.sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3));

  return {
    metrics: {
      ...derived,
      blendedSalesRoas,
      leadsCount: totals.leadsCount,
      salesCount: totals.salesCount,
    },
    pacing: agencyPacing,
    counts: {
      totalClients: clientSnapshots.length,
      healthy: healthyCount,
      warning: warningCount,
      critical: criticalCount,
      paused: pausedCount,
      activeCampaigns: totals.activeCampaigns,
      totalCampaigns: totals.totalCampaigns,
    },
    alerts: allAlerts,
  };
}

module.exports = {
  PERIOD_META,
  getPeriodMeta,
  round,
  safeDiv,
  computeDerivedMetrics,
  computePacing,
  evaluateClientAlerts,
  computeHealthStatus,
  aggregateAgencySummary,
};
