// School OS by TEL Education: application shell.
// Boot, layout, hash router, delegated events, global search, notifications,
// role switcher, emergency banner and the hand-off to the story and tutorial.
import { V, me, role, can, prefs, savePrefs, STATIC, ws, state, subscribe, openWorkspace, syncStatus, syncNow, put, today, DEMO_USERS, ROLES } from './store.js';
import { views, nav, live, vs, resetViewState } from './registry.js';
import { actions, on, esc, icon, chip, avatar, toast, modal, drawer, closeAllOverlays, fmtRel, debounce, announce, btn, statusChip } from './ui.js';
import { MODULES, MODULE_MAP, STAFF_ROLES, ROLE_ORDER, subjName, fmtDate, userName, attendanceRec, isSchoolDay, schoolDaysBack, bookStatusLabel } from './shared/core.js';
import { initTooltips } from './charts.js';
import { resetPdfLogo } from './pdf.js';
import './modules/registers.js';
import './modules/ops.js';
import './modules/attendance.js';
import './modules/exbooks.js';
import './modules/academics.js';
import { approvalsWaiting, unreadCount } from './modules/comms.js';
import './modules/reports.js';
import './modules/dashboard.js';
import './modules/settings.js';
import { mail } from './modules/email.js';
import { playStory } from './story.js';
import { visitorPass, syncTomorrow, openGuide } from './visitor.js';
import { startTour, stopTour, tourActive, openContact } from './tutorial.js';

const $ = (s, r = document) => r.querySelector(s);
const ESSENTIALS = {
  principal: ['dashboard', 'approvals', 'checkins', 'substitutions', 'reports', 'emergency', 'announcements', 'email', 'calendar'],
  vice_principal: ['dashboard', 'substitutions', 'checkins', 'roomChanges', 'leaves', 'incidents', 'approvals', 'timetable'],
  coordinator: ['dashboard', 'syllabus', 'lessonPlans', 'exams', 'invigilation', 'marks', 'analytics', 'approvals'],
  teacher: ['dashboard', 'myday', 'attendance', 'exbooks', 'homework', 'marks', 'leaves', 'messages'],
  admin_staff: ['dashboard', 'checkins', 'email', 'inventory', 'maintenance', 'roomBooking', 'lostFound', 'parentComms'],
  student_leader: ['dashboard', 'timetable', 'exbooks', 'announcements', 'events', 'tasks', 'lostFound', 'messages'],
};
const ROLE_ICON = { principal: 'award', vice_principal: 'shield', coordinator: 'layers', teacher: 'book', admin_staff: 'box', student_leader: 'flag' };

// ------------------------------------------------------------------ logo
// The official TEL Education artwork is white on black. We turn brightness into
// transparency once, tint it, crop it, and cache the result on this device.
async function tintLogo(color) {
  const key = `schoolos:logo:${color}:v2`;
  const cached = localStorage.getItem(key);
  if (cached) return cached;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'assets/tel-logo.webp'; });
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const [r, gg, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    const lum = (d.data[i] * 0.299 + d.data[i + 1] * 0.587 + d.data[i + 2] * 0.114);
    const a = Math.max(0, Math.min(255, (lum - 40) * 1.25));
    d.data[i] = r; d.data[i + 1] = gg; d.data[i + 2] = b; d.data[i + 3] = a;
    if (a > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  g.putImageData(d, 0, 0);
  const pad = 6, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2;
  const out = document.createElement('canvas');
  const scale = Math.min(1, 640 / w);
  out.width = Math.round(w * scale); out.height = Math.round(h * scale);
  out.getContext('2d').drawImage(c, x0 - pad, y0 - pad, w, h, 0, 0, out.width, out.height);
  const url = out.toDataURL('image/png');
  try { localStorage.setItem(key, url); } catch { /* storage full: keep in memory */ }
  return url;
}
const LOGO = { ink: '', white: '', black: '' };
async function prepareLogos() {
  try { [LOGO.ink, LOGO.white, LOGO.black] = await Promise.all([tintLogo('#3B2F6B'), tintLogo('#FFFFFF'), tintLogo('#111111')]); }
  catch { LOGO.ink = LOGO.white = LOGO.black = new URL('assets/tel-logo.webp', document.baseURI).href; }
  applyAppearance();
}
export const logos = LOGO;

// ------------------------------------------------------------------ appearance
// Looks: pastel colour (default), white (black on white) and black (white on black).
export const LOOKS = { pastel: 'Pastel colour', white: 'White', black: 'Black' };
function setLook(look) { prefs.look = look; savePrefs(); applyAppearance(); renderChrome(); if ($('#main')) renderMain(true); toast(`Look: ${LOOKS[look]}`); }
function applyAppearance() {
  const h = document.documentElement;
  h.style.setProperty('--fs', String(prefs.fontScale || 1));
  h.classList.toggle('hc', !!prefs.contrast);
  h.classList.toggle('rm', !!prefs.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches);
  h.classList.toggle('dys', !!prefs.dyslexia);
  h.dataset.theme = ws().theme || 'lavender';
  const look = LOOKS[prefs.look] ? prefs.look : 'pastel';
  h.dataset.look = look;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', look === 'black' ? '#0E0E10' : look === 'white' ? '#F6F6F4' : '#FBF8F1');
  const schoolLogo = ws().logo || LOGO.ink;
  h.dataset.logo = schoolLogo;
  h.style.setProperty('--logo-ink', `url("${look === 'black' ? LOGO.white : look === 'white' ? LOGO.black : LOGO.ink}")`);
  h.style.setProperty('--logo-white', `url("${LOGO.white}")`);
  resetPdfLogo();
}
document.addEventListener('prefs:changed', () => { applyAppearance(); renderChrome(); renderMain(true); });

// ------------------------------------------------------------------ layout
function shellHTML() {
  return `<a class="skip-link" href="#main">Skip to main content</a>
  <aside class="sidebar" id="sidebar" aria-label="Main navigation"></aside>
  <div class="scrim" data-act="app.closeNav"></div>
  <div class="main-col">
    <header class="topbar" id="topbar"></header>
    <div id="banner" class="banner-host" role="region" aria-label="Urgent notices"></div>
    <main id="main" tabindex="-1"></main>
    <footer class="app-foot"><span class="foot-logo" aria-hidden="true"></span><span>School OS by TEL Education · ${esc(ws().session || '')} · Fictional demo data</span></footer>
  </div>
  <nav class="bottom-nav" id="bottom-nav" aria-label="Quick navigation"></nav>`;
}
const badgeFor = (id) => {
  if (id === 'approvals') return approvalsWaiting();
  if (id === 'messages') return unreadCount();
  if (id === 'emergency') return V.all('emergencies').filter((e) => e.active).length;
  if (id === 'email') return mail.alerts().length;
  return 0;
};
const navItem = (m) => { const n = badgeFor(m.id); return `<a class="nav-item ${nav.current === m.id ? 'on' : ''}" href="#/${m.id}" ${nav.current === m.id ? 'aria-current="page"' : ''} data-nav="${m.id}">${icon(m.icon, 18)}<span>${esc(m.title)}</span>${n ? `<b class="nav-badge ${m.id === 'emergency' ? 'urgent' : ''}">${n}</b>` : ''}</a>`; };
function renderSidebar() {
  const allowed = MODULES.filter((m) => can(m.id, 'view'));
  const ess = (ESSENTIALS[role()] || []).map((id) => MODULE_MAP[id]).filter((m) => m && can(m.id, 'view'));
  const rest = allowed.filter((m) => !ess.includes(m));
  const groups = [...new Set(rest.map((m) => m.group))];
  const simple = prefs.easyMode && ['teacher', 'student_leader'].includes(role());
  const u = me();
  $('#sidebar').innerHTML = `<div class="brand"><span class="brand-logo ${ws().logo ? 'custom' : ''}" role="img" aria-label="${esc(ws().logo ? ws().schoolName : 'TEL Education')}">${ws().logo ? `<img src="${esc(ws().logo)}" alt="">` : ''}</span><div class="brand-txt"><b>School OS</b><small>${esc(ws().shortName || ws().schoolName || '')}</small></div></div>
    <button type="button" class="role-card" data-act="app.rolePick" data-tour="role-switch" style="--rc:${ROLES[role()].color}">${avatar(u, 38)}<span class="rc-txt"><b>${esc(u?.name || '')}</b><small>${esc(ROLES[role()].label)} · switch</small></span>${icon('userSwap', 16)}</button>
    <nav class="nav-scroll">
      <div class="nav-group"><span class="nav-h">Your essentials</span>${ess.map(navItem).join('')}</div>
      ${simple ? `<details class="nav-more" ${groups.some((g) => rest.some((m) => m.group === g && m.id === nav.current)) ? 'open' : ''}><summary>${icon('grid', 16)} All modules (${rest.length})</summary>` : ''}
      ${groups.map((g) => `<div class="nav-group"><span class="nav-h">${esc(g)}</span>${rest.filter((m) => m.group === g).map(navItem).join('')}</div>`).join('')}
      ${simple ? '</details>' : ''}
    </nav>
    <div class="side-foot"><button type="button" class="side-cta" data-act="app.contact">${icon('award', 16)}<span>Bring School OS to your school</span></button><button type="button" class="side-link" data-act="app.tour">${icon('zap', 16)}<span>Guided tour</span></button><button type="button" class="side-link" data-act="app.story">${icon('play', 16)}<span>Watch the story</span></button></div>`;
}
function renderTopbar() {
  const s = syncStatus();
  const b = mail.badge();
  const notes = myNotifications();
  const unread = notes.filter((n) => !n.read).length;
  $('#topbar').innerHTML = `<button type="button" class="icon-btn menu-btn" data-act="app.openNav" aria-label="Open menu">${icon('menu')}</button>
    <button type="button" class="search-trigger" data-act="app.search" data-tour="search" aria-label="Search (Ctrl K)">${icon('search', 17)}<span>Search students, staff, records…</span><kbd>Ctrl K</kbd></button>
    <span class="grow"></span>
    <button type="button" class="pill pill-${s.tone}" data-act="app.go" data-to="#/settings/data" data-tip="${esc(s.detail || '')}" aria-label="Sync status: ${esc(s.label)}">${icon(s.tone === 'offline' ? 'cloudOff' : s.tone === 'sync' ? 'refresh' : 'cloud', 15, s.tone === 'sync' ? 'spin' : '')}<span>${esc(s.label)}</span></button>
    <button type="button" class="pill pill-mail tone-${b.tone}" data-act="app.go" data-to="#/settings/email" data-tip="${esc(b.detail || '')}" data-tour="email-mode">${icon('mail', 15)}<span>${esc(b.label.replace('Email: ', ''))}</span></button>
    <button type="button" class="role-pill" data-act="app.rolePick" data-tour="role-switch" style="--rc:${ROLES[role()].color}" aria-label="Demo role: ${esc(ROLES[role()].label)}. Switch role"><i></i><span>${esc(ROLES[role()].label)}</span>${icon('chevronDown', 14)}</button>
    <button type="button" class="icon-btn bell ${unread ? 'has' : ''}" data-act="app.notes" aria-label="Notifications, ${unread} unread" data-tour="bell">${icon('bell')}${unread ? `<b class="bell-n">${unread > 99 ? '99+' : unread}</b>` : ''}</button>
    <button type="button" class="icon-btn look-btn" data-act="app.look" data-tour="look" aria-label="Change look: now ${esc(LOOKS[prefs.look] || LOOKS.pastel)}" data-tip="Look: ${esc(LOOKS[prefs.look] || LOOKS.pastel)}. Click for ${esc(LOOKS[Object.keys(LOOKS)[(Object.keys(LOOKS).indexOf(prefs.look || 'pastel') + 1) % 3]])}">${icon('contrast')}</button>
    <button type="button" class="icon-btn" data-act="app.help" data-tour="help" aria-label="Help">${icon('help')}</button>`;
}
function renderBanner() {
  const act = V.all('emergencies').filter((e) => e.active).sort((a, b) => b.at - a.at);
  const off = !navigator.onLine;
  $('#banner').innerHTML = act.map((e) => `<div class="em-banner em-${e.level.toLowerCase()}" role="alert">${icon('alert', 20)}<div><b>${esc(e.level.toUpperCase())}: ${esc(e.title)}</b><span>${esc(e.body)}</span></div>${!e.acks?.[me()?.id] ? `<button type="button" class="btn btn-sm btn-light" data-act="em.ack" data-id="${e.id}">Acknowledge</button>` : `<span class="ack-ok">${icon('tick', 14)} Acknowledged</span>`}<button type="button" class="btn btn-sm btn-ghost-light" data-act="app.go" data-to="#/emergency">Details</button></div>`).join('')
    + (off ? `<div class="offline-strip">${icon('cloudOff', 16)}<span>You are offline. Keep working: everything is saved on this device and will sync when you reconnect.</span></div>` : '');
}
const SHORT = { dashboard: 'Home', myday: 'My Day', exbooks: 'Notebooks', checkins: 'Check-ins', substitutions: 'Covers', roomChanges: 'Rooms', lessonPlans: 'Plans', parentComms: 'Parents', labBooking: 'Labs', roomBooking: 'Rooms', lostFound: 'Lost & found', approvals: 'Approvals', emergency: 'Alerts', announcements: 'News', email: 'Email', reports: 'Reports' };
function renderBottomNav() {
  const ess = (ESSENTIALS[role()] || []).filter((id) => can(id, 'view')).slice(0, 4);
  $('#bottom-nav').innerHTML = ess.map((id) => { const m = MODULE_MAP[id]; const n = badgeFor(id); return `<a href="#/${id}" class="${nav.current === id ? 'on' : ''}">${icon(m.icon, 20)}<span>${esc(SHORT[id] || m.title.split(' ')[0])}</span>${n ? `<b class="nav-badge">${n}</b>` : ''}</a>`; }).join('') + `<button type="button" data-act="app.openNav">${icon('menu', 20)}<span>More</span></button>`;
}
function renderChrome() {
  if (!$('#sidebar')) return;
  renderSidebar(); renderTopbar(); renderBanner(); renderBottomNav();
  document.title = `${MODULE_MAP[nav.current]?.title || 'School OS'} · School OS · ${ws().shortName || ''}`;
}

// ------------------------------------------------------------------ router
function parseHash() {
  const parts = (location.hash || '#/dashboard').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return { id: parts[0] || 'dashboard', params: parts.slice(1) };
}
function focusKey(el) {
  const main = $('#main');
  if (!el || !main?.contains(el) || el === main) return null;
  if (el.id) return '#' + CSS.escape(el.id);
  let sel = el.tagName.toLowerCase();
  for (const a of ['data-act', 'data-input', 'data-change', 'data-k', 'data-id', 'data-s', 'data-t', 'data-sid', 'data-tab', 'name']) if (el.hasAttribute(a)) sel += `[${a}="${CSS.escape(el.getAttribute(a))}"]`;
  return sel;
}
let lastRoute = '';
function renderMain(keep = false) {
  const main = $('#main');
  if (!main) return;
  const { id, params } = parseHash();
  const routeKey = id + '/' + params.join('/');
  const sameRoute = routeKey === lastRoute;
  const preserve = keep || sameRoute;
  const ae = document.activeElement;
  const key = preserve ? focusKey(ae) : null;
  const sel = key && 'selectionStart' in ae ? [ae.selectionStart, ae.selectionEnd] : null;
  const scroll = window.scrollY;
  const inner = preserve ? [...main.querySelectorAll('[data-keep-scroll]')].map((x) => [x.dataset.keepScroll, x.scrollTop]) : [];
  let view = views[id];
  nav.current = view ? id : 'dashboard';
  if (!view) view = views.dashboard;
  let html;
  if (MODULE_MAP[nav.current] && !can(nav.current, 'view')) html = `<div class="no-access card">${icon('lock', 30)}<h2>${esc(MODULE_MAP[nav.current].title)} is not available to the ${esc(ROLES[role()].label)} role</h2><p class="muted">Access is set by the Principal under Settings › Roles &amp; permissions. Switch role to explore it in the demo.</p><div class="mini-actions">${btn('Back to dashboard', 'app.go', { kind: 'primary', attrs: 'data-to="#/dashboard"' })}${btn('Switch role', 'app.rolePick')}</div></div>`;
  else { try { html = view.render(params); } catch (e) { console.error(e); html = `<div class="card no-access">${icon('alert', 28)}<h2>This screen hit a problem</h2><p class="muted">${esc(e.message)}</p>${btn('Back to dashboard', 'app.go', { kind: 'primary', attrs: 'data-to="#/dashboard"' })}</div>`; } }
  main.innerHTML = `<div class="view view-${nav.current} ${sameRoute ? '' : 'enter'}">${html}</div>`;
  try { view.mount?.(params); } catch (e) { console.error(e); }
  if (!sameRoute) countUp(main);
  if (preserve) {
    window.scrollTo(0, scroll);
    for (const [k, t] of inner) { const x = main.querySelector(`[data-keep-scroll="${k}"]`); if (x) x.scrollTop = t; }
    if (key) { const el = main.querySelector(key); if (el) { el.focus({ preventScroll: true }); if (sel) try { el.setSelectionRange(...sel); } catch { /* not a text field */ } } }
  } else {
    window.scrollTo(0, 0);
    if (lastRoute) main.focus({ preventScroll: true });
  }
  lastRoute = routeKey;
  renderChrome();
}
// Stat numbers count up when a screen opens, so the figures feel live.
function countUp(root) {
  if (document.documentElement.classList.contains('rm')) return;
  for (const el of root.querySelectorAll('.kpi-v, .hero-stats b')) {
    const node = [...el.childNodes].find((n) => n.nodeType === 3 && /\d/.test(n.textContent));
    const m = node && /^(\D*)(\d+(?:\.\d+)?)(.*)$/s.exec(node.textContent);
    if (!m) continue;
    const to = parseFloat(m[2]), dec = (m[2].split('.')[1] || '').length, t0 = performance.now(), D = 700;
    if (to === 0) continue;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / D), e = 1 - (1 - p) ** 3;
      node.textContent = m[1] + (to * e).toFixed(dec) + m[3];
      if (p < 1 && node.isConnected) requestAnimationFrame(step);
    };
    node.textContent = m[1] + (0).toFixed(dec) + m[3];
    requestAnimationFrame(step);
  }
}
nav.refresh = () => renderMain(true);
window.addEventListener('hashchange', () => { closeNav(); renderMain(false); });

// Re-render on data changes, but never while someone is typing in the page.
let deferred = false;
const typing = () => { const a = document.activeElement; return a && $('#main')?.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && /^(text|search|email|tel|number|password|url)$/.test(a.type))) && !a.dataset.input; };
subscribe((info) => {
  if (!$('#main')) return;
  if (info?.sync) { renderTopbar(); renderBanner(); return; }
  if (typing() && !acting) { deferred = true; renderChrome(); }
  else renderMain(true);
  for (const f of [...live]) { try { f(); } catch (e) { console.error(e); } }
});
document.addEventListener('focusout', () => { if (deferred) setTimeout(() => { if (deferred && !typing()) { deferred = false; renderMain(true); } }, 60); });
mail.listeners.add(() => { if ($('#topbar')) { renderTopbar(); if (['email', 'settings'].includes(nav.current) && !typing()) renderMain(true); } });

// ------------------------------------------------------------------ delegated events
// Changes made by the user's own action render at once; only background changes wait until they stop typing.
let acting = 0;
const run = async (h, el, e) => { acting++; try { await h(el, e); } catch (err) { console.error(err); toast(err.message || 'Something went wrong.', { tone: 'error' }); } finally { setTimeout(() => { acting--; }, 0); } };
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
  const [ns, fn] = el.dataset.act.split('.');
  const h = actions[ns]?.[fn];
  if (!h) { console.warn('No handler for', el.dataset.act); return; }
  if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
  run(h, el, e);
});
const inputTimers = new WeakMap();
document.addEventListener('input', (e) => {
  const el = e.target.closest?.('[data-input]');
  if (!el) return;
  const [ns, fn] = el.dataset.input.split('.');
  const h = actions[ns]?.[fn];
  if (!h) return;
  clearTimeout(inputTimers.get(el));
  inputTimers.set(el, setTimeout(() => run(h, el, e), 220));
});
document.addEventListener('change', (e) => {
  const el = e.target.closest?.('[data-change]');
  if (!el) return;
  const [ns, fn] = el.dataset.change.split('.');
  const h = actions[ns]?.[fn];
  if (h) run(h, el, e);
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-submit]');
  if (!f) return;
  e.preventDefault();
  const [ns, fn] = f.dataset.submit.split('.');
  const h = actions[ns]?.[fn];
  if (h) run(h, f, e);
});
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!tourActive()) openSearch(); return; }
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.closest?.('form[data-submit]')) { e.preventDefault(); e.target.closest('form').requestSubmit(); return; }
  if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'chat-in') { e.preventDefault(); e.target.closest('form').requestSubmit(); return; }
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !document.querySelector('.modal-wrap') && !tourActive()) { e.preventDefault(); openSearch(); }
});

// ------------------------------------------------------------------ mobile nav
function closeNav() { document.body.classList.remove('nav-open'); }
on('app', {
  openNav: () => { document.body.classList.add('nav-open'); setTimeout(() => $('#sidebar .nav-item.on, #sidebar .nav-item')?.focus(), 50); },
  closeNav,
  go: (el) => nav.go(el.dataset.to),
  rolePick: () => rolePicker(false),
  search: () => openSearch(),
  notes: () => openNotes(),
  tour: () => startTour({ force: true }),
  story: () => replayStory(),
  look: (el) => { const order = Object.keys(LOOKS); setLook(el.dataset.v || order[(order.indexOf(prefs.look || 'pastel') + 1) % order.length]); },
  help: () => openHelp(),
  contact: () => openContact(),
  student: (el) => studentDrawer(el.dataset.sid),
});
document.addEventListener('click', (e) => { if (e.target.closest('#sidebar a.nav-item')) closeNav(); });

// ------------------------------------------------------------------ notifications
const myNotifications = () => V.all('notifications').filter((n) => n.to === me()?.id).sort((a, b) => b.at - a.at);
function openNotes() {
  const list = myNotifications().slice(0, 60);
  const KIND = { emergency: ['alert', 'rose'], alert: ['alert', 'peach'], approval: ['stamp', 'butter'], message: ['chat', 'lav'], room: ['swap', 'sky'], cover: ['userSwap', 'peach'], info: ['bell', 'lav'], reminder: ['clock', 'butter'] };
  const d = drawer({
    title: 'Notifications', width: 420,
    subtitle: `${list.filter((n) => !n.read).length} unread`,
    body: list.length ? `<div class="mini-actions">${btn('Mark all as read', 'app.readAll', { kind: 'ghost', size: 'sm', ic: 'tick' })}</div><ul class="note-list">${list.map((n) => { const [ic, tone] = KIND[n.kind] || KIND.info; return `<li><button type="button" class="note ${n.read ? '' : 'unread'}" data-act="app.openNote" data-id="${n.id}"><span class="note-ic tone-${tone}">${icon(ic, 17)}</span><span class="note-txt"><b>${esc(n.title)}</b>${n.body ? `<small>${esc(n.body)}</small>` : ''}<small class="muted">${fmtRel(n.at)}</small></span></button></li>`; }).join('')}</ul>` : `<div class="all-clear big">${icon('bell', 22)}<span>No notifications yet.</span></div>`,
  });
  on('app', {
    openNote: (el) => { const n = V.get('notifications', el.dataset.id); put('notifications', { ...n, read: true }, false); d.close(); if (n.link) nav.go(n.link); },
    readAll: () => { for (const n of myNotifications().filter((x) => !x.read)) put('notifications', { ...n, read: true }, false); d.close(); toast('All caught up'); },
  });
}

// ------------------------------------------------------------------ global search
const SEARCH_COLLS = [
  ['announcements', 'title', 'body'], ['documents', 'title', 'desc'], ['events', 'title', 'venue'], ['tasks', 'title', 'details'], ['meetings', 'title', 'agenda'],
  ['maintenance', 'issue', 'location'], ['lostFound', 'item', 'foundAt'], ['inventory', 'name', 'location'], ['incidents', 'description', 'location'], ['leaves', 'reason', 'type'],
  ['homework', 'title', 'details'], ['lessonPlans', 'topic', 'objectives'], ['parentComms', 'subject', 'summary'], ['purchases', 'item', 'reason'], ['roomChanges', 'reason', 'toRoom'],
];
function searchResults(q) {
  q = q.trim().toLowerCase();
  if (q.length < 2) return [];
  const out = [];
  const has = (...xs) => xs.some((x) => String(x || '').toLowerCase().includes(q));
  for (const m of MODULES) if (can(m.id, 'view') && has(m.title, m.group)) out.push({ g: 'Go to', ic: m.icon, t: m.title, s: m.group, act: `app.go" data-to="#/${m.id}` });
  if (role() !== 'student_leader' || true) for (const u of V.all('users')) if (has(u.name, u.title, u.department, (u.subjects || []).map(subjName).join(' '), u.classTeacherOf)) out.push({ g: 'People', ic: 'idcard', t: u.name, s: `${u.title || ROLES[u.role].label}${u.classTeacherOf ? ' · Class teacher ' + u.classTeacherOf : ''}`, act: 'app.go" data-to="#/directory', av: u });
  if (STAFF_ROLES.includes(role())) for (const s of V.all('students')) if (has(s.name, `${s.section} ${s.roll}`, s.guardian)) out.push({ g: 'Students', ic: 'users', t: s.name, s: `Class ${s.section} · Roll ${s.roll} · ${s.house} House`, act: `app.student" data-sid="${s.id}` });
  for (const [c, a, b] of SEARCH_COLLS) {
    if (!can(c, 'view')) continue;
    for (const r of V.all(c)) {
      if (c === 'incidents' && r.confidential && !can('incidents', 'full')) continue;
      if (has(r[a], r[b])) out.push({ g: MODULE_MAP[c].title, ic: MODULE_MAP[c].icon, t: String(r[a] || '').slice(0, 90), s: String(r[b] || '').slice(0, 90), act: `reg.open" data-mod="${c}" data-id="${r.id}` });
    }
  }
  return out.slice(0, 60);
}
function openSearch() {
  if (document.querySelector('.search-modal')) return;
  let idx = 0, results = [];
  modal({
    title: 'Search', size: 'md', cls: 'search-modal',
    body: `<label class="search-box big">${icon('search', 18)}<input id="gsearch" type="search" placeholder="Type a student, teacher, class, room, notice…" autocomplete="off" aria-label="Search everything" aria-controls="gs-results"></label><div id="gs-results" class="gs-results" role="listbox"><p class="muted pad">Try “8A”, “Aarav”, “lab”, “leave” or “Rohan”.</p></div>`,
    onMount: (el, close) => {
      const inp = el.querySelector('#gsearch'), box = el.querySelector('#gs-results');
      const draw = () => {
        if (!inp.value.trim()) { box.innerHTML = '<p class="muted pad">Try “8A”, “Aarav”, “lab”, “leave” or “Rohan”.</p>'; return; }
        if (!results.length) { box.innerHTML = '<p class="muted pad">No matches.</p>'; return; }
        let g = '';
        box.innerHTML = results.map((r, i) => { const head = r.g !== g ? `<div class="gs-h">${esc((g = r.g))}</div>` : ''; return `${head}<button type="button" class="gs-item ${i === idx ? 'on' : ''}" role="option" aria-selected="${i === idx}" data-act="${r.act}" data-gi="${i}">${r.av ? avatar(r.av, 28) : `<span class="gs-ic">${icon(r.ic, 16)}</span>`}<span><b>${esc(r.t)}</b><small class="muted">${esc(r.s || '')}</small></span></button>`; }).join('');
      };
      inp.addEventListener('input', debounce(() => { results = searchResults(inp.value); idx = 0; draw(); }, 120));
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(results.length - 1, idx + 1); draw(); box.querySelector('.gs-item.on')?.scrollIntoView({ block: 'nearest' }); }
        if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, idx - 1); draw(); box.querySelector('.gs-item.on')?.scrollIntoView({ block: 'nearest' }); }
        if (e.key === 'Enter') { e.preventDefault(); box.querySelector('.gs-item.on')?.click(); }
      });
      box.addEventListener('click', (e) => { if (e.target.closest('.gs-item')) setTimeout(close, 0); });
    },
  });
}

// ------------------------------------------------------------------ student profile (from search and rosters)
function studentDrawer(sid) {
  const s = V.get('students', sid);
  if (!s) return;
  const days = schoolDaysBack(V, today(), 30).filter((d) => d <= today());
  let p = 0, t = 0; const absences = [];
  for (const d of days) { const m = attendanceRec(V, s.section, d)?.marks?.[sid]; if (!m) continue; t++; if (m === 'P' || m === 'L') p++; else absences.push(d); }
  const sheets = V.all('marks').filter((m) => m.sectionId === s.section && m.marks?.[sid] != null);
  const books = V.all('exbooks').filter((r) => r.entries?.[sid]);
  const hw = V.all('homework').filter((h) => h.submissions?.[sid]);
  const comms = can('parentComms', 'view') ? V.all('parentComms').filter((c) => c.studentId === sid) : [];
  const inc = V.all('incidents').filter((i) => (i.students || []).includes(sid) && (!i.confidential || can('incidents', 'full')));
  const staff = STAFF_ROLES.includes(role());
  drawer({
    title: s.name, width: 560, subtitle: `Class ${esc(s.section)} · Roll ${s.roll} · ${esc(s.house)} House`,
    body: `<div class="kpis kpis-sm"><div class="kpi"><span class="kpi-l">Attendance (30 days)</span><span class="kpi-v">${t ? Math.round((p / t) * 100) + '%' : '–'}</span></div><div class="kpi"><span class="kpi-l">Homework done</span><span class="kpi-v">${hw.length ? Math.round((hw.filter((h) => h.submissions[sid] === 'Done').length / hw.length) * 100) + '%' : '–'}</span></div><div class="kpi"><span class="kpi-l">Notebooks missing</span><span class="kpi-v">${books.filter((r) => r.entries[sid].st === 'missing').length}</span></div></div>
    ${staff ? `<h4>Guardian</h4><div class="kv"><span>Name</span><b>${esc(s.guardian)}</b><span>Phone</span><b>${esc(s.guardianPhone)}</b><span>Email</span><b>${esc(s.guardianEmail)}</b></div>` : ''}
    ${absences.length ? `<h4>Recent absences</h4><p>${absences.slice(-8).map((d) => chip(fmtDate(d, 'day'), 'rose')).join(' ')}</p>` : ''}
    ${sheets.length ? `<h4>Marks</h4><table class="tbl tbl-compact"><thead><tr><th>Exam</th><th>Subject</th><th>Marks</th></tr></thead><tbody>${sheets.map((m) => `<tr><td>${esc(V.get('examSeries', m.examId)?.name || '')}</td><td>${esc(subjName(m.subject))}</td><td><b>${esc(String(m.marks[sid]))}</b> / ${m.max}</td></tr>`).join('')}</tbody></table>` : ''}
    ${books.length ? `<h4>Exercise books</h4><ul class="people-mini">${books.map((r) => `<li>${icon('notebook', 16)}<span>${esc(subjName(r.subject))} · ${esc(r.title)}</span>${statusChip(bookStatusLabel[r.entries[sid].st])}${r.entries[sid].dispute ? chip('Dispute', 'rose') : ''}</li>`).join('')}</ul>` : ''}
    ${comms.length ? `<h4>Parent communication</h4><ul class="people-mini">${comms.map((c) => `<li>${chip(c.channel, 'sky')}<span><b>${esc(c.subject)}</b><br><small class="muted">${esc(c.summary)}</small></span></li>`).join('')}</ul>` : ''}
    ${inc.length ? `<h4>Incidents</h4><ul class="people-mini">${inc.map((i) => `<li>${chip(i.type, 'peach')}<span>${esc(i.description)}<br><small class="muted">${fmtDate(i.date, 'day')} · ${esc(i.status)}</small></span></li>`).join('')}</ul>` : ''}
    <p class="muted small">Fictional student. All names and contact details in the demo are invented.</p>`,
  });
}

// ------------------------------------------------------------------ help
function openHelp() {
  modal({
    title: 'Help', size: 'md',
    body: `<div class="help-grid">
      <button type="button" class="qtile tone-butter" data-act="vis.guide">${icon('info', 24)}<span>How this demo works</span></button>
      <button type="button" class="qtile tone-lav" data-act="app.tour">${icon('zap', 24)}<span>Guided tour for ${esc(ROLES[role()].label)}</span></button>
      <button type="button" class="qtile tone-mint" data-act="app.story">${icon('play', 24)}<span>Watch the story again</span></button>
      <button type="button" class="qtile tone-sky" data-act="app.rolePick">${icon('userSwap', 24)}<span>Explore another role</span></button>
      <button type="button" class="qtile tone-peach" data-act="app.go" data-to="#/settings/accessibility">${icon('type', 24)}<span>Text size and accessibility</span></button>
      <button type="button" class="qtile tone-butter help-cta" data-act="app.contact">${icon('award', 24)}<span>Bring School OS to your school</span></button></div>
      <h4>Keyboard shortcuts</h4><div class="kv"><span><kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>/</kbd></span><b>Search everything</b><span><kbd>Esc</kbd></span><b>Close a window</b><span><kbd>Enter</kbd> in marks entry</span><b>Next student</b><span><kbd>Enter</kbd> in messages</span><b>Send</b></div>
      <h4>Good to know</h4><ul class="plain"><li>Everything saves automatically on this device, even offline.</li><li>Every change is recorded in the Audit Log with who and when.</li><li>Email shows <b>DEMO</b> when nothing is really sent, and <b>LIVE</b> only when the school’s server is connected to Resend.</li><li>All people, students and records in this demo are fictional.</li></ul>`,
    onMount: (el, close) => el.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) setTimeout(close, 0); }),
  });
}

// ------------------------------------------------------------------ role picker
function roleCards() {
  return ROLE_ORDER.map((r, i) => { const u = V.get('users', prefs.userByRole[r] || DEMO_USERS[r]); return `<button type="button" class="role-opt" data-role="${r}" style="--rc:${ROLES[r].color};--d:${i * 60}ms"><span class="ro-ic">${icon(ROLE_ICON[r], 24)}</span><b>${esc(ROLES[r].label)}</b><small>${esc(ROLES[r].blurb)}</small><span class="ro-who">${u ? avatar(u, 24) + `<span>as ${esc(u.name)}</span>` : ''}</span>${prefs.tutorialDone?.[r] ? `<span class="ro-done">${icon('tick', 12)} Tutorial done</span>` : ''}</button>`; }).join('');
}
function rolePicker(first) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'role-screen' + (first ? ' first' : '');
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'rp-h');
    wrap.innerHTML = `<div class="rp-inner"><div class="rp-head"><span class="rp-logo" role="img" aria-label="TEL Education"></span><div><h1 id="rp-h">${first ? 'Choose your role' : 'Switch role'}</h1><p>${first ? `Welcome to ${esc(ws().schoolName || 'School OS')}. Each role has its own dashboard, tools and permissions. You can switch any time.` : 'Explore School OS as someone else. The data stays the same; what you can see and do changes.'}</p></div>${first ? '' : `<button type="button" class="icon-btn rp-x" aria-label="Close">${icon('x')}</button>`}</div><div class="role-grid">${roleCards()}</div><p class="rp-foot">${icon('info', 14)} Greenfield Valley Public School is fictional. No real student data is used.</p></div>`;
    document.body.appendChild(wrap);
    const done = (r) => { wrap.classList.add('out'); document.removeEventListener('keydown', esc_, true); setTimeout(() => wrap.remove(), 300); resolve(r); };
    const esc_ = (e) => { if (e.key === 'Escape' && !first) { e.stopPropagation(); done(null); } };
    document.addEventListener('keydown', esc_, true);
    wrap.querySelector('.rp-x')?.addEventListener('click', () => done(null));
    wrap.addEventListener('click', (e) => { const b = e.target.closest('.role-opt'); if (b) { closeAllOverlays(); done(b.dataset.role); enterRole(b.dataset.role); } });
    setTimeout(() => wrap.querySelector('.role-opt')?.focus(), 80);
  });
}
function enterRole(r) {
  const changedRole = prefs.role !== r;
  if (changedRole && tourActive()) stopTour();
  prefs.role = r; savePrefs();
  if (changedRole) resetViewState();
  if (!$('#main')) mountShell();
  if (changedRole || location.hash !== '#/dashboard') { lastRoute = ''; location.hash = '#/dashboard'; renderMain(false); }
  applyAppearance(); renderChrome();
  toast(`You are now the ${ROLES[r].label}: ${me()?.name}`);
  syncTomorrow();
  if (!prefs.tutorialDone?.[r]) setTimeout(() => startTour({ role: r }), 700);
}

// ------------------------------------------------------------------ story
async function replayStory() {
  closeAllOverlays();
  // "Watch the story" plays the whole presentation, TEL Education intro included.
  await playStory({ school: ws().schoolName, first: true });
  if (!prefs.role) rolePicker(true);
}

// ------------------------------------------------------------------ boot
function mountShell() {
  const app = $('#app');
  app.innerHTML = shellHTML();
  app.classList.add('ready');
}
// Presenter links: ?as=teacher opens straight into a role (skips the intro story and the tutorial,
// add &tour=1 to keep the tutorial); ?intro=1 plays the story again.
let storyStart = '';
let presenter = false;
// The TEL Education intro and the story play once per visit (each new tab or browser session),
// not only on the very first visit, so a school opening the link again still sees them.
const INTRO_KEY = 'schoolos:introPlayed';
const introPlayed = () => { try { return sessionStorage.getItem(INTRO_KEY) === '1'; } catch { return false; } };
function applyPresenterLink() {
  const q = new URLSearchParams(location.search);
  if (![...q.keys()].length) return; // URLSearchParams.size needs Safari 17
  const as = q.get('as');
  if (as && ROLES[as]) {
    prefs.seenStory = true; prefs.role = as; presenter = true; if (!prefs.visitor) prefs.visitorSkipped = true;
    prefs.tutorialDone = { ...(prefs.tutorialDone || {}), [as]: q.get('tour') !== '1' };
  }
  if (q.get('intro') === '1') prefs.seenStory = false;
  if (/^s\d+$/.test(q.get('story') || '')) { prefs.seenStory = false; storyStart = q.get('story'); }
  savePrefs();
  history.replaceState(null, '', location.pathname + (location.hash || '#/dashboard'));
}

async function boot() {
  applyPresenterLink();
  applyAppearance();
  const ready = openWorkspace(prefs.ws);
  const logosReady = prepareLogos();
  await ready;
  await logosReady;
  mail.load();
  mail.checkStatus();
  initTooltips();
  document.getElementById('splash')?.classList.add('out');
  setTimeout(() => document.getElementById('splash')?.remove(), 600);
  // The demo email pass comes first, so visitors receive the emails from their first action.
  // (A static preview has no email server: its note comes after the story instead.)
  if (!STATIC && !storyStart && !prefs.visitor && !prefs.visitorSkipped) await visitorPass({ first: true });
  if (!prefs.seenStory || (!presenter && !introPlayed())) {
    await playStory({ school: ws().schoolName, first: true, startAt: storyStart });
    prefs.seenStory = true; savePrefs();
    try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* private mode: plays again next load */ }
  }
  if (!prefs.visitor && !prefs.visitorSkipped) await visitorPass({ first: true });
  if (!prefs.role) { await rolePicker(true); return; }
  mountShell();
  renderMain(false);
  if (!prefs.tutorialDone?.[prefs.role]) setTimeout(() => startTour({ role: prefs.role }), 800);
}
window.addEventListener('online', () => { renderBanner(); mail.flush?.(); });
window.addEventListener('offline', renderBanner);
document.addEventListener('story:play', replayStory);
document.addEventListener('tour:start', (e) => startTour({ force: true, ...(e.detail || {}) }));
document.addEventListener('app:switchRole', (e) => { const r = e.detail; if (!ROLES[r]) return; closeAllOverlays(); enterRole(r); setTimeout(() => startTour({ role: r, force: true }), 750); });
setInterval(() => { if ($('#main') && ['dashboard', 'myday', 'checkins'].includes(nav.current) && !typing() && !document.querySelector('.modal-wrap, .drawer-wrap') && !tourActive()) renderMain(true); }, 60000);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
boot().catch((e) => { console.error(e); document.getElementById('app').innerHTML = `<div class="fatal"><h1>School OS could not start</h1><p>${esc(e.message)}</p><a href="./">Try again</a></div>`; });
export { rolePicker, enterRole };
