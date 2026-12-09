import { renderRankingChart, renderSeasonWinChart } from '../charts.js';
import {
  avatarImg,
  bi,
  esc,
  getCountryName,
  getPlayerName,
  loadCore,
  loadRecords,
  moveBadge,
  num,
  pct,
} from '../data.js';
import { updateChipSpringPills } from '../motion.js';

export async function renderRankings(root) {
  const [core, records] = await Promise.all([loadCore(), loadRecords()]);
  const players = (core.rankings.players || []).map((p) => {
    const bio = core.bios[String(p.id)] || {};
    const rec = records.seasonRecords[String(p.id)]?.[String(core.season)]?.total || { w: 0, l: 0 };
    const cw = Number(bio.career?.w || 0);
    const cl = Number(bio.career?.l || 0);
    const sw = Number(rec.w || 0);
    const sl = Number(rec.l || 0);
    return {
      ...p,
      seasonWins: sw,
      seasonPct: sw + sl > 0 ? (sw / (sw + sl)) * 100 : 0,
      careerPct: cw + cl > 0 ? (cw / (cw + cl)) * 100 : 0,
      careerTitles: (core.titles[String(p.id)] || []).length,
      highRank: Number(bio.highRank || p.rank || 999),
    };
  });

  const countries = [...new Set(players.map((p) => p.country).filter(Boolean))].sort();
  let search = '';
  let countryFilter = 'ALL';
  let moveFilter = 'ALL';
  let sortBy = 'rank';
  let sortDir = 1;
  let chartMode = 'rank';
  let compareIds = players.slice(0, 4).map((p) => String(p.id));

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('ATP 单打世界排名与多赛季胜率走势', 'ATP Singles Rankings & Multi-Season Win %')}</h1>
        <p class="section-sub">${bi(`排名快照日期：${core.rankings.asOf || ''} · 点击右侧 + 按钮可叠加最多 5 位球员的多赛季胜率走势曲线`, `As of ${core.rankings.asOf || ''} · Toggle up to 5 players to compare multi-season win-rate trajectories`)}</p>
      </div>
    </div>

    <div class="card studio-glass-card aviation-grid" style="margin-bottom:20px;">
      <div class="section-head" style="margin-bottom:10px;">
        <h2 class="section-title" style="font-size:18px;">${bi('多球员排名 / 积分 / 胜率轨迹对比', 'Multi-Player Trajectory Comparison')}</h2>
        <div class="chip-group">
          <button type="button" class="chip-btn active" data-chart-mode="rank">${bi('排名走势 (Rank)', 'Rank')}</button>
          <button type="button" class="chip-btn" data-chart-mode="points">${bi('积分走势 (Points)', 'Points')}</button>
          <button type="button" class="chip-btn" data-chart-mode="winpct">${bi('年度胜率 (Win %)', 'Win %')}</button>
        </div>
      </div>
      <div id="comparePills" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;"></div>
      <div id="rankingsTrajectoryChart"></div>
    </div>

    <div class="card">
      <div class="filter-bar">
        <input id="rkSearch" class="input-control" type="text" placeholder="搜索姓名 / 中文名 / 国家…" style="min-width:220px;flex:1;" />
        <select id="rkCountry" class="select-control">
          <option value="ALL">全部国家/地区 · All Nations</option>
          ${countries.map((c) => {
            const zhC = core.zh?.countries?.[c];
            return `<option value="${esc(c)}">${esc(zhC ? `${zhC} · ${c}` : c)}</option>`;
          }).join('')}
        </select>
        <div class="chip-group">
          <button type="button" class="chip-btn active" data-move="ALL">${bi('全部', 'All')}</button>
          <button type="button" class="chip-btn" data-move="UP">${bi('上升 ▲', 'Rising ▲')}</button>
          <button type="button" class="chip-btn" data-move="DOWN">${bi('下降 ▼', 'Falling ▼')}</button>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th data-sort="rank">#</th>
              <th data-sort="name">${bi('球员', 'Player')}</th>
              <th data-sort="country">${bi('国家', 'Nation')}</th>
              <th data-sort="move">${bi('变化', 'Move')}</th>
              <th data-sort="points" style="text-align:right">${bi('积分', 'Points')}</th>
              <th data-sort="seasonPct" style="text-align:right">${bi('本季胜率', 'Season %')}</th>
              <th data-sort="careerPct" style="text-align:right">${bi('生涯胜率', 'Career %')}</th>
              <th data-sort="careerTitles" style="text-align:right">${bi('冠军数', 'Titles')}</th>
              <th style="text-align:right">${bi('走势对比', 'Compare')}</th>
            </tr>
          </thead>
          <tbody id="rkTableBody"></tbody>
        </table>
      </div>
    </div>
  `;

  function drawChart() {
    const chartBox = document.getElementById('rankingsTrajectoryChart');
    if (chartMode === 'winpct') {
      const series = compareIds.map((id) => {
        const p = core.playerById.get(id);
        const nm = getPlayerName(core, id, p?.name || id);
        const recs = records.seasonRecords[id] || {};
        const yrs = Object.keys(recs).filter((y) => /^\d{4}$/.test(y) && Number(y) >= 2021).sort();
        const pts = yrs.map((yr) => {
          const t = recs[yr]?.total || { w: 0, l: 0 };
          const tot = Number(t.w || 0) + Number(t.l || 0);
          return [yr, tot > 0 ? (Number(t.w) / tot) * 100 : 50, `${t.w}-${t.l}`];
        });
        return { id, name: nm.zh, currentRank: p?.rank, points: pts };
      });
      renderSeasonWinChart(chartBox, series);
    } else {
      const series = compareIds.map((id) => {
        const p = core.playerById.get(id);
        const nm = getPlayerName(core, id, p?.name || id);
        return {
          id, name: nm.zh, currentRank: p?.rank, currentPoints: p?.points,
          points: records.rankingHistory?.[id] || [],
        };
      });
      renderRankingChart(chartBox, series, chartMode);
    }

    const pills = document.getElementById('comparePills');
    pills.innerHTML = compareIds.map((id) => {
      const nm = getPlayerName(core, id);
      return `<button type="button" class="chip-btn active" data-remove-compare="${id}">${esc(nm.zh)} ✕</button>`;
    }).join('');
    pills.querySelectorAll('[data-remove-compare]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.removeCompare;
        if (compareIds.length > 1) {
          compareIds = compareIds.filter((x) => x !== rid);
          drawChart();
          drawTable();
        }
      });
    });
  }

  function drawTable() {
    const q = search.trim().toLowerCase();
    const list = players.filter((p) => {
      if (countryFilter !== 'ALL' && p.country !== countryFilter) return false;
      if (moveFilter === 'UP' && !(p.move > 0)) return false;
      if (moveFilter === 'DOWN' && !(p.move < 0)) return false;
      if (q) {
        const zh = (core.zh?.players?.[String(p.id)] || '').toLowerCase();
        const zhC = (core.zh?.countries?.[p.country] || '').toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !zh.includes(q) && !String(p.country || '').toLowerCase().includes(q) && !zhC.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const va = a[sortBy] ?? 0;
      const vb = b[sortBy] ?? 0;
      if (typeof va === 'string') return va.localeCompare(String(vb)) * sortDir;
      return (va - vb) * sortDir;
    });

    const tbody = document.getElementById('rkTableBody');
    tbody.innerHTML = list.slice(0, 300).map((p) => {
      const pid = String(p.id);
      const nm = getPlayerName(core, p.id, p.name);
      const inChart = compareIds.includes(pid);
      return `
        <tr>
          <td class="mono" style="font-weight:700;color:${p.rank <= 10 ? 'var(--gold)' : 'var(--text-dim)'}">${p.rank}</td>
          <td><a href="#player/${p.id}" class="player-link">${avatarImg(core, p.id, p.name)}<span class="bi-stack">${nm.html}</span></a></td>
          <td><span class="pill pill-neutral">${getCountryName(core, p.country, p.flag)}</span></td>
          <td>${moveBadge(p.move)}</td>
          <td class="mono" style="text-align:right;font-weight:600;color:var(--text-hi)">${num(p.points)}</td>
          <td class="mono" style="text-align:right;color:var(--optic)">${pct(p.seasonPct)}</td>
          <td class="mono" style="text-align:right;color:var(--text)">${pct(p.careerPct)}</td>
          <td class="mono" style="text-align:right;color:var(--gold)">${num(p.careerTitles)}</td>
          <td style="text-align:right;"><button type="button" class="chip-btn ${inChart ? 'active' : ''}" data-toggle-compare="${pid}">${inChart ? '✓' : '+'}</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-toggle-compare]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.toggleCompare;
        if (compareIds.includes(tid)) {
          if (compareIds.length > 1) compareIds = compareIds.filter((x) => x !== tid);
        } else {
          if (compareIds.length >= 5) compareIds.shift();
          compareIds.push(tid);
        }
        drawChart();
        drawTable();
      });
    });
  }

  document.getElementById('rkSearch').addEventListener('input', (e) => { search = e.target.value; drawTable(); });
  document.getElementById('rkCountry').addEventListener('change', (e) => { countryFilter = e.target.value; drawTable(); });
  root.querySelectorAll('[data-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-move]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      moveFilter = btn.dataset.move;
      updateChipSpringPills(root);
      drawTable();
    });
  });
  root.querySelectorAll('[data-chart-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-chart-mode]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      chartMode = btn.dataset.chartMode;
      updateChipSpringPills(root);
      drawChart();
    });
  });
  root.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const k = th.dataset.sort;
      if (sortBy === k) sortDir *= -1;
      else { sortBy = k; sortDir = ['points', 'move', 'seasonPct', 'careerPct', 'careerTitles'].includes(k) ? -1 : 1; }
      drawTable();
    });
  });

  drawChart();
  drawTable();
}
