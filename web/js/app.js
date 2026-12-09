import { avatarImg, esc, getCountryName, getPlayerName, getTournamentName, loadCore } from './data.js?v=20261209';
import { hydrateStudioMotion, updateNavSpringPill } from './motion.js?v=20261209';
import { renderAnalytics } from './views/analytics.js?v=20261209';
import { openDrawModal, renderCalendar } from './views/calendar.js?v=20261209';
import { renderH2H } from './views/h2h.js?v=20261209';
import { renderOverview } from './views/overview.js?v=20261209';
import { renderPlayers } from './views/players.js?v=20261209';
import { renderPredictor } from './views/predictor.js?v=20261209';
import { renderRankings } from './views/rankings.js?v=20261209';

const root = document.getElementById('appRoot');

function setLang(lang) {
  document.documentElement.setAttribute('data-lang', lang);
  localStorage.setItem('atp_lang', lang);
  document.querySelectorAll('.lang-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.setLang === lang);
  });
}
setLang(localStorage.getItem('atp_lang') || 'both');
document.querySelectorAll('.lang-btn').forEach((btn) => btn.addEventListener('click', () => { setLang(btn.dataset.setLang); route(); }));

const mobileBtn = document.getElementById('mobileMenuBtn');
const mobileNav = document.getElementById('mobileNav');
mobileBtn?.addEventListener('click', () => { mobileNav.hidden = !mobileNav.hidden; });

async function route() {
  const hash = (location.hash || '#overview').replace(/^#/, '');
  const parts = hash.split('/').filter(Boolean);
  const view = parts[0] || 'overview';

  document.querySelectorAll('.nav-item, .mobile-nav-item').forEach((el) => {
    const target = el.dataset.nav;
    const isPlayerRoute = view === 'player' && target === 'players';
    el.classList.toggle('active', target === view || isPlayerRoute);
  });
  updateNavSpringPill(document.querySelector('.main-nav'));
  if (mobileNav) mobileNav.hidden = true;

  root.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div><p>Loading ${esc(view)}…</p></div>`;

  try {
    if (view === 'overview') await renderOverview(root);
    else if (view === 'rankings') await renderRankings(root);
    else if (view === 'players') await renderPlayers(root, null);
    else if (view === 'player') await renderPlayers(root, parts[1]);
    else if (view === 'h2h') await renderH2H(root, parts[1], parts[2]);
    else if (view === 'predict') await renderPredictor(root, parts[1], parts[2]);
    else if (view === 'analytics') await renderAnalytics(root);
    else if (view === 'calendar') await renderCalendar(root);
    else await renderOverview(root);
    hydrateStudioMotion(root);
    requestAnimationFrame(() => updateNavSpringPill(document.querySelector('.main-nav')));
  } catch (err) {
    console.error(err);
    root.innerHTML = `<div class="card"><h2 style="color:var(--danger)">加载失败 · Load Error</h2><p class="section-sub" style="margin-top:8px;">${esc(err.message)}</p></div>`;
  }
}

window.addEventListener('hashchange', route);
window.addEventListener('resize', () => updateNavSpringPill(document.querySelector('.main-nav')));

const searchModal = document.getElementById('searchModal');
const searchInput = document.getElementById('globalSearchInput');
const searchResults = document.getElementById('globalSearchResults');

async function openSearch() {
  searchModal.hidden = false;
  searchInput.value = '';
  searchInput.focus();
  await updateSearchResults('');
}

async function updateSearchResults(q) {
  const core = await loadCore();
  const query = q.trim().toLowerCase();
  const players = (core.rankings.players || []).filter((p) => {
    if (!query) return p.rank <= 8;
    const zh = (core.zh?.players?.[String(p.id)] || '').toLowerCase();
    const zhC = (core.zh?.countries?.[p.country] || '').toLowerCase();
    return p.name.toLowerCase().includes(query) || zh.includes(query) || String(p.country || '').toLowerCase().includes(query) || zhC.includes(query);
  }).slice(0, 8);

  const events = (core.calendar.events || []).filter((e) => {
    if (!query) return false;
    const zh = (core.zh?.tournaments?.[e.name] || '').toLowerCase();
    return String(e.name || '').toLowerCase().includes(query) || zh.includes(query);
  }).slice(0, 5);

  let html = players.map((p) => {
    const nm = getPlayerName(core, p.id, p.name);
    return `
      <div class="search-hit" data-go="#player/${p.id}">
        <span style="display:flex;align-items:center;gap:10px;">
          ${avatarImg(core, p.id, p.name)}
          <span><strong>${esc(nm.zh)}</strong> <span style="color:var(--text-dim);font-size:12px;">${esc(p.name)}</span></span>
        </span>
        <span class="mono" style="color:var(--gold);font-size:12px;">#${p.rank} · ${getCountryName(core, p.country, p.flag)}</span>
      </div>
    `;
  }).join('');

  html += events.map((ev) => `
    <div class="search-hit" data-draw="${esc(ev.path)}">
      <span>🏆 ${getTournamentName(core, ev.name)}</span>
      <span class="mono" style="color:var(--text-dim);font-size:12px;">${ev.year} · ${esc(ev.surface)}</span>
    </div>
  `).join('');

  searchResults.innerHTML = html || `<div style="padding:20px;text-align:center;color:var(--text-mute);">无匹配结果 · No matches</div>`;
  searchResults.querySelectorAll('[data-go]').forEach((el) => { el.onclick = () => { searchModal.hidden = true; location.hash = el.dataset.go; }; });
  searchResults.querySelectorAll('[data-draw]').forEach((el) => { el.onclick = () => { searchModal.hidden = true; openDrawModal(core, el.dataset.draw); }; });
}

document.getElementById('openSearchBtn')?.addEventListener('click', openSearch);
document.getElementById('closeSearchBtn')?.addEventListener('click', () => { searchModal.hidden = true; });
searchModal?.addEventListener('click', (e) => { if (e.target === searchModal) searchModal.hidden = true; });
document.getElementById('drawModal')?.addEventListener('click', (e) => { if (e.target.id === 'drawModal') document.getElementById('drawModal').hidden = true; });
searchInput?.addEventListener('input', (e) => updateSearchResults(e.target.value));

window.addEventListener('keydown', (e) => {
  if ((e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'SELECT') ||
      ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
    e.preventDefault(); openSearch();
  }
  if (e.key === 'Escape') { searchModal.hidden = true; document.getElementById('drawModal').hidden = true; }
});

loadCore().then((core) => {
  const badge = document.getElementById('seasonBadge');
  if (badge) badge.textContent = `${core.season} ATP TELEMETRY`;
  const meta = document.getElementById('footerMeta');
  if (meta) meta.textContent = `Rankings week: ${core.rankings.asOf || ''} · Top ${core.rankings.players?.length || 300}`;
  route();
});
