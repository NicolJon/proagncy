/* Custom crisp SVG interactive charts (zero external dependencies) */
(function (global) {
  'use strict';

  function formatBRL(v) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: v >= 1000 ? 0 : 2,
    }).format(Number(v) || 0);
  }

  function formatInt(v) {
    return new Intl.NumberFormat('pt-BR').format(Math.round(Number(v) || 0));
  }

  function formatCompact(v) {
    const n = Number(v) || 0;
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
    return String(Math.round(n));
  }

  /**
   * Renders a dual-metric interactive SVG chart (bars + smooth line/area)
   */
  function renderPerformanceChart(container, series, options = {}) {
    if (!container) return;
    if (!Array.isArray(series) || series.length === 0) {
      container.innerHTML = '<div class="empty-state">Sem dados suficientes para o período selecionado.</div>';
      return;
    }

    const mode = options.mode || 'spend_revenue'; // 'spend_revenue' | 'spend_conversions' | 'clicks_ctr'
    const width = 760;
    const height = 260;
    const pad = { top: 20, right: 54, bottom: 32, left: 58 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;

    let leftKey = 'spend';
    let rightKey = 'revenue';
    let leftLabel = 'Investimento';
    let rightLabel = 'Receita';
    let leftColor = '#ff5000';
    let rightColor = '#22c55e';
    let leftFmt = formatBRL;
    let rightFmt = formatBRL;

    if (mode === 'spend_conversions') {
      leftKey = 'spend';
      rightKey = 'conversions';
      leftLabel = 'Investimento';
      rightLabel = options.objective === 'leads' ? 'Leads' : 'Conversões';
      leftColor = '#ff5000';
      rightColor = '#38bdf8';
      leftFmt = formatBRL;
      rightFmt = formatInt;
    } else if (mode === 'clicks_ctr') {
      leftKey = 'clicks';
      rightKey = 'ctr';
      leftLabel = 'Cliques';
      rightLabel = 'CTR (%)';
      leftColor = '#a855f7';
      rightColor = '#f59e0b';
      leftFmt = formatInt;
      rightFmt = (v) => `${(Number(v) || 0).toFixed(2)}%`;
    }

    const maxLeft = Math.max(1, ...series.map((d) => Number(d[leftKey]) || 0)) * 1.15;
    const maxRight = Math.max(1, ...series.map((d) => Number(d[rightKey]) || 0)) * 1.18;

    const n = series.length;
    const slotW = innerW / Math.max(1, n);
    const barW = Math.min(34, Math.max(8, slotW * 0.46));

    const xCenter = (i) => pad.left + slotW * i + slotW / 2;
    const yLeft = (val) => pad.top + innerH - ((Number(val) || 0) / maxLeft) * innerH;
    const yRight = (val) => pad.top + innerH - ((Number(val) || 0) / maxRight) * innerH;

    // Horizontal grid lines
    const gridLines = [];
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const ratio = s / steps;
      const y = pad.top + innerH - ratio * innerH;
      const lVal = maxLeft * ratio;
      const rVal = maxRight * ratio;
      gridLines.push(`
        <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.07)" stroke-dasharray="${s === 0 ? '' : '3 4'}" />
        <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="rgba(247,247,245,0.45)" font-size="10.5" font-family="JetBrains Mono, monospace">${leftKey === 'spend' ? 'R$' + formatCompact(lVal) : formatCompact(lVal)}</text>
        <text x="${width - pad.right + 8}" y="${(y + 4).toFixed(1)}" text-anchor="start" fill="rgba(247,247,245,0.45)" font-size="10.5" font-family="JetBrains Mono, monospace">${rightKey === 'revenue' ? 'R$' + formatCompact(rVal) : rightKey === 'ctr' ? rVal.toFixed(1) + '%' : formatCompact(rVal)}</text>
      `);
    }

    // Bars for left metric
    const bars = series
      .map((d, i) => {
        const cx = xCenter(i);
        const y = yLeft(d[leftKey]);
        const h = Math.max(2, pad.top + innerH - y);
        return `<rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="url(#gradLeft)" opacity="0.88" />`;
      })
      .join('');

    // Line + area for right metric
    const linePoints = series.map((d, i) => [xCenter(i), yRight(d[rightKey])]);
    const linePath = linePoints
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      linePoints.length > 1
        ? `${linePath} L ${linePoints[linePoints.length - 1][0].toFixed(1)} ${(pad.top + innerH).toFixed(1)} L ${linePoints[0][0].toFixed(1)} ${(pad.top + innerH).toFixed(1)} Z`
        : '';

    const dots = linePoints
      .map(
        ([x, y], i) =>
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${n > 20 ? 2.5 : 3.8}" fill="${rightColor}" stroke="#0d0d0f" stroke-width="1.8" data-idx="${i}" />`
      )
      .join('');

    // X-axis labels (thin out if many days)
    const labelEvery = n > 16 ? Math.ceil(n / 8) : n > 9 ? 2 : 1;
    const xLabels = series
      .map((d, i) => {
        if (i % labelEvery !== 0 && i !== n - 1) return '';
        return `<text x="${xCenter(i).toFixed(1)}" y="${height - 8}" text-anchor="middle" fill="rgba(247,247,245,0.48)" font-size="10.5" font-family="JetBrains Mono, monospace">${d.label}</text>`;
      })
      .join('');

    // Transparent hover columns
    const hoverZones = series
      .map((d, i) => {
        const x = pad.left + slotW * i;
        return `<rect class="chart-hover-zone" data-idx="${i}" x="${x.toFixed(1)}" y="${pad.top}" width="${slotW.toFixed(1)}" height="${innerH}" fill="transparent" style="cursor:crosshair" />`;
      })
      .join('');

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="gradLeft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${leftColor}" stop-opacity="0.92" />
            <stop offset="100%" stop-color="${leftColor}" stop-opacity="0.22" />
          </linearGradient>
          <linearGradient id="gradRightArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${rightColor}" stop-opacity="0.26" />
            <stop offset="100%" stop-color="${rightColor}" stop-opacity="0" />
          </linearGradient>
        </defs>
        ${gridLines.join('')}
        ${bars}
        ${areaPath ? `<path d="${areaPath}" fill="url(#gradRightArea)" />` : ''}
        ${linePoints.length > 1 ? `<path d="${linePath}" fill="none" stroke="${rightColor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />` : ''}
        ${dots}
        ${xLabels}
        <line id="chartHoverGuide" x1="0" y1="${pad.top}" x2="0" y2="${pad.top + innerH}" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3" visibility="hidden" />
        ${hoverZones}
      </svg>
      <div class="chart-tooltip" id="chartTooltip"></div>
      <div class="chart-legend">
        <span class="legend-item"><span class="legend-swatch" style="background:${leftColor}"></span>${leftLabel}</span>
        <span class="legend-item"><span class="legend-swatch" style="background:${rightColor}"></span>${rightLabel}</span>
      </div>
    `;

    const tooltip = container.querySelector('#chartTooltip');
    const guide = container.querySelector('#chartHoverGuide');
    const svg = container.querySelector('svg');

    container.querySelectorAll('.chart-hover-zone').forEach((zone) => {
      zone.addEventListener('mouseenter', () => {
        const idx = Number(zone.dataset.idx);
        const point = series[idx];
        if (!point) return;

        const cx = xCenter(idx);
        guide.setAttribute('x1', cx.toFixed(1));
        guide.setAttribute('x2', cx.toFixed(1));
        guide.setAttribute('visibility', 'visible');

        const pctX = (cx / width) * 100;
        const clampedPct = Math.max(15, Math.min(85, pctX));
        tooltip.style.left = `${clampedPct}%`;
        tooltip.style.top = `${Math.max(22, (Math.min(yLeft(point[leftKey]), yRight(point[rightKey])) / height) * 100)}%`;

        tooltip.innerHTML = `
          <div class="chart-tooltip-date">${point.label} (${point.date})</div>
          <div class="chart-tooltip-row"><span style="color:${leftColor}">${leftLabel}</span><strong>${leftFmt(point[leftKey])}</strong></div>
          <div class="chart-tooltip-row"><span style="color:${rightColor}">${rightLabel}</span><strong>${rightFmt(point[rightKey])}</strong></div>
          ${point.roas > 0 ? `<div class="chart-tooltip-row"><span style="color:var(--muted)">ROAS</span><strong>${point.roas.toFixed(2)}x</strong></div>` : ''}
          ${point.cpa > 0 ? `<div class="chart-tooltip-row"><span style="color:var(--muted)">CPA/CPL</span><strong>${formatBRL(point.cpa)}</strong></div>` : ''}
        `;
        tooltip.classList.add('visible');
      });
    });

    svg.addEventListener('mouseleave', () => {
      tooltip.classList.remove('visible');
      guide.setAttribute('visibility', 'hidden');
    });
  }

  /**
   * Compact inline SVG sparkline for client cards
   */
  function buildSparklineSvg(series, color = '#ff5000', metric = 'spend') {
    if (!Array.isArray(series) || series.length < 2) {
      return '<svg class="sparkline-svg" viewBox="0 0 120 34"></svg>';
    }
    const vals = series.map((d) => Number(d[metric]) || 0);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const range = Math.max(0.01, max - min);
    const w = 120;
    const h = 34;
    const pad = 4;
    const pts = vals.map((v, i) => {
      const x = pad + (i / (vals.length - 1)) * (w - pad * 2);
      const y = h - pad - ((v - min) / range) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const lastPt = pts[pts.length - 1].split(',');
    return `
      <svg class="sparkline-svg" viewBox="0 0 ${w} ${h}">
        <polyline fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts.join(' ')}" />
        <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="3" fill="${color}" />
      </svg>
    `;
  }

  global.AdsCharts = {
    renderPerformanceChart,
    buildSparklineSvg,
  };
})(window);
