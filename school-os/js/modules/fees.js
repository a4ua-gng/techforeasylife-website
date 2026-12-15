// Fees & Payments: School OS's fee desk is School Payment OS (same website, same fictional
// school). This page and the dashboard card show its figures and open it in one tap, so a
// school tries one product. School Payment OS writes the figures to localStorage
// ("spos.summary") whenever its data changes; until a visitor has opened it, the figures are
// the demo's starting point.
import { role, can } from '../store.js';
import { register } from '../registry.js';
import { esc, icon, chip } from '../ui.js';

export const FEE_DESK = '../school-payment-os/?from=school-os';
const START = { term: 'Term 3', label: 'Oct–Dec 2026', billed: 8730000, collected: 8000000, rate: 0.913, paid: 493, families: 540, outstanding: 756000, overdue: 47, next: { term: 'Term 4', sent: false }, at: 0 };

export function feeSummary() {
  try { const s = JSON.parse(localStorage.getItem('spos.summary') || 'null'); if (s && s.families) return { ...START, ...s, live: true }; } catch { /* private mode */ }
  return { ...START, live: false };
}
const lakh = (v) => { const n = Math.abs(v); return n >= 1e7 ? `₹${+(v / 1e7).toPrecision(3)} Cr` : n >= 1e5 ? `₹${+(v / 1e5).toPrecision(3)} L` : `₹${Math.round(v).toLocaleString('en-IN')}`; };
const pct = (r) => `${Math.round((r || 0) * 100)}%`;
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
const bar = (r) => `<div class="fee-bar" role="img" aria-label="${pct(r)} collected"><i style="width:${Math.min(100, Math.round((r || 0) * 100))}%"></i></div>`;

// The card on the Principal's and the office's dashboard.
export function feeCard() {
  if (!can('fees', 'view')) return '';
  const s = feeSummary();
  const next = s.next ? (s.next.sent ? `${esc(s.next.term)} bills sent` : `${esc(s.next.term)} bills ready to send`) : '';
  return `<section class="card fee-card" aria-labelledby="fee-card-h">
    <div class="fee-card-main">
      <header class="card-head"><h3 class="card-title" id="fee-card-h">${icon('rupee', 18)} Fees · ${esc(s.term)}</h3>${chip(s.live ? `Live · ${ago(s.at)}` : 'Fee desk', s.live ? 'mint' : 'sky')}</header>
      <p class="fee-big"><b>${lakh(s.collected)}</b> collected <span class="muted">of ${lakh(s.billed)} · ${pct(s.rate)}</span></p>
      ${bar(s.rate)}
      <p class="fee-sub">${s.outstanding ? `<b>${lakh(s.outstanding)}</b> still to collect from <b>${s.families - s.paid}</b> famil${s.families - s.paid === 1 ? 'y' : 'ies'}${s.overdue ? `, ${s.overdue} overdue` : ''}.` : 'Every family has paid.'}${next ? ` ${next}.` : ''}</p>
    </div>
    <div class="fee-card-act">
      <a class="btn btn-primary" href="${FEE_DESK}">${icon('send', 16)}<span>Open the fee desk</span></a>
      <small class="muted">Bills on WhatsApp, SMS, app and email · paid through Razorpay</small>
    </div>
  </section>`;
}

register('fees', {
  render() {
    const s = feeSummary();
    const office = role() === 'admin_staff';
    return `<div class="page-head"><div><h1>Fees &amp; Payments</h1><p>Every family gets its own bill on WhatsApp, SMS, the school app and email. Parents pay in seconds by UPI, card or net banking through Razorpay, and every rupee shows up here, class by class.</p></div></div>
    ${feeCard()}
    <div class="grid-2">
      <section class="card fee-steps">
        <header class="card-head"><h3 class="card-title">Try it in about 2 minutes</h3>${chip('Guided', 'lav')}</header>
        <ol>
          <li><b>Send the next term's bills</b> to all ${s.families} families in one tap.</li>
          <li><b>Watch a parent's phone</b>: the bill arrives on WhatsApp, SMS, a notification and email at once.</li>
          <li><b>Pay as the parent</b> by UPI. The receipt goes back on every channel and ${office ? 'the office' : 'your'} dashboard updates by itself.</li>
        </ol>
        <div class="mini-actions"><a class="btn btn-primary" href="${FEE_DESK}">${icon('play', 16)}<span>Start the fee desk demo</span></a><a class="btn btn-secondary" href="${FEE_DESK}&amp;film=1">${icon('video', 16)}<span>Watch the 100-second film</span></a></div>
      </section>
      <section class="card fee-why">
        <header class="card-head"><h3 class="card-title">What it takes off ${office ? 'the office' : 'your desk'}</h3></header>
        <ul>
          <li>${icon('tick', 16)}<span>No queue at the fee counter and no cash to count.</span></li>
          <li>${icon('tick', 16)}<span>No reminder slips: families who have not paid get gentle reminders on their own, until the bill is settled.</span></li>
          <li>${icon('tick', 16)}<span>No register to reconcile: who has paid is always one look away.</span></li>
        </ul>
        <p class="muted fee-note">${icon('info', 14)} Demo with a fictional school. WhatsApp and SMS are previews; payments are Razorpay test mode or a demo checkout, so no money moves.</p>
      </section>
    </div>`;
  },
});
