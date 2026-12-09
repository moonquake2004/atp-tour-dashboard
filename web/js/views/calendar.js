import {
  bi,
  esc,
  estimateEventPayouts,
  formatScoreChips,
  getPlayerName,
  getTournamentName,
  levelBadge,
  loadCore,
  loadEvents,
  money,
  surfaceBadge,
} from '../data.js';
import { hydrateStudioMotion, updateChipSpringPills } from '../motion.js';

export async function renderCalendar(root) {
  const core = await loadCore();
  let activeYear = Number(core.season || 2026);
  let sfcFilter = 'ALL';
  let statusFilter = 'ALL';
  let q = '';

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('ATP 巡回赛赛程与交互式签表', 'ATP Tour Calendar & Draws')}</h1>
        <p class="section-sub">${bi('支持 2026 完整赛季与 2027 新赛季切换；标出每站官方总奖金与冠亚军估算奖金', 'Switch between 2026 & 2027 seasons; shows official prize pools & estimated payouts')}</p>
      </div>
      <div class="chip-group">
        <button type="button" class="chip-btn active" data-cal-yr="2026">${bi('2026 赛季', '2026')}</button>
        <button type="button" class="chip-btn" data-cal-yr="2027">${bi('2027 新赛季', '2027')}</button>
      </div>
    </div>

    <div class="filter-bar">
      <input id="evSearch" class="input-control" type="text" placeholder="搜索赛事名称…" style="min-width:220px;flex:1;" />
      <div class="chip-group">
        <button type="button" class="chip-btn active" data-esfc="ALL">${bi('全部场地', 'All')}</button>
        <button type="button" class="chip-btn" data-esfc="Hard">${bi('硬地', 'Hard')}</button>
        <button type="button" class="chip-btn" data-esfc="Clay">${bi('红土', 'Clay')}</button>
        <button type="button" class="chip-btn" data-esfc="Grass">${bi('草地', 'Grass')}</button>
        <button type="button" class="chip-btn" data-esfc="Indoors">${bi('室内硬地', 'Indoors')}</button>
      </div>
      <div class="chip-group">
        <button type="button" class="chip-btn active" data-est="ALL">${bi('全部状态', 'All')}</button>
        <button type="button" class="chip-btn" data-est="completed">${bi('已完赛', 'Completed')}</button>
        <button type="button" class="chip-btn" data-est="future">${bi('待开赛', 'Upcoming')}</button>
      </div>
    </div>

    <div id="eventsGrid" class="grid-3"></div>
  `;

  function draw() {
    const allEvents = (core.calendar.events || []).filter((e) => e.type === 'main' && Number(e.year) === activeYear);
    const query = q.trim().toLowerCase();
    const list = allEvents.filter((e) => {
      if (sfcFilter !== 'ALL' && !String(e.surface || '').toLowerCase().includes(sfcFilter.toLowerCase())) return false;
      if (statusFilter === 'completed' && !e.played) return false;
      if (statusFilter === 'future' && e.played) return false;
      if (query) {
        const zh = (core.zh?.tournaments?.[e.name] || '').toLowerCase();
        if (!String(e.name || '').toLowerCase().includes(query) && !zh.includes(query)) return false;
      }
      return true;
    });

    const grid = document.getElementById('eventsGrid');
    if (!list.length) {
      grid.className = 'card';
      grid.innerHTML = `<h3 style="font-size:16px;color:var(--text-hi);margin-bottom:6px;">${bi(`${activeYear} 赛季赛程待同步`, `${activeYear} Season Schedule`)}</h3><p class="section-sub">${bi('Tennis Explorer 数据源尚未发布该筛选下的 2027 赛事条目。', 'No matching events published yet for this season/filter.')}</p>`;
      return;
    }
    grid.className = 'grid-3';
    grid.innerHTML = list.map((ev) => {
      const champ = ev.winner?.id ? getPlayerName(core, ev.winner.id, ev.winner.name) : (ev.winner?.name ? { html: esc(ev.winner.name) } : null);
      const payouts = estimateEventPayouts(ev);
      return `
        <div class="card card-tight studio-glass-card" data-open-draw="${esc(ev.path)}" style="cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">
              ${levelBadge(ev.level)}
              ${surfaceBadge(ev.surface)}
            </div>
            <div style="font-weight:700;font-size:15.5px;color:var(--text-hi);margin-bottom:3px;">${getTournamentName(core, ev.name)}</div>
            <div class="mono" style="font-size:11.5px;color:var(--text-dim);">${esc(ev.date || ev.month || '')} · ${ev.draw || 32} Draw</div>
            ${payouts ? `
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;font-size:11.5px;color:var(--text-dim);">
                <span class="pill pill-gold" style="padding:2px 8px;">💰 ${bi('总奖金', 'Pool')} ${money(payouts.total, payouts.currency)}</span>
                <span class="mono" style="align-self:center;">🥇 ~${money(payouts.champion, payouts.currency)} · 🥈 ~${money(payouts.runnerUp, payouts.currency)}</span>
              </div>
            ` : ''}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--border);font-size:12px;">
            <span>${champ ? `🏆 <strong style="color:var(--gold)">${champ.html}</strong>` : `<span style="color:var(--text-mute)">${ev.played ? 'Completed' : 'Scheduled'}</span>`}</span>
            <span style="color:var(--optic);font-weight:600;">${ev.played ? bi('查看签表 →', 'Draw →') : bi('待抽签 / 详情 →', 'Pre-Draw →')}</span>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-open-draw]').forEach((el) => {
      el.addEventListener('click', () => openDrawModal(core, el.dataset.openDraw));
    });
    hydrateStudioMotion(grid);
  }

  document.getElementById('evSearch').addEventListener('input', (e) => { q = e.target.value; draw(); });
  root.querySelectorAll('[data-esfc]').forEach((btn) => btn.addEventListener('click', () => {
    root.querySelectorAll('[data-esfc]').forEach((b) => b.classList.remove('active')); btn.classList.add('active'); sfcFilter = btn.dataset.esfc; updateChipSpringPills(root); draw();
  }));
  root.querySelectorAll('[data-est]').forEach((btn) => btn.addEventListener('click', () => {
    root.querySelectorAll('[data-est]').forEach((b) => b.classList.remove('active')); btn.classList.add('active'); statusFilter = btn.dataset.est; updateChipSpringPills(root); draw();
  }));
  root.querySelectorAll('[data-cal-yr]').forEach((btn) => btn.addEventListener('click', () => {
    root.querySelectorAll('[data-cal-yr]').forEach((b) => b.classList.remove('active')); btn.classList.add('active'); activeYear = Number(btn.dataset.calYr); updateChipSpringPills(root); draw();
  }));
  draw();
}

export async function openDrawModal(core, eventPath) {
  const modal = document.getElementById('drawModal');
  const head = document.getElementById('drawModalHead');
  const body = document.getElementById('drawModalBody');
  modal.hidden = false;

  head.innerHTML = `<div><strong>${bi('加载赛事签表…', 'Loading Draw…')}</strong></div><button type="button" class="modal-close" id="closeDrawBtn">✕</button>`;
  body.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div></div>`;
  document.getElementById('closeDrawBtn').onclick = () => { modal.hidden = true; };

  const allEvents = await loadEvents();
  const ev = allEvents[eventPath];
  if (!ev) {
    head.innerHTML = `<div><strong>${bi('暂无签表数据', 'Draw Not Available')}</strong></div><button type="button" class="modal-close" id="closeDrawBtn">✕</button>`;
    body.innerHTML = `<p class="section-sub">${bi('该赛事尚未开赛或未收录单打签表。', 'Singles draw has not been published yet.')}</p>`;
    document.getElementById('closeDrawBtn').onclick = () => { modal.hidden = true; };
    return;
  }

  const payouts = estimateEventPayouts(ev);
  head.innerHTML = `
    <div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px;">
        ${levelBadge(ev.level)} ${surfaceBadge(ev.surface)}
        <span class="mono" style="font-size:12px;color:var(--text-dim)">${ev.year}</span>
        ${payouts ? `<span class="pill pill-gold">💰 ${bi('总奖金', 'Pool')} ${money(payouts.total, payouts.currency)} · 🥇 ~${money(payouts.champion, payouts.currency)} · 🥈 ~${money(payouts.runnerUp, payouts.currency)}</span>` : ''}
      </div>
      <h2 style="font-size:20px;color:var(--text-hi);">${getTournamentName(core, ev.name)}</h2>
    </div>
    <button type="button" class="modal-close" id="closeDrawBtn">ESC / ✕</button>
  `;
  document.getElementById('closeDrawBtn').onclick = () => { modal.hidden = true; };

  const rounds = ev.rounds || [];
  if (!rounds.length) {
    body.innerHTML = `<p class="section-sub">${bi('暂无轮次对阵数据', 'No round data available')}</p>`;
    return;
  }

  const finalRound = rounds.find((r) => /^(F|FINAL)$/i.test(String(r.code || r.label || '')));
  const champId = finalRound?.matches?.[0]?.winner?.id || null;
  let viewMode = 'bracket';
  let activeIdx = 0;

  function renderModalContent() {
    const modeSwitch = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <div class="chip-group">
          <button type="button" class="chip-btn ${viewMode === 'bracket' ? 'active' : ''}" data-dmode="bracket">${bi('🏆 树状晋级图 (QF→F)', 'Bracket Tree (QF→F)')}</button>
          <button type="button" class="chip-btn ${viewMode === 'rounds' ? 'active' : ''}" data-dmode="rounds">${bi('全部轮次明细', 'All Rounds')}</button>
        </div>
        ${champId ? `<span class="pill pill-gold">🏆 ${bi('冠军晋级路径已高亮', 'Champion Path Highlighted')}</span>` : ''}
      </div>
    `;

    if (viewMode === 'bracket') {
      const mainRounds = rounds
        .filter((r) => /^(QF|Q|SF|S|F)$/i.test(String(r.code || r.label || '')))
        .slice(0, 3)
        .reverse();
      const cols = mainRounds.length ? mainRounds : rounds.slice(0, 3).reverse();
      const colsHtml = cols.map((rd) => `
        <div class="bracket-col">
          <div class="bracket-col-title">${esc(rd.label || rd.code)}</div>
          ${(rd.matches || []).map((m) => {
            const onPath = champId && String(m.winner?.id) === String(champId);
            return `
              <div class="bracket-node ${onPath ? 'champ-path' : ''}">
                <div class="bracket-player win">
                  <span>${m.winner?.seed ? `[${esc(m.winner.seed)}] ` : ''}${esc(getPlayerName(core, m.winner?.id, m.winner?.name).zh)}</span>
                  <span class="mono" style="font-size:11px;color:var(--optic);">✓</span>
                </div>
                <div class="bracket-player lose">
                  <span>${m.loser?.seed ? `[${esc(m.loser.seed)}] ` : ''}${esc(getPlayerName(core, m.loser?.id, m.loser?.name).zh)}</span>
                </div>
                <div style="margin-top:4px;text-align:right;">${formatScoreChips(m.score, true)}</div>
              </div>
            `;
          }).join('')}
        </div>
      `).join('');
      body.innerHTML = modeSwitch + `<div class="bracket-scroll"><div class="bracket-tree">${colsHtml}</div></div>`;
    } else {
      const r = rounds[activeIdx];
      const tabs = rounds.map((rd, i) => `
        <button type="button" class="chip-btn ${i === activeIdx ? 'active' : ''}" data-rd-idx="${i}">
          ${esc(rd.label || rd.code)} (${(rd.matches || []).length})
        </button>
      `).join('');

      const matchesHtml = (r.matches || []).map((m) => {
        const sw = m.winner?.seed ? Number(m.winner.seed) : 99;
        const sl = m.loser?.seed ? Number(m.loser.seed) : 99;
        const isUpset = sw > sl && sl <= 16;
        return `
          <div class="draw-match-card ${isUpset ? 'upset' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:11px;color:var(--text-mute);">
              <span class="mono">${esc(m.date || '')}</span>
              ${isUpset ? `<span class="pill pill-optic" style="padding:1px 7px;font-size:10px;">⚡ UPSET</span>` : ''}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
              <div style="flex:1;">
                <div class="winner-highlight">
                  ${m.winner?.seed ? `<span class="mono" style="color:var(--gold);font-size:11px;">[${esc(m.winner.seed)}]</span> ` : ''}
                  <a href="#player/${m.winner?.id}" onclick="document.getElementById('drawModal').hidden=true">${esc(getPlayerName(core, m.winner?.id, m.winner?.name).zh)}</a>
                  <span style="color:var(--optic);font-size:11px;">✓</span>
                </div>
                <div style="color:var(--text-dim);padding:2px 8px;margin-top:4px;">
                  ${m.loser?.seed ? `<span class="mono" style="color:var(--gold);font-size:11px;">[${esc(m.loser.seed)}]</span> ` : ''}
                  <a href="#player/${m.loser?.id}" onclick="document.getElementById('drawModal').hidden=true">${esc(getPlayerName(core, m.loser?.id, m.loser?.name).zh)}</a>
                </div>
              </div>
              <div>${formatScoreChips(m.score, true)}</div>
            </div>
          </div>
        `;
      }).join('');

      body.innerHTML = modeSwitch + `<div class="chip-group" style="margin-bottom:14px;">${tabs}</div><div class="grid-2">${matchesHtml}</div>`;
      body.querySelectorAll('[data-rd-idx]').forEach((btn) => btn.addEventListener('click', () => { activeIdx = Number(btn.dataset.rdIdx); renderModalContent(); }));
    }

    body.querySelectorAll('[data-dmode]').forEach((btn) => btn.addEventListener('click', () => { viewMode = btn.dataset.dmode; renderModalContent(); }));
    hydrateStudioMotion(body);
  }

  renderModalContent();
}
