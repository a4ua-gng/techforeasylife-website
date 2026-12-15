// The parent's phone: what Rohan Sharma (Aarav's father) receives. The same bill reaches every
// family on WhatsApp, SMS, a phone notification and email; this phone shows all four side by side.
import { esc, inr, icon, fmtDate, fmtTime, $, toast, announce } from './util.js';
import { S, on, heroStudent, student, term, paymentOf, markRead, SCHOOL, unread } from './data.js';
import { prefs, emailLive } from './api.js';
import { payBill } from './pay.js';

const V = { screen: 'home', email: null, host: null, sheet: null };
const APPS = [
  { k: 'wa', label: 'WhatsApp', icon: 'chat', cls: 'a-wa' },
  { k: 'sms', label: 'Messages', icon: 'sms', cls: 'a-sms' },
  { k: 'email', label: 'Mail', icon: 'mail', cls: 'a-mail' },
  { k: 'app', label: 'School app', icon: 'receipt', cls: 'a-app' },
];
const fmt = (t) => esc(t).replace(/\*([^*]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
const msgs = (ch) => S.phone.filter((m) => m.channel === ch).sort((a, b) => a.at - b.at);
const billOf = (m) => S.bills.find((b) => b.id === m.bill);
const unreadIn = (k) => S.phone.filter((m) => m.channel === (k === 'app' ? 'push' : k) && !m.read).length;

export function mountPhone(host) {
  V.host = host;
  render();
  let seen = S.phone.length;
  on((w) => {
    if (w.reset) { V.screen = 'home'; V.email = null; seen = 0; }
    const fresh = S.phone.slice(seen); seen = S.phone.length;
    render();
    if (fresh.length) incoming(fresh);
  });
  setInterval(() => { const c = V.host?.querySelector('.ph-clock'); if (c) c.textContent = clock(); }, 20000);
}
export const phoneScreen = (s) => { V.screen = s; V.email = null; render(); };
const clock = () => new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: false });

function render() {
  if (!V.host) return;
  const scr = V.host.querySelector('.ph-screen-body'), keep = scr && V.screen !== 'home' ? scr.scrollTop : null;
  const stuck = scr ? scr.scrollHeight - scr.scrollTop - scr.clientHeight < 40 : true;
  // An open sheet (checkout, receipt) and banners in flight survive the redraw.
  const sheet = V.host.querySelector('.ph-sheet-wrap'), banners = V.host.querySelector('.ph-banners');
  V.host.innerHTML = `<div class="phone" data-screen="${V.screen}">
    <div class="ph-frame"><div class="ph-island"></div>
      <div class="ph-status"><span class="ph-clock">${clock()}</span><span class="ph-sig">${bars()}<span class="ph-bat"><i></i></span></span></div>
      <div class="ph-banners" aria-live="polite"></div>
      <div class="ph-screen">${screen()}</div>
      ${V.screen === 'home' ? '' : `<div class="ph-dock mini">${dock()}</div>`}
      <div class="ph-home-bar"></div>
    </div></div>`;
  if (banners) V.host.querySelector('.ph-banners').replaceWith(banners);
  if (sheet) V.host.querySelector('.ph-frame').append(sheet);
  const body = V.host.querySelector('.ph-screen-body');
  if (body) body.scrollTop = ['wa', 'sms'].includes(V.screen) && stuck ? body.scrollHeight : (keep ?? 0);
  bind();
  if (V.screen !== 'home') markRead(V.screen === 'app' ? 'push' : V.screen);
}
const bars = () => `<svg viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5" width="3" height="7" rx="1"/><rect x="10" y="2" width="3" height="10" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1" opacity=".35"/></svg>`;
const dock = () => APPS.map((a) => `<button type="button" class="ph-app ${a.cls} ${V.screen === a.k ? 'on' : ''}" data-app="${a.k}" aria-label="${a.label}${unreadIn(a.k) ? `, ${unreadIn(a.k)} new` : ''}"><span class="ph-ic">${icon(a.icon)}</span><small>${a.label}</small>${unreadIn(a.k) ? `<em>${unreadIn(a.k)}</em>` : ''}</button>`).join('');

function screen() {
  const st = heroStudent();
  if (V.screen === 'home') {
    const recent = S.phone.slice().sort((a, b) => b.at - a.at).slice(0, 5);
    const d = new Date();
    return `<div class="ph-home"><div class="ph-lock"><small>${d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</small><strong>${clock()}</strong><span>${esc(st.parent.name)}'s phone</span></div>
      <div class="ph-notes">${recent.map((m) => `<button type="button" class="ph-note ${m.read ? '' : 'new'}" data-open="${m.channel}" data-id="${m.id}">
        <span class="ph-note-app ${APPS.find((a) => a.k === appOf(m.channel)).cls}">${icon(APPS.find((a) => a.k === appOf(m.channel)).icon)}</span>
        <span class="ph-note-t"><small>${appLabel(m.channel)} · ${when(m.at)}</small><b>${esc(m.title || 'Greenfield Valley School')}</b><span>${esc(strip(m.body === 'bill' || m.body === 'receipt' ? emailLine(m) : m.body)).slice(0, 96)}</span></span></button>`).join('') || '<p class="ph-empty">No notifications</p>'}</div>
      <div class="ph-dock">${dock()}</div></div>`;
  }
  if (V.screen === 'wa') return chat('wa', 'Greenfield Valley School', 'Business account · preview of the WhatsApp message');
  if (V.screen === 'sms') return chat('sms', 'VM-GVPSFE', 'Text message from the school\'s registered sender ID');
  if (V.screen === 'email') return V.email ? emailView(S.phone.find((m) => m.id === V.email)) : inbox();
  return parentApp(st);
}
const appOf = (ch) => (ch === 'push' ? 'app' : ch);
const appLabel = (ch) => ({ wa: 'WhatsApp', sms: 'Messages', email: 'Mail', push: 'School app' }[ch]);
const strip = (t) => String(t).replace(/\*/g, '').replace(/\n+/g, ' ');
const emailLine = (m) => (m.body === 'receipt' ? 'Your payment receipt is attached.' : 'Your fee bill is ready. Pay securely in a few taps.');
const when = (ts) => { const d = new Date(ts), t = new Date(); return d.toDateString() === t.toDateString() ? fmtTime(ts) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };

function head(title, sub, back = 'home') {
  return `<div class="ph-head"><button type="button" class="ph-back" data-go="${back}" aria-label="Back">${icon('back')}</button>
    <span class="ph-av">GV</span><span class="ph-head-t"><b>${esc(title)}</b><small>${esc(sub)}</small></span></div>`;
}
function chat(ch, title, sub) {
  const list = msgs(ch);
  let lastDay = '';
  return `${head(title, sub)}<div class="ph-screen-body chat ${ch}">${list.map((m) => {
    const b = billOf(m), day = new Date(m.at).toDateString(), sep = day !== lastDay ? `<div class="ph-day">${new Date(m.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>` : '';
    lastDay = day;
    const paid = b?.paidAt;
    const act = ch === 'wa' && m.action === 'pay' ? (paid ? `<button type="button" class="bub-btn done" disabled>${icon('check')} Paid</button>` : `<button type="button" class="bub-btn" data-pay="${b.id}">${icon('lock')} Pay ${inr(b.total)}</button>`) + `<button type="button" class="bub-btn ghost" data-bill="${b.id}">View bill</button>`
      : ch === 'wa' && m.action === 'receipt' ? `<button type="button" class="bub-btn ghost" data-receipt="${b.id}">${icon('receipt')} View receipt</button>` : '';
    const body = ch === 'sms' ? esc(m.body).replace(/spos\.demo\/p\/(\S+)/, (x, no) => `<button type="button" class="sms-link" data-pay="${b.id}">${x}</button>`) : `${m.title ? `<b class="bub-t">${esc(m.title)}</b>` : ''}${fmt(m.body)}`;
    return `${sep}<div class="bub ${m.read ? '' : 'new'}">${body}<span class="bub-time">${fmtTime(m.at)}</span>${act ? `<div class="bub-acts">${act}</div>` : ''}</div>`;
  }).join('') || '<p class="ph-empty">No messages yet</p>'}</div>
  <div class="ph-compose" aria-hidden="true"><span>${ch === 'wa' ? 'Message' : 'Text message'}</span></div>`;
}
function inbox() {
  const list = msgs('email').reverse();
  return `${head('Inbox', `${prefs.visitor?.email && emailLive() ? 'Real copies also go to ' + prefs.visitor.email : heroStudent().parent.name.toLowerCase().replace(' ', '.') + '@mail.demo'}`)}
  <div class="ph-screen-body mail">${list.map((m) => `<button type="button" class="mail-row ${m.read ? '' : 'new'}" data-mail="${m.id}"><span class="ph-av sm">GV</span><span><small>${esc(SCHOOL.name)} · ${when(m.at)}</small><b>${esc(m.title)}</b><span>${esc(emailLine(m))}</span></span></button>`).join('') || '<p class="ph-empty">No email yet</p>'}</div>`;
}
function itemsHtml(b) { return `<table class="ph-items">${b.items.map((i) => `<tr><td>${esc(i.head)}</td><td>${inr(i.amount)}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td>${inr(b.total)}</td></tr></table>`; }
function emailView(m) {
  const b = billOf(m), st = student(b.student), t = term(b.term), p = paymentOf(b), receipt = m.body === 'receipt';
  return `<div class="ph-head"><button type="button" class="ph-back" data-mailback aria-label="Back to inbox">${icon('back')}</button><span class="ph-head-t"><b>${esc(m.title)}</b><small>fees@${esc(SCHOOL.short.toLowerCase())}.demo</small></span></div>
  <div class="ph-screen-body mail-view"><div class="em"><p class="em-k">School Payment OS · demo</p><h4>${receipt ? 'Payment received ✓' : `Fee bill · ${esc(t.long)}`}</h4>
    <p>Dear ${esc(st.parent.name)},</p>
    <p>${receipt ? `We have received <b>${inr(p?.amount || b.total)}</b> for <b>${esc(st.name)}</b> (Class ${esc(st.cls)}). Thank you.` : `The fee bill for <b>${esc(st.name)}</b> (Class ${esc(st.cls)}) is ready. Please pay by <b>${fmtDate(b.due, true)}</b>.`}</p>
    ${itemsHtml(b)}
    ${receipt ? `<p class="em-meta">Receipt ${esc(p?.receipt || '')} · ${esc(p?.method || '')} · ${p ? new Date(p.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</p>` : b.paidAt ? `<p class="em-paid">${icon('check')} Paid</p>` : `<button type="button" class="btn primary block" data-pay="${b.id}">${icon('lock')} Pay ${inr(b.total)} securely</button><p class="em-meta">UPI, cards and net banking through Razorpay.</p>`}
    <p class="em-foot">Demo email: the school, student and amounts are fictional.</p></div></div>`;
}
function parentApp(st) {
  const mine = S.bills.filter((b) => b.student === st.id).sort((a, b) => b.sentAt - a.sentAt);
  const open = mine.filter((b) => !b.paidAt), done = mine.filter((b) => b.paidAt);
  const pushes = msgs('push').reverse().slice(0, 4);
  return `<div class="ph-head app"><button type="button" class="ph-back" data-go="home" aria-label="Back">${icon('back')}</button><span class="ph-head-t"><b>School Payment OS</b><small>Parent app · ${esc(SCHOOL.short)}</small></span></div>
  <div class="ph-screen-body papp"><div class="kid"><span class="ph-av">${esc(st.first[0] + st.last[0])}</span><span><b>${esc(st.name)}</b><small>Class ${esc(st.cls)} · Roll ${st.roll}</small></span></div>
    <h5>To pay</h5>${open.map((b) => `<div class="due-card"><span><small>${esc(term(b.term).long)}</small><b>${inr(b.total)}</b><small>Due ${fmtDate(b.due, true)}</small></span><button type="button" class="btn primary sm" data-pay="${b.id}">Pay</button></div>`).join('') || `<p class="ph-ok">${icon('check')} Nothing to pay. All fees are paid.</p>`}
    <h5>Receipts</h5>${done.map((b) => { const p = paymentOf(b); return `<button type="button" class="rc-row" data-receipt="${b.id}"><span>${icon('receipt')}</span><span><b>${esc(term(b.term).name)} · ${inr(p.amount)}</b><small>${esc(p.receipt)} · ${esc(p.method)} · ${new Date(p.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span></button>`; }).join('')}
    ${pushes.length ? `<h5>Notifications</h5>${pushes.map((m) => `<div class="push-row"><b>${esc(m.title)}</b><small>${esc(m.body)}</small></div>`).join('')}` : ''}</div>`;
}

function bind() {
  const h = V.host;
  h.querySelectorAll('[data-app]').forEach((b) => (b.onclick = () => phoneScreen(b.dataset.app)));
  h.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => phoneScreen(b.dataset.go)));
  h.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => { const ch = b.dataset.open; V.screen = appOf(ch); V.email = ch === 'email' ? b.dataset.id : null; render(); }));
  h.querySelectorAll('[data-mail]').forEach((b) => (b.onclick = () => { V.email = b.dataset.mail; const m = S.phone.find((x) => x.id === b.dataset.mail); if (m) m.read = true; render(); }));
  h.querySelector('[data-mailback]')?.addEventListener('click', () => { V.email = null; render(); });
  h.querySelectorAll('[data-pay]').forEach((b) => (b.onclick = () => payBill(b.dataset.pay, { phone: h })));
  h.querySelectorAll('[data-bill]').forEach((b) => (b.onclick = () => billSheet(b.dataset.bill)));
  h.querySelectorAll('[data-receipt]').forEach((b) => (b.onclick = () => receiptSheet(b.dataset.receipt)));
}

// A sheet inside the phone (bill details, receipt); the demo checkout uses the same layer.
export function phoneSheet(html, { label = 'Details' } = {}) {
  const frame = V.host?.querySelector('.ph-frame'); if (!frame) return null;
  frame.querySelector('.ph-sheet-wrap')?.remove();
  const w = document.createElement('div');
  w.className = 'ph-sheet-wrap';
  w.innerHTML = `<div class="ph-sheet" role="dialog" aria-label="${esc(label)}" tabindex="-1"><button type="button" class="ph-sheet-x" aria-label="Close">${icon('x')}</button>${html}</div>`;
  frame.append(w);
  const close = () => { w.classList.remove('in'); setTimeout(() => w.remove(), 250); };
  w.addEventListener('click', (e) => { if (e.target === w || e.target.closest('.ph-sheet-x')) close(); });
  requestAnimationFrame(() => { w.classList.add('in'); w.querySelector('.ph-sheet').focus(); });
  return { el: w.querySelector('.ph-sheet'), close };
}
function billSheet(id) {
  const b = S.bills.find((x) => x.id === id), st = student(b.student), t = term(b.term);
  const s = phoneSheet(`<p class="sh-k">Bill ${esc(b.no)}</p><h4>${esc(t.long)}</h4><p class="sh-sub">${esc(st.name)} · Class ${esc(st.cls)} · due ${fmtDate(b.due, true)}</p>${itemsHtml(b)}
    ${b.paidAt ? `<p class="ph-ok">${icon('check')} Paid</p>` : `<button type="button" class="btn primary block" data-sheetpay>${icon('lock')} Pay ${inr(b.total)}</button>`}`, { label: 'Fee bill' });
  s?.el.querySelector('[data-sheetpay]')?.addEventListener('click', () => { s.close(); payBill(id, { phone: V.host }); });
}
export function receiptSheet(id) {
  const b = S.bills.find((x) => x.id === id), p = paymentOf(b), st = student(b.student), t = term(b.term);
  if (!p) return;
  phoneSheet(`<div class="rc-stamp">${icon('check')}</div><p class="sh-k">Receipt ${esc(p.receipt)}</p><h4>${inr(p.amount)} received</h4><p class="sh-sub">${esc(st.name)} · ${esc(t.long)}</p>
    ${itemsHtml(b)}${p.lateFee ? `<p class="sh-sub">Includes a late fee of ${inr(p.lateFee)}.</p>` : ''}
    <dl class="rc-dl"><dt>Paid by</dt><dd>${esc(p.method)}</dd><dt>Payment ID</dt><dd>${esc(p.ref || 'At the counter')}</dd><dt>Date</dt><dd>${new Date(p.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</dd></dl>
    <p class="em-foot">${p.test ? 'Razorpay test payment: no real money moved.' : 'Demo receipt: fictional school and amounts.'}</p>`, { label: 'Receipt' });
}

// New messages arrive: a banner slides down on the phone for each channel, and if the visitor
// allowed it, one real notification appears on their own device.
function incoming(fresh) {
  const banners = V.host?.querySelector('.ph-banners');
  fresh.forEach((m, i) => setTimeout(() => {
    if (!banners?.isConnected) return;
    const n = document.createElement('div');
    const a = APPS.find((x) => x.k === appOf(m.channel));
    n.className = 'ph-banner';
    n.innerHTML = `<span class="ph-note-app ${a.cls}">${icon(a.icon)}</span><span><small>${appLabel(m.channel)} · now</small><b>${esc(m.title || 'Greenfield Valley School')}</b></span>`;
    V.host.querySelector('.ph-banners')?.append(n);
    requestAnimationFrame(() => n.classList.add('in'));
    setTimeout(() => { n.classList.remove('in'); setTimeout(() => n.remove(), 400); }, 2600);
  }, i * 700));
  const push = fresh.find((m) => m.channel === 'push');
  if (push) realNotification(push.title, push.body);
  const labels = [...new Set(fresh.map((m) => appLabel(m.channel)))];
  announce(`New on ${heroStudent().parent.name}'s phone: ${labels.join(', ')}`);
  document.dispatchEvent(new CustomEvent('phone:incoming', { detail: { count: fresh.length, labels, unread: unread() } }));
}
export async function realNotification(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const opts = { body, icon: 'assets/icon.svg', badge: 'assets/icon.svg', tag: 'spos-' + Date.now() };
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg?.showNotification) return reg.showNotification(title, opts);
    new Notification(title, opts);
  } catch { /* some browsers only allow notifications from an installed app */ }
}
export function askNotifications() {
  if (!('Notification' in window)) { toast('This browser cannot show notifications here. On iPhone, add the page to the Home Screen first.', { tone: 'warn', ms: 5200 }); return Promise.resolve('unsupported'); }
  return Notification.requestPermission().then((p) => { prefs.notif = p; return p; });
}
