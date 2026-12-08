/**
 * Custom Zero-Dependency SVG Charting Library for ATP Data Center
 */

const PALETTE = ['#d8f236', '#3b8ee8', '#e5b84b', '#28b473', '#df6430'];

/**
 * Multi-player Multi-Season Win % Trajectory SVG Chart
 * series: [{ id, name, currentRank?, currentPoints?, points: [[yearLabel, winPct, matches], ...] }]
 */
export function renderSeasonWinChart(container, seriesList) {
  if (!container) return;
  const valid = seriesList.filter((s) => s.points && s.points.length > 1);
  if (!valid.length) {
    container.innerHTML = `<div class="section-sub" style="padding:32px;text-align:center;">暂无足够的多赛季胜率数据 · Not enough multi-season records</div>`;
    return;
  }

  const W = 860;
  const H = 290;
  const pad = { top: 20, right: 28, bottom: 34, left: 48 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const allYears = [...new Set(valid.flatMap((s) => s.points.map((p) => Number(p[0]))))].sort((a, b) => a - b);
  const minY = Math.min(...allYears);
  const maxY = Math.max(...allYears);
  const spanY = Math.max(1, maxY - minY);

  const xOf = (yr) => pad.left + ((yr - minY) / spanY) * innerW;
  const yOf = (pct) => pad.top + innerH - (Math.max(0, Math.min(100, pct)) / 100) * innerH;

  const gridSvg = [20, 40, 60, 80, 100].map((v) => {
    const y = yOf(v);
    return `
      <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="rgba(255,255,255,0.07)" stroke-dasharray="3 4" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="#617896" font-family="JetBrains Mono, monospace" font-size="11">${v}%</text>
    `;
  }).join('');

  const xTicksSvg = allYears.map((yr) => {
    const x = xOf(yr);
    return `
      <line x1="${x}" y1="${pad.top}" x2="${x}" y2="${H - pad.bottom}" stroke="rgba(255,255,255,0.05)" />
      <text x="${x}" y="${H - 10}" text-anchor="middle" fill="#617896" font-family="JetBrains Mono, monospace" font-size="11">${yr}</text>
    `;
  }).join('');

  const linesSvg = valid.map((s, idx) => {
    const color = PALETTE[idx % PALETTE.length];
    const pts = s.points.map((p) => `${xOf(Number(p[0])).toFixed(1)},${yOf(Number(p[1])).toFixed(1)}`).join(' ');
    const last = s.points[s.points.length - 1];
    const lx = xOf(Number(last[0]));
    const ly = yOf(Number(last[1]));
    return `
      <polyline class="chart-line-anim" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />
      <circle class="chart-dot-anim" cx="${lx}" cy="${ly}" r="4.5" fill="${color}" stroke="#060d17" stroke-width="1.5" />
    `;
  }).join('');

  const isEn = (document.documentElement.getAttribute('data-lang') || 'both') === 'en';
  const legendHtml = valid.map((s, idx) => {
    const color = PALETTE[idx % PALETTE.length];
    const last = s.points[s.points.length - 1];
    const dispName = isEn ? (s.enName || s.name) : s.name;
    return `
      <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;margin-right:14px;">
        <span style="width:10px;height:10px;border-radius:50%;background:${color};"></span>
        <strong style="color:var(--text-hi)">${dispName}</strong>
        <span class="mono" style="color:var(--text-dim)">#${s.currentRank ?? '—'} · ${last[1].toFixed(1)}% (${last[0]})</span>
      </span>
    `;
  }).join('');

  container.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">${legendHtml}</div>
    <div class="chart-box">
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        ${gridSvg}
        ${xTicksSvg}
        ${linesSvg}
        <line class="crosshair-line" x1="0" y1="${pad.top}" x2="0" y2="${H - pad.bottom}" stroke="rgba(216,242,54,0.45)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden" />
        <rect class="hover-capture" x="${pad.left}" y="${pad.top}" width="${innerW}" height="${innerH}" fill="transparent" style="cursor:crosshair" />
      </svg>
      <div class="chart-tooltip" hidden></div>
    </div>
  `;

  const svg = container.querySelector('svg');
  svg.querySelectorAll('.chart-line-anim').forEach((poly, i) => {
    const len = typeof poly.getTotalLength === 'function' ? Math.ceil(poly.getTotalLength()) : 2000;
    poly.style.strokeDasharray = `${len}`;
    poly.style.strokeDashoffset = `${len}`;
    poly.style.animationDelay = `${i * 0.12}s`;
  });

  const rect = svg.querySelector('.hover-capture');
  const line = svg.querySelector('.crosshair-line');
  const tip = container.querySelector('.chart-tooltip');

  rect.addEventListener('mousemove', (e) => {
    const box = svg.getBoundingClientRect();
    const relX = ((e.clientX - box.left) / box.width) * W;
    const clampedX = Math.max(pad.left, Math.min(W - pad.right, relX));
    const targetYr = Math.round(minY + ((clampedX - pad.left) / innerW) * spanY);
    const snapX = xOf(targetYr);

    line.setAttribute('x1', snapX);
    line.setAttribute('x2', snapX);
    line.setAttribute('visibility', 'visible');

    const rows = valid.map((s, idx) => {
      const color = PALETTE[idx % PALETTE.length];
      const match = s.points.find((p) => Number(p[0]) === targetYr);
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:3px;">
        <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:7px;height:7px;border-radius:50%;background:${color}"></span>${s.name}</span>
        <span class="mono" style="color:var(--text-hi)">${match ? `${match[1].toFixed(1)}% (${match[2]})` : '—'}</span>
      </div>`;
    }).join('');

    tip.innerHTML = `<div class="mono" style="color:var(--optic);font-size:11px;margin-bottom:4px;">${targetYr} 赛季</div>${rows}`;
    tip.hidden = false;
    const pxX = e.clientX - box.left;
    tip.style.left = Math.max(8, pxX > box.width * 0.65 ? pxX - tip.offsetWidth - 14 : pxX + 14) + 'px';
    tip.style.top = '12px';
  });

  rect.addEventListener('mouseleave', () => {
    line.setAttribute('visibility', 'hidden');
    tip.hidden = true;
  });
}

/**
 * 5-Axis SVG Style Radar Chart
 */
export function renderRadarChart(axes, color = '#d8f236', compareAxes = null, compareColor = '#3b8ee8') {
  const W = 380;
  const H = 300;
  const cx = W / 2;
  const cy = H / 2;
  const r = 84;
  const n = axes.length;

  const pt = (i, pct) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const dist = (pct / 100) * r;
    return [cx + dist * Math.cos(ang), cy + dist * Math.sin(ang)];
  };

  const rings = [25, 50, 75, 100].map((lvl) => {
    const coords = axes.map((_, i) => pt(i, lvl).map((v) => v.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${coords}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1" />`;
  }).join('');

  const spokes = axes.map((_, i) => {
    const [x, y] = pt(i, 100);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.08)" />`;
  }).join('');

  const poly = (arr, stroke, fillAlpha) => {
    const coords = arr.map((a, i) => pt(i, a.val).map((v) => v.toFixed(1)).join(',')).join(' ');
    const dots = arr.map((a, i) => {
      const [x, y] = pt(i, a.val);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="${stroke}" />`;
    }).join('');
    return `<polygon points="${coords}" fill="${stroke}" fill-opacity="${fillAlpha}" stroke="${stroke}" stroke-width="2" />${dots}`;
  };

  const isEnRadar = (document.documentElement.getAttribute('data-lang') || 'both') === 'en';
  const labels = axes.map((a, i) => {
    const [x, y] = pt(i, 122);
    const anchor = Math.abs(x - cx) < 16 ? 'middle' : x > cx ? 'start' : 'end';
    return `
      <text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" fill="#d7e3f2" font-size="11.5" font-weight="600">
        ${isEnRadar ? a.en : a.zh}
        <tspan x="${x.toFixed(1)}" dy="14" fill="#92a7c2" font-family="JetBrains Mono, monospace" font-size="10">${a.val}</tspan>
      </text>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:380px;margin:0 auto;display:block;overflow:visible;">
      ${rings}
      ${spokes}
      ${poly(axes, color, 0.22)}
      ${compareAxes ? poly(compareAxes, compareColor, 0.16) : ''}
      ${labels}
    </svg>
  `;
}

/**
 * Multi-player Weekly Ranking & Points Trajectory SVG Chart (from TML 2023-2026)
 */
export function renderRankingChart(container, seriesList, mode = 'rank') {
  if (!container) return;
  const valid = seriesList.filter((s) => s.points && s.points.length > 1);
  if (!valid.length) {
    container.innerHTML = `<div class="section-sub" style="padding:32px;text-align:center;">暂无足够的排名历史数据 · Not enough ranking history</div>`;
    return;
  }

  const W = 860;
  const H = 310;
  const pad = { top: 20, right: 24, bottom: 34, left: 48 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const allDates = valid.flatMap((s) => s.points.map((p) => new Date(p[0]).getTime()));
  const minT = Math.min(...allDates);
  const maxT = Math.max(...allDates);
  const spanT = Math.max(1, maxT - minT);

  let minY, maxY;
  if (mode === 'rank') {
    const allRanks = valid.flatMap((s) => s.points.map((p) => Number(p[1])));
    minY = 1;
    maxY = Math.min(300, Math.max(20, Math.max(...allRanks)));
  } else {
    const allPts = valid.flatMap((s) => s.points.map((p) => Number(p[2] || 0)));
    minY = 0;
    maxY = Math.max(1000, Math.ceil(Math.max(...allPts) / 1000) * 1000);
  }

  const xOf = (t) => pad.left + ((t - minT) / spanT) * innerW;
  const yOf = (val) => {
    const ratio = (val - minY) / Math.max(1, maxY - minY);
    return mode === 'rank' ? pad.top + ratio * innerH : pad.top + innerH - ratio * innerH;
  };

  const yTicks = mode === 'rank'
    ? [1, 10, 25, 50, 100, 150, 200, 300].filter((r) => r <= maxY + 5)
    : [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(minY + r * (maxY - minY)));

  const gridSvg = yTicks.map((v) => {
    const y = yOf(v);
    const label = mode === 'rank' ? `#${v}` : (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v);
    return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="rgba(255,255,255,0.07)" stroke-dasharray="3 4" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="#617896" font-family="JetBrains Mono, monospace" font-size="11">${label}</text>`;
  }).join('');

  const minYear = new Date(minT).getFullYear();
  const maxYear = new Date(maxT).getFullYear();
  let xTicksSvg = '';
  for (let yr = minYear; yr <= maxYear; yr++) {
    const t = new Date(`${yr}-01-01`).getTime();
    if (t >= minT && t <= maxT) {
      const x = xOf(t);
      xTicksSvg += `<line x1="${x}" y1="${pad.top}" x2="${x}" y2="${H - pad.bottom}" stroke="rgba(255,255,255,0.05)" />
        <text x="${x}" y="${H - 10}" text-anchor="middle" fill="#617896" font-family="JetBrains Mono, monospace" font-size="11">${yr}</text>`;
    }
  }

  const linesSvg = valid.map((s, idx) => {
    const color = PALETTE[idx % PALETTE.length];
    const pts = s.points.map((p) => `${xOf(new Date(p[0]).getTime()).toFixed(1)},${yOf(mode === 'rank' ? Number(p[1]) : Number(p[2] || 0)).toFixed(1)}`).join(' ');
    const last = s.points[s.points.length - 1];
    const lx = xOf(new Date(last[0]).getTime());
    const ly = yOf(mode === 'rank' ? Number(last[1]) : Number(last[2] || 0));
    return `<polyline class="chart-line-anim" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />
      <circle class="chart-dot-anim" cx="${lx}" cy="${ly}" r="4.5" fill="${color}" stroke="#060d17" stroke-width="1.5" />`;
  }).join('');

  const isEnRk = (document.documentElement.getAttribute('data-lang') || 'both') === 'en';
  const legendHtml = valid.map((s, idx) => {
    const color = PALETTE[idx % PALETTE.length];
    const last = s.points[s.points.length - 1];
    const rk = s.currentRank ?? last[1];
    const ptStr = s.currentPoints !== undefined ? `${Number(s.currentPoints).toLocaleString()} pts` : '';
    const dispName = isEnRk ? (s.enName || s.name) : s.name;
    return `<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;margin-right:14px;">
      <span style="width:10px;height:10px;border-radius:50%;background:${color};"></span>
      <strong style="color:var(--text-hi)">${dispName}</strong>
      <span class="mono" style="color:var(--text-dim)">#${rk}${ptStr ? ' · ' + ptStr : ''}</span>
    </span>`;
  }).join('');

  container.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">${legendHtml}</div>
    <div class="chart-box">
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        ${gridSvg}${xTicksSvg}${linesSvg}
        <line class="crosshair-line" x1="0" y1="${pad.top}" x2="0" y2="${H - pad.bottom}" stroke="rgba(216,242,54,0.45)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden" />
        <rect class="hover-capture" x="${pad.left}" y="${pad.top}" width="${innerW}" height="${innerH}" fill="transparent" style="cursor:crosshair" />
      </svg>
      <div class="chart-tooltip" hidden></div>
    </div>
  `;

  const svg = container.querySelector('svg');
  svg.querySelectorAll('.chart-line-anim').forEach((poly, i) => {
    const len = typeof poly.getTotalLength === 'function' ? Math.ceil(poly.getTotalLength()) : 2000;
    poly.style.strokeDasharray = `${len}`;
    poly.style.strokeDashoffset = `${len}`;
    poly.style.animationDelay = `${i * 0.12}s`;
  });

  const rect = svg.querySelector('.hover-capture');
  const line = svg.querySelector('.crosshair-line');
  const tip = container.querySelector('.chart-tooltip');
  rect.addEventListener('mousemove', (e) => {
    const box = svg.getBoundingClientRect();
    const relX = ((e.clientX - box.left) / box.width) * W;
    const clampedX = Math.max(pad.left, Math.min(W - pad.right, relX));
    const targetT = minT + ((clampedX - pad.left) / innerW) * spanT;
    line.setAttribute('x1', clampedX); line.setAttribute('x2', clampedX); line.setAttribute('visibility', 'visible');

    const rows = valid.map((s, idx) => {
      const color = PALETTE[idx % PALETTE.length];
      let best = s.points[0], bestDiff = Infinity;
      for (const p of s.points) {
        const diff = Math.abs(new Date(p[0]).getTime() - targetT);
        if (diff < bestDiff) { bestDiff = diff; best = p; }
      }
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:3px;">
        <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:7px;height:7px;border-radius:50%;background:${color}"></span>${s.name}</span>
        <span class="mono" style="color:var(--text-hi)">#${best[1]} (${Number(best[2] || 0).toLocaleString()})</span>
      </div>`;
    }).join('');

    tip.innerHTML = `<div class="mono" style="color:var(--optic);font-size:11px;margin-bottom:4px;">${new Date(targetT).toISOString().slice(0, 10)}</div>${rows}`;
    tip.hidden = false;
    const pxX = e.clientX - box.left;
    tip.style.left = Math.max(8, pxX > box.width * 0.65 ? pxX - tip.offsetWidth - 14 : pxX + 14) + 'px';
    tip.style.top = '12px';
  });
  rect.addEventListener('mouseleave', () => { line.setAttribute('visibility', 'hidden'); tip.hidden = true; });
}
