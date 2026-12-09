import { renderRadarChart } from '../charts.js';
import {
  avatarImg,
  bi,
  computeAtpRadarAxes,
  esc,
  formatScoreChips,
  getCountryName,
  getPlayerName,
  getTournamentName,
  loadCore,
  loadH2H,
  loadRecords,
  pct,
} from '../data.js';
import { hydrateStudioMotion, odometerHTML } from '../motion.js';

export async function renderH2H(root, idA = null, idB = null) {
  const [core, records, h2hData] = await Promise.all([loadCore(), loadRecords(), loadH2H()]);
  const players = core.rankings.players || [];
  let pa = String(idA || players[0]?.id || 'zverev-6f768');
  let pb = String(idB || players[2]?.id || players[1]?.id || 'alcaraz-5ab70');
  if (pa === pb && players.length > 1) pb = String(players[1].id);

  const playerOptions = players.map((p) => {
    const nm = getPlayerName(core, p.id, p.name);
    return `<option value="${esc(p.id)}">#${p.rank} ${esc(nm.zh)} (${esc(p.name)})</option>`;
  }).join('');

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('ATP 任意双人交手实验室 (H2H Lab)', 'Any-vs-Any Head-to-Head Lab')}</h1>
        <p class="section-sub">${bi('支持 Top 300 任意两位球员即时对位、五维场地雷达叠加、全场地胜率对比与历史交手时间线', 'Instant matchup comparison across Top 300 ATP players')}</p>
      </div>
    </div>

    <div class="card" style="margin-bottom:18px;">
      <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;">
        <select id="h2hSelectA" class="select-control" style="width:100%;">${playerOptions}</select>
        <button type="button" id="h2hSwapBtn" class="chip-btn">⇄ VS</button>
        <select id="h2hSelectB" class="select-control" style="width:100%;">${playerOptions}</select>
      </div>
    </div>

    <div id="h2hStage"></div>
  `;

  const selA = document.getElementById('h2hSelectA');
  const selB = document.getElementById('h2hSelectB');
  selA.value = pa;
  selB.value = pb;
  const updateRoute = () => { location.hash = `#h2h/${selA.value}/${selB.value}`; };
  selA.addEventListener('change', updateRoute);
  selB.addEventListener('change', updateRoute);
  document.getElementById('h2hSwapBtn').addEventListener('click', () => {
    const t = selA.value; selA.value = selB.value; selB.value = t; updateRoute();
  });

  const pA = core.playerById.get(pa) || core.bios[pa] || { id: pa, name: pa };
  const pB = core.playerById.get(pb) || core.bios[pb] || { id: pb, name: pb };
  const bioA = core.bios[pa] || {};
  const bioB = core.bios[pb] || {};
  const nmA = getPlayerName(core, pa, pA.name);
  const nmB = getPlayerName(core, pb, pB.name);

  const rec = h2hData.h2h[`${pa}|${pb}`] || h2hData.h2h[`${pb}|${pa}`];
  let winsA = 0, winsB = 0, meetings = [];
  if (rec) {
    const aFirst = String(rec.a) === pa;
    winsA = aFirst ? rec.aWins : rec.bWins;
    winsB = aFirst ? rec.bWins : rec.aWins;
    const seen = new Set();
    for (const m of (rec.meetings || []).slice().sort((x, y) => String(y.d || '').localeCompare(String(x.d || '')))) {
      const sig = `${m.d}|${m.t}|${m.sc}`;
      if (!seen.has(sig)) { seen.add(sig); meetings.push(m); }
    }
  }

  const rateOf = (cbs, k) => {
    const o = cbs?.[k] || { w: 0, l: 0 };
    return o.w + o.l > 0 ? (o.w / (o.w + o.l)) * 100 : 0;
  };
  const dualBar = (zh, en, va, vb) => {
    const sum = va + vb || 1;
    return `
      <div class="h2h-bar-row">
        <div class="h2h-bar-labels">
          <span class="val-a">${pct(va)}</span>
          <span class="metric">${bi(zh, en)}</span>
          <span class="val-b">${pct(vb)}</span>
        </div>
        <div class="h2h-bar-track">
          <div class="h2h-bar-a" style="width:${(va / sum) * 100}%"></div>
          <div class="h2h-bar-b" style="width:${(vb / sum) * 100}%"></div>
        </div>
      </div>
    `;
  };

  const axA = computeAtpRadarAxes(bioA, records.seasonRecords[pa], core.titles[pa]);
  const axB = computeAtpRadarAxes(bioB, records.seasonRecords[pb], core.titles[pb]);
  const statA = records.seasonStats?.[pa] || {};
  const statB = records.seasonStats?.[pb] || {};

  document.getElementById('h2hStage').innerHTML = `
    <div class="card studio-glass-card aviation-grid" style="margin-bottom:18px;">
      <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:16px;align-items:center;text-align:center;">
        <a href="#player/${pa}" style="display:flex;flex-direction:column;align-items:center;gap:8px;">
          ${avatarImg(core, pa, pA.name, 'avatar avatar-lg')}
          <div class="bi-stack" style="font-weight:700;font-size:17px;color:var(--optic);">${nmA.html}</div>
          <div class="mono" style="font-size:12px;color:var(--text-dim);">#${pA.rank ?? '—'} · ${getCountryName(core, pA.country, pA.flag)}</div>
        </a>
        <div>
          <div class="mono" style="font-size:11px;letter-spacing:0.12em;color:var(--text-mute);margin-bottom:4px;">CAREER H2H</div>
          <div class="mono" style="font-size:44px;font-weight:700;color:var(--text-hi);line-height:1;">
            <span style="color:var(--optic)">${odometerHTML(winsA)}</span><span style="color:var(--text-mute);margin:0 8px;">:</span><span style="color:#67b8ff">${odometerHTML(winsB)}</span>
          </div>
          <div style="font-size:12px;color:var(--text-dim);margin-top:6px;">${odometerHTML(winsA + winsB)} ${bi('次生涯交手', 'career meetings')}</div>
        </div>
        <a href="#player/${pb}" style="display:flex;flex-direction:column;align-items:center;gap:8px;">
          ${avatarImg(core, pb, pB.name, 'avatar avatar-lg')}
          <div class="bi-stack" style="font-weight:700;font-size:17px;color:#67b8ff;">${nmB.html}</div>
          <div class="mono" style="font-size:12px;color:var(--text-dim);">#${pB.rank ?? '—'} · ${getCountryName(core, pB.country, pB.flag)}</div>
        </a>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:18px;">
      <div class="card studio-glass-card">
        <div class="section-head"><h2 class="section-title" style="font-size:18px;">${bi('双人五维场地叠加雷达', 'Dual 5-Axis Surface Radar')}</h2></div>
        ${renderRadarChart(axA, '#d8f236', axB, '#3b8ee8')}
      </div>
      <div class="card studio-glass-card">
        <div class="section-head"><h2 class="section-title" style="font-size:18px;">${bi('职业生涯全场地胜率对位', 'Career Surface Win % Comparison')}</h2></div>
        ${dualBar('室外硬地', 'Hard Court', rateOf(bioA.careerBySurface, 'Hard'), rateOf(bioB.careerBySurface, 'Hard'))}
        ${dualBar('红土场地', 'Clay Court', rateOf(bioA.careerBySurface, 'Clay'), rateOf(bioB.careerBySurface, 'Clay'))}
        ${dualBar('草地场地', 'Grass Court', rateOf(bioA.careerBySurface, 'Grass'), rateOf(bioB.careerBySurface, 'Grass'))}
        ${dualBar('室内硬地', 'Indoors', rateOf(bioA.careerBySurface, 'Indoors'), rateOf(bioB.careerBySurface, 'Indoors'))}
        ${(statA.firstServePct && statB.firstServePct) ? `
          <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
            ${dualBar('一发得分率', '1st Serve Won %', statA.firstServeWonPct, statB.firstServeWonPct)}
            ${dualBar('保发率', 'Hold %', statA.serviceGamesWonPct, statB.serviceGamesWonPct)}
            ${dualBar('破发率', 'Break %', statA.returnGamesWonPct, statB.returnGamesWonPct)}
          </div>
        ` : ''}
      </div>
    </div>

    <div class="card">
      <div class="section-head"><h2 class="section-title" style="font-size:18px;">${bi('历史交手时间线', 'Meeting Timeline')}</h2></div>
      ${meetings.length ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>${bi('日期', 'Date')}</th><th>${bi('赛事', 'Tournament')}</th><th>${bi('胜者', 'Winner')}</th><th>${bi('比分', 'Score')}</th></tr>
            </thead>
            <tbody>
              ${meetings.map((m) => {
                const wIsA = String(m.w) === pa;
                const wNameHtml = wIsA ? nmA.html : nmB.html;
                const wColor = wIsA ? 'var(--optic)' : '#67b8ff';
                return `
                  <tr>
                    <td class="mono" style="font-size:12px;color:var(--text-dim)">${esc(m.d)}</td>
                    <td>${getTournamentName(core, m.t)}</td>
                    <td><span class="winner-highlight" style="border-left-color:${wColor};">✓ ${wNameHtml}</span></td>
                    <td>${formatScoreChips(m.sc, true)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `<p class="section-sub">${bi('两位球员在职业巡回赛暂无交手记录。', 'No prior tour meetings recorded.')}</p>`}
    </div>
  `;
}
