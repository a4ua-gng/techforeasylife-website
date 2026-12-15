// The guided demo: six short steps that a principal can finish in about two minutes.
// Each "do it" step waits for the real action; nothing is faked by the guide itself.
import { esc, icon, $, announce } from './util.js';
import * as D from './data.js';
import { go, setTerm } from './dash.js';

export const SALES = { email: 'techforeasylife.sales@gmail.com', page: 'https://techforeasylife.in/contact.html#enquiry-schools' };
const wide = () => innerWidth >= 1200;
const phoneOpen = () => wide() || document.body.classList.contains('phone-open');

const STEPS = [
  { id: 'hi', title: 'You are the principal', body: () => `This is Dr. Meera Krishnan's dashboard at ${esc(D.SCHOOL.name)}, a fictional school with ${D.S.students.length} families. ${esc(D.currentTerm().name)} fees are ${Math.round(D.stats(D.currentTerm().id).rate * 100)}% collected.`, target: '[data-guide="kpis"]', next: 'Show me' },
  { id: 'send', title: `Send the next term's bills`, body: () => `One tap sends every family its own bill, on WhatsApp, SMS, a phone notification and email.`, target: '[data-guide="send"]', wait: 'bills:sent', hint: 'Tap the highlighted button, then Send.', skipIf: () => D.upcomingTerm().sent },
  { id: 'phone', title: 'It reaches the parent', body: () => `${esc(D.heroStudent().parent.name)}, ${esc(D.heroStudent().first)}'s father, just got the bill on all four channels. Every family got theirs the same way.`, target: () => (phoneOpen() ? '#phone-host .phone' : '.phone-fab'), next: () => (phoneOpen() ? 'Next' : 'Open his phone'), onNext: () => { if (!phoneOpen()) document.dispatchEvent(new Event('phone:open')); } },
  { id: 'pay', title: 'Pay as the parent', body: () => `Open WhatsApp on his phone and tap <b>Pay</b>. UPI, card or net banking: it takes seconds.`, target: () => $('#phone-host .bub-btn[data-pay]') ? '#phone-host .bub-btn[data-pay]' : '#phone-host [data-app="wa"], #phone-host .ph-note[data-open="wa"]', wait: 'pay:done', hint: 'Tap WhatsApp, then Pay.', skipIf: () => !!D.heroBill(D.upcomingTerm().id)?.paidAt, onShow: () => { if (!phoneOpen()) document.dispatchEvent(new Event('phone:open')); } },
  { id: 'live', title: 'The receipt, and your dashboard', body: () => `The receipt reached him at once, on every channel. Your dashboard counted the payment by itself: no register, no reconciling.`, target: '[data-guide="kpis"]', next: 'Next', onShow: () => { document.dispatchEvent(new Event('phone:close')); go('overview'); } },
  { id: 'remind', title: 'Nudge late payers', body: () => { const n = D.stats(D.currentTerm().id).overdue; return `${n} families still owe ${esc(D.currentTerm().name)} fees. Remind them all in one tap; reminders also go out on their own.`; }, target: '[data-guide="remind"]', wait: 'reminders:sent', hint: 'Tap Remind all, then send.', skipIf: () => !D.stats(D.currentTerm().id).overdue, onShow: () => { go('overview'); setTerm(D.currentTerm().id); } },
  { id: 'end', title: 'Fees, sorted', body: () => `Bills straight to WhatsApp, SMS, notifications and email. Payment in seconds through Razorpay. Every rupee tracked, live, on your dashboard. It comes with School OS, so one system runs the whole school.`, end: true },
];

let G = null;
export const guideActive = () => !!G;
export function startGuide() {
  stopGuide();
  go('overview');
  G = { i: -1, ring: document.createElement('div'), card: document.createElement('div'), raf: 0, off: [] };
  G.ring.className = 'g-ring'; G.card.className = 'g-card';
  G.card.setAttribute('role', 'dialog'); G.card.setAttribute('aria-label', 'Guided demo');
  document.body.append(G.ring, G.card);
  document.body.classList.add('guiding');
  const loop = () => { place(); G.raf = requestAnimationFrame(loop); };
  G.raf = requestAnimationFrame(loop);
  step(1);
}
export function stopGuide() {
  if (!G) return;
  cancelAnimationFrame(G.raf); G.off.forEach((f) => f()); G.ring.remove(); G.card.remove(); G = null;
  document.body.classList.remove('guiding');
}
function step(dir) {
  G.off.forEach((f) => f()); G.off = [];
  let i = G.i + dir;
  while (STEPS[i]?.skipIf?.()) i += dir > 0 ? 1 : -1;
  if (i < 0) i = 0;
  if (i >= STEPS.length) return stopGuide();
  G.i = i;
  const s = STEPS[i];
  s.onShow?.();
  const n = STEPS.length - 1, num = Math.min(i + 1, n);
  const next = typeof s.next === 'function' ? s.next() : s.next;
  G.card.innerHTML = s.end
    ? `<p class="g-k">${icon('spark')} Demo complete</p><h3>${s.title}</h3><p>${s.body()}</p>
       <div class="g-acts col"><a class="btn primary block" href="mailto:${SALES.email}?subject=${encodeURIComponent('School OS with fees and payments for our school')}&body=${encodeURIComponent('Hello TEL Education,\n\nWe tried the School OS demo, with fees and payments, and would like to talk about using it at our school.\n\nSchool name:\nCity:\nNumber of students:\nPhone:\n')}">${icon('mail')} Bring School OS to your school</a>
       <a class="btn block" href="${SALES.page}" target="_blank" rel="noopener">Enquiry form ${icon('arrow')}</a>
       <a class="btn ghost block" href="../school-os/#/dashboard">${icon('home')} See the rest of School OS</a>
       <button type="button" class="btn ghost block" data-g="close">Explore on my own</button></div>`
    : `<p class="g-k">Step ${num} of ${n}</p><h3>${s.title}</h3><p>${s.body()}</p>${s.wait ? `<p class="g-hint">${icon('arrow')} ${esc(s.hint)}</p>` : ''}
       <div class="g-acts"><button type="button" class="link" data-g="close">End the tour</button><span>${i > 0 ? `<button type="button" class="btn ghost sm" data-g="back">Back</button>` : ''}${s.wait ? '' : `<button type="button" class="btn primary sm" data-g="next" autofocus>${esc(next || 'Next')}</button>`}</span></div>`;
  G.card.querySelector('[data-g="next"]')?.addEventListener('click', () => { s.onNext?.(); step(1); });
  G.card.querySelector('[data-g="back"]')?.addEventListener('click', () => step(-1));
  G.card.querySelectorAll('[data-g="close"]').forEach((b) => b.addEventListener('click', stopGuide));
  if (s.wait) {
    const h = (e) => { if (s.wait === 'pay:done' && e.detail?.bill !== D.heroBill(D.upcomingTerm().id)?.id) return; setTimeout(() => G && G.i === i && step(1), 1200); };
    document.addEventListener(s.wait, h);
    G.off.push(() => document.removeEventListener(s.wait, h));
  }
  G.card.classList.remove('in'); requestAnimationFrame(() => G?.card.classList.add('in'));
  announce(`${s.title}. ${G.card.querySelector('p:not(.g-k)')?.textContent || ''}`);
  setTimeout(() => { const t = target(); if (t && !inView(t)) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 120);
}
const target = () => { const s = STEPS[G?.i]; if (!s?.target) return null; const sel = typeof s.target === 'function' ? s.target() : s.target; return [...document.querySelectorAll(sel)].find((el) => el.offsetParent || el.getClientRects().length) || null; };
const inView = (el) => { const r = el.getBoundingClientRect(); return r.top >= 60 && r.bottom <= innerHeight - 20; };
function place() {
  if (!G) return;
  const t = target();
  if (!t) { G.ring.style.opacity = '0'; return; }
  const r = t.getBoundingClientRect(), pad = 6;
  Object.assign(G.ring.style, { opacity: '1', left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
}
