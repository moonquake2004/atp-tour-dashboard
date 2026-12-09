/**
 * Studio UI Motion Engine (Vanilla ESM)
 * Tactile spring physics, zero-rerender 3D tilt glass cards,
 * vertical-reel mechanical odometers, and shared-layout sliding pills.
 */

const REDUCED_MOTION = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Render a vertical-reel mechanical odometer HTML string.
 * Each digit 0-9 lives in an overflow-hidden vertical mask.
 */
export function odometerHTML(value, { prefix = '', suffix = '' } = {}) {
  const str = String(value ?? '0');
  const cols = [...str]
    .map((ch, idx) => {
      if (/\d/.test(ch)) {
        const d = Number(ch);
        const digits = '0123456789'
          .split('')
          .map((n) => `<span class="odo-digit">${n}</span>`)
          .join('');
        return `<span class="odo-col" data-target="${d}" data-delay="${idx * 45}"><span class="odo-reel" style="transform:translateY(0%)">${digits}</span></span>`;
      }
      return `<span class="odo-sep">${ch}</span>`;
    })
    .join('');

  return `<span class="odo-wrap" aria-label="${prefix}${str}${suffix}">${prefix ? `<span class="odo-affix">${prefix}</span>` : ''}${cols}${suffix ? `<span class="odo-affix">${suffix}</span>` : ''}</span>`;
}

/**
 * Trigger staggered vertical-reel settle on all un-animated odometers inside root.
 */
export function animateOdometers(root = document) {
  const cols = root.querySelectorAll('.odo-col[data-target]');
  if (!cols.length) return;
  const reduced = REDUCED_MOTION();
  requestAnimationFrame(() => {
    cols.forEach((col) => {
      const target = Number(col.dataset.target || 0);
      const delay = reduced ? 0 : Number(col.dataset.delay || 0);
      const reel = col.querySelector('.odo-reel');
      if (!reel) return;
      reel.style.transitionDelay = `${delay}ms`;
      reel.style.transform = `translateY(-${target * 10}%)`;
      col.removeAttribute('data-target');
    });
  });
}

/**
 * Animate SVG radial gauges and pathLength arcs on mount.
 */
export function animateRadialGauges(root = document) {
  const arcs = root.querySelectorAll('[data-gauge-offset]');
  if (!arcs.length) return;
  requestAnimationFrame(() => {
    arcs.forEach((el, idx) => {
      const target = el.dataset.gaugeOffset;
      el.style.transitionDelay = `${idx * 65}ms`;
      el.style.strokeDashoffset = target;
    });
  });
}

/**
 * Zero-rerender 3D spring-tilt + radial specular highlight for .studio-glass-card.
 * Uses requestAnimationFrame spring interpolation on CSS custom properties only.
 */
export function attachStudioTilt(root = document) {
  if (REDUCED_MOTION()) return;
  const cards = root.querySelectorAll('.studio-glass-card');
  cards.forEach((card) => {
    if (card.dataset.tiltBound) return;
    card.dataset.tiltBound = '1';

    let rx = 0;
    let ry = 0;
    let tx = 0;
    let ty = 0;
    let mx = 50;
    let my = 50;
    let tmx = 50;
    let tmy = 50;
    let op = 0;
    let top = 0;
    let rafId = null;

    const tick = () => {
      const k = 0.18;
      rx += (tx - rx) * k;
      ry += (ty - ry) * k;
      mx += (tmx - mx) * 0.22;
      my += (tmy - my) * 0.22;
      op += (top - op) * 0.2;

      card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      card.style.setProperty('--mx', `${mx.toFixed(1)}%`);
      card.style.setProperty('--my', `${my.toFixed(1)}%`);
      card.style.setProperty('--glow-op', op.toFixed(3));

      if (
        Math.abs(tx - rx) > 0.02 ||
        Math.abs(ty - ry) > 0.02 ||
        Math.abs(top - op) > 0.005
      ) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const start = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const maxTilt = card.classList.contains('hero-command-card') ? 4.5 : 6;
      tx = (0.5 - py) * maxTilt * 2;
      ty = (px - 0.5) * maxTilt * 2;
      tmx = px * 100;
      tmy = py * 100;
      top = 1;
      start();
    });

    card.addEventListener('pointerleave', () => {
      tx = 0;
      ty = 0;
      top = 0;
      start();
    });
  });
}

/**
 * Shared-layout sliding spring pill for .main-nav.
 */
export function updateNavSpringPill(navEl) {
  if (!navEl) return;
  let pill = navEl.querySelector('.nav-spring-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'nav-spring-pill';
    pill.setAttribute('aria-hidden', 'true');
    navEl.prepend(pill);
  }
  const active = navEl.querySelector('.nav-item.active');
  if (!active) {
    pill.style.opacity = '0';
    return;
  }
  const navRect = navEl.getBoundingClientRect();
  const actRect = active.getBoundingClientRect();
  if (!actRect.width) return;
  pill.style.opacity = '1';
  pill.style.width = `${actRect.width}px`;
  pill.style.height = `${actRect.height}px`;
  pill.style.transform = `translate3d(${actRect.left - navRect.left - 4}px, 0, 0)`;
}

/**
 * Shared-layout sliding spring pill for every .chip-group inside root.
 */
export function updateChipSpringPills(root = document) {
  root.querySelectorAll('.chip-group').forEach((group) => {
    const active = group.querySelector('.chip-btn.active');
    let pill = group.querySelector(':scope > .chip-spring-pill');
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'chip-spring-pill';
      pill.setAttribute('aria-hidden', 'true');
      group.prepend(pill);
    }
    if (!active) {
      pill.style.opacity = '0';
      return;
    }
    const gRect = group.getBoundingClientRect();
    const aRect = active.getBoundingClientRect();
    if (!aRect.width || !gRect.width) return;
    pill.style.opacity = '1';
    pill.style.width = `${aRect.width}px`;
    pill.style.height = `${aRect.height}px`;
    pill.style.transform = `translate3d(${aRect.left - gRect.left}px, ${aRect.top - gRect.top}px, 0)`;
  });
}

/**
 * Initialize all studio-motion behaviors for a newly rendered view.
 */
export function hydrateStudioMotion(root = document) {
  animateOdometers(root);
  animateRadialGauges(root);
  attachStudioTilt(root);
  updateChipSpringPills(root);
  requestAnimationFrame(() => updateChipSpringPills(root));
}
