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
import { odometerHTML } from '../motion.js';

function radialGaugeSVG(pctVal, color = 'var(--optic)') {
  const r = 18;
  const circ = +(2 * Math.PI * r).toFixed(2);
  const clamped = Math.max(0, Math.min(100, Number(pctVal || 0)));
  const offset = +(circ * (1 - clamped / 100)).toFixed(2);
  return `
    <svg class="radial-gauge" viewBox="0 0 46 46" aria-hidden="true">
      <circle class="radial-gauge-bg" cx="23" cy="23" r="${r}" />
      <circle class="radial-gauge-fg" cx="23" cy="23" r="${r}" stroke="${color}"
        stroke-dasharray="${circ}" stroke-dashoffset="${circ}" data-gauge-offset="${offset}" />
    </svg>
  `;
}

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
  const top3 = players.slice(0, 3);
  const winsLeader = leaderboards.boards?.[0]?.rows?.[0];
  const completionPct = events.length ? Math.round((completed.length / events.length) * 100) : 0;
  const leaderWinPct = winsLeader?.winPct ? Math.round(winsLeader.winPct) : 85;

  root.innerHTML = `
    <section class="hero-stage">
      <div class="card hero-command-card studio-glass-card aviation-grid">
        <svg class="hero-arc-svg" viewBox="0 0 320 150" fill="none" aria-hidden="true">
          <path d="M 10 130 Q 155 15 310 72" stroke="url(#heroArcGrad)" stroke-width="2" stroke-dasharray="360" stroke-dashoffset="360" class="chart-line-anim" />
          <circle cx="310" cy="72" r="4" fill="var(--optic)" class="chart-dot-anim" />
          <defs>
            <linearGradient id="heroArcGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="var(--hard)" stop-opacity="0.2" />
              <stop offset="100%" stop-color="var(--optic)" stop-opacity="0.95" />
            </linearGradient>
          </defs>
        </svg>

        <div class="hero-command-top">
          <div style="flex:1;min-width:260px;">
            <div class="hero-eyebrow"><span class="live-dot"></span> ${bi(`${season} ATP 巡回赛指挥台`, `${season} ATP COMMAND STAGE`)}</div>
            <h1 class="hero-title">${bi('男子职业网球数据中心', 'ATP Tour Data Center')}</h1>
            <p class="hero-desc">
              ${bi(
                '集 ATP 单打世界排名、多赛季场地胜率曲线、五维场地雷达、AI 赛果预测、任意双人 H2H 实验室、传奇名宿殿堂与交互式树状签表于一体。',
                'Unified analytics for ATP singles rankings, multi-season surface trajectories, 5-axis radar, AI match predictor, any-vs-any H2H lab, Legends Vault, and interactive bracket draws.'
              )}
            </p>
          </div>
          ${no1 ? `
          <div class="hero-odo-block" style="text-align:right;">
            <div class="hero-odo-num">${odometerHTML(num(no1.points))}</div>
            <div class="hero-odo-label">${bi('世界第一实时积分', 'ATP NO.1 LIVE POINTS')}</div>
          </div>` : ''}
        </div>

        <div class="fanned-stack-wrap">
          <div class="fanned-stack-label">${bi('现役三巨头 · 悬停展开 · 点击直达档案', 'TOP 3 CONTENDERS · HOVER TO FAN · CLICK FOR PROFILE')}</div>
          <div class="fanned-stack">
            ${top3.map((p) => {
              const nm = getPlayerName(core, p.id, p.name);
              const tCnt = (core.titles[String(p.id)] || []).length;
              return `
                <a href="#player/${p.id}" class="fanned-card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                    <span class="mono" style="font-size:11px;font-weight:700;color:${p.rank === 1 ? 'var(--gold)' : 'var(--optic)'};">ATP #${p.rank}</span>
                    <span class="pill pill-neutral" style="padding:1px 7px;font-size:10px;">${getCountryName(core, p.country, p.flag)}</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:10px;">
                    ${avatarImg(core, p.id, p.name)}
                    <div style="min-width:0;">
                      <div class="bi-stack" style="font-weight:700;font-size:13.5px;color:var(--text-hi);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${nm.html}</div>
                      <div class="mono" style="font-size:11px;color:var(--text-dim);">${num(p.points)} pts · ${tCnt} ${bi('冠', 'titles')}</div>
                    </div>
                  </div>
                </a>
              `;
            }).join('')}
          </div>
        </div>

        <div class="hero-meta-row">
          <div>${bi('排名更新周', 'Rankings Week')}<strong>${esc(rankings.asOf || '—')}</strong></div>
          <div>${bi('主巡回赛站数', 'Main Tour Events')}<strong>${odometerHTML(events.length)}</strong></div>
          <div>${bi('已决出冠军', 'Titles Decided')}<strong>${odometerHTML(champions.length)}</strong></div>
          <div>${bi('待开赛程', 'Upcoming')}<strong>${odometerHTML(upcoming.length)}</strong></div>
        </div>
      </div>

      <div class="hero-right-col">
        ${no1 ? `
        <a href="#player/${no1.id}" class="card no1-spotlight studio-glass-card">
          <div>
            <div class="no1-label">ATP WORLD NO.1 · ${bi('现役世界第一', 'TOP RANKED')}</div>
            <div class="no1-top" style="margin-top:12px;">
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
            <div><div class="no1-stat-label">${bi('世界积分', 'Points')}</div><div class="no1-stat-val">${odometerHTML(num(no1.points))}</div></div>
            <div><div class="no1-stat-label">${bi('生涯战绩', 'Career W-L')}</div><div class="no1-stat-val">${no1Bio?.career ? `${no1Bio.career.w}-${no1Bio.career.l}` : '—'}</div></div>
            <div><div class="no1-stat-label">${bi('生涯冠军', 'Titles')}</div><div class="no1-stat-val" style="color:var(--gold)">${odometerHTML(no1Titles)}</div></div>
          </div>
        </a>` : ''}

        <div class="telemetry-matrix-outer">
          <a href="#rankings" class="telemetry-tile">
            <div>
              <div class="kpi-label">${bi('排名深度', 'Ranked Depth')}</div>
              <div class="kpi-val">${odometerHTML(players.length)}</div>
              <div class="kpi-sub">${bi('ATP 单打 Top 300', 'ATP Singles')}</div>
            </div>
            ${radialGaugeSVG(100, 'var(--gold)')}
          </a>
          <a href="#calendar" class="telemetry-tile">
            <div>
              <div class="kpi-label">${bi('赛季完赛率', 'Season Progress')}</div>
              <div class="kpi-val">${odometerHTML(completionPct, { suffix: '%' })}</div>
              <div class="kpi-sub">${completed.length} / ${events.length} ${bi('站', 'events')}</div>
            </div>
            ${radialGaugeSVG(completionPct, 'var(--hard)')}
          </a>
          <a href="#analytics" class="telemetry-tile">
            <div>
              <div class="kpi-label">${bi('本季胜场领跑', 'Wins Leader')}</div>
              <div class="kpi-val">${odometerHTML(winsLeader?.value ?? 0)}</div>
              <div class="kpi-sub">${esc(winsLeader?.name || '—')}</div>
            </div>
            ${radialGaugeSVG(leaderWinPct, 'var(--optic)')}
          </a>
          <a href="#analytics" class="telemetry-tile">
            <div>
              <div class="kpi-label">${bi('传奇名宿档案', 'Legends Vault')}</div>
              <div class="kpi-val">${odometerHTML(18)}</div>
              <div class="kpi-sub">${bi('7 大交互分析模块', '7 Interactive Labs')}</div>
            </div>
            ${radialGaugeSVG(92, 'var(--grass)')}
          </a>
        </div>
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
              <div class="card card-tight studio-glass-card" style="background:var(--bg-2);box-shadow:none;">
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
