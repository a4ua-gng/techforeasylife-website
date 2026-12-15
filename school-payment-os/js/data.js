// The fictional school and its fees. Everything here is made up: names, phone numbers, amounts.
// It is generated the same way for every visitor and kept in this browser (localStorage).
import { rng, iso, addDays, toDate, daysBetween, fmtDate } from './util.js';

const KEY = 'spos.v1';
const listeners = new Set();
export const on = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const emit = (what = {}) => listeners.forEach((fn) => fn(what));

export const SCHOOL = { name: 'Greenfield Valley Public School', short: 'GVPS', city: 'Riverside City (fictional)', upi: 'gvps.fees@demo' };
export const PRINCIPAL = { name: 'Dr. Meera Krishnan', first: 'Meera', title: 'Principal' };
export const CH = {
  wa: { label: 'WhatsApp', icon: 'chat' },
  sms: { label: 'SMS', icon: 'sms' },
  push: { label: 'Notification', icon: 'bell' },
  email: { label: 'Email', icon: 'mail' },
};

// ------------------------------------------------------------------ terms (Apr–Jun, Jul–Sep, Oct–Dec, Jan–Mar)
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function termAt(dateIso) {
  const d = toDate(dateIso), m = d.getMonth(), y = d.getFullYear();
  const y0 = m >= 3 ? y : y - 1; // session starts in April
  const n = m >= 3 ? Math.floor((m - 3) / 3) + 1 : 4;
  return termN(y0, n);
}
function termN(y0, n) {
  if (n > 4) return termN(y0 + 1, n - 4);
  const sm = [3, 6, 9, 0][n - 1], sy = n === 4 ? y0 + 1 : y0;
  const start = iso(new Date(sy, sm, 1)), end = iso(new Date(sy, sm + 3, 0));
  return {
    id: `${y0}-T${n}`, n, y0, name: `Term ${n}`, session: `${y0}–${String(y0 + 1).slice(2)}`,
    label: `${SHORT[sm]}–${SHORT[(sm + 2) % 12]} ${sy}`, long: `Term ${n} (${MONTHS[sm]} to ${MONTHS[(sm + 2) % 12]} ${sy})`,
    start, end, issued: addDays(start, -20), due: addDays(start, 9),
  };
}
export const nextTerm = (t) => termN(t.y0, t.n + 1);

// ------------------------------------------------------------------ fee plan (per quarter, in rupees)
export const LEVELS = [
  ['nur', 'Nursery', 8400], ['lkg', 'LKG', 8400], ['ukg', 'UKG', 8400],
  ['1', 'Class 1', 10500], ['2', 'Class 2', 10500], ['3', 'Class 3', 10500], ['4', 'Class 4', 10500], ['5', 'Class 5', 10500],
  ['6', 'Class 6', 12600], ['7', 'Class 7', 12600], ['8', 'Class 8', 12600],
  ['9', 'Class 9', 14700], ['10', 'Class 10', 14700], ['11', 'Class 11', 16800], ['12', 'Class 12', 16800],
].map(([id, name, tuition], i) => ({ id, name, order: i, tuition, activity: 1200, computer: i >= 3 ? 900 : 0, lab: i >= 11 ? 1500 : 0 }));
export const TRANSPORT = { 1: 3600, 2: 4500, 3: 5400 };
const defaultPlan = () => ({ levels: LEVELS.map((l) => ({ ...l })), transport: { ...TRANSPORT }, lateFee: 300, lateAfter: 7, siblingPct: 10 });

// ------------------------------------------------------------------ people (fictional)
const BOYS = ['Aarav', 'Vihaan', 'Arjun', 'Reyansh', 'Kabir', 'Ishaan', 'Advik', 'Rudra', 'Ayaan', 'Dhruv', 'Krish', 'Atharv', 'Shaurya', 'Vivaan', 'Arnav', 'Yuvraj', 'Kiaan', 'Aditya', 'Om', 'Rohan', 'Siddharth', 'Neel', 'Pranav', 'Tejas', 'Harsh', 'Karthik', 'Zayan', 'Ved', 'Laksh', 'Aniket'];
const GIRLS = ['Anaya', 'Diya', 'Myra', 'Saanvi', 'Aadhya', 'Ira', 'Kiara', 'Pari', 'Riya', 'Navya', 'Aarohi', 'Sara', 'Avni', 'Meher', 'Tara', 'Ishita', 'Anika', 'Zoya', 'Nitya', 'Kavya', 'Shreya', 'Mahira', 'Prisha', 'Vanya', 'Siya', 'Trisha', 'Ahana', 'Mira', 'Gauri', 'Ritika'];
const SURN = ['Sharma', 'Iyer', 'Reddy', 'Nair', 'Gupta', 'Patel', 'Das', 'Menon', 'Singh', 'Khan', 'Joshi', 'Rao', 'Mukherjee', 'Kulkarni', 'Bose', 'Pillai', 'Chopra', 'Desai', 'Fernandes', 'Banerjee', 'Shetty', 'Verma', 'Malhotra', 'Qureshi', 'Agarwal', 'Bhat', 'Sinha', 'Kapoor', 'Hegde', 'Mehta'];
const FATHERS = ['Rajesh', 'Sanjay', 'Amit', 'Vikram', 'Suresh', 'Manoj', 'Rahul', 'Anil', 'Deepak', 'Nitin', 'Prakash', 'Imran', 'Arvind', 'Kiran', 'Gaurav', 'Sameer', 'Ashok', 'Vivek', 'Mohan', 'Farhan'];
const MOTHERS = ['Priya', 'Neha', 'Sunita', 'Kavita', 'Pooja', 'Anjali', 'Lakshmi', 'Deepa', 'Sneha', 'Shabana', 'Rekha', 'Meena', 'Divya', 'Swati', 'Nandini', 'Asha', 'Farah', 'Geeta', 'Radhika', 'Usha'];
const SECTIONS = { nur: 'AB', lkg: 'AB', ukg: 'AB', 1: 'AB', 2: 'AB', 3: 'AB', 4: 'AB', 5: 'AB', 6: 'ABC', 7: 'AB', 8: 'AB', 9: 'ABC', 10: 'AB', 11: 'AB', 12: 'AB' };
export const HERO = { first: 'Aarav', last: 'Sharma', level: '6', sec: 'B', parent: 'Rohan Sharma', rel: 'Father' };

// ------------------------------------------------------------------ state
export let S = null;
export function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { const s = JSON.parse(raw); if (s?.v === 1 && s.students?.length) { S = s; refreshStatuses(); return S; } } } catch { /* fresh start */ }
  S = generate(iso());
  save();
  return S;
}
let saveT = null;
export function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); shareSummary(); } catch { /* full or private mode: keep going in memory */ } }, 150); }
// School OS (same website) shows these figures on the principal's dashboard, so both demos
// tell the same story: pay a bill here and School OS shows it too.
function shareSummary() {
  const t = currentTerm(), st = stats(t.id), nx = S.terms.find((x) => x.n === (t.n % 4) + 1 && x.id !== t.id);
  localStorage.setItem('spos.summary', JSON.stringify({ term: t.name, label: t.label, billed: st.billed, collected: st.collected, rate: st.rate, paid: st.paidCount, families: st.families,
    outstanding: st.outstanding, overdue: st.overdue, overdueAmount: st.overdueAmount, next: nx ? { term: nx.name, sent: !!nx.sent, due: nx.due } : null, at: Date.now() }));
}
export function reset() { localStorage.removeItem(KEY); S = generate(iso()); save(); emit({ reset: true }); }

export function generate(today) {
  const R = rng(20270415), pick = (a) => a[Math.floor(R() * a.length)];
  const plan = defaultPlan();
  const students = [];
  let n = 0;
  for (const L of plan.levels) {
    for (const sec of SECTIONS[L.id]) {
      const size = 15 + Math.floor(R() * 5);
      for (let r = 1; r <= size; r++) {
        const girl = R() < 0.49, first = pick(girl ? GIRLS : BOYS), last = pick(SURN);
        const father = R() < 0.62;
        const st = {
          id: 's' + (++n), first, last, name: `${first} ${last}`, level: L.id, sec, cls: `${L.id === 'nur' ? 'Nur' : L.id.toUpperCase()}-${sec}`, roll: r,
          parent: { name: `${father ? pick(FATHERS) : pick(MOTHERS)} ${last}`, rel: father ? 'Father' : 'Mother', phone: `+91 9${String(1e8 + Math.floor(R() * 9e8)).slice(0, 4)} ${String(Math.floor(R() * 1e5)).padStart(5, '0')}`, email: R() < 0.82, app: R() < 0.6 },
          transport: R() < 0.44 ? 1 + Math.floor(R() * 3) : 0, sibling: R() < 0.08,
        };
        if (L.id === HERO.level && sec === HERO.sec && r === 7) Object.assign(st, { first: HERO.first, last: HERO.last, name: `${HERO.first} ${HERO.last}`, parent: { name: HERO.parent, rel: HERO.rel, phone: '+91 90000 41207', email: true, app: true }, transport: 2, sibling: false, hero: true });
        students.push(st);
      }
    }
  }
  const cur = termAt(today), next = nextTerm(cur);
  const s = {
    v: 1, today, plan, students, hero: students.find((x) => x.hero).id,
    terms: [{ ...cur, sent: true }, { ...next, sent: false }], current: cur.id,
    bills: [], payments: [], activity: [], phone: [], visitorMails: [],
    reminders: {
      rules: [
        { id: 'r-3', at: -3, label: '3 days before the due date', on: true, ch: { wa: true, sms: false, push: true, email: false } },
        { id: 'r0', at: 0, label: 'On the due date', on: true, ch: { wa: true, sms: true, push: true, email: true } },
        { id: 'r7', at: 7, label: '7 days after (late fee starts)', on: true, ch: { wa: true, sms: true, push: true, email: true } },
        { id: 'r14', at: 14, label: 'Every week after that, up to 3 times', on: true, ch: { wa: true, sms: true, push: false, email: true } },
      ],
      log: [],
    },
    channels: { wa: true, sms: true, push: true, email: true },
    seq: { bill: 1000, receipt: 5000 },
  };
  S = s;
  // The current term was billed on its issue date; most families have paid, some are late.
  const issuedAt = new Date(toDate(cur.issued).getTime() + 10 * 3600e3).getTime();
  for (const st of students) {
    const b = makeBill(st, cur, R);
    b.sentAt = issuedAt;
    b.msgs = { wa: R() < 0.985 ? (R() < 0.91 ? 'read' : 'delivered') : 'failed', sms: R() < 0.965 ? 'delivered' : 'failed', push: st.parent.app ? (R() < 0.97 ? 'delivered' : 'failed') : 'none', email: st.parent.email ? (R() < 0.58 ? 'opened' : 'delivered') : 'none' };
    s.bills.push(b);
    if (st.hero) { payNow(b, { method: 'UPI', at: issuedAt + 47 * 60e3, silent: true }); continue; }
    const u = R();
    let day;
    if (u < 0.34) day = Math.floor(R() * 3);
    else if (u < 0.72) day = daysBetween(cur.issued, cur.due) - 3 + Math.floor(R() * 5);
    else if (u < 0.9) day = daysBetween(cur.issued, cur.due) + 2 + Math.floor(R() * 38);
    else day = null;
    if (day == null) continue;
    const when = toDate(addDays(cur.issued, day)).getTime() + (8 + R() * 13) * 3600e3;
    if (when > Date.now() - 5 * 60e3) continue; // not paid yet
    const m = R();
    payNow(b, { method: m < 0.64 ? 'UPI' : m < 0.77 ? 'Card' : m < 0.88 ? 'Net banking' : (R() < 0.7 ? 'Cash' : 'Cheque'), at: when, silent: true });
  }
  // Reminders the automatic rules have already sent this term.
  for (const rule of s.reminders.rules) {
    const day = addDays(cur.due, rule.at);
    if (!rule.on || day > today) continue;
    const at = toDate(day).getTime() + 9.5 * 3600e3;
    const unpaid = s.bills.filter((b) => b.term === cur.id && (!b.paidAt || b.paidAt > at));
    if (!unpaid.length) continue;
    unpaid.forEach((b) => { b.reminders = (b.reminders || 0) + 1; });
    s.reminders.log.push({ at, auto: true, rule: rule.label, count: unpaid.length, amount: unpaid.reduce((x, b) => x + b.total, 0), ch: rule.ch });
  }
  refreshStatuses();
  const recent = s.payments.slice().sort((a, b) => b.at - a.at).slice(0, 14);
  s.activity = recent.map((p) => ({ at: p.at, kind: 'paid', text: payText(p) }));
  s.reminders.log.slice(-2).forEach((l) => s.activity.push({ at: l.at, kind: 'remind', text: `Automatic reminder (${l.rule.toLowerCase()}) went to ${l.count} families` }));
  s.activity.sort((a, b) => b.at - a.at);
  // The hero family's phone already holds last term's bill and receipt.
  const hb = s.bills.find((b) => b.student === s.hero && b.term === cur.id);
  heroInbox('bill', hb, issuedAt);
  heroInbox('receipt', hb, hb.paidAt, s.payments.find((p) => p.bill === hb.id));
  s.phone.forEach((m) => { m.read = true; });
  return s;
}

function makeBill(st, term, R = Math.random) {
  const L = S.plan.levels.find((l) => l.id === st.level);
  const items = [{ head: 'Tuition fee', amount: L.tuition }];
  if (st.sibling) items.push({ head: `Sibling discount (${S.plan.siblingPct}%)`, amount: -Math.round(L.tuition * S.plan.siblingPct / 100) });
  items.push({ head: 'Activities and clubs', amount: L.activity });
  if (L.computer) items.push({ head: 'Computer lab', amount: L.computer });
  if (L.lab) items.push({ head: 'Science lab', amount: L.lab });
  if (st.transport) items.push({ head: `School bus (zone ${st.transport})`, amount: S.plan.transport[st.transport] });
  const total = items.reduce((s, i) => s + i.amount, 0);
  return { id: `b${term.n}_${st.id}`, no: `GV${String(term.y0).slice(2)}${term.n}-${String(++S.seq.bill)}`, term: term.id, student: st.id, items, total, due: term.due, status: 'due', reminders: 0, msgs: {}, sentAt: 0 };
}

// ------------------------------------------------------------------ reading
export const student = (id) => S.students.find((s) => s.id === id);
export const heroStudent = () => student(S.hero);
export const term = (id) => S.terms.find((t) => t.id === id);
export const currentTerm = () => term(S.current);
export const upcomingTerm = () => S.terms.find((t) => t.id !== S.current);
export const billsOf = (termId) => S.bills.filter((b) => b.term === termId);
export const heroBill = (termId) => S.bills.find((b) => b.student === S.hero && b.term === termId);
export const billByNo = (no) => S.bills.find((b) => b.no === no);
export const paymentOf = (b) => S.payments.find((p) => p.bill === b.id);
export const levelName = (id) => S.plan.levels.find((l) => l.id === id)?.name || id;

export function refreshStatuses() {
  const today = iso();
  for (const b of S.bills) b.status = b.paidAt ? 'paid' : today > b.due ? 'overdue' : 'due';
}
export function stats(termId) {
  const bills = billsOf(termId), billed = bills.reduce((s, b) => s + b.total, 0);
  const paid = bills.filter((b) => b.paidAt), collected = paid.reduce((s, b) => s + b.paidAmount, 0);
  const overdue = bills.filter((b) => b.status === 'overdue'), due = bills.filter((b) => b.status === 'due');
  const pays = S.payments.filter((p) => bills.some((b) => b.id === p.bill));
  const online = pays.filter((p) => !['Cash', 'Cheque'].includes(p.method)).length;
  const paidFees = paid.reduce((s, b) => s + b.total, 0);
  return {
    families: bills.length, billed, collected, rate: billed ? paidFees / billed : 0, outstanding: bills.filter((b) => !b.paidAt).reduce((s, b) => s + b.total, 0),
    paidCount: paid.length, overdue: overdue.length, overdueAmount: overdue.reduce((s, b) => s + b.total, 0), dueCount: due.length,
    onlinePct: pays.length ? Math.round((online / pays.length) * 100) : 0, lateFees: pays.reduce((s, p) => s + (p.lateFee || 0), 0),
  };
}
export function byClass(termId) {
  const bills = billsOf(termId);
  return S.plan.levels.map((L) => {
    const bs = bills.filter((b) => student(b.student).level === L.id);
    const billed = bs.reduce((s, b) => s + b.total, 0), got = bs.filter((b) => b.paidAt).reduce((s, b) => s + b.total, 0);
    return { id: L.id, name: L.name, short: L.id === 'nur' ? 'Nur' : L.id.toUpperCase(), billed, collected: got, rate: billed ? got / billed : 0, unpaid: bs.filter((b) => !b.paidAt).length };
  });
}
export function methodMix(termId) {
  const ids = new Set(billsOf(termId).map((b) => b.id)), pays = S.payments.filter((p) => ids.has(p.bill));
  const groups = [['UPI', (m) => m === 'UPI'], ['Card', (m) => m === 'Card'], ['Net banking', (m) => m === 'Net banking'], ['At the counter', (m) => m === 'Cash' || m === 'Cheque']];
  return groups.map(([label, f]) => { const ps = pays.filter((p) => f(p.method)); return { label, count: ps.length, amount: ps.reduce((s, p) => s + p.amount, 0) }; });
}
export function channelReach(termId) {
  const bills = billsOf(termId).filter((b) => b.sentAt), n = bills.length || 1;
  const c = (k, ok) => bills.filter((b) => ok.includes(b.msgs[k])).length;
  const has = (k) => bills.filter((b) => b.msgs[k] && b.msgs[k] !== 'none').length || 1;
  return [
    { k: 'wa', label: 'WhatsApp read', value: c('wa', ['read']) / has('wa'), sub: `${c('wa', ['read', 'delivered'])} delivered` },
    { k: 'sms', label: 'SMS delivered', value: c('sms', ['delivered']) / has('sms'), sub: `${has('sms')} sent` },
    { k: 'push', label: 'Notifications delivered', value: c('push', ['delivered', 'opened']) / has('push'), sub: `${has('push')} parents use the app` },
    { k: 'email', label: 'Email opened', value: c('email', ['opened']) / has('email'), sub: `${has('email')} with email`, n },
  ];
}
// Running total of money collected each day of the term, from the bills going out until today.
export function dailySeries(termId) {
  const t = term(termId), ids = new Set(billsOf(termId).map((b) => b.id));
  const pays = S.payments.filter((p) => ids.has(p.bill));
  const end = iso() < t.end ? iso() : t.end, days = Math.max(1, daysBetween(t.issued, end) + 1);
  const out = []; let run = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(t.issued, i);
    const got = pays.filter((p) => iso(new Date(p.at)) === d).reduce((s, p) => s + p.amount, 0);
    run += got; out.push({ d, got, run });
  }
  return out;
}

// ------------------------------------------------------------------ writing
function payText(p) {
  const b = S.bills.find((x) => x.id === p.bill), st = student(b.student);
  const via = ['Cash', 'Cheque'].includes(p.method) ? `by ${p.method.toLowerCase()} at the counter` : `by ${p.method}`;
  return `${st.parent.name} paid ${'₹' + p.amount.toLocaleString('en-IN')} for ${st.first} (${st.cls}) ${via}`;
}
function payNow(b, { method, at = Date.now(), ref, test = false, silent = false }) {
  const late = daysBetween(b.due, iso(new Date(at))) > S.plan.lateAfter ? S.plan.lateFee : 0;
  const counter = ['Cash', 'Cheque'].includes(method);
  const p = { id: 'p' + (S.payments.length + 1), receipt: `RCT-${++S.seq.receipt}`, bill: b.id, amount: b.total + late, lateFee: late, method, at, ref: ref || (counter ? '' : `pay_DEMO${Math.random().toString(36).slice(2, 12).toUpperCase()}`), test };
  S.payments.push(p);
  b.paidAt = at; b.paidAmount = p.amount; b.status = 'paid';
  if (!silent) S.activity.unshift({ at, kind: 'paid', text: payText(p), hero: !!student(b.student).hero });
  return p;
}
export function pay(billId, opts) {
  const b = S.bills.find((x) => x.id === billId);
  if (!b || b.paidAt) return null;
  const p = payNow(b, opts);
  if (student(b.student).hero) heroInbox('receipt', b, p.at, p);
  save(); emit({ paid: b.id, payment: p.id, hero: !!student(b.student).hero });
  return p;
}

// Sends the next term's bills to every family. Delivery and read receipts arrive over the next
// seconds; a few families pay straight away, as they do in real schools when the bill reaches WhatsApp.
export function sendBills(termId, ch) {
  const t = term(termId);
  if (!t || t.sent) return 0;
  const now = Date.now();
  for (const st of S.students) {
    const b = makeBill(st, t);
    b.sentAt = now;
    b.msgs = { wa: ch.wa ? 'sent' : 'none', sms: ch.sms ? 'sent' : 'none', push: ch.push && st.parent.app ? 'sent' : 'none', email: ch.email && st.parent.email ? 'sent' : 'none' };
    S.bills.push(b);
  }
  t.sent = true; t.sentAt = now; t.ch = ch;
  S.activity.unshift({ at: now, kind: 'send', text: `${t.name} bills went to ${S.students.length} families` });
  heroInbox('bill', heroBill(termId), now, null, ch);
  save(); emit({ sent: termId });
  simulateDelivery(termId);
  return S.students.length;
}
const timers = [];
export function simulateDelivery(termId) {
  const R = rng(7 + Date.now() % 1000);
  const bills = billsOf(termId).filter((b) => !student(b.student).hero);
  timers.push(setTimeout(() => { for (const b of billsOf(termId)) for (const k of Object.keys(b.msgs)) if (b.msgs[k] === 'sent') b.msgs[k] = R() < 0.975 ? 'delivered' : 'failed'; save(); emit({ delivery: termId }); }, 2500));
  timers.push(setTimeout(() => { for (const b of billsOf(termId)) { if (b.msgs.wa === 'delivered' && R() < 0.8) b.msgs.wa = 'read'; if (b.msgs.email === 'delivered' && R() < 0.35) b.msgs.email = 'opened'; } save(); emit({ delivery: termId }); }, 6000));
  // Early payers: a trickle over the first minute and a half.
  const early = bills.filter(() => R() < 0.045);
  early.forEach((b, i) => timers.push(setTimeout(() => {
    const m = R();
    pay(b.id, { method: m < 0.72 ? 'UPI' : m < 0.86 ? 'Card' : 'Net banking' });
  }, 5000 + i * (85000 / Math.max(1, early.length)) + R() * 2500)));
}
export function remind(billIds, ch, { manual = true } = {}) {
  const at = Date.now(), list = S.bills.filter((b) => billIds.includes(b.id) && !b.paidAt);
  if (!list.length) return 0;
  list.forEach((b) => { b.reminders = (b.reminders || 0) + 1; b.lastReminder = at; });
  S.reminders.log.push({ at, auto: !manual, rule: manual ? 'Sent by the principal' : '', count: list.length, amount: list.reduce((s, b) => s + b.total, 0), ch });
  S.activity.unshift({ at, kind: 'remind', text: `Reminder went to ${list.length} ${list.length === 1 ? 'family' : 'families'} on ${chList(ch)}` });
  const hb = list.find((b) => student(b.student).hero);
  if (hb) heroInbox('reminder', hb, at, null, ch);
  save(); emit({ reminded: list.length });
  // Reminders work: some families pay within the next minute.
  const R = rng(at % 9973);
  list.filter((b) => !student(b.student).hero && R() < 0.12).slice(0, 8).forEach((b, i) => timers.push(setTimeout(() => pay(b.id, { method: R() < 0.8 ? 'UPI' : 'Card' }), 4000 + i * 7000 + R() * 3000)));
  return list.length;
}
export const chList = (ch) => Object.keys(CH).filter((k) => ch[k]).map((k) => CH[k].label).join(', ').replace(/, ([^,]*)$/, ' and $1');
export function setFee(levelId, field, amount) {
  const L = S.plan.levels.find((l) => l.id === levelId); if (!L) return;
  L[field] = Math.max(0, Math.min(500000, Math.round(Number(amount) || 0)));
  save(); emit({ plan: true });
}

// ------------------------------------------------------------------ the hero family's phone
// One parent's phone shows what every family receives: the same bill on each channel.
export function heroInbox(kind, b, at, p, ch = { wa: true, sms: true, push: true, email: true }) {
  if (!b) return;
  const st = student(b.student), t = term(b.term), amt = '₹' + (p ? p.amount : b.total).toLocaleString('en-IN');
  const add = (channel, m) => S.phone.push({ id: `m${S.phone.length + 1}`, channel, kind, bill: b.id, at, read: false, ...m });
  if (kind === 'bill') {
    if (ch.wa) add('wa', { title: `${t.name} fee bill for ${st.first}`, body: `Dear ${st.parent.name.split(' ')[0]}, the ${t.name} fee bill for ${st.name} (Class ${st.cls}) is ready.\n\nAmount: *${amt}*\nDue by: *${fmtDate(b.due, true)}*`, action: 'pay' });
    if (ch.sms) add('sms', { body: `${SCHOOL.short}: ${t.name} fee of Rs ${b.total.toLocaleString('en-IN')} for ${st.first} is due by ${fmtDate(b.due)}. Pay: spos.demo/p/${b.no}` });
    if (ch.push) add('push', { title: 'Fee bill ready', body: `${t.name} · ${st.first} · ${amt} due by ${fmtDate(b.due)}` });
    if (ch.email) add('email', { title: `Fee bill for ${st.first}: ${amt} due by ${fmtDate(b.due, true)}`, body: 'bill' });
  } else if (kind === 'receipt') {
    if (ch.wa) add('wa', { title: 'Payment received ✓', body: `Thank you! We received *${amt}* for ${st.name}, ${t.name}.\nReceipt: ${p?.receipt || ''}`, action: 'receipt' });
    if (ch.sms) add('sms', { body: `${SCHOOL.short}: Rs ${(p?.amount || b.total).toLocaleString('en-IN')} received for ${st.first}, ${t.name}. Receipt ${p?.receipt || ''}. Thank you.` });
    if (ch.push) add('push', { title: 'Payment received ✓', body: `${amt} for ${st.first} · Receipt ${p?.receipt || ''}` });
    if (ch.email) add('email', { title: `Receipt ${p?.receipt || ''}: ${amt} received for ${st.first}`, body: 'receipt' });
  } else if (kind === 'reminder') {
    if (ch.wa) add('wa', { title: 'Gentle reminder', body: `A gentle reminder: the ${t.name} fee for ${st.first} (*${amt}*) was due on ${fmtDate(b.due)}. Pay in a few taps below. Please ignore this if you have already paid.`, action: 'pay' });
    if (ch.sms) add('sms', { body: `${SCHOOL.short}: Reminder, ${t.name} fee Rs ${b.total.toLocaleString('en-IN')} for ${st.first} was due ${fmtDate(b.due)}. Pay: spos.demo/p/${b.no}` });
    if (ch.push) add('push', { title: 'Fee reminder', body: `${t.name} fee for ${st.first} · ${amt}` });
    if (ch.email) add('email', { title: `Reminder: ${t.name} fee for ${st.first}`, body: 'bill' });
  }
}
export const unread = () => S.phone.filter((m) => !m.read).length;
export function markRead(channel) { let n = 0; S.phone.forEach((m) => { if (!m.read && (!channel || m.channel === channel)) { m.read = true; n++; } }); if (n) { save(); emit({ phoneRead: true }); } }
export function clearTimers() { timers.splice(0).forEach(clearTimeout); }
