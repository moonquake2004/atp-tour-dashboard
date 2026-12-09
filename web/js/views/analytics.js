import {
  avatarImg,
  bi,
  computeAtpFormLeaderboard,
  esc,
  getAtpDeepLeaderboards,
  getAtpServeLeaders,
  getCountryName,
  getPlayerName,
  loadCore,
  loadDaily,
  loadRecords,
  num,
} from '../data.js';
import { hydrateStudioMotion, updateChipSpringPills } from '../motion.js';

const BOARD_ZH = {
  seasonWins: '赛季胜场榜',
  seasonWinPct: '赛季胜率榜',
  careerTitles: '生涯冠军榜',
  seasonTitles: '本季冠军榜',
  surfaceHard: '硬地胜率榜',
  surfaceClay: '红土胜率榜',
  surfaceGrass: '草地胜率榜',
  surfaceIndoors: '室内硬地胜率榜',
  climbers: '排名飙升榜',
};

export async function renderAnalytics(root) {
  const [core, records] = await Promise.all([loadCore(), loadRecords()]);
  const { leaderboards } = core;

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('ATP 巡回赛深度榜单与名宿殿堂', 'ATP Analytics, Form & Legends')}</h1>
        <p class="section-sub">${bi('包含各场地胜率王、近期状态与连胜榜、现役生涯荣耀榜以及 ATP 18 位传奇名宿殿堂', 'Surface specialists, opponent-weighted Form Index, career leaders, and 18 ATP Legends')}</p>
      </div>
    </div>

    <div class="chip-group" style="margin-bottom:18px;" id="analyticsTabs">
      <button type="button" class="chip-btn active" data-atab="season">${bi('🔥 赛季与全场地榜单 (9项)', 'Season & Surface Leaders')}</button>
      <button type="button" class="chip-btn" data-atab="deep">${bi('💎 特色高阶榜 (抢七 / 决胜盘 / 逆转 / 送蛋)', 'Deep Telemetry (TB / Comeback)')}</button>
      <button type="button" class="chip-btn" data-atab="form">${bi('⚡ 近期状态与连胜榜', 'Form Index & Streaks')}</button>
      <button type="button" class="chip-btn" data-atab="legends">${bi('🏛️ ATP 传奇名宿殿堂 (18位)', 'Legends Vault (18)')}</button>
      <button type="button" class="chip-btn" data-atab="career">${bi('🏆 现役生涯成就榜', 'Career Leaders')}</button>
    </div>

    <div id="analyticsBody"></div>
  `;

  const body = document.getElementById('analyticsBody');

  async function showTab(tab) {
    if (tab === 'season') {
      const boards = leaderboards.boards || [];
      body.innerHTML = `<div class="grid-3">${boards.map((b) => `
        <div class="card studio-glass-card">
          <div class="section-head" style="margin-bottom:10px;">
            <h3 style="font-size:15.5px;color:var(--text-hi);">${bi(BOARD_ZH[b.key] || b.label, b.label)}</h3>
            <span class="mono" style="font-size:11px;color:var(--text-mute)">${esc(b.unit || '')}</span>
          </div>
          ${(b.rows || []).slice(0, 10).map((r, i) => {
            const nm = getPlayerName(core, r.id, r.name);
            const valStr = b.unit === '%' ? `${Number(r.value).toFixed(1)}%` : num(r.value);
            return `
              <a href="#player/${r.id}" class="result-row" style="padding:7px 0;">
                <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span class="mono" style="width:20px;color:${i < 3 ? 'var(--gold)' : 'var(--text-mute)'};font-weight:700;">${i + 1}</span>
                  ${avatarImg(core, r.id, r.name)}
                  <span class="bi-stack" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;">${nm.html}</span>
                </span>
                <span class="mono" style="font-size:13px;color:var(--optic);font-weight:600;">${valStr}</span>
              </a>
            `;
          }).join('')}
        </div>
      `).join('')}</div>`;
      return;
    }

    if (tab === 'deep') {
      body.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div><p>Mining Tiebreaks, Deciders, Comebacks, Bagels & Serve Dominance…</p></div>`;
      const [deep, serve] = await Promise.all([getAtpDeepLeaderboards(), getAtpServeLeaders()]);
      const combined = { ...deep, ...serve };
      const specs = [
        ['dominance', '⚖️ 保破差统治力 (Hold+Break-100)', 'Hold + Break Dominance', 'var(--optic)'],
        ['aceDf', '🎯 Ace / 双误控制比', 'Ace-to-Double-Fault Ratio', 'var(--hard)'],
        ['aces', '🚀 巡回赛 Ace 总数榜', 'Total Aces (2025-2026)', 'var(--gold)'],
        ['tiebreak', '🎯 抢七之王榜 (Tiebreak %)', 'Tiebreak Win % (min 10)', 'var(--emerald)'],
        ['decider', '🔥 决胜盘战神 (Decider %)', 'Deciding Set Win % (min 8)', 'var(--clay)'],
        ['comeback', '⚡ 逆转之王榜 (丢首盘翻盘)', 'Set-1 Deficit Comeback %', 'var(--clay)'],
        ['bagels', '🧹 送蛋狂魔榜 (6-0 盘数)', '6-0 Bagel Sets Won', 'var(--gold)'],
        ['top10', '🦁 Top 10 杀手榜', 'vs Top 10 Win % (min 4)', 'var(--grass)'],
        ['vsLefty', '🐉 左撇子克星榜', 'Win % vs Left-Handed', 'var(--indoor)'],
      ];
      body.innerHTML = `<div class="grid-3">${specs.map(([key, zh, en, color]) => `
        <div class="card studio-glass-card" style="border-top:2.5px solid ${color};">
          <div class="section-head" style="margin-bottom:10px;"><h3 style="font-size:15.5px;color:var(--text-hi);">${bi(zh, en)}</h3></div>
          ${(combined[key] || []).slice(0, 10).map((r, i) => {
            const nm = getPlayerName(core, r.id, r.name);
            return `
              <a href="#player/${r.id}" class="result-row" style="padding:7px 0;">
                <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span class="mono" style="width:20px;color:${i < 3 ? color : 'var(--text-mute)'};font-weight:700;">${i + 1}</span>
                  ${avatarImg(core, r.id, r.name)}
                  <span class="bi-stack" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;">${nm.html}</span>
                </span>
                <span class="mono" style="font-size:12.5px;color:var(--text-hi);white-space:nowrap;">${key === 'bagels' ? `${r.val} ${bi('颗蛋', 'bagels')}` : esc(r.label)}</span>
              </a>
            `;
          }).join('')}
        </div>
      `).join('')}</div>`;
      return;
    }

    if (tab === 'form') {
      body.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div><p>Computing ATP Opponent-Weighted Form Index…</p></div>`;
      const daily = await loadDaily();
      const formRows = computeAtpFormLeaderboard(core, daily);
      body.innerHTML = `
        <div class="card">
          <div class="section-head">
            <h3 style="font-size:16px;color:var(--text-hi);">${bi('Top 120 近期状态指数与连胜榜 (2026 近10场对手排名加权)', 'Form Index & Active Win Streaks')}</h3>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>${bi('球员', 'Player')}</th><th>${bi('状态指数', 'Form Index')}</th><th>${bi('近10场', 'Last 10')}</th><th>${bi('连胜/连败', 'Streak')}</th></tr></thead>
              <tbody>
                ${formRows.slice(0, 25).map((r, i) => {
                  const nm = getPlayerName(core, r.id, r.name);
                  const sb = r.streak >= 3 ? `<span class="pill pill-optic">🔥 ${r.streak} 连胜</span>` : r.streak > 0 ? `<span class="pill pill-hard">${r.streak}W</span>` : `<span class="pill pill-neutral">${Math.abs(r.streak)}L</span>`;
                  return `
                    <tr>
                      <td class="mono" style="font-weight:700;color:${i < 5 ? 'var(--optic)' : 'var(--text-dim)'}">${i + 1}</td>
                      <td><a href="#player/${r.id}" class="player-link">${avatarImg(core, r.id, r.name)}<span class="bi-stack">${nm.html} <span class="mono" style="font-size:11px;color:var(--text-mute)">#${r.rank}</span></span></a></td>
                      <td class="mono" style="font-size:15px;font-weight:700;color:var(--optic)">${r.formScore}</td>
                      <td><div style="display:flex;gap:3px;">${r.last10.map((x) => `<span style="width:14px;height:14px;border-radius:3px;display:inline-grid;place-items:center;font-size:9px;font-weight:700;background:${x === 'W' ? 'var(--hard-dim)' : 'rgba(255,255,255,0.06)'};color:${x === 'W' ? '#7bb9ff' : 'var(--text-mute)'}">${x}</span>`).join('')}</div></td>
                      <td>${sb}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    if (tab === 'legends') {
      const legs = Object.values(records.legends || {}).sort((a, b) => (b.career?.w || 0) - (a.career?.w || 0));
      body.innerHTML = `<div class="grid-3">${legs.map((lg) => {
        const nm = getPlayerName(core, lg.id, lg.name);
        const w = lg.career?.w || 0;
        const l = lg.career?.l || 0;
        const pctStr = w + l > 0 ? ((w / (w + l)) * 100).toFixed(1) + '%' : '—';
        const titlesCount = lg.titleCount ?? (lg.titles || []).reduce((s, x) => s + Number(x.main || 0), 0);
        return `
          <a href="#player/${lg.id}" class="card card-tight studio-glass-card" style="border-top:2.5px solid var(--gold);">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
              ${avatarImg(core, lg.id, lg.name, 'avatar', lg.photo || '')}
              <div>
                <div class="bi-stack" style="font-weight:700;font-size:15.5px;color:var(--text-hi);">${nm.html}</div>
                <div class="mono" style="font-size:11.5px;color:var(--gold);">${getCountryName(core, lg.country)} · ${bi('最高', 'High')} #${lg.highRank ?? 1}</div>
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-dim);border-top:1px solid var(--border);padding-top:8px;">
              <span>${bi('生涯战绩', 'Career')}: <strong class="mono" style="color:var(--text-hi)">${w}-${l} (${pctStr})</strong></span>
              <span class="mono" style="color:var(--gold)">${titlesCount} ${bi('冠', 'titles')}</span>
            </div>
          </a>
        `;
      }).join('')}</div>`;
      return;
    }

    if (tab === 'career') {
      const c = leaderboards.career || {};
      const cols = [
        ['titles', '生涯单打冠军榜', 'Career Titles', (r) => `${num(r.value)} ${bi('冠', 'titles')}`],
        ['careerWins', '生涯单打胜场榜', 'Career Wins', (r) => `${num(r.value)} ${bi('胜', 'wins')}`],
        ['careerPct', '生涯单打胜率榜', 'Career Win %', (r) => `${Number(r.value || 0).toFixed(1)}% (${r.w}-${r.l})`],
      ];
      body.innerHTML = `<div class="grid-3">${cols.map(([k, zh, en, fmt]) => `
        <div class="card studio-glass-card">
          <div class="section-head" style="margin-bottom:10px;"><h3 style="font-size:16px;color:var(--text-hi);">${bi(zh, en)}</h3></div>
          ${(c[k] || []).slice(0, 15).map((r, i) => {
            const nm = getPlayerName(core, r.id, r.name);
            return `
              <a href="#player/${r.id}" class="result-row" style="padding:7px 0;">
                <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span class="mono" style="width:20px;color:${i < 3 ? 'var(--gold)' : 'var(--text-mute)'};font-weight:700;">${i + 1}</span>
                  ${avatarImg(core, r.id, r.name, 'avatar', r.photo || '')}
                  <span class="bi-stack" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;">${nm.html}</span>
                </span>
                <span class="mono" style="font-size:13px;color:var(--gold);font-weight:600;">${fmt(r)}</span>
              </a>
            `;
          }).join('')}
        </div>
      `).join('')}</div>`;
    }
  }

  root.querySelectorAll('[data-atab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-atab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      updateChipSpringPills(root);
      showTab(btn.dataset.atab).then(() => hydrateStudioMotion(body));
    });
  });
  showTab('season').then(() => hydrateStudioMotion(body));
}
