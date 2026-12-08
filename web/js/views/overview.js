import {
  avatarImg,
  bi,
  esc,
  getCountryName,
  getPlayerName,
  getTournamentName,
  levelBadge,
  loadCore,
  money,
  moveBadge,
  num,
  surfaceBadge,
} from '../data.js';

export async function renderOverview(root) {
  const core = await loadCore();
  const { rankings, calendar, leaderboards, season } = core;
  const players = rankings.players || [];
  const no1 = players[0];
  const events = (calendar.events || []).filter((e) => Number(e.year) === Number(season) && e.type === 'main');
  const completed = events.filter((e) => e.played);
  const champions = completed.filter((e) => e.winner && e.winner.name);
  const upcoming = events.filter((e) => !e.played);
  const no1Name = no1 ? getPlayerName(core, no1.id, no1.name) : { html: '—' };
  const no1Bio = no1 ? core.bios[String(no1.id)] : null;
  const no1Titles = no1 ? (core.titles[String(no1.id)] || []).length : 0;

  root.innerHTML = `
    <section class="hero-grid">
      <div class="card hero-banner">
        <div>
          <div class="hero-eyebrow"><span class="live-dot"></span> ${bi(`${season} ATP 巡回赛遥测`, `${season} ATP TOUR TELEMETRY`)}</div>
          <h1 class="hero-title">${bi('男子职业网球数据中心', 'ATP Tour Data Center')}</h1>
          <p class="hero-desc">
            ${bi(
              '集 ATP 单打世界排名、多赛季场地胜率曲线、五维场地雷达、AI 赛果预测、任意双人 H2H 实验室、传奇名宿殿堂与交互式树状签表于一体。',
              'Unified analytics for ATP singles rankings, multi-season surface trajectories, 5-axis radar, AI match predictor, any-vs-any H2H lab, Legends Vault, and interactive bracket draws.'
            )}
          </p>
        </div>
        <div class="hero-meta-row">
          <div>${bi('排名更新周', 'Rankings Week')}<strong>${esc(rankings.asOf || '—')}</strong></div>
          <div>${bi('收录排名深度', 'Ranking Depth')}<strong>Top ${num(players.length)}</strong></div>
          <div>${bi('主巡回赛站数', 'Main Tour Events')}<strong>${num(events.length)}</strong></div>
          <div>${bi('已决出冠军', 'Titles Decided')}<strong>${num(champions.length)}</strong></div>
        </div>
      </div>

      ${no1 ? `
      <a href="#player/${no1.id}" class="card no1-spotlight">
        <div>
          <div class="no1-label">ATP WORLD NO.1 · ${bi('现役世界第一', 'TOP RANKED')}</div>
          <div class="no1-top" style="margin-top:14px;">
            ${avatarImg(core, no1.id, no1.name, 'avatar avatar-xl')}
            <div>
              <div class="no1-name">${no1Name.html}</div>
              <div style="margin-top:6px;display:flex;gap:8px;align-items:center;">
                <span class="pill pill-gold">${getCountryName(core, no1.country, no1.flag)}</span>
                ${moveBadge(no1.move)}
              </div>
            </div>
          </div>
        </div>
        <div class="no1-stats">
          <div><div class="no1-stat-label">${bi('世界积分', 'Points')}</div><div class="no1-stat-val">${num(no1.points)}</div></div>
          <div><div class="no1-stat-label">${bi('生涯战绩', 'Career W-L')}</div><div class="no1-stat-val">${no1Bio?.career ? `${no1Bio.career.w}-${no1Bio.career.l}` : '—'}</div></div>
          <div><div class="no1-stat-label">${bi('生涯冠军', 'Titles')}</div><div class="no1-stat-val" style="color:var(--gold)">${num(no1Titles)}</div></div>
        </div>
      </a>` : ''}
    </section>

    <section class="grid-kpi" style="margin-bottom:22px;">
      <div class="kpi-card" style="--kpi-color:var(--gold)">
        <div class="kpi-label">${bi('排名球员', 'Ranked Players')}</div>
        <div class="kpi-val">${num(players.length)}</div>
        <div class="kpi-sub">${bi('ATP 单打排名', 'ATP Singles')}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--hard)">
        <div class="kpi-label">${bi('赛季主赛程', 'Main Events')}</div>
        <div class="kpi-val">${num(events.length)}</div>
        <div class="kpi-sub">${bi(`${completed.length} 站已完赛`, `${completed.length} completed`)}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--optic)">
        <div class="kpi-label">${bi('待开赛程', 'Upcoming')}</div>
        <div class="kpi-val">${num(upcoming.length)}</div>
        <div class="kpi-sub">${bi('未完赛赛事', 'Scheduled')}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--clay)">
        <div class="kpi-label">${bi('本季胜场领跑', 'Season Wins Leader')}</div>
        <div class="kpi-val">${num(leaderboards.boards?.[0]?.rows?.[0]?.value)}</div>
        <div class="kpi-sub">${esc(leaderboards.boards?.[0]?.rows?.[0]?.name || '—')}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--grass)">
        <div class="kpi-label">${bi('传奇名宿档案', 'Legends Vault')}</div>
        <div class="kpi-val">18</div>
        <div class="kpi-sub">${bi('费德勒 / 阿加西等', 'Federer, Agassi…')}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--indoor)">
        <div class="kpi-label">${bi('交互分析模块', 'Interactive Labs')}</div>
        <div class="kpi-val">7</div>
        <div class="kpi-sub">${bi('AI预测 · 雷达 · 签表', 'AI · Radar · Draws')}</div>
      </div>
    </section>

    <section class="grid-2">
      <div class="card">
        <div class="section-head">
          <h2 class="section-title">${bi('ATP 世界前十', 'ATP Top 10')}</h2>
          <a href="#rankings" class="pill pill-neutral">${bi('查看完整 Top 300 →', 'Full Top 300 →')}</a>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>${bi('球员', 'Player')}</th>
                <th>${bi('变化', 'Move')}</th>
                <th style="text-align:right">${bi('积分', 'Points')}</th>
              </tr>
            </thead>
            <tbody>
              ${players.slice(0, 10).map((p) => {
                const nm = getPlayerName(core, p.id, p.name);
                return `
                  <tr>
                    <td class="mono" style="font-weight:700;color:${p.rank <= 3 ? 'var(--gold)' : 'var(--text-dim)'}">${p.rank}</td>
                    <td>
                      <a href="#player/${p.id}" class="player-link">
                        ${avatarImg(core, p.id, p.name)}
                        <span class="bi-stack">${nm.html}</span>
                      </a>
                    </td>
                    <td>${moveBadge(p.move)}</td>
                    <td class="mono" style="text-align:right;font-weight:600;color:var(--text-hi)">${num(p.points)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title">${bi('近期冠军墙', 'Recent Champions')}</h2>
          <a href="#calendar" class="pill pill-neutral">${bi('全部赛程与签表 →', 'All Events & Draws →')}</a>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;">
          ${champions.slice(-8).reverse().map((ev) => {
            const wId = ev.winner?.id;
            const cName = wId ? getPlayerName(core, wId, ev.winner.name) : { html: esc(ev.winner?.name || '—') };
            return `
              <div class="card card-tight" style="background:var(--bg-2);box-shadow:none;">
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                  ${avatarImg(core, wId, ev.winner?.name)}
                  <div style="min-width:0;">
                    ${wId ? `<a href="#player/${wId}" class="bi-stack" style="font-weight:700;color:var(--text-hi);font-size:13.5px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">🏆 ${cName.html}</a>` : `<span style="font-weight:700;">🏆 ${cName.html}</span>`}
                    <span class="mono" style="font-size:11px;color:var(--text-dim)">${esc(ev.date || '')}</span>
                  </div>
                </div>
                <div style="font-size:12.5px;color:var(--text);margin-bottom:6px;">${getTournamentName(core, ev.name)}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${levelBadge(ev.level)}
                  ${surfaceBadge(ev.surface)}
                  ${ev.prize ? `<span class="pill pill-gold">${money(ev.prize, ev.currency)}</span>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;
}
