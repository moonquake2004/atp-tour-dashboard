/**
 * ATP Tour Data Center — Data Store & Tennis Analytics Engine
 * Progressive lazy-loading over /data/*.json (works in both /web/ and GitHub Pages docs/).
 */

const BASE = location.pathname.includes('/web/') ? '../data/' : './data/';

const cache = {
  core: null,
  records: null,
  daily: null,
  h2h: null,
  events: null,
  formRows: null,
};

async function fetchJSON(file) {
  const res = await fetch(BASE + file);
  if (!res.ok) throw new Error(`Failed to load ${file}: ${res.status}`);
  return res.json();
}

export async function loadCore() {
  if (cache.core) return cache.core;
  cache.core = (async () => {
    const [rankings, calendar, zh, leaderboards, bios, titles] = await Promise.all([
      fetchJSON('rankings-singles.json'),
      fetchJSON('calendar.json'),
      fetchJSON('zh.json'),
      fetchJSON('leaderboards.json'),
      fetchJSON('bios.json'),
      fetchJSON('titles.json'),
    ]);
    const playerById = new Map();
    for (const p of rankings.players || []) {
      playerById.set(String(p.id), p);
    }
    const season = leaderboards.season || 2026;
    return { rankings, calendar, zh, leaderboards, bios, titles, playerById, season };
  })();
  return cache.core;
}

export async function loadRecords() {
  if (cache.records) return cache.records;
  cache.records = (async () => {
    const [seasonRecords, legends, seasonStats, rankingHistory] = await Promise.all([
      fetchJSON('season-records.json'),
      fetchJSON('legends.json'),
      fetchJSON('season-stats.json').catch(() => ({})),
      fetchJSON('ranking-history.json').catch(() => ({})),
    ]);
    return { seasonRecords, legends, seasonStats, rankingHistory };
  })();
  return cache.records;
}

export async function loadDaily() {
  if (cache.daily) return cache.daily;
  cache.daily = fetchJSON('results-daily.json');
  return cache.daily;
}

export async function loadH2H() {
  if (cache.h2h) return cache.h2h;
  cache.h2h = (async () => {
    const [h2h, names] = await Promise.all([
      fetchJSON('h2h.json'),
      fetchJSON('h2h-names.json'),
    ]);
    return { h2h, names };
  })();
  return cache.h2h;
}

export async function loadEvents() {
  if (cache.events) return cache.events;
  cache.events = fetchJSON('event-matches.json');
  return cache.events;
}

// ============================================================================
// Formatting & Localization Helpers
// ============================================================================

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function bi(zh, en) {
  if (!zh && !en) return '';
  if (!en || zh === en) return `<span class="cn">${esc(zh)}</span><span class="en">${esc(zh)}</span>`;
  return `<span class="cn">${esc(zh)}</span><span class="en">${esc(en)}</span>`;
}

export function num(n) {
  if (n === null || n === undefined || n === '') return '—';
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString('en-US') : '—';
}

export function pct(v, digits = 1) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
  return Number(v).toFixed(digits) + '%';
}

export function money(v, cur = 'USD') {
  if (!v && v !== 0) return '—';
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return '—';
  const sym = cur === 'EUR' ? '€' : cur === 'AUD' ? 'A$' : '$';
  if (n >= 1_000_000) return sym + (n / 1_000_000).toFixed(2) + 'M';
  if (n >= 1_000) return sym + Math.round(n / 1_000).toLocaleString('en-US') + 'K';
  return sym + n.toLocaleString('en-US');
}

export function avatarImg(core, id, name = '', cls = 'avatar', photoHint = '') {
  const bio = core?.bios?.[String(id)];
  const ph = bio?.photo || photoHint;
  const url = ph ? (ph.startsWith('http') ? ph : `https://www.tennisexplorer.com${ph}`) : '';
  const fallback = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#142742"/><text x="32" y="39" text-anchor="middle" fill="#92a7c2" font-family="sans-serif" font-size="22" font-weight="700">${(name || '?').slice(0, 1).toUpperCase()}</text></svg>`
  )}`;
  return `<img class="${cls}" src="${url || fallback}" alt="${esc(name)}" loading="lazy" onerror="this.onerror=null;this.src='${fallback}'" />`;
}

export function getPlayerName(core, id, fallbackName = '') {
  const sid = String(id);
  const zhName = core?.zh?.players?.[sid];
  const p = core?.playerById?.get(sid) || core?.bios?.[sid];
  const enName = p?.name || fallbackName || sid;
  if (zhName && zhName !== enName) {
    return { zh: zhName, en: enName, html: `${bi(zhName, enName)}` };
  }
  return { zh: enName, en: enName, html: `<span>${esc(enName)}</span>` };
}

export function getCountryName(core, country, flag = '') {
  const c = String(country || '').trim();
  const f = String(flag || '').trim();
  const enLabel = f || c;
  if (!c && !f) return '—';
  const zhC = core?.zh?.countries?.[c];
  if (zhC && zhC !== enLabel) return bi(zhC, enLabel);
  return `<span>${esc(enLabel)}</span>`;
}

export function getTournamentName(core, name) {
  const zhName = core?.zh?.tournaments?.[name];
  if (zhName && zhName !== name) return bi(zhName, name);
  return `<span>${esc(name)}</span>`;
}

export function surfaceBadge(sfc) {
  const s = String(sfc || '').toUpperCase();
  if (s.includes('CLAY')) return `<span class="pill pill-clay">${bi('红土', 'Clay')}</span>`;
  if (s.includes('GRASS')) return `<span class="pill pill-grass">${bi('草地', 'Grass')}</span>`;
  if (s.includes('INDOOR')) return `<span class="pill pill-indoor">${bi('室内硬地', 'Indoors')}</span>`;
  if (s.includes('HARD')) return `<span class="pill pill-hard">${bi('硬地', 'Hard')}</span>`;
  return `<span class="pill pill-neutral">${esc(sfc || '—')}</span>`;
}

export function levelBadge(lvl) {
  const s = String(lvl || '').toUpperCase();
  if (s.includes('GRAND SLAM') || s === 'GS') return `<span class="pill pill-gold">${bi('大满贯', 'Grand Slam')}</span>`;
  if (s.includes('1000') || s.includes('MASTERS')) return `<span class="pill pill-optic">ATP 1000</span>`;
  if (s.includes('500')) return `<span class="pill pill-hard">ATP 500</span>`;
  if (s.includes('250')) return `<span class="pill pill-neutral">ATP 250</span>`;
  if (s.includes('FINALS')) return `<span class="pill pill-gold">${bi('年终总决赛', 'Finals')}</span>`;
  if (s.includes('CHALLENGER')) return `<span class="pill pill-neutral">${bi('挑战赛', 'Challenger')}</span>`;
  return `<span class="pill pill-neutral">${esc(lvl || 'Tour')}</span>`;
}

export function moveBadge(move) {
  if (move === null || move === undefined || move === '') return `<span class="move-flat">—</span>`;
  const m = Number(move);
  if (!Number.isFinite(m)) return `<span class="move-flat">—</span>`;
  if (m > 0) return `<span class="move-up">▲${m}</span>`;
  if (m < 0) return `<span class="move-down">▼${Math.abs(m)}</span>`;
  return `<span class="move-flat" title="本周排名无变化 / No change this week">0</span>`;
}

export function formatScoreChips(scoreVal, highlightWin = true) {
  if (!scoreVal) return '<span class="mono" style="color:var(--text-mute)">—</span>';
  const tokens = Array.isArray(scoreVal)
    ? scoreVal.map(String)
    : String(scoreVal).trim().split(/\s+/).filter(Boolean);
  return `<span class="score-sets">${tokens.map((tok) => {
    const cls = highlightWin ? 'set-chip win-set' : 'set-chip';
    return `<span class="${cls}">${esc(tok)}</span>`;
  }).join('')}</span>`;
}

export function estimateEventPayouts(ev) {
  const total = Number(ev?.prize || 0);
  if (!total) return null;
  const lvl = String(ev.level || '').toUpperCase();
  let champRatio = 0.145;
  let runnerRatio = 0.085;
  if (lvl.includes('GRAND SLAM')) { champRatio = 0.052; runnerRatio = 0.026; }
  else if (lvl.includes('1000')) { champRatio = 0.135; runnerRatio = 0.072; }
  else if (lvl.includes('500')) { champRatio = 0.185; runnerRatio = 0.10; }
  else if (lvl.includes('250')) { champRatio = 0.15; runnerRatio = 0.088; }
  else if (lvl.includes('CHALLENGER')) { champRatio = 0.138; runnerRatio = 0.081; }
  return {
    total,
    currency: ev.currency || 'USD',
    champion: Math.round(total * champRatio),
    runnerUp: Math.round(total * runnerRatio),
  };
}

// ============================================================================
// ATP Analytics Engine
// ============================================================================

export function computeAtpRadarAxes(bio, seasonRec, titlesArr) {
  const clamp = (v) => Math.max(15, Math.min(99, Math.round(v)));
  const cbs = bio?.careerBySurface || {};
  const rateOf = (obj) => {
    const w = Number(obj?.w || 0);
    const l = Number(obj?.l || 0);
    return w + l >= 5 ? (w / (w + l)) * 100 : 50;
  };

  const hard = clamp(rateOf(cbs.Hard) * 1.15);
  const clay = clamp(rateOf(cbs.Clay) * 1.15);
  const grass = clamp(rateOf(cbs.Grass) * 1.15);
  const indoors = clamp(rateOf(cbs.Indoors) * 1.15);

  const cw = Number(bio?.career?.w || 0);
  const cl = Number(bio?.career?.l || 0);
  const cPct = cw + cl > 0 ? (cw / (cw + cl)) * 100 : 50;
  const tCount = Array.isArray(titlesArr) ? titlesArr.length : 0;
  const pedigree = clamp(cPct * 0.9 + Math.min(28, tCount * 1.8));

  return [
    { key: 'hard', zh: '硬地战力', en: 'Hard', val: hard },
    { key: 'clay', zh: '红土战力', en: 'Clay', val: clay },
    { key: 'grass', zh: '草地战力', en: 'Grass', val: grass },
    { key: 'indoors', zh: '室内硬地', en: 'Indoors', val: indoors },
    { key: 'pedigree', zh: '冠军成色', en: 'Pedigree', val: pedigree },
  ];
}

export function getPlayerDailyMatches(daily, playerId, limit = 60) {
  const pid = String(playerId);
  const out = [];
  const dates = Object.keys(daily || {}).sort((a, b) => b.localeCompare(a));
  for (const d of dates) {
    const dayObj = daily[d];
    for (const m of dayObj?.matches || []) {
      const wId = String(m.winner?.id || '');
      const lId = String(m.loser?.id || '');
      if (wId === pid || lId === pid) {
        out.push({
          date: d,
          tournament: m.tournament,
          tournamentPath: m.tournamentPath,
          won: wId === pid,
          opponent: wId === pid ? m.loser : m.winner,
          score: m.score,
          sets: m.sets,
        });
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
}

export function computeAtpFormLeaderboard(core, daily) {
  if (cache.formRows) return cache.formRows;
  const byPlayer = new Map();
  const dates = Object.keys(daily || {}).sort((a, b) => b.localeCompare(a));

  for (const d of dates) {
    for (const m of daily[d]?.matches || []) {
      const wId = String(m.winner?.id || '');
      const lId = String(m.loser?.id || '');
      if (core.playerById.has(wId)) {
        const arr = byPlayer.get(wId) || [];
        if (arr.length < 15) { arr.push({ won: true, oppRank: core.playerById.get(lId)?.rank || 350 }); byPlayer.set(wId, arr); }
      }
      if (core.playerById.has(lId)) {
        const arr = byPlayer.get(lId) || [];
        if (arr.length < 15) { arr.push({ won: false, oppRank: core.playerById.get(wId)?.rank || 350 }); byPlayer.set(lId, arr); }
      }
    }
  }

  const rows = [];
  for (const p of (core.rankings.players || []).slice(0, 120)) {
    const arr = byPlayer.get(String(p.id)) || [];
    const last10 = arr.slice(0, 10);
    if (last10.length < 5) continue;
    let pts = 0, maxPts = 0, wins = 0;
    for (let i = 0; i < last10.length; i++) {
      const rw = 1.25 - i * 0.05;
      const ow = last10[i].oppRank <= 10 ? 1.5 : last10[i].oppRank <= 30 ? 1.25 : 1.0;
      maxPts += rw * ow;
      if (last10[i].won) { wins++; pts += rw * ow; }
    }
    let streak = 0;
    for (const x of arr) {
      if (streak === 0) streak = x.won ? 1 : -1;
      else if (streak > 0 && x.won) streak++;
      else if (streak < 0 && !x.won) streak--;
      else break;
    }
    rows.push({
      id: p.id,
      name: p.name,
      rank: p.rank,
      formScore: Math.round((pts / Math.max(0.1, maxPts)) * 100),
      wins,
      total: last10.length,
      streak,
      last10: last10.map((x) => (x.won ? 'W' : 'L')),
    });
  }
  rows.sort((a, b) => b.formScore - a.formScore || b.streak - a.streak);
  cache.formRows = rows;
  return rows;
}

// ============================================================================
// WTA-Parity Fan Telemetry & Special Insights for ATP (from results-daily.json)
// ============================================================================

export async function getAtpDeepLeaderboards() {
  if (cache.deepBoards) return cache.deepBoards;
  const [core, daily] = await Promise.all([loadCore(), loadDaily()]);

  const leftyIds = new Set(
    Object.entries(core.bios || {})
      .filter(([, b]) => String(b.hand || '').toLowerCase().includes('left'))
      .map(([id]) => id)
  );

  const stats = new Map();
  const ensure = (id) => {
    let s = stats.get(id);
    if (!s) {
      s = { tbW: 0, tbL: 0, decW: 0, decL: 0, t10W: 0, t10L: 0, cbW: 0, lostS1: 0, bagels: 0, leftW: 0, leftL: 0 };
      stats.set(id, s);
    }
    return s;
  };

  for (const dayObj of Object.values(daily || {})) {
    for (const m of dayObj?.matches || []) {
      const wId = String(m.winner?.id || '');
      const lId = String(m.loser?.id || '');
      const sets = Array.isArray(m.score) ? m.score.map(String) : [];
      if (!sets.length) continue;

      const wTracked = core.playerById.has(wId);
      const lTracked = core.playerById.has(lId);
      const wRank = core.playerById.get(wId)?.rank || 999;
      const lRank = core.playerById.get(lId)?.rank || 999;

      if (wTracked) {
        const sw = ensure(wId);
        if (lRank <= 10) sw.t10W++;
        if (leftyIds.has(lId)) sw.leftW++;
        if (sets.length === 3 || sets.length === 5) sw.decW++;
        const s1 = sets[0]?.match(/^(\d+)-(\d+)/);
        if (s1 && Number(s1[1]) < Number(s1[2])) { sw.lostS1++; sw.cbW++; }
        for (const tok of sets) {
          if (tok.startsWith('7-6')) sw.tbW++;
          else if (tok.startsWith('6-7')) sw.tbL++;
          if (tok.startsWith('6-0')) sw.bagels++;
        }
      }

      if (lTracked) {
        const sl = ensure(lId);
        if (wRank <= 10) sl.t10L++;
        if (leftyIds.has(wId)) sl.leftL++;
        if (sets.length === 3 || sets.length === 5) sl.decL++;
        const s1 = sets[0]?.match(/^(\d+)-(\d+)/);
        if (s1 && Number(s1[1]) > Number(s1[2])) { sl.lostS1++; }
        for (const tok of sets) {
          if (tok.startsWith('7-6')) sl.tbL++;
          else if (tok.startsWith('6-7')) sl.tbW++;
          if (tok.startsWith('0-6')) sl.bagels++;
        }
      }
    }
  }

  const out = { tiebreak: [], decider: [], top10: [], comeback: [], bagels: [], vsLefty: [] };
  for (const p of core.rankings.players || []) {
    const s = stats.get(String(p.id));
    if (!s) continue;
    const pushPct = (arr, w, l, min) => {
      const tot = w + l;
      if (tot >= min) arr.push({ id: p.id, name: p.name, rank: p.rank, val: (w / tot) * 100, label: `${((w / tot) * 100).toFixed(1)}% (${w}-${l})` });
    };
    pushPct(out.tiebreak, s.tbW, s.tbL, 10);
    pushPct(out.decider, s.decW, s.decL, 8);
    pushPct(out.top10, s.t10W, s.t10L, 4);
    pushPct(out.comeback, s.cbW, s.lostS1 - s.cbW, 8);
    pushPct(out.vsLefty, s.leftW, s.leftL, 6);
    if (s.bagels >= 3) out.bagels.push({ id: p.id, name: p.name, rank: p.rank, val: s.bagels, label: `${s.bagels} 颗蛋` });
  }

  for (const k of Object.keys(out)) {
    out[k].sort((a, b) => b.val - a.val);
    out[k] = out[k].slice(0, 12);
  }
  cache.deepBoards = out;
  return out;
}

export async function getAtpServeLeaders() {
  if (cache.serveLeaders) return cache.serveLeaders;
  const [core, records] = await Promise.all([loadCore(), loadRecords()]);
  const dominance = [];
  const aceDf = [];
  const aces = [];
  for (const p of core.rankings.players || []) {
    const st = records.seasonStats?.[String(p.id)];
    if (!st || Number(st.matches || 0) < 10) continue;
    const dom = Number(st.serviceGamesWonPct || 0) + Number(st.returnGamesWonPct || 0) - 100;
    dominance.push({ id: p.id, name: p.name, val: dom, label: `${dom >= 0 ? '+' : ''}${dom.toFixed(1)}%` });
    aces.push({ id: p.id, name: p.name, val: Number(st.aces || 0), label: `${st.aces} (${st.matches}场)` });
    if (Number(st.doubleFaults || 0) >= 10) {
      const r = Number(st.aces || 0) / Number(st.doubleFaults || 1);
      aceDf.push({ id: p.id, name: p.name, val: r, label: `${r.toFixed(2)} (${st.aces}/${st.doubleFaults})` });
    }
  }
  dominance.sort((a, b) => b.val - a.val);
  aceDf.sort((a, b) => b.val - a.val);
  aces.sort((a, b) => b.val - a.val);
  cache.serveLeaders = { dominance: dominance.slice(0, 12), aceDf: aceDf.slice(0, 12), aces: aces.slice(0, 12) };
  return cache.serveLeaders;
}
