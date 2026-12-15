// Paying a bill. With the server's Razorpay test keys this opens the real Razorpay Checkout
// (test mode: no money moves). Without them a demo checkout, clearly labelled, takes its place.
import { esc, inr, icon, toast, wait, fmtDate } from './util.js';
import { S, student, term, pay, SCHOOL, paymentOf } from './data.js';
import { config, call, mailCopy } from './api.js';
import { phoneSheet } from './phone.js';

export function billPayload(b) {
  const st = student(b.student), t = term(b.term);
  return { no: b.no, school: SCHOOL.name, term: t.long, student: st.name, cls: st.cls, parent: st.parent.name, due: fmtDate(b.due, true), items: b.items };
}
const paidPayload = (p) => ({ receipt: p.receipt, id: p.ref || 'Counter', method: p.method, when: new Date(p.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }), test: !!p.test });

let busy = false;
export async function payBill(billId, { phone } = {}) {
  const b = S.bills.find((x) => x.id === billId);
  if (!b || busy) return;
  if (b.paidAt) { toast('This bill is already paid.'); return; }
  busy = true;
  try {
    if (config.server === 'online' && config.pay.mode === 'test' && config.pay.keyId) await razorpayCheckout(b);
    else await demoCheckout(b, phone);
  } finally { busy = false; }
}
function done(b, p) {
  document.dispatchEvent(new CustomEvent('pay:done', { detail: { bill: b.id, payment: p.id } }));
  mailCopy('receipt', billPayload(b), paidPayload(p));
}

// ------------------------------------------------------------------ Razorpay Checkout (test mode)
function loadScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = res; s.onerror = () => rej(new Error('Razorpay Checkout could not load.'));
    document.head.append(s);
  });
}
async function razorpayCheckout(b) {
  const st = student(b.student), t = term(b.term);
  let order;
  try {
    await loadScript();
    order = await call('api/pay/order', { amount: b.total * 100, billNo: b.no, student: st.name }, { timeout: 60000 });
  } catch (e) { toast(`${esc(e.message)} Using the demo checkout instead.`, { tone: 'warn' }); return demoCheckout(b, document.querySelector('#phone-host')); }
  await new Promise((resolve) => {
    const rz = new window.Razorpay({
      key: order.keyId, order_id: order.orderId, amount: order.amount, currency: 'INR',
      name: SCHOOL.name, description: `${t.name} fees · ${st.name} (${st.cls}) · test mode`,
      prefill: { name: st.parent.name }, notes: { bill: b.no }, theme: { color: '#2448E0' },
      handler: async (r) => {
        try {
          const v = await call('api/pay/verify', r, { timeout: 60000 });
          const p = pay(b.id, { method: v.method || 'UPI', ref: v.paymentId, test: true });
          if (p) { toast(`${icon('check')} Test payment verified: ${inr(p.amount)}.`); done(b, p); }
        } catch (e) { toast(`The payment could not be verified: ${esc(e.message)}`, { tone: 'warn' }); }
        resolve();
      },
      modal: { ondismiss: () => { toast('Payment cancelled. The bill is still open.', { tone: 'warn' }); resolve(); } },
    });
    rz.on('payment.failed', (r) => toast(`Test payment failed: ${esc(r.error?.description || 'try again')}`, { tone: 'warn' }));
    rz.open();
  });
}

// ------------------------------------------------------------------ demo checkout (no keys, or no server)
async function demoCheckout(b, phoneHost) {
  const st = student(b.student), t = term(b.term);
  const html = `<p class="sh-k">${icon('lock')} Demo checkout · no money moves</p>
    <div class="co-head"><span class="ph-av">GV</span><span><b>${esc(SCHOOL.name)}</b><small>${esc(t.name)} fees · ${esc(st.first)} (${esc(st.cls)})</small></span></div>
    <p class="co-amt">${inr(b.total)}</p>
    <div class="co-methods" role="radiogroup" aria-label="Pay with">
      ${[['upi', 'UPI', 'upi', 'Any UPI app'], ['card', 'Card', 'card', 'Debit or credit card'], ['nb', 'Net banking', 'bank', 'All major banks']].map(([k, l, ic, sub], i) => `<button type="button" role="radio" aria-checked="${i === 0}" class="co-m ${i === 0 ? 'on' : ''}" data-m="${k}"><span>${icon(ic)}</span><span><b>${l}</b><small>${sub}</small></span></button>`).join('')}
    </div>
    <div class="co-detail" data-for="upi"><label>UPI ID<input value="${esc(st.parent.name.split(' ')[0].toLowerCase())}@okdemo" aria-label="UPI ID"></label></div>
    <div class="co-detail" data-for="card" hidden><label>Card number<input value="4111 1111 1111 1111" inputmode="numeric" aria-label="Card number"></label></div>
    <div class="co-detail" data-for="nb" hidden><label>Bank<select aria-label="Bank"><option>State Bank of India</option><option>HDFC Bank</option><option>ICICI Bank</option><option>Axis Bank</option><option>Kotak Mahindra Bank</option></select></label></div>
    <button type="button" class="btn primary block co-go">${icon('lock')} Pay ${inr(b.total)}</button>
    <p class="co-note">In your school this step is <b>Razorpay Checkout</b>: UPI, cards, net banking and wallets, with the money settled to the school's bank account.</p>`;
  const sheet = phoneSheet(html, { label: 'Checkout' });
  if (!sheet) return;
  const el = sheet.el;
  let method = 'upi';
  el.querySelectorAll('.co-m').forEach((btn) => (btn.onclick = () => {
    method = btn.dataset.m;
    el.querySelectorAll('.co-m').forEach((x) => { x.classList.toggle('on', x === btn); x.setAttribute('aria-checked', x === btn); });
    el.querySelectorAll('.co-detail').forEach((d) => (d.hidden = d.dataset.for !== method));
  }));
  await new Promise((resolve) => {
    el.querySelector('.co-go').onclick = async () => {
      const label = { upi: 'UPI', card: 'Card', nb: 'Net banking' }[method];
      const steps = method === 'upi' ? ['Sending the request to the UPI app…', 'Approved on the phone…'] : method === 'card' ? ['Checking the card…', 'Confirmed by the bank…'] : ['Opening the bank…', 'Confirmed by the bank…'];
      el.innerHTML = `<div class="co-wait"><span class="spin"></span><p>${steps[0]}</p></div>`;
      await wait(1100); el.querySelector('p').textContent = steps[1]; await wait(900);
      const p = pay(b.id, { method: method === 'upi' ? 'UPI' : label });
      el.innerHTML = `<div class="co-ok"><span class="rc-stamp big">${icon('check')}</span><h4>${inr(p.amount)} paid</h4><p>${esc(SCHOOL.name)} · ${esc(p.receipt)}</p><p class="co-note">Demo payment. The receipt is on its way on WhatsApp, SMS, notification and email.</p><button type="button" class="btn primary block co-close">Done</button></div>`;
      el.querySelector('.co-close').onclick = sheet.close;
      done(b, p);
      resolve();
    };
    // Closing the sheet without paying ends the checkout too (the phone may redraw meanwhile).
    const wrap = el.closest('.ph-sheet-wrap');
    const poll = setInterval(() => { if (!wrap.isConnected) { clearInterval(poll); resolve(); } }, 300);
  });
}
export { paymentOf };
