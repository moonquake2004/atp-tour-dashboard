import { renderRadarChart, renderRankingChart, renderSeasonWinChart } from '../charts.js';
import {
  avatarImg,
  bi,
  computeAtpRadarAxes,
  esc,
  formatScoreChips,
  getCountryName,
  getPlayerDailyMatches,
  getPlayerName,
  getTournamentName,
  loadCore,
  loadDaily,
  loadRecords,
  moveBadge,
  num,
  surfaceBadge,
} from '../data.js';
import { hydrateStudioMotion, odometerHTML, updateChipSpringPills } from '../motion.js';

export async function renderPlayers(root, playerId = null) {
  const [core, records] = await Promise.all([loadCore(), loadRecords()]);
  const players = core.rankings.players || [];

  if (!playerId) {
    renderDirectory(root, core, players);
    return;
  }

  const pid = String(playerId);
  const rankObj = core.playerById.get(pid);
  const bio = core.bios[pid] || records.legends[pid];
  const titlesArr = core.titles[pid] || bio?.titles || [];
  const titlesCount = bio?.titleCount ?? (Array.isArray(titlesArr) ? titlesArr.reduce((s, x) => s + Number(x.main || 0), 0) || titlesArr.length : 0);
  const sRec = records.seasonRecords[pid] || bio?.seasons || {};

  // Extract Grand Slam & Year-by-Year Titles
  const GS_EVENTS = new Set(['Australian Open', 'French Open', 'Wimbledon', 'US Open']);
  const gsWins = { 'Australian Open': [], 'French Open': [], Wimbledon: [], 'US Open': [] };
  const titleYears = (Array.isArray(titlesArr) ? titlesArr : [])
    .filter((y) => y && Array.isArray(y.events) && y.events.some((ev) => ev !== 'Total:'))
    .map((y) => {
      const cleanEvs = y.events.filter((ev) => ev && ev !== 'Total:');
      for (const ev of cleanEvs) {
        if (GS_EVENTS.has(ev)) gsWins[ev].push(y.year);
      }
      return { year: y.year, main: y.main, lower: y.lower, events: cleanEvs };
    });
  const totalGs = Object.values(gsWins).reduce((s, a) => s + a.length, 0);
  const stat = records.seasonStats?.[pid];
  const rHist = records.rankingHistory?.[pid] || [];

  if (!rankObj && !bio) {
    root.innerHTML = `<div class="card"><p>未找到该球员档案 · Player not found (${esc(pid)})</p></div>`;
    return;
  }

  const nm = getPlayerName(core, pid, bio?.name || rankObj?.name);
  const axes = computeAtpRadarAxes(bio, sRec, titlesArr);
  const cbs = bio?.careerBySurface || {};

  const sfcCard = (key, zh, en, cls) => {
    const s = cbs[key] || { w: 0, l: 0 };
    const tot = Number(s.w || 0) + Number(s.l || 0);
    const rate = tot ? ((Number(s.w) / tot) * 100).toFixed(1) + '%' : '—';
    return `
      <div class="kpi-card studio-glass-card" style="--kpi-color:var(--${cls})">
        <div class="kpi-label">${bi(zh, en)}</div>
        <div class="kpi-val">${rate}</div>
        <div class="kpi-sub">${s.w}W - ${s.l}L (${tot})</div>
      </div>
    `;
  };

  root.innerHTML = `
    <div style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <a href="#players" class="pill pill-neutral">← ${bi('返回球员名录', 'All Players')}</a>
      <a href="#h2h/${pid}/${pid === 'zverev-6f768' ? 'alcaraz-5ab70' : 'zverev-6f768'}" class="pill pill-optic">${bi('进入 H2H 交手对比 →', 'Compare in H2H Lab →')}</a>
    </div>

    <section class="card studio-glass-card aviation-grid" style="margin-bottom:18px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px;align-items:center;">
      <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;">
        ${avatarImg(core, pid, bio?.name || rankObj?.name, 'avatar avatar-xl', bio?.photo || '')}
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <span class="pill pill-gold">${rankObj ? `ATP #${rankObj.rank}` : (bio?.retired ? bi('传奇名宿', 'Legend') : 'ATP')}</span>
            ${rankObj ? moveBadge(rankObj.move) : ''}
            <span class="pill pill-neutral">${getCountryName(core, bio?.country || rankObj?.country)}</span>
          </div>
          <h1 class="section-title" style="font-size:28px;">${nm.html}</h1>
          <div class="section-sub" style="margin-top:4px;">
            ${bio ? `${bi('年龄', 'Age')}: ${bio.age ?? '—'} · ${bi('身高', 'Height')}: ${bio.height ? bio.height + ' cm' : '—'} · ${bi('持拍', 'Plays')}: ${esc(bio.hand || '—')}` : ''}
          </div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,minmax(90px,1fr));gap:14px;text-align:right;">
        <div><div class="no1-stat-label">${bi('最高排名', 'Career High')}</div><div class="no1-stat-val">#${bio?.highRank ?? '—'}</div></div>
        <div><div class="no1-stat-label">${bi('生涯冠军', 'Titles')}</div><div class="no1-stat-val" style="color:var(--gold)">${odometerHTML(num(titlesCount))}</div></div>
        <div><div class="no1-stat-label">${bi('生涯战绩', 'Career W-L')}</div><div class="no1-stat-val">${bio?.career ? `${bio.career.w}-${bio.career.l}` : '—'}</div></div>
        <div><div class="no1-stat-label">${bi('世界积分', 'Points')}</div><div class="no1-stat-val">${rankObj?.points != null ? odometerHTML(num(rankObj.points)) : '—'}</div></div>
      </div>
    </section>

    <section class="grid-2" style="margin-bottom:18px;">
      <div class="card">
        <div class="section-head">
          <h2 class="section-title" style="font-size:18px;">${bi('五维场地与底蕴雷达', '5-Axis Surface & Pedigree Radar')}</h2>
        </div>
        ${renderRadarChart(axes)}
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title" style="font-size:18px;">${bi('巡回赛发球与接发拆解 (2025–2026)', 'Serve & Return Splits')}</h2>
          ${stat ? `<span class="mono" style="font-size:12px;color:var(--text-dim)">${stat.aces} Aces · ${stat.matches} ${bi('场', 'matches')}</span>` : ''}
        </div>
        ${stat ? [
          ['一发成功率', '1st Serve %', stat.firstServePct],
          ['一发得分率', '1st Serve Won %', stat.firstServeWonPct],
          ['二发得分率', '2nd Serve Won %', stat.secondServeWonPct],
          ['保发率', 'Service Games Won %', stat.serviceGamesWonPct],
          ['挽救破发点率', 'BP Saved %', stat.breakPointsSavedPct],
          ['破发率', 'Return Games Won %', stat.returnGamesWonPct],
          ['破发点兑现率', 'BP Converted %', stat.breakPointsConvertedPct],
        ].map(([zh, en, val]) => `
          <div class="stat-bar-row">
            <div class="stat-bar-head"><span>${bi(zh, en)}</span><span class="mono" style="color:var(--text-hi);font-weight:600;">${Number(val).toFixed(1)}%</span></div>
            <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${Math.min(100, Math.max(0, Number(val || 0)))}%"></div></div>
          </div>
        `).join('') : `<div id="playerSeasonChart"></div>`}
      </div>
    </section>

    ${rHist.length > 1 ? `
    <section class="card" style="margin-bottom:18px;">
      <div class="section-head"><h2 class="section-title" style="font-size:18px;">${bi('世界排名历史轨迹 (2023–2026)', 'Ranking History Trajectory')}</h2></div>
      <div id="playerHistoryChart"></div>
    </section>` : ''}

    <section class="card" style="margin-bottom:18px;">
      <div class="section-head">
        <h2 class="section-title" style="font-size:18px;">${bi('职业生涯全场地胜率拆解', 'Career Surface Splits')}</h2>
      </div>
      <div class="grid-4">
        ${sfcCard('Hard', '室外硬地', 'Hard Win %', 'hard')}
        ${sfcCard('Clay', '红土胜率', 'Clay Win %', 'clay')}
        ${sfcCard('Grass', '草地胜率', 'Grass Win %', 'grass')}
        ${sfcCard('Indoors', '室内硬地', 'Indoors Win %', 'indoor')}
      </div>
    </section>

    <section class="card" style="margin-bottom:18px;">
      <div class="section-head">
        <h2 class="section-title" style="font-size:18px;">${bi('🏆 冠军荣誉墙与大满贯战绩', 'Titles & Grand Slam Honours')}</h2>
        <span class="pill pill-gold">${bi(`大满贯 ${totalGs} 冠 · 总计 ${titlesCount} 冠`, `${totalGs} Grand Slams · ${titlesCount} Total`)}</span>
      </div>
      <div class="grid-4" style="margin-bottom:16px;">
        ${[
          ['Australian Open', '澳网', 'Australian Open'],
          ['French Open', '法网', 'Roland Garros'],
          ['Wimbledon', '温网', 'Wimbledon'],
          ['US Open', '美网', 'US Open'],
        ].map(([key, zh, en]) => {
          const yrs = gsWins[key] || [];
          return `
            <div class="kpi-card" style="--kpi-color:${yrs.length ? 'var(--gold)' : 'var(--border)'}">
              <div class="kpi-label">${bi(zh, en)}</div>
              <div class="kpi-val" style="color:${yrs.length ? 'var(--gold)' : 'var(--text-mute)'}">${yrs.length}</div>
              <div class="kpi-sub mono">${yrs.length ? yrs.join(', ') : '—'}</div>
            </div>
          `;
        }).join('')}
      </div>
      ${titleYears.length ? `
        <div style="display:flex;flex-direction:column;gap:8px;max-height:320px;overflow-y:auto;padding-right:4px;">
          ${titleYears.map((y) => `
            <div style="display:flex;align-items:baseline;gap:12px;padding:8px 10px;background:var(--bg-2);border-radius:var(--radius-sm);border:1px solid var(--border);">
              <span class="mono" style="font-weight:700;color:var(--optic);min-width:44px;">${y.year}</span>
              <div style="display:flex;flex-wrap:wrap;gap:6px;flex:1;">
                ${y.events.map((ev) => {
                  const isGs = GS_EVENTS.has(ev);
                  const isFinals = ev === 'Masters Cup ATP';
                  const cls = isGs ? 'pill pill-gold' : isFinals ? 'pill pill-optic' : 'pill pill-neutral';
                  return `<span class="${cls}">${isGs ? '🏆 ' : isFinals ? '👑 ' : ''}${getTournamentName(core, ev)}</span>`;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      ` : `<p class="section-sub">${bi('暂无巡回赛单打冠军记录', 'No tour singles titles recorded')}</p>`}
    </section>

    <section class="card">
      <div class="section-head">
        <h2 class="section-title" style="font-size:18px;">${bi('2026 实战比赛日志', '2026 Match Log')}</h2>
      </div>
      <div id="playerDailyMatches"><div class="boot-skeleton" style="padding:28px;"><div class="spinner"></div></div></div>
    </section>
  `;

  if (rHist.length > 1) {
    renderRankingChart(document.getElementById('playerHistoryChart'), [{ id: pid, name: nm.zh, currentRank: rankObj?.rank, currentPoints: rankObj?.points, points: rHist }], 'rank');
  }
  const sChartEl = document.getElementById('playerSeasonChart');
  if (sChartEl) {
    const yrs = Object.keys(sRec).filter((y) => /^\d{4}$/.test(y) && Number(y) >= 2021).sort();
    const pts = yrs.map((yr) => {
      const t = sRec[yr]?.total || { w: 0, l: 0 };
      const tot = Number(t.w || 0) + Number(t.l || 0);
      return [yr, tot > 0 ? (Number(t.w) / tot) * 100 : 50, `${t.w}-${t.l}`];
    });
    renderSeasonWinChart(sChartEl, [{ id: pid, name: nm.zh, currentRank: rankObj?.rank, points: pts }]);
  }

  const daily = await loadDaily();
  const mlog = getPlayerDailyMatches(daily, pid, 60);
  const mBox = document.getElementById('playerDailyMatches');
  if (!mlog.length) {
    mBox.innerHTML = `<p class="section-sub">${bi('2026 赛季暂无每日赛果记录', 'No 2026 daily match logs recorded')}</p>`;
    return;
  }

  mBox.innerHTML = `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>${bi('日期', 'Date')}</th>
            <th>${bi('赛事', 'Tournament')}</th>
            <th>${bi('对手', 'Opponent')}</th>
            <th>${bi('赛果与比分', 'Result & Score')}</th>
          </tr>
        </thead>
        <tbody>
          ${mlog.map((m) => {
            const oppName = getPlayerName(core, m.opponent?.id, m.opponent?.name);
            return `
              <tr>
                <td class="mono" style="font-size:12px;color:var(--text-dim);">${esc(m.date)}</td>
                <td>${getTournamentName(core, m.tournament)}</td>
                <td><a href="#player/${m.opponent?.id}" class="player-link bi-stack" style="font-weight:500;">${oppName.html}</a></td>
                <td>
                  <span class="pill ${m.won ? 'pill-hard' : 'pill-neutral'}" style="margin-right:8px;">${m.won ? '✓ W' : 'L'}</span>
                  ${formatScoreChips(m.score, m.won)}
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderDirectory(root, core, players) {
  let q = '';
  let handFilter = 'ALL';

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('ATP 球员实验室与档案名录', 'ATP Player Lab & Directory')}</h1>
        <p class="section-sub">${bi('点击任意球员查看五维场地雷达、多赛季胜率走势、全场地战绩与 2026 比赛日志', 'Select any Top 300 player for 5-axis surface radar, season history, and match log')}</p>
      </div>
    </div>
    <div class="filter-bar">
      <input id="plSearch" class="input-control" type="text" placeholder="搜索球员姓名 / 中文名 / 国家…" style="min-width:240px;flex:1;" />
      <div class="chip-group">
        <button type="button" class="chip-btn active" data-hand="ALL">${bi('全部持拍', 'All')}</button>
        <button type="button" class="chip-btn" data-hand="Right">${bi('右手持拍', 'Right-Handed')}</button>
        <button type="button" class="chip-btn" data-hand="Left">${bi('左手持拍', 'Left-Handed')}</button>
      </div>
    </div>
    <div id="playerCardsGrid" class="grid-4"></div>
  `;

  function draw() {
    const query = q.trim().toLowerCase();
    const list = players.filter((p) => {
      const bio = core.bios[String(p.id)];
      if (handFilter !== 'ALL' && !String(bio?.hand || '').includes(handFilter)) return false;
      if (query) {
        const zh = (core.zh?.players?.[String(p.id)] || '').toLowerCase();
        const zhC = (core.zh?.countries?.[p.country] || '').toLowerCase();
        if (!p.name.toLowerCase().includes(query) && !zh.includes(query) && !String(p.country || '').toLowerCase().includes(query) && !zhC.includes(query)) return false;
      }
      return true;
    }).slice(0, 80);

    document.getElementById('playerCardsGrid').innerHTML = list.map((p) => {
      const nm = getPlayerName(core, p.id, p.name);
      const tCount = (core.titles[String(p.id)] || []).length;
      return `
        <a href="#player/${p.id}" class="card card-tight studio-glass-card" style="display:flex;align-items:center;gap:12px;">
          ${avatarImg(core, p.id, p.name)}
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span class="mono" style="font-size:12px;font-weight:700;color:var(--gold)">#${p.rank}</span>
              <span class="mono" style="font-size:11px;color:var(--text-mute)">${getCountryName(core, p.country, p.flag)}</span>
            </div>
            <div class="bi-stack" style="font-weight:700;color:var(--text-hi);font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${nm.html}</div>
            <div style="font-size:11.5px;color:var(--text-dim);">${num(p.points)} pts · ${tCount} ${bi('冠', 'titles')}</div>
          </div>
        </a>
      `;
    }).join('');
    hydrateStudioMotion(document.getElementById('playerCardsGrid'));
  }

  document.getElementById('plSearch').addEventListener('input', (e) => { q = e.target.value; draw(); });
  root.querySelectorAll('[data-hand]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-hand]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      handFilter = btn.dataset.hand;
      updateChipSpringPills(root);
      draw();
    });
  });
  draw();
}
