// The principal's dashboard: every bill, payment and reminder for the whole school, live.
import { esc, inr, inrShort, icon, fmtDate, ago, iso, $, $$, toast, openModal, closeModal, countTo, wait, announce, reduceMotion } from './util.js';
import * as D from './data.js';
import { S, CH } from './data.js';
import { collectionChart, collectionTable, classChart, classTable, methodChart, methodTable } from './charts.js';
import { config, prefs, emailLive, mailCopy, forgetVisitor, savePrefs } from './api.js';
import { billPayload } from './pay.js';
import { askNotifications } from './phone.js';

export const PAGES = [
  { k: 'overview', label: 'Overview', icon: 'home' },
  { k: 'bills', label: 'Bills', icon: 'bills' },
  { k: 'reminders', label: 'Reminders', icon: 'bell' },
  { k: 'plan', label: 'Fee plan', icon: 'plan' },
  { k: 'payments', label: 'Payments', icon: 'card' },
  { k: 'settings', label: 'Settings', icon: 'gear' },
];
const V = { page: 'overview', term: null, filter: 'all', cls: '', q: '', pg: 0, tables: {} };
const last = {};
let main = null;

export function mountDash(el) {
  main = el;
  let t = null;
  D.on((w) => {
    if (w.phoneRead) return;
    if (w.sent) V.term = w.sent;
    clearTimeout(t);
    t = setTimeout(() => { if (main.contains(document.activeElement) && document.activeElement.matches('input, select, textarea')) return; render(); }, 120);
  });
}
export function go(page) {
  if (!PAGES.some((p) => p.k === page)) page = 'overview';
  V.page = page; V.pg = 0;
  render();
  $$('.rail [data-page], .tabs-m [data-page]').forEach((b) => b.setAttribute('aria-current', b.dataset.page === page ? 'page' : 'false'));
  main.scrollTop = 0; window.scrollTo({ top: 0 });
}
export const currentPage = () => V.page;
export function setTerm(id) { V.term = id; render(); }
const viewTerm = () => D.term(V.term) || D.currentTerm();
const sentTerms = () => S.terms.filter((t) => t.sent);

export function render() {
  if (!main) return;
  const html = { overview, bills, reminders, plan, payments, settings }[V.page]();
  main.innerHTML = `<div class="page page-${V.page}">${html}</div>`;
  ({ overview: bindOverview, bills: bindBills, reminders: bindReminders, plan: bindPlan, payments: bindPayments, settings: bindSettings })[V.page]();
  $$('[data-k]', main).forEach((el) => { const k = el.dataset.k, to = Number(el.dataset.to); el.dataset.v = last[k] ?? to; countTo(el, to, fmtK(el.dataset.f)); last[k] = to; });
  $$('[data-term]', main).forEach((b) => (b.onclick = () => { V.term = b.dataset.term; V.pg = 0; render(); }));
  $$('[data-act="send"]', main).forEach((b) => (b.onclick = () => composeBills()));
  $$('[data-act="remind-overdue"]', main).forEach((b) => (b.onclick = () => composeReminder(D.billsOf(D.currentTerm().id).filter((x) => x.status === 'overdue').map((x) => x.id))));
  $$('[data-goto]', main).forEach((b) => (b.onclick = () => go(b.dataset.goto)));
}
const fmtK = (f) => (f === 'inr' ? (v) => inrShort(v) : f === 'pct' ? (v) => `${(Math.round(v * 10) / 10).toFixed(1)}%` : (v) => String(Math.round(v)));
const kpi = (k, to, f) => `<span data-k="${k}" data-to="${to}" data-f="${f}">${fmtK(f)(to)}</span>`;

function termTabs() {
  const ts = sentTerms();
  if (ts.length < 2) return '';
  return `<div class="seg-tabs" role="tablist" aria-label="Term">${ts.map((t) => `<button type="button" role="tab" aria-selected="${t.id === viewTerm().id}" data-term="${t.id}">${esc(t.name)} <small>${esc(t.label)}</small></button>`).join('')}</div>`;
}
function hello() {
  const h = new Date().getHours(), part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
  const up = D.upcomingTerm();
  return `<section class="hello"><div><p class="eyebrow">Principal's dashboard · ${esc(D.SCHOOL.name)}</p><h1>Good ${part}, ${esc(D.PRINCIPAL.name.replace('Dr. Meera ', 'Dr. '))}</h1>
    <p class="sub">${S.students.length} families · session ${esc(D.currentTerm().session)} · <span class="demo-chip">${icon('info')} Demo data, fictional school</span></p></div>
    <div class="hello-cta">${up.sent ? `<span class="sent-pill">${icon('check')} ${esc(up.name)} bills sent ${ago(up.sentAt)}</span>` : `<button type="button" class="btn primary lg" data-act="send" data-guide="send">${icon('send')} Send ${esc(up.name)} bills</button><small>${esc(up.long)} · due ${fmtDate(up.due, true)}</small>`}</div></section>`;
}

// ------------------------------------------------------------------ overview
function overview() {
  const t = viewTerm(), s = D.stats(t.id), cur = t.id === D.currentTerm().id;
  return `${hello()}${termTabs()}
  <section class="kpis" data-guide="kpis">
    <article class="kpi good"><p>Collected · ${esc(t.name)}</p><strong>${kpi('col' + t.id, s.collected, 'inr')}</strong><small>${kpi('rate' + t.id, s.rate * 100, 'pct')} of ${inrShort(s.billed)} billed${s.lateFees ? ` · includes ${inrShort(s.lateFees)} late fees` : ''}</small><div class="meter" aria-hidden="true"><i style="width:${Math.min(100, s.rate * 100)}%"></i></div></article>
    <article class="kpi"><p>Families paid</p><strong>${kpi('paid' + t.id, s.paidCount, 'n')}<em>/ ${s.families}</em></strong><small>${s.onlinePct}% paid online</small></article>
    <article class="kpi"><p>Still to collect</p><strong>${kpi('out' + t.id, s.outstanding, 'inr')}</strong><small>${s.families - s.paidCount} families${s.dueCount ? ` · ${s.dueCount} not yet due` : ''}</small></article>
    <article class="kpi ${s.overdue ? 'bad' : ''}"><p>Overdue</p><strong>${kpi('od' + t.id, s.overdue, 'n')}<em>families</em></strong>${cur && s.overdue ? `<button type="button" class="btn sm warn" data-act="remind-overdue" data-guide="remind">${icon('bell')} Remind all ${s.overdue}</button>` : `<small>${s.overdue ? inrShort(s.overdueAmount) + ' overdue' : 'Nobody is overdue'}</small>`}</article>
  </section>
  <section class="grid">
    <article class="card wide"><header><div><h2>Fees collected, ${esc(t.long)}</h2><p>Running total since the bills went out on ${fmtDate(t.sentAt ? iso(new Date(t.sentAt)) : t.issued, true)}</p></div>${tableBtn('col')}</header><div class="viz-box" id="viz-col"></div></article>
    <article class="card"><header><div><h2>Collected by class</h2><p>Share of each class's ${esc(t.name)} fees received</p></div>${tableBtn('cls')}</header><div class="viz-box" id="viz-cls"></div></article>
    <article class="card"><header><div><h2>How families paid</h2><p>${esc(t.name)}, by number of payments</p></div>${tableBtn('mix')}</header><div class="viz-box" id="viz-mix"></div>
      <h3 class="mini-h">Did the bill reach them?</h3><div class="reach">${D.channelReach(t.id).map((r) => `<div class="reach-i"><span class="reach-ic">${icon(CH[r.k].icon)}</span><span><b>${Math.round(r.value * 100)}%</b><small>${esc(r.label)}</small></span></div>`).join('')}</div></article>
    <article class="card"><header><div><h2>Live activity</h2><p>Payments and reminders as they happen</p></div></header><ul class="feed" aria-live="polite">${S.activity.slice(0, 9).map((a) => `<li class="${a.kind} ${a.hero ? 'hero' : ''} ${Date.now() - a.at < 15000 ? 'fresh' : ''}"><span class="feed-ic">${icon(a.kind === 'paid' ? 'check' : a.kind === 'send' ? 'send' : 'bell')}</span><span><b>${esc(a.text)}</b><small>${ago(a.at)}</small></span></li>`).join('')}</ul><button type="button" class="link" data-goto="payments">All payments ${icon('arrow')}</button></article>
  </section>`;
}
const tableBtn = (k) => `<button type="button" class="link sm" data-table="${k}" aria-pressed="${!!V.tables[k]}">${icon(V.tables[k] ? 'film' : 'table')} ${V.tables[k] ? 'Chart' : 'Table'}</button>`;
function bindOverview() {
  const t = viewTerm();
  const series = D.dailySeries(t.id), cls = D.byClass(t.id), mix = D.methodMix(t.id);
  const put = (k, id, chart, table) => { const box = $('#' + id, main); if (V.tables[k]) box.innerHTML = `<div class="tbl-wrap">${table}</div>`; else chart(box); };
  put('col', 'viz-col', (b) => collectionChart(b, series, { billed: D.stats(t.id).billed, due: t.due, title: `Fees collected, ${t.long}` }), collectionTable(series));
  put('cls', 'viz-cls', (b) => classChart(b, cls, { title: 'Collected by class' }), classTable(cls));
  put('mix', 'viz-mix', (b) => methodChart(b, mix), methodTable(mix));
  $$('[data-table]', main).forEach((b) => (b.onclick = () => { V.tables[b.dataset.table] = !V.tables[b.dataset.table]; render(); }));
}

// ------------------------------------------------------------------ bills
const STATUS = { paid: ['Paid', 'check'], due: ['Due', 'clock'], overdue: ['Overdue', 'alert'] };
export const statusPill = (b) => `<span class="pill ${b.status}">${icon(STATUS[b.status][1])}${STATUS[b.status][0]}</span>`;
const MSG = { read: ['checks', 'Read'], opened: ['checks', 'Opened'], delivered: ['check', 'Delivered'], sent: ['clock', 'Sending'], failed: ['x', 'Not delivered'], none: ['', 'Not used'] };
const chIcons = (b) => `<span class="chs">${Object.keys(CH).map((k) => { const st = b.msgs[k] || 'none', [ic, l] = MSG[st]; return `<span class="ch ${st}" title="${CH[k].label}: ${l}">${icon(CH[k].icon)}${ic ? `<i>${icon(ic)}</i>` : ''}<span class="sr-only">${CH[k].label}: ${l}.</span></span>`; }).join('')}</span>`;
function filtered() {
  const t = viewTerm(), q = V.q.trim().toLowerCase();
  return D.billsOf(t.id).filter((b) => {
    if (V.filter !== 'all' && b.status !== V.filter) return false;
    const st = D.student(b.student);
    if (V.cls && st.level !== V.cls) return false;
    return !q || st.name.toLowerCase().includes(q) || st.parent.name.toLowerCase().includes(q) || b.no.toLowerCase().includes(q) || st.cls.toLowerCase() === q;
  }).sort((a, b) => ({ overdue: 0, due: 1, paid: 2 }[a.status] - { overdue: 0, due: 1, paid: 2 }[b.status]) || (D.student(a.student).hero ? -1 : 0) || a.no.localeCompare(b.no));
}
function bills() {
  const t = viewTerm(), all = D.billsOf(t.id), list = filtered(), per = 20, pages = Math.max(1, Math.ceil(list.length / per));
  V.pg = Math.min(V.pg, pages - 1);
  const rows = list.slice(V.pg * per, V.pg * per + per);
  const count = (f) => (f === 'all' ? all.length : all.filter((b) => b.status === f).length);
  return `<header class="page-h"><div><h1>Bills</h1><p>${esc(t.long)} · ${all.length} bills · ${inrShort(all.reduce((s, b) => s + b.total, 0))}</p></div>${D.upcomingTerm().sent ? '' : `<button type="button" class="btn primary" data-act="send">${icon('send')} Send ${esc(D.upcomingTerm().name)} bills</button>`}</header>
  ${termTabs()}
  <div class="filters"><div class="chips" role="group" aria-label="Status">${['all', 'overdue', 'due', 'paid'].map((f) => `<button type="button" class="chip ${V.filter === f ? 'on' : ''}" data-f="${f}" aria-pressed="${V.filter === f}">${f === 'all' ? 'All' : STATUS[f][0]} <b>${count(f)}</b></button>`).join('')}</div>
    <label class="sel"><span class="sr-only">Class</span><select id="f-cls"><option value="">All classes</option>${S.plan.levels.map((l) => `<option value="${l.id}" ${V.cls === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
    <label class="search">${icon('search')}<span class="sr-only">Search bills</span><input id="f-q" type="search" placeholder="Student, parent or bill number" value="${esc(V.q)}"></label></div>
  ${V.filter === 'overdue' && list.length && t.id === D.currentTerm().id ? `<div class="bar-note">${icon('alert')} ${list.length} overdue ${list.length === 1 ? 'family' : 'families'} shown. <button type="button" class="btn sm warn" data-remind-shown>Remind these ${list.length}</button></div>` : ''}
  <div class="tbl-wrap"><table class="tbl bills-t"><thead><tr><th>Student</th><th>Parent</th><th class="num">Amount</th><th>Due</th><th>Status</th><th>Reached by</th><th><span class="sr-only">Actions</span></th></tr></thead>
  <tbody>${rows.map((b) => { const st = D.student(b.student); return `<tr class="${st.hero ? 'hero-row' : ''}" data-row="${b.id}"><td><button type="button" class="cell-btn" data-open="${b.id}"><b>${esc(st.name)}</b><small>${esc(st.cls)} · ${esc(b.no)}</small></button></td><td>${esc(st.parent.name)}<small>${esc(st.parent.rel)}</small></td><td class="num">${inr(b.paidAmount || b.total)}</td><td>${fmtDate(b.due)}</td><td>${statusPill(b)}</td><td>${chIcons(b)}</td>
    <td class="acts">${b.paidAt ? `<button type="button" class="btn sm ghost" data-open="${b.id}">Receipt</button>` : `<button type="button" class="btn sm" data-remind="${b.id}">${icon('bell')} Remind</button>`}</td></tr>`; }).join('') || `<tr><td colspan="7" class="empty">No bills match. <button type="button" class="link" data-clear>Clear filters</button></td></tr>`}</tbody></table></div>
  <div class="pager"><span>${list.length ? `${V.pg * per + 1}–${Math.min(list.length, V.pg * per + per)} of ${list.length}` : ''}</span><span><button type="button" class="btn sm ghost" data-pg="-1" ${V.pg === 0 ? 'disabled' : ''}>Previous</button><button type="button" class="btn sm ghost" data-pg="1" ${V.pg >= pages - 1 ? 'disabled' : ''}>Next</button></span></div>`;
}
function bindBills() {
  $$('[data-f]', main).forEach((b) => (b.onclick = () => { V.filter = b.dataset.f; V.pg = 0; render(); }));
  $('#f-cls', main).onchange = (e) => { V.cls = e.target.value; V.pg = 0; render(); };
  const q = $('#f-q', main);
  let t = null;
  q.oninput = () => { clearTimeout(t); t = setTimeout(() => { V.q = q.value; V.pg = 0; render(); const n = $('#f-q', main); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 220); };
  $$('[data-pg]', main).forEach((b) => (b.onclick = () => { V.pg += Number(b.dataset.pg); render(); }));
  $$('[data-open]', main).forEach((b) => (b.onclick = () => billDetail(b.dataset.open)));
  $$('[data-remind]', main).forEach((b) => (b.onclick = () => composeReminder([b.dataset.remind])));
  $('[data-remind-shown]', main)?.addEventListener('click', () => composeReminder(filtered().map((b) => b.id)));
  $('[data-clear]', main)?.addEventListener('click', () => { V.filter = 'all'; V.cls = ''; V.q = ''; render(); });
}
function billDetail(id) {
  const b = S.bills.find((x) => x.id === id), st = D.student(b.student), t = D.term(b.term), p = D.paymentOf(b);
  const m = openModal(`<p class="eyebrow">Bill ${esc(b.no)}</p><h2>${esc(st.name)} <small>Class ${esc(st.cls)}</small></h2>
    <p class="sub">${esc(t.long)} · due ${fmtDate(b.due, true)} · ${statusPill(b)}</p>
    <div class="two"><div><h3>Bill</h3><table class="tbl compact">${b.items.map((i) => `<tr><td>${esc(i.head)}</td><td class="num">${inr(i.amount)}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td class="num">${inr(b.total)}</td></tr></table>
      ${p ? `<h3>Payment</h3><dl class="dl"><dt>Receipt</dt><dd>${esc(p.receipt)}</dd><dt>Amount</dt><dd>${inr(p.amount)}${p.lateFee ? ` (late fee ${inr(p.lateFee)})` : ''}</dd><dt>Paid by</dt><dd>${esc(p.method)}</dd><dt>Reference</dt><dd>${esc(p.ref || 'At the counter')}</dd><dt>When</dt><dd>${new Date(p.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</dd></dl>` : ''}</div>
    <div><h3>Family</h3><dl class="dl"><dt>${esc(st.parent.rel)}</dt><dd>${esc(st.parent.name)}</dd><dt>Mobile</dt><dd>${esc(st.parent.phone.replace(/(\d{2})\d{3}( \d)\d{3}/, '$1•••$2•••'))}</dd><dt>Email</dt><dd>${st.parent.email ? 'On file' : 'Not given'}</dd><dt>Parent app</dt><dd>${st.parent.app ? 'Installed' : 'Not installed'}</dd></dl>
      <h3>Messages</h3><ul class="msg-l">${Object.keys(CH).map((k) => { const s = b.msgs[k] || 'none'; return `<li class="${s}">${icon(CH[k].icon)}<span>${CH[k].label}</span><b>${MSG[s][1]}</b></li>`; }).join('')}</ul>
      <p class="sub">${b.reminders ? `${b.reminders} reminder${b.reminders > 1 ? 's' : ''} sent` : 'No reminders needed yet'}</p></div></div>
    <div class="m-acts">${b.paidAt ? '' : `<button type="button" class="btn" data-m="counter">${icon('cash')} Record a counter payment</button><button type="button" class="btn primary" data-m="remind">${icon('bell')} Send a reminder</button>`}<button type="button" class="btn ghost" data-close>Close</button></div>`, { wide: true, label: `Bill for ${st.name}` });
  m.querySelector('[data-m="remind"]')?.addEventListener('click', () => { closeModal(); composeReminder([id]); });
  m.querySelector('[data-m="counter"]')?.addEventListener('click', () => counterPay(id));
}
function counterPay(id) {
  const b = S.bills.find((x) => x.id === id), st = D.student(b.student);
  const m = openModal(`<h2>Record a counter payment</h2><p class="sub">${esc(st.name)} · ${inr(b.total)}. The receipt goes to the family on every channel, as for an online payment.</p>
    <div class="radio-row" role="radiogroup" aria-label="Paid by">${['Cash', 'Cheque'].map((x, i) => `<label class="rad"><input type="radio" name="cm" value="${x}" ${i ? '' : 'checked'}> ${x}</label>`).join('')}</div>
    <div class="m-acts"><button type="button" class="btn ghost" data-close>Cancel</button><button type="button" class="btn primary" data-ok>${icon('check')} Record ${inr(b.total)}</button></div>`, { label: 'Record a counter payment' });
  m.querySelector('[data-ok]').onclick = () => {
    const method = m.querySelector('input[name="cm"]:checked').value;
    const p = D.pay(id, { method });
    closeModal(); toast(`${icon('check')} ${esc(p.receipt)}: ${inr(p.amount)} recorded for ${esc(st.first)} by ${method.toLowerCase()}.`);
  };
}

// ------------------------------------------------------------------ composing: bills and reminders
const chBoxes = (ch, name) => `<fieldset class="chans"><legend>Send on</legend>${Object.keys(CH).map((k) => `<label class="chan ${ch[k] ? 'on' : ''}"><input type="checkbox" name="${name}" value="${k}" ${ch[k] ? 'checked' : ''}><span class="chan-ic">${icon(CH[k].icon)}</span><span>${CH[k].label}</span></label>`).join('')}</fieldset>`;
const readCh = (m, name) => Object.fromEntries(Object.keys(CH).map((k) => [k, !!m.querySelector(`input[name="${name}"][value="${k}"]`)?.checked]));
function wireChans(m) { $$('.chan input', m).forEach((i) => (i.onchange = () => { i.closest('.chan').classList.toggle('on', i.checked); m.querySelector('[data-ok]').disabled = !$$('.chan input', m).some((x) => x.checked); })); }
function previewHtml(kind, b) {
  const st = D.student(b.student), t = D.term(b.term), first = st.parent.name.split(' ')[0];
  return kind === 'bill'
    ? `<div class="pv"><span class="pv-k">${icon('chat')} WhatsApp</span><p>Dear ${esc(first)}, the ${esc(t.name)} fee bill for ${esc(st.name)} (Class ${esc(st.cls)}) is ready.<br>Amount: <b>${inr(b.total)}</b> · Due by <b>${fmtDate(b.due, true)}</b></p><span class="pv-btn">${icon('lock')} Pay ${inr(b.total)}</span></div>`
    : `<div class="pv"><span class="pv-k">${icon('chat')} WhatsApp</span><p>A gentle reminder: the ${esc(t.name)} fee for ${esc(st.first)} (<b>${inr(b.total)}</b>) was due on ${fmtDate(b.due)}. Pay in a few taps below. Please ignore this if you have already paid.</p><span class="pv-btn">${icon('lock')} Pay ${inr(b.total)}</span></div>`;
}
export function composeBills() {
  const up = D.upcomingTerm();
  if (up.sent) return toast(`${esc(up.name)} bills are already sent.`);
  const sample = { student: S.hero, term: up.id, total: heroTotal(), due: up.due };
  const total = S.students.reduce((s, st) => s + billTotal(st), 0);
  const m = openModal(`<p class="eyebrow">Send bills</p><h2>${esc(up.long)}</h2>
    <div class="sum3"><div><b>${S.students.length}</b><small>families</small></div><div><b>${inrShort(total)}</b><small>billed in all</small></div><div><b>${fmtDate(up.due, true)}</b><small>due date</small></div></div>
    ${chBoxes(S.channels, 'bch')}
    <h3>Each parent gets their own bill, like this one for ${esc(D.heroStudent().parent.name)}</h3>${previewHtml('bill', sample)}
    <p class="sub">${icon('info')} Reminders go out on their own from the rules on the Reminders page, until each bill is paid.</p>
    <div class="m-acts"><button type="button" class="btn ghost" data-close>Cancel</button><button type="button" class="btn primary lg" data-ok autofocus>${icon('send')} Send to ${S.students.length} families</button></div>`, { wide: true, label: `Send ${up.name} bills` });
  wireChans(m);
  m.querySelector('[data-ok]').onclick = async () => {
    const ch = readCh(m, 'bch');
    S.channels = ch;
    m.innerHTML = `<div class="sending"><h2>Sending ${esc(up.name)} bills…</h2><div class="send-bar"><i></i></div><p><b class="send-n">0</b> of ${S.students.length} families</p><ul class="send-ch">${Object.keys(CH).filter((k) => ch[k]).map((k) => `<li>${icon(CH[k].icon)} ${CH[k].label}</li>`).join('')}</ul></div>`;
    const n = m.querySelector('.send-n'), bar = m.querySelector('.send-bar i'), ms = reduceMotion() ? 200 : 1600, t0 = performance.now();
    await new Promise((res) => { const step = (tt) => { const k = Math.min(1, (tt - t0) / ms); n.textContent = Math.round(k * S.students.length); bar.style.width = `${k * 100}%`; k < 1 ? requestAnimationFrame(step) : res(); }; requestAnimationFrame(step); });
    const count = D.sendBills(up.id, ch);
    closeModal(true);
    V.term = up.id;
    toast(`${icon('check')} ${esc(up.name)} bills sent to ${count} families on ${esc(D.chList(ch))}.`, { action: innerWidth < 1200 ? { label: 'See the phone', run: () => document.dispatchEvent(new Event('phone:open')) } : null, ms: 5000 });
    announce(`${up.name} bills sent to ${count} families`);
    if (ch.email) mailCopy('bill', billPayload(D.heroBill(up.id)));
    document.dispatchEvent(new CustomEvent('bills:sent', { detail: { term: up.id } }));
  };
}
function billTotal(st) {
  const L = S.plan.levels.find((l) => l.id === st.level);
  return L.tuition - (st.sibling ? Math.round(L.tuition * S.plan.siblingPct / 100) : 0) + L.activity + L.computer + L.lab + (st.transport ? S.plan.transport[st.transport] : 0);
}
const heroTotal = () => billTotal(D.heroStudent());
export function composeReminder(ids) {
  const list = S.bills.filter((b) => ids.includes(b.id) && !b.paidAt);
  if (!list.length) return toast('Everyone in this list has paid.');
  const one = list.length === 1, st = D.student(list[0].student);
  const m = openModal(`<p class="eyebrow">Send a reminder</p><h2>${one ? esc(st.parent.name) : `${list.length} families`}</h2>
    <div class="sum3"><div><b>${list.length}</b><small>${one ? 'family' : 'families'}</small></div><div><b>${inrShort(list.reduce((s, b) => s + b.total, 0))}</b><small>to collect</small></div><div><b>${Math.max(...list.map((b) => b.reminders || 0))}</b><small>reminders so far</small></div></div>
    ${chBoxes({ wa: true, sms: true, push: true, email: true }, 'rch')}
    <h3>The message</h3>${previewHtml('reminder', list[0])}
    <p class="sub">${icon('info')} Friendly and short. Families who have already paid never get it.</p>
    <div class="m-acts"><button type="button" class="btn ghost" data-close>Cancel</button><button type="button" class="btn primary lg" data-ok autofocus>${icon('bell')} Remind ${one ? esc(st.parent.name.split(' ')[0]) : `${list.length} families`}</button></div>`, { wide: true, label: 'Send a reminder' });
  wireChans(m);
  m.querySelector('[data-ok]').onclick = () => {
    const ch = readCh(m, 'rch'), n = D.remind(list.map((b) => b.id), ch);
    closeModal(true);
    toast(`${icon('check')} Reminder sent to ${n} ${n === 1 ? 'family' : 'families'} on ${esc(D.chList(ch))}.`);
    document.dispatchEvent(new CustomEvent('reminders:sent', { detail: { count: n } }));
  };
}

// ------------------------------------------------------------------ reminders
function reminders() {
  const cur = D.currentTerm(), od = D.billsOf(cur.id).filter((b) => b.status === 'overdue');
  return `<header class="page-h"><div><h1>Reminders</h1><p>They go out on their own until a bill is paid. Families who have paid never get one.</p></div></header>
  <section class="grid">
    <article class="card ${od.length ? 'alert-card' : ''}"><header><div><h2>Overdue now · ${esc(cur.name)}</h2><p>${od.length ? `${od.length} families · ${inrShort(od.reduce((s, b) => s + b.total, 0))}` : 'Nobody is overdue'}</p></div></header>
      ${od.length ? `<ul class="od-l">${od.slice(0, 6).map((b) => { const st = D.student(b.student); return `<li><span><b>${esc(st.name)}</b><small>${esc(st.cls)} · ${esc(st.parent.name)} · ${b.reminders || 0} reminders</small></span><b>${inr(b.total)}</b></li>`; }).join('')}</ul>${od.length > 6 ? `<p class="sub">and ${od.length - 6} more</p>` : ''}
      <button type="button" class="btn warn" data-act="remind-overdue">${icon('bell')} Remind all ${od.length} now</button>` : `<p class="ph-ok">${icon('check')} All caught up.</p>`}</article>
    <article class="card"><header><div><h2>Automatic reminders</h2><p>For every bill, counted from its due date</p></div></header>
      <ul class="rules">${S.reminders.rules.map((r) => `<li><label class="tog"><input type="checkbox" data-rule="${r.id}" ${r.on ? 'checked' : ''}><span class="tog-ui"></span><span><b>${esc(r.label)}</b><small>${esc(D.chList(r.ch))}</small></span></label>
        <span class="rule-ch">${Object.keys(CH).map((k) => `<button type="button" class="mini-ch ${r.ch[k] ? 'on' : ''}" data-rule="${r.id}" data-ch="${k}" aria-pressed="${r.ch[k]}" title="${CH[k].label}">${icon(CH[k].icon)}<span class="sr-only">${CH[k].label}</span></button>`).join('')}</span></li>`).join('')}</ul></article>
    <article class="card wide"><header><div><h2>Sent this term</h2><p>Every reminder, automatic or sent by you</p></div></header>
      <table class="tbl compact"><thead><tr><th>When</th><th>Why</th><th class="num">Families</th><th class="num">Amount</th><th>Channels</th></tr></thead><tbody>${S.reminders.log.slice().reverse().map((l) => `<tr><td>${new Date(l.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td><td>${esc(l.auto ? 'Automatic: ' + l.rule : l.rule)}</td><td class="num">${l.count}</td><td class="num">${inrShort(l.amount)}</td><td>${esc(D.chList(l.ch))}</td></tr>`).join('')}</tbody></table></article>
  </section>`;
}
function bindReminders() {
  $$('input[data-rule]', main).forEach((i) => (i.onchange = () => { S.reminders.rules.find((r) => r.id === i.dataset.rule).on = i.checked; D.save(); toast(i.checked ? 'Reminder switched on.' : 'Reminder switched off.'); }));
  $$('button[data-rule]', main).forEach((b) => (b.onclick = () => { const r = S.reminders.rules.find((x) => x.id === b.dataset.rule); r.ch[b.dataset.ch] = !r.ch[b.dataset.ch]; if (!Object.values(r.ch).some(Boolean)) r.ch[b.dataset.ch] = true; D.save(); render(); }));
}

// ------------------------------------------------------------------ fee plan
function plan() {
  const P = S.plan;
  const inp = (l, f) => `<input type="number" min="0" step="100" inputmode="numeric" value="${l[f]}" data-lv="${l.id}" data-fd="${f}" aria-label="${esc(l.name)} ${f}">`;
  return `<header class="page-h"><div><h1>Fee plan</h1><p>Per term, in rupees. Changes apply to the next bills you send; bills already sent stay as they are.</p></div></header>
  <div class="tbl-wrap"><table class="tbl plan-t"><thead><tr><th>Class</th><th class="num">Tuition</th><th class="num">Activities</th><th class="num">Computer lab</th><th class="num">Science lab</th><th class="num">Per term</th></tr></thead>
  <tbody>${P.levels.map((l) => `<tr><td><b>${esc(l.name)}</b></td><td class="num">${inp(l, 'tuition')}</td><td class="num">${inp(l, 'activity')}</td><td class="num">${inp(l, 'computer')}</td><td class="num">${inp(l, 'lab')}</td><td class="num"><b>${inr(l.tuition + l.activity + l.computer + l.lab)}</b></td></tr>`).join('')}</tbody></table></div>
  <section class="grid three">
    <article class="card"><h2>School bus</h2><p class="sub">Added for families who use it</p>${[1, 2, 3].map((z) => `<label class="fld">Zone ${z}<input type="number" min="0" step="100" value="${P.transport[z]}" data-zone="${z}"></label>`).join('')}</article>
    <article class="card"><h2>Late fee</h2><p class="sub">Added when a bill is paid late</p><label class="fld">Amount (₹)<input type="number" min="0" step="50" value="${P.lateFee}" data-p="lateFee"></label><label class="fld">After (days past due)<input type="number" min="0" max="60" value="${P.lateAfter}" data-p="lateAfter"></label></article>
    <article class="card"><h2>Sibling discount</h2><p class="sub">On tuition, for younger brothers and sisters</p><label class="fld">Discount (%)<input type="number" min="0" max="100" value="${P.siblingPct}" data-p="siblingPct"></label></article>
  </section>`;
}
function bindPlan() {
  $$('[data-lv]', main).forEach((i) => (i.onchange = () => { D.setFee(i.dataset.lv, i.dataset.fd, i.value); toast('Saved. The next bills use the new amount.'); }));
  $$('[data-zone]', main).forEach((i) => (i.onchange = () => { S.plan.transport[i.dataset.zone] = Math.max(0, Math.round(Number(i.value) || 0)); D.save(); toast('Saved.'); }));
  $$('[data-p]', main).forEach((i) => (i.onchange = () => { S.plan[i.dataset.p] = Math.max(0, Math.round(Number(i.value) || 0)); D.save(); toast('Saved.'); }));
}

// ------------------------------------------------------------------ payments
function payments() {
  const t = viewTerm(), ids = new Set(D.billsOf(t.id).map((b) => b.id));
  const list = S.payments.filter((p) => ids.has(p.bill)).sort((a, b) => b.at - a.at);
  const online = list.filter((p) => !['Cash', 'Cheque'].includes(p.method));
  const gw = config.server === 'online' && config.pay.mode === 'test' ? 'Razorpay · test mode' : 'Demo checkout (Razorpay in your school)';
  return `<header class="page-h"><div><h1>Payments</h1><p>${esc(t.long)} · ${list.length} payments · ${inrShort(list.reduce((s, p) => s + p.amount, 0))}</p></div><button type="button" class="btn" data-csv>${icon('download')} Export CSV</button></header>
  ${termTabs()}
  <section class="kpis three"><article class="kpi"><p>Online, through ${esc(gw.split(' ·')[0].split(' (')[0])}</p><strong>${inrShort(online.reduce((s, p) => s + p.amount, 0))}</strong><small>${online.length} payments · ${esc(gw)}</small></article>
    <article class="kpi"><p>At the counter</p><strong>${inrShort(list.filter((p) => !online.includes(p)).reduce((s, p) => s + p.amount, 0))}</strong><small>${list.length - online.length} cash and cheque payments, with receipts</small></article>
    <article class="kpi"><p>Late fees</p><strong>${inrShort(list.reduce((s, p) => s + (p.lateFee || 0), 0))}</strong><small>Added automatically after ${S.plan.lateAfter} days</small></article></section>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Receipt</th><th>When</th><th>Student</th><th>Paid by</th><th>Reference</th><th class="num">Amount</th></tr></thead><tbody>${list.slice(0, 60).map((p) => { const b = S.bills.find((x) => x.id === p.bill), st = D.student(b.student); return `<tr class="${st.hero ? 'hero-row' : ''}"><td><button type="button" class="cell-btn" data-open="${b.id}"><b>${esc(p.receipt)}</b></button></td><td>${new Date(p.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td><td>${esc(st.name)}<small>${esc(st.cls)}</small></td><td>${esc(p.method)}${p.test ? ' <span class="pill test">Test</span>' : ''}</td><td class="mono">${esc(p.ref || '—')}</td><td class="num">${inr(p.amount)}</td></tr>`; }).join('')}</tbody></table></div>
  ${list.length > 60 ? `<p class="sub">Showing the latest 60. Export for all ${list.length}.</p>` : ''}`;
}
function bindPayments() {
  $$('[data-open]', main).forEach((b) => (b.onclick = () => billDetail(b.dataset.open)));
  $('[data-csv]', main).onclick = () => {
    const t = viewTerm(), ids = new Set(D.billsOf(t.id).map((b) => b.id));
    const rows = [['Receipt', 'Date', 'Student', 'Class', 'Parent', 'Bill', 'Method', 'Reference', 'Late fee', 'Amount']];
    S.payments.filter((p) => ids.has(p.bill)).sort((a, b) => a.at - b.at).forEach((p) => { const b = S.bills.find((x) => x.id === p.bill), st = D.student(b.student); rows.push([p.receipt, new Date(p.at).toISOString(), st.name, st.cls, st.parent.name, b.no, p.method, p.ref, p.lateFee || 0, p.amount]); });
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
    a.download = `gvps-${t.name.toLowerCase().replace(' ', '')}-payments-demo.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(`Exported ${rows.length - 1} payments (fictional demo data).`);
  };
}

// ------------------------------------------------------------------ settings
function settings() {
  const e = config.email, pmode = config.pay.mode, online = config.server === 'online';
  const notif = !('Notification' in window) ? 'Not available in this browser' : Notification.permission === 'granted' ? 'On for this device' : Notification.permission === 'denied' ? 'Blocked in this browser' : 'Off';
  return `<header class="page-h"><div><h1>Settings</h1><p>How bills reach families, and how they pay.</p></div></header>
  <section class="grid">
    <article class="card"><h2>Channels</h2><ul class="set-l">
      <li>${icon('chat')}<span><b>WhatsApp</b><small>Through the WhatsApp Business Platform, from the school's own verified number. In this demo: shown on the parent's phone.</small></span><span class="pill">Preview</span></li>
      <li>${icon('sms')}<span><b>SMS</b><small>From the school's registered sender ID (DLT approved). In this demo: shown on the parent's phone.</small></span><span class="pill">Preview</span></li>
      <li>${icon('bell')}<span><b>Phone notifications</b><small>From the School Payment OS parent app. This device: ${esc(notif)}.</small></span>${'Notification' in window && Notification.permission === 'default' ? '<button type="button" class="btn sm" data-notif>Try on this device</button>' : `<span class="pill ${window.Notification?.permission === 'granted' ? 'paid' : ''}">${window.Notification?.permission === 'granted' ? 'Live here' : 'Preview'}</span>`}</li>
      <li>${icon('mail')}<span><b>Email</b><small>${online && e.mode === 'live' ? `Real email from ${esc(e.from)}.` : 'Shown on the parent\'s phone (no email server in this preview).'} ${prefs.visitor?.email ? `Your copies go to <b>${esc(prefs.visitor.email)}</b>.` : ''}</small></span>${prefs.visitor?.email ? '<button type="button" class="btn sm ghost" data-forget>Stop my emails</button>' : online && e.mode === 'live' ? '<button type="button" class="btn sm" data-getmail>Get them by email</button>' : '<span class="pill">Preview</span>'}</li></ul></article>
    <article class="card"><h2>Payment gateway</h2><ul class="set-l"><li>${icon('shield')}<span><b>Razorpay</b><small>${online && pmode === 'test' ? 'Connected in test mode: checkout is real, money is not. Try UPI ID success@razorpay or card 4111 1111 1111 1111.' : 'In your school: UPI, cards, net banking and wallets, settled to the school\'s bank account. This preview uses a demo checkout.'}</small></span><span class="pill ${online && pmode === 'test' ? 'paid' : ''}">${online && pmode === 'test' ? 'Test mode' : 'Demo'}</span></li></ul></article>
    <article class="card"><h2>School</h2><dl class="dl"><dt>Name</dt><dd>${esc(D.SCHOOL.name)} (fictional)</dd><dt>Principal</dt><dd>${esc(D.PRINCIPAL.name)}</dd><dt>Families</dt><dd>${S.students.length}</dd><dt>Session</dt><dd>${esc(D.currentTerm().session)}, four terms</dd></dl></article>
    <article class="card"><h2>Demo</h2><p class="sub">Everything you did here stays in this browser. Start again to see the school as it was.</p><button type="button" class="btn" data-reset>${icon('replay')} Start the demo again</button></article>
  </section>`;
}
function bindSettings() {
  $('[data-notif]', main)?.addEventListener('click', async () => { const p = await askNotifications(); savePrefs(); toast(p === 'granted' ? 'Notifications are on. New bills will show on this device.' : 'Notifications stay off.'); render(); });
  $('[data-forget]', main)?.addEventListener('click', async () => { await forgetVisitor(); toast('Done. No more demo emails go to you.'); render(); });
  $('[data-getmail]', main)?.addEventListener('click', () => document.dispatchEvent(new Event('visitor:ask')));
  $('[data-reset]', main)?.addEventListener('click', () => { D.clearTimers(); D.reset(); V.term = null; toast('The demo is back to the start.'); go('overview'); });
}
export { wait };
