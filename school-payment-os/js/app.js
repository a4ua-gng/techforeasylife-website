// School Payment OS by TEL Education: the demo app shell.
// Left: the principal's dashboard. Right: one parent's phone, showing what every family receives.
import { esc, icon, $, $$, toast, openModal, closeModal, modalOpen, announce } from './util.js';
import * as D from './data.js';
import { loadConfig, config, prefs, savePrefs, startVisitor, emailLive, mailCopy } from './api.js';
import { mountDash, go, PAGES, currentPage } from './dash.js';
import { mountPhone, phoneScreen, askNotifications } from './phone.js';
import { startGuide, stopGuide, guideActive } from './guide.js';
import { payBill, billPayload } from './pay.js';

D.load();
// School Payment OS is the fee desk of School OS (same website, same fictional school).
// A visitor who comes from School OS skips the film and can go back with one tap.
const FROM_SOS = (() => {
  const q = new URLSearchParams(location.search).get('from') === 'school-os' || /\/school-os\//.test(document.referrer);
  try { if (q) sessionStorage.setItem('spos.fromSos', '1'); return q || sessionStorage.getItem('spos.fromSos') === '1'; } catch { return q; }
})();
export const SOS_URL = '../school-os/#/fees';
const app = $('#app');
app.innerHTML = `
<a class="skip" href="#main">Skip to the dashboard</a>
<header class="top">
  <div class="brand"><img src="assets/tel-logo.webp" alt="TEL Education" class="tel-logo" width="88" height="32"><span class="brand-t"><b>School Payment OS</b><small>${esc(D.SCHOOL.name)}</small></span></div>
  <a class="top-sos" href="${SOS_URL}">${FROM_SOS ? `${icon('back')}<span class="sos-l">Back to </span><b>School OS</b>` : `<span class="sos-l">Part of </span><b>School OS</b>${icon('arrow')}`}</a>
  <span class="top-demo">${icon('info')} Demo · fictional school</span>
  <div class="top-acts">
    <button type="button" class="btn ghost sm" data-top="intro">${icon('film')}<span>Watch the intro</span></button>
    <button type="button" class="btn sm" data-top="guide">${icon('guide')}<span>Guided demo</span></button>
    <span class="who" title="${esc(D.PRINCIPAL.name)}, ${D.PRINCIPAL.title}"><span class="av">MK</span><span class="who-t"><b>${esc(D.PRINCIPAL.name)}</b><small>${D.PRINCIPAL.title}</small></span></span>
  </div>
</header>
<div class="shell">
  <nav class="rail" aria-label="Dashboard">${PAGES.map((p) => `<button type="button" data-page="${p.k}" aria-current="${p.k === 'overview' ? 'page' : 'false'}">${icon(p.icon)}<span>${p.label}</span></button>`).join('')}</nav>
  <main id="main" tabindex="-1"></main>
  <aside class="phone-col" aria-label="${esc(D.heroStudent().parent.name)}'s phone">
    <div class="phone-cap"><span><b>${esc(D.heroStudent().parent.name)}'s phone</b><small>Father of ${esc(D.heroStudent().name)}, Class ${esc(D.heroStudent().cls)}</small></span><button type="button" class="icon-btn phone-x" aria-label="Close the phone">${icon('x')}</button></div>
    <div id="phone-host"></div>
    <p class="phone-foot">Every family gets the same messages. WhatsApp and SMS are previews here; email can be real.</p>
  </aside>
</div>
<nav class="tabs-m" aria-label="Dashboard pages">${PAGES.map((p) => `<button type="button" data-page="${p.k}" aria-current="${p.k === 'overview' ? 'page' : 'false'}">${icon(p.icon)}<span>${p.label}</span></button>`).join('')}</nav>
<button type="button" class="phone-fab" aria-label="Open the parent's phone">${icon('phone')}<span>Parent's phone</span><em hidden></em></button>
<div class="phone-scrim" hidden></div>`;

mountDash($('#main'));
mountPhone($('#phone-host'));

// ------------------------------------------------------------------ navigation
$$('[data-page]').forEach((b) => (b.onclick = () => { go(b.dataset.page); history.replaceState(null, '', `#${b.dataset.page}`); }));
$('[data-top="guide"]').onclick = () => (guideActive() ? stopGuide() : startGuide());
$('[data-top="intro"]').onclick = () => playIntro(true);

// ------------------------------------------------------------------ the phone on small screens
const fab = $('.phone-fab'), scrim = $('.phone-scrim');
function openPhone() { if (innerWidth >= 1200) return; document.body.classList.add('phone-open'); scrim.hidden = false; badge(); setTimeout(() => $('.phone-x').focus(), 50); }
function closePhone() { document.body.classList.remove('phone-open'); scrim.hidden = true; }
fab.onclick = openPhone; scrim.onclick = closePhone; $('.phone-x').onclick = () => { closePhone(); fab.focus(); };
document.addEventListener('phone:open', openPhone);
document.addEventListener('phone:close', () => { if (innerWidth < 1200) closePhone(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('phone-open') && !modalOpen() && !$('.ph-sheet-wrap')) closePhone(); });
function badge() { const n = D.unread(), em = fab.querySelector('em'); em.hidden = !n || document.body.classList.contains('phone-open'); em.textContent = n; fab.classList.toggle('ping', !!n); }
D.on(badge); badge();
document.addEventListener('phone:incoming', (e) => {
  if (innerWidth >= 1200 || document.body.classList.contains('phone-open') || guideActive()) return;
  toast(`New on the parent's phone: ${esc(e.detail.labels.join(', '))}`, { action: { label: 'Open', run: openPhone }, ms: 4500 });
});

// ------------------------------------------------------------------ welcome and the visitor's own email
function visitorForm(compact) {
  if (!(config.server === 'online' && config.email.mode === 'live')) return '';
  if (prefs.visitor?.email) return `<p class="ok-line">${icon('check')} Real copies of the bill and receipt go to <b>${esc(prefs.visitor.email)}</b>.</p>`;
  return `<form class="vform" novalidate><label for="v-email">${compact ? 'Your email' : 'Get the parent\'s bill and receipt in your own inbox (optional)'}</label>
    <div class="vrow"><input id="v-email" type="email" autocomplete="email" placeholder="you@school.in" required><button type="submit" class="btn">${icon('mail')} Send me copies</button></div>
    <p class="v-note">Two or three emails at most, from ${esc(config.email.from || 'the demo')}. Nothing else, ever.</p><p class="v-err" role="alert"></p></form>`;
}
function bindVisitorForm(root, after) {
  const f = root.querySelector('.vform'); if (!f) return;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const input = f.querySelector('input'), err = f.querySelector('.v-err'), btn = f.querySelector('button');
    err.textContent = ''; btn.disabled = true; btn.textContent = 'Saving…';
    try {
      await startVisitor(input.value.trim());
      f.outerHTML = `<p class="ok-line">${icon('check')} Done. Real copies go to <b>${esc(prefs.visitor.email)}</b>.</p>`;
      const up = D.upcomingTerm();
      if (up.sent) mailCopy('bill', billPayload(D.heroBill(up.id)));
      after?.();
    } catch (x) { err.textContent = x.offline ? 'The email server is waking up. Try again in a moment.' : x.message; btn.disabled = false; btn.innerHTML = `${icon('mail')} Send me copies`; }
  };
}
function welcome() {
  const notifOk = 'Notification' in window && Notification.permission === 'default';
  const m = openModal(`<div class="welcome"><img src="assets/tel-logo.webp" alt="TEL Education" class="tel-logo big" width="132" height="48">
    <p class="eyebrow">${FROM_SOS ? 'School OS · fees and payments' : 'School Payment OS · live demo'}</p><h2>${FROM_SOS ? 'Your fee desk, inside School OS' : 'Fee bills, straight to WhatsApp'}</h2>
    <p>You are <b>Dr. Meera Krishnan</b>, principal of a fictional school. Send next term's bills, watch them reach a parent's phone on <b>WhatsApp, SMS, a notification and email</b>, pay as the parent, and see your dashboard update by itself.${FROM_SOS ? ' Everything you do here shows up on your School OS dashboard too.' : ''}</p>
    ${visitorForm(false)}
    ${notifOk ? `<button type="button" class="btn ghost sm" data-w="notif">${icon('bell')} Show the parent's notification on this device too</button>` : ''}
    <div class="m-acts">${FROM_SOS ? `<button type="button" class="btn ghost" data-w="film">${icon('film')} Watch the film (100 s)</button>` : ''}<button type="button" class="btn ghost" data-w="own">Explore on my own</button><button type="button" class="btn primary lg" data-w="guide" autofocus>${icon('guide')} Start the guided demo (2 min)</button></div></div>`, { wide: true, label: 'Welcome to School Payment OS' });
  bindVisitorForm(m);
  m.querySelector('[data-w="notif"]')?.addEventListener('click', async (e) => { const p = await askNotifications(); savePrefs(); e.target.closest('button').outerHTML = `<p class="ok-line">${icon(p === 'granted' ? 'check' : 'info')} ${p === 'granted' ? 'Notifications are on for this device.' : 'Notifications stay off. The phone on screen still shows them.'}</p>`; });
  m.querySelector('[data-w="guide"]').onclick = () => { prefs.welcomed = true; savePrefs(); closeModal(true); startGuide(); };
  m.querySelector('[data-w="film"]')?.addEventListener('click', () => { prefs.welcomed = true; savePrefs(); closeModal(true); playIntro(true); });
  m.querySelector('[data-w="own"]').onclick = () => { prefs.welcomed = true; savePrefs(); closeModal(true); $('#main').focus(); };
}
document.addEventListener('visitor:ask', () => {
  const m = openModal(`<h2>Get the demo emails</h2><p class="sub">The bill and the receipt that ${esc(D.heroStudent().parent.name)} gets, sent for real to your inbox.</p>${visitorForm(true)}<div class="m-acts"><button type="button" class="btn ghost" data-close>Close</button></div>`, { label: 'Get the demo emails' });
  bindVisitorForm(m, () => setTimeout(() => { closeModal(); go(currentPage()); }, 1200));
});

// ------------------------------------------------------------------ the intro film
async function playIntro(manual) {
  stopGuide();
  try {
    const { openIntro } = await import('./intro.js');
    openIntro({ onDone: () => { prefs.introSeen = true; savePrefs(); if (!prefs.welcomed || manual === 'first') welcome(); } });
  } catch (e) { console.warn('intro', e); if (!prefs.welcomed) welcome(); }
}

// ------------------------------------------------------------------ links from emails: #pay=BILL
function route() {
  const h = location.hash.slice(1);
  if (h.startsWith('pay=')) {
    const b = D.billByNo(decodeURIComponent(h.slice(4)));
    history.replaceState(null, '', '#overview');
    go('overview');
    if (b && !b.paidAt) { openPhone(); phoneScreen('wa'); setTimeout(() => payBill(b.id, { phone: $('#phone-host') }), 400); }
    else if (b) toast('This bill is already paid. The receipt is on the parent\'s phone.');
    else toast('That bill belongs to a demo opened in another browser. Send the bills here to try it.', { tone: 'warn', ms: 6000 });
    return true;
  }
  go(PAGES.some((p) => p.k === h) ? h : 'overview');
  return false;
}
window.addEventListener('hashchange', route);

// ------------------------------------------------------------------ start
(async function boot() {
  const fromLink = location.hash.startsWith('#pay=');
  route();
  $('#splash')?.classList.add('out');
  setTimeout(() => $('#splash')?.remove(), 600);
  loadConfig().then(() => { go(currentPage()); document.body.dataset.pay = config.pay.mode; });
  const askFilm = new URLSearchParams(location.search).get('film') === '1';
  if (askFilm) playIntro('first');
  else if (!fromLink && !prefs.introSeen && !FROM_SOS) playIntro('first');
  else if (!fromLink && !prefs.welcomed) welcome();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  // Keep "2 min ago" labels fresh.
  setInterval(() => { if (!modalOpen() && !document.activeElement?.matches('input, select')) D.emit({ tick: true }); }, 60000);
})();
