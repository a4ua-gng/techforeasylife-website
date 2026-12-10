// Reports catalogue (PDF + CSV), the principal's consolidated daily report, and the audit log.
import { V, me, role, can, level, focusDay, today, ws } from '../store.js';
import { register, vs, nav } from '../registry.js';
import { esc, icon, chip, btn, toast, table, empty, fmtStamp, on, download, downloadCSV, toCSV } from '../ui.js';
import { ROLES, STAFF_ROLES, MODULE_MAP, WORKFLOWS, subjName, fmtDate, fmtTime, userName, studentName, addDays, isSchoolDay, schoolDaysBack, schoolAttendance, attendanceRec, attendancePct, uncoveredPeriods, leaveOn, syllabusPct, syllabusExpectedPct, bookStatusLabel, canAct } from '../shared/core.js';
import { PDF, pdfLogo } from '../pdf.js';
import { mail } from './email.js';

const uN = (id) => userName(V, id);
const secN = (id) => V.get('sections', id)?.name || id;
const r1 = (v) => (v == null ? '-' : `${Math.round(v)}%`);
const inRange = (d, from, to) => d >= from && d <= to;
const lead = () => ['principal', 'vice_principal', 'coordinator'].includes(role());

// ------------------------------------------------------------------ consolidated daily snapshot (shared by dashboard + PDF)
export function dailySnapshot(date = focusDay()) {
  const staff = V.all('users').filter((u) => STAFF_ROLES.includes(u.role));
  const ck = staff.map((u) => ({ u, c: V.get('checkins', `${date}_${u.id}`), l: leaveOn(V, u.id, date) }));
  const present = ck.filter((x) => x.c?.inAt).length;
  const late = ck.filter((x) => x.c?.status === 'Late').length;
  const onLeave = ck.filter((x) => x.l).length;
  const absent = ck.filter((x) => !x.l && x.c?.status === 'Absent').length;
  const notYet = ck.filter((x) => !x.l && !x.c?.inAt && x.c?.status !== 'Absent').length;
  const att = schoolAttendance(V, date);
  const unc = uncoveredPeriods(V, date);
  const covered = unc.filter((u) => u.cover).length;
  const approvals = Object.keys(WORKFLOWS).flatMap((c) => V.all(c).filter((r) => r.wf?.status === 'pending').map((r) => ({ c, r })));
  const incidents = V.all('incidents').filter((i) => i.date === date || !['Closed', 'Resolved'].includes(i.status));
  const maint = V.all('maintenance').filter((m) => !['Resolved', 'Closed'].includes(m.status));
  const rooms = V.all('roomChanges').filter((r) => r.date === date);
  const exb = V.all('exbooks').filter((r) => !r.closed);
  const missing = exb.reduce((a, r) => a + Object.values(r.entries || {}).filter((e) => e.st === 'missing').length, 0);
  const disputes = exb.reduce((a, r) => a + Object.values(r.entries || {}).filter((e) => e.dispute).length, 0);
  const syl = V.all('syllabus');
  const sylAvg = syl.length ? syl.reduce((a, s) => a + syllabusPct(s), 0) / syl.length : 0;
  const expected = syllabusExpectedPct(V, date);
  const events = V.all('events').filter((e) => e.category !== 'Holiday' && inRange(e.date, date, addDays(date, 7)) && e.wf?.status !== 'rejected').sort((a, b) => a.date.localeCompare(b.date));
  const emergencies = V.all('emergencies').filter((e) => e.active);
  const lowStock = V.all('inventory').filter((i) => i.qty <= (i.min ?? 0));
  return { date, staff, ck, present, late, onLeave, absent, notYet, att, unc, covered, approvals, incidents, maint, rooms, missing, disputes, sylAvg, expected, events, emergencies, lowStock };
}

export async function principalReportPDF(date = focusDay()) {
  const s = dailySnapshot(date);
  const pdf = new PDF({ title: 'Consolidated Daily Report', subtitle: `${fmtDate(date, 'long')} · prepared for ${ws().principalName || uN(V.all('users').find((u) => u.role === 'principal')?.id)}`, school: ws().schoolName || '', logo: await pdfLogo(document.documentElement.dataset.logo) });
  pdf.kpis([
    { label: 'STUDENT ATTENDANCE', value: s.att.pct == null ? 'Not taken' : r1(s.att.pct), bg: '#EFF9F4' },
    { label: 'STAFF PRESENT', value: `${s.present}/${s.staff.length}` },
    { label: 'PERIODS COVERED', value: `${s.covered}/${s.unc.length}`, bg: s.covered < s.unc.length ? '#FCE9DF' : '#EFF9F4' },
    { label: 'APPROVALS PENDING', value: s.approvals.length, bg: '#FBF1CF' },
  ]);
  pdf.para(`Attendance was taken in ${s.att.taken} of ${s.att.sections} classes (${s.att.present} of ${s.att.total} students present). ${s.late} staff arrived late, ${s.onLeave} on approved leave, ${s.absent} absent, ${s.notYet} not yet checked in. Syllabus completion averages ${Math.round(s.sylAvg)}% against an expected ${Math.round(s.expected)}% at this point of the session.`, { size: 9.5, color: '#4A4560' });
  if (s.emergencies.length) { pdf.heading('Active emergency notices'); pdf.table(['Level', 'Notice', 'Issued', 'Acknowledged'], s.emergencies.map((e) => [e.level, e.title, fmtStamp(e.at), String(Object.keys(e.acks || {}).length)]), { widths: [0.12, 0.5, 0.2, 0.18] }); }
  pdf.heading('Class attendance');
  pdf.bars(V.all('sections').map((sec) => { const p = attendancePct(attendanceRec(V, sec.id, date)); return { label: `${sec.name}${p == null ? ' (not taken)' : ''}`, value: p ?? 0, color: p != null && p < 85 ? '#E0885F' : '#8B76CF' }; }));
  pdf.heading('Staff absence and cover');
  const absentStaff = s.ck.filter((x) => x.l || x.c?.status === 'Absent');
  pdf.table(['Staff', 'Reason', 'Periods', 'Covered by'], absentStaff.map((x) => { const p = s.unc.filter((u) => u.absentId === x.u.id); return [x.u.name, x.l ? `${x.l.type}` : 'Absent', p.map((u) => `P${u.period} ${u.sectionId}`).join(', ') || '-', p.map((u) => (u.cover ? `P${u.period}: ${uN(u.cover.subId)}` : `P${u.period}: UNCOVERED`)).join(', ') || '-']; }), { widths: [0.22, 0.16, 0.26, 0.36] });
  if (s.late) { pdf.heading('Late arrivals'); pdf.table(['Staff', 'Checked in', 'Note'], s.ck.filter((x) => x.c?.status === 'Late').map((x) => [x.u.name, fmtTime(x.c.inAt), x.c.note || ''])); }
  pdf.heading('Classroom changes');
  pdf.table(['Class', 'Period', 'From', 'To', 'Reason'], s.rooms.map((r) => [r.sectionId, r.period === 'all' ? 'All day' : `P${r.period}`, r.fromRoom, r.toRoom, r.reason || '']));
  pdf.heading('Decisions waiting');
  pdf.table(['Type', 'Request', 'From', 'Stage'], s.approvals.map(({ c, r }) => [WORKFLOWS[c].label, r.title || r.topic || r.item || r.purpose || r.type || r.resource || '', uN(r.userId || r.createdBy || r.teacherId), WORKFLOWS[c].steps[r.wf.step]?.label || '']), { widths: [0.18, 0.42, 0.2, 0.2] });
  pdf.heading('Discipline, safety and campus');
  pdf.table(['Item', 'Detail', 'Status'], [
    ...s.incidents.slice(0, 12).map((i) => [`Incident · ${i.type || ''}`, i.confidential ? 'Confidential (see Incident Reports)' : i.description, i.status]),
    ...s.maint.slice(0, 10).map((m) => [`Maintenance · ${m.location}`, m.issue, m.status]),
    ...s.lowStock.slice(0, 8).map((i) => ['Low stock', `${i.name}: ${i.qty} ${i.unit || ''} left`, 'Reorder']),
  ], { widths: [0.26, 0.54, 0.2] });
  pdf.heading('Exercise-book accountability');
  pdf.para(`${s.missing} notebook(s) marked missing and ${s.disputes} open dispute(s) across ${V.all('exbooks').filter((r) => !r.closed).length} open collection rounds.`, { size: 9.5 });
  pdf.heading('Syllabus pace by subject');
  const bySub = {};
  for (const r of V.all('syllabus')) (bySub[r.subject] ||= []).push(syllabusPct(r));
  pdf.bars(Object.entries(bySub).map(([k, v]) => ({ label: subjName(k), value: v.reduce((a, b) => a + b, 0) / v.length, color: v.reduce((a, b) => a + b, 0) / v.length < s.expected - 10 ? '#E0885F' : '#8B76CF' })));
  pdf.heading('Coming up (next 7 days)');
  pdf.table(['Date', 'Event', 'Category', 'Venue'], s.events.map((e) => [fmtDate(e.date, 'day'), e.title, e.category, e.venue || '']));
  const sent = mail.log.filter((e) => e.createdAt && new Date(e.createdAt).toISOString().slice(0, 10) === date);
  if (sent.length) { pdf.heading('Email delivery today'); pdf.para(`${sent.length} email(s): ${['delivered', 'sent', 'simulated', 'scheduled', 'failed', 'bounced'].map((k) => `${sent.filter((e) => e.status === k).length} ${k}`).join(', ')}.`, { size: 9.5 }); }
  pdf.signature(['Prepared by (office)', 'Vice Principal', 'Principal']);
  return pdf.output();
}

// ------------------------------------------------------------------ report catalogue
const SER = () => V.all('examSeries').map((s) => ({ value: s.id, label: s.name }));
const SECS = () => V.all('sections').map((s) => ({ value: s.id, label: s.name }));
const REPORTS = [
  { id: 'daily', title: 'Consolidated daily report', ic: 'award', desc: 'One page for the Principal: attendance, staff presence, cover, approvals, safety, syllabus pace and the week ahead.', need: () => lead() || role() === 'admin_staff', params: ['date'], pdfOnly: true },
  { id: 'staffAtt', title: 'Staff attendance register', ic: 'clock', desc: 'Check-in and check-out times, late arrivals, absences and leave for a date range.', need: () => can('checkins', 'view'), params: ['range'], own: true,
    data: ({ from, to }) => { const days = []; for (let d = from; d <= to; d = addDays(d, 1)) if (isSchoolDay(V, d)) days.push(d); const staff = V.all('users').filter((u) => STAFF_ROLES.includes(u.role) && (level('checkins') !== 'own' || u.id === me().id)); return [{ heading: 'Daily record', head: ['Date', 'Staff', 'In', 'Out', 'Status'], rows: days.flatMap((d) => staff.map((u) => { const c = V.get('checkins', `${d}_${u.id}`); const l = leaveOn(V, u.id, d); return [d, u.name, c?.inAt ? fmtTime(c.inAt) : '', c?.outAt ? fmtTime(c.outAt) : '', l ? `Leave (${l.type})` : c?.status || 'No record']; })) }, { heading: 'Summary', head: ['Staff', 'Present', 'Late', 'Absent', 'Leave'], rows: staff.map((u) => { const recs = days.map((d) => ({ c: V.get('checkins', `${d}_${u.id}`), l: leaveOn(V, u.id, d) })); return [u.name, String(recs.filter((x) => x.c?.inAt).length), String(recs.filter((x) => x.c?.status === 'Late').length), String(recs.filter((x) => !x.l && x.c?.status === 'Absent').length), String(recs.filter((x) => x.l).length)]; }) }]; } },
  { id: 'stuAtt', title: 'Student attendance summary', ic: 'check', desc: 'Class-wise attendance percentage for a date range, with students below 75%.', need: () => can('attendance', 'view'), params: ['range', 'section'],
    data: ({ from, to, section }) => { const secs = V.all('sections').filter((s) => !section || s.id === section); const days = []; for (let d = from; d <= to; d = addDays(d, 1)) if (isSchoolDay(V, d)) days.push(d); const per = {}; for (const s of secs) for (const d of days) { const r = attendanceRec(V, s.id, d); if (!r) continue; for (const [sid, m] of Object.entries(r.marks || {})) { const p = (per[sid] ||= { t: 0, p: 0 }); p.t++; if (m === 'P' || m === 'L') p.p++; } } return [{ heading: 'By class', head: ['Class', 'Days recorded', 'Average'], rows: secs.map((s) => { const recs = days.map((d) => attendancePct(attendanceRec(V, s.id, d))).filter((x) => x != null); return [s.name, String(recs.length), r1(recs.length ? recs.reduce((a, b) => a + b, 0) / recs.length : null)]; }) }, { heading: 'Students below 75%', head: ['Student', 'Class', 'Roll', 'Attendance'], rows: Object.entries(per).filter(([, p]) => p.t && p.p / p.t < 0.75).map(([sid, p]) => { const st = V.get('students', sid); return [st?.name || sid, st?.section || '', String(st?.roll || ''), r1((p.p / p.t) * 100)]; }) }]; } },
  { id: 'subs', title: 'Substitution log', ic: 'userSwap', desc: 'Every covered and uncovered period with who covered it: evidence for fair workload.', need: () => can('substitutions', 'view'), params: ['range'],
    data: ({ from, to }) => { const subs = V.all('substitutions').filter((s) => inRange(s.date, from, to)).sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period); const by = {}; subs.filter((s) => s.status !== 'Cancelled').forEach((s) => (by[s.subId] = (by[s.subId] || 0) + 1)); return [{ heading: 'Substitutions', head: ['Date', 'Period', 'Class', 'Absent', 'Covered by', 'Status'], rows: subs.map((s) => [s.date, `P${s.period}`, s.sectionId, uN(s.absentId), uN(s.subId), s.status || 'Assigned']) }, { heading: 'Covers per teacher', head: ['Teacher', 'Covers'], rows: Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => [uN(k), String(v)]) }]; } },
  { id: 'syllabus', title: 'Syllabus completion', ic: 'layers', desc: 'Completion by class and subject against the expected pace for today.', need: () => can('syllabus', 'view'), params: [], own: true,
    data: () => { const exp = syllabusExpectedPct(V, today()); return [{ heading: `Expected today: ${Math.round(exp)}%`, head: ['Class', 'Subject', 'Teacher', 'Done', 'Chapters', 'Gap'], rows: V.all('syllabus').filter((r) => level('syllabus') !== 'own' || r.teacherId === me().id).map((r) => { const p = syllabusPct(r); return [r.sectionId, subjName(r.subject), uN(r.teacherId), r1(p), `${(r.chapters || []).filter((c) => c.status === 'Completed').length}/${(r.chapters || []).length}`, `${Math.round(p - exp)} pts`]; }) }]; } },
  { id: 'results', title: 'Exam results', ic: 'chart', desc: 'Marks for an exam series by class and subject, with averages.', need: () => can('analytics', 'view') || can('marks', 'view'), params: ['series', 'section'], own: true,
    data: ({ series, section }) => { const sheets = V.all('marks').filter((m) => m.examId === series && (!section || m.sectionId === section) && (level('marks') !== 'own' || m.teacherId === me().id)); return sheets.map((m) => { const vals = Object.values(m.marks || {}).filter((v) => typeof v === 'number'); return { heading: `${m.sectionId} · ${subjName(m.subject)} (max ${m.max}) · ${m.status} · avg ${vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '-'}`, head: ['Roll', 'Student', 'Marks'], rows: V.all('students').filter((s) => s.section === m.sectionId).sort((a, b) => a.roll - b.roll).map((s) => [String(s.roll), s.name, m.marks?.[s.id] == null ? '' : String(m.marks[s.id])]) }; }); } },
  { id: 'exbooks', title: 'Exercise-book accountability', ic: 'notebook', desc: 'Submissions, corrections, returns, missing copies, disputes and hand-over chain for every round.', need: () => can('exbooks', 'view'), params: ['section'], own: true,
    data: ({ section }) => { const rounds = V.all('exbooks').filter((r) => (!section || r.sectionId === section) && (level('exbooks') !== 'own' || r.teacherId === me().id || role() === 'student_leader')); return [{ heading: 'Rounds', head: ['Class', 'Subject', 'Teacher', 'Collected', 'Submitted', 'Returned', 'Missing', 'Disputes'], rows: rounds.map((r) => { const e = Object.values(r.entries || {}); return [r.sectionId, subjName(r.subject), uN(r.teacherId), r.collectedOn || '', String(e.filter((x) => x.st !== 'pending' && x.st !== 'exempt').length), String(e.filter((x) => x.st === 'returned').length), String(e.filter((x) => x.st === 'missing').length), String(e.filter((x) => x.dispute).length)]; }) }, { heading: 'Missing and disputed notebooks', head: ['Class', 'Subject', 'Student', 'Status', 'Last action'], rows: rounds.flatMap((r) => Object.entries(r.entries || {}).filter(([, e]) => e.st === 'missing' || e.dispute).map(([sid, e]) => { const last = (e.log || []).slice(-1)[0]; return [r.sectionId, subjName(r.subject), studentName(V, sid), `${bookStatusLabel[e.st]}${e.dispute ? ' · dispute' : ''}`, last ? `${fmtStamp(last.at)} by ${uN(last.by)}` : '']; })) }, { heading: 'Chain of custody', head: ['Class', 'Subject', 'When', 'From', 'To', 'Count', 'Acknowledged'], rows: rounds.flatMap((r) => (r.custody || []).map((c) => [r.sectionId, subjName(r.subject), fmtStamp(c.at), c.from, c.to, c.count == null ? '' : String(c.count), c.ack ? 'Yes' : 'Pending'])) }]; } },
  { id: 'leaves', title: 'Leave register', ic: 'plane', desc: 'All leave requests with type, dates, status and approvers.', need: () => can('leaves', 'view'), params: ['range'], own: true,
    data: ({ from, to }) => [{ heading: 'Leave', head: ['Staff', 'Type', 'From', 'To', 'Status', 'Decided by'], rows: V.all('leaves').filter((l) => l.to >= from && l.from <= to && (level('leaves') !== 'own' || l.userId === me().id)).sort((a, b) => a.from.localeCompare(b.from)).map((l) => [uN(l.userId), l.type, l.from, l.to, l.wf?.status || '', (l.wf?.trail || []).map((t) => uN(t.by)).join(' → ')]) }] },
  { id: 'homework', title: 'Homework compliance', ic: 'book', desc: 'Assignments with submission counts per class.', need: () => can('homework', 'view'), params: ['range'], own: true,
    data: ({ from, to }) => [{ heading: 'Homework', head: ['Assigned', 'Due', 'Class', 'Subject', 'Title', 'Teacher', 'Submitted'], rows: V.all('homework').filter((h) => inRange(h.due, from, to) && (level('homework') !== 'own' || h.teacherId === me().id)).sort((a, b) => a.due.localeCompare(b.due)).map((h) => [h.assignedOn || '', h.due, h.sectionId, subjName(h.subject), h.title, uN(h.teacherId), `${Object.values(h.submissions || {}).filter((v) => v === 'Done' || v === 'Late').length}/${V.all('students').filter((s) => s.section === h.sectionId).length}`]) }] },
  { id: 'inventory', title: 'Inventory and stock', ic: 'box', desc: 'Stock on hand by category with items at or below reorder level.', need: () => can('inventory', 'view'), params: [],
    data: () => [{ heading: 'Stock', head: ['Item', 'Category', 'Location', 'Qty', 'Reorder at', 'Status'], rows: V.all('inventory').sort((a, b) => (a.category || '').localeCompare(b.category || '')).map((i) => [i.name, i.category || '', i.location || '', `${i.qty} ${i.unit || ''}`, String(i.min ?? ''), i.qty <= (i.min ?? 0) ? 'Reorder' : 'OK']) }] },
  { id: 'campus', title: 'Maintenance and incidents', ic: 'wrench', desc: 'Open and closed maintenance requests and incident reports for a date range.', need: () => can('maintenance', 'edit') || can('incidents', 'edit'), params: ['range'],
    data: ({ from, to }) => [{ heading: 'Maintenance', head: ['Raised', 'Location', 'Issue', 'Priority', 'Assigned', 'Status'], rows: V.all('maintenance').filter((m) => inRange(m.reportedOn || '', from, to) || !['Resolved', 'Closed'].includes(m.status)).map((m) => [m.reportedOn || '', m.location, m.issue, m.priority || '', m.assignedTo ? uN(m.assignedTo) : 'Unassigned', m.status]) }, { heading: 'Incidents', head: ['Date', 'Type', 'Severity', 'Summary', 'Reported by', 'Status'], rows: V.all('incidents').filter((i) => inRange(i.date, from, to)).map((i) => [i.date, i.type || '', i.severity || '', i.confidential && !can('incidents', 'full') ? 'Confidential' : i.description, uN(i.by || i.createdBy), i.status]) }] },
  { id: 'email', title: 'Email delivery log', ic: 'mail', desc: 'Every email sent from School OS on this device with its delivery status and mode (live or simulated).', need: () => can('email', 'own'), params: [],
    data: () => [{ heading: 'Emails', head: ['Created', 'To', 'Subject', 'Mode', 'Status', 'Detail'], rows: mail.log.slice().reverse().map((e) => [fmtStamp(e.createdAt), e.to, e.subject, e.mode || '', e.status, e.error || e.lastEvent || '']) }] },
];
const repState = vs('reports', { from: null, to: null, date: null, section: '', series: '' });
register('reports', {
  render() {
    const p = repState;
    p.to ||= today(); p.from ||= addDays(today(), -30); p.date ||= focusDay(); p.series ||= V.all('examSeries').find((s) => V.all('marks').some((m) => m.examId === s.id))?.id || '';
    const list = REPORTS.filter((r) => r.need() && (level('reports') !== 'own' || r.own));
    return `<div class="page-head"><div><h1>Reports</h1><p>Download presentation-ready PDFs or spreadsheet-ready CSVs. Reports respect your access level${level('reports') === 'own' ? ' and include only your own records' : ''}.</p></div></div>
    <section class="card toolbar-card"><div class="toolbar wrap">
      <label class="inline-field">Single day <input type="date" value="${p.date}" data-change="rep.set" data-k="date"></label>
      <label class="inline-field">From <input type="date" value="${p.from}" data-change="rep.set" data-k="from"></label>
      <label class="inline-field">To <input type="date" value="${p.to}" data-change="rep.set" data-k="to"></label>
      <label class="inline-field">Class <select data-change="rep.set" data-k="section"><option value="">All classes</option>${SECS().map((o) => `<option value="${o.value}" ${o.value === p.section ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>
      <label class="inline-field">Exam <select data-change="rep.set" data-k="series">${SER().map((o) => `<option value="${o.value}" ${o.value === p.series ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>
    </div></section>
    <div class="report-grid">${list.map((r) => `<article class="card report"><div class="report-ic">${icon(r.ic, 22)}</div><div class="report-txt"><h3>${esc(r.title)}</h3><p class="muted">${esc(r.desc)}</p><small class="muted">Uses: ${r.params.length ? r.params.map((x) => ({ date: 'single day', range: 'from–to dates', section: 'class', series: 'exam' }[x])).join(', ') : 'current data'}</small></div>
      <div class="report-acts">${btn('PDF', 'rep.pdf', { kind: 'primary', ic: 'download', size: 'sm', attrs: `data-id="${r.id}" ${r.id === 'daily' ? 'data-tour="report-daily"' : ''}` })}${r.pdfOnly ? (can('email', 'own') ? btn('Email it', 'rep.mailDaily', { kind: 'ghost', ic: 'mail', size: 'sm' }) : '') : btn('CSV', 'rep.csv', { kind: 'secondary', ic: 'download', size: 'sm', attrs: `data-id="${r.id}"` })}</div></article>`).join('') || empty('No reports for your role')}</div>`;
  },
});
const params = () => ({ ...repState, from: repState.from <= repState.to ? repState.from : repState.to, to: repState.to >= repState.from ? repState.to : repState.from });
on('rep', {
  set: (el) => { repState[el.dataset.k] = el.value; },
  pdf: async (el) => {
    const r = REPORTS.find((x) => x.id === el.dataset.id);
    const p = params();
    if (r.id === 'daily') { download(`daily-report-${p.date}.pdf`, await principalReportPDF(p.date)); toast('Consolidated report downloaded'); document.dispatchEvent(new CustomEvent('tour:done', { detail: 'report-daily' })); return; }
    const secs = r.data(p);
    const pdf = new PDF({ title: r.title, subtitle: [r.params.includes('range') ? `${fmtDate(p.from, 'long')} – ${fmtDate(p.to, 'long')}` : '', p.section && r.params.includes('section') ? `Class ${p.section}` : '', r.params.includes('series') ? V.get('examSeries', p.series)?.name : '', `Generated ${fmtStamp(Date.now())} by ${me().name}`].filter(Boolean).join(' · '), school: ws().schoolName, landscape: secs.some((s) => s.head.length > 5), logo: await pdfLogo(document.documentElement.dataset.logo) });
    for (const s of secs) { pdf.heading(s.heading); if (s.rows.length) pdf.table(s.head, s.rows.slice(0, 1500)); else pdf.para('No records.', { color: '#7A7590' }); }
    download(`${r.id}-${r.params.includes('range') && p.from ? `${p.from}-to-${p.to}` : p.date}.pdf`, pdf.output()); toast('PDF downloaded');
  },
  csv: (el) => {
    const r = REPORTS.find((x) => x.id === el.dataset.id);
    const p = params();
    const secs = r.data(p);
    const name = `${r.id}-${r.params.includes('range') && p.from ? `${p.from}-to-${p.to}` : p.date || today()}`;
    if (secs.length === 1) return downloadCSV(name, secs[0].head, secs[0].rows);
    // several tables: one CSV with a title row before each block
    const parts = secs.map((s) => toCSV([s.heading], []).replace(/^﻿/, '') + '\r\n' + toCSV(s.head, s.rows).replace(/^﻿/, ''));
    download(`${name}.csv`, '﻿' + parts.join('\r\n\r\n'), 'text/csv;charset=utf-8');
  },
  mailDaily: () => { const st = vs('email'); st.brief = { kind: 'principal', userId: me().id, date: repState.date || focusDay() }; st.tab = 'briefings'; nav.go('#/email'); toast('Preview the consolidated report, then send it.'); },
});

// ------------------------------------------------------------------ audit log
const au = vs('audit', { q: '', user: '', coll: '', from: '', limit: 150 });
register('audit', {
  render() {
    let rows = [...V.all('audit')].sort((a, b) => b.at - a.at);
    if (au.user) rows = rows.filter((a) => a.userId === au.user);
    if (au.coll) rows = rows.filter((a) => a.coll === au.coll);
    if (au.from) rows = rows.filter((a) => new Date(a.at).toISOString().slice(0, 10) >= au.from);
    if (au.q) { const q = au.q.toLowerCase(); rows = rows.filter((a) => `${a.summary} ${uN(a.userId)}`.toLowerCase().includes(q)); }
    const colls = [...new Set(V.all('audit').map((a) => a.coll))].sort();
    return `<div class="page-head"><div><h1>Audit Log</h1><p>Every change in School OS is recorded with who, what and when, including changes made offline. Entries cannot be edited.</p></div><div class="head-actions">${btn('CSV', 'au.csv', { ic: 'download' })}</div></div>
    <div class="toolbar wrap"><label class="search-box">${icon('search', 16)}<input type="search" placeholder="Search actions…" value="${esc(au.q)}" data-input="au.q" aria-label="Search audit log"></label>
      <select data-change="au.set" data-k="user" aria-label="Person"><option value="">Everyone</option>${V.all('users').filter((u) => V.all('audit').some((a) => a.userId === u.id)).map((u) => `<option value="${u.id}" ${u.id === au.user ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
      <select data-change="au.set" data-k="coll" aria-label="Area"><option value="">All areas</option>${colls.map((c) => `<option value="${c}" ${c === au.coll ? 'selected' : ''}>${esc(MODULE_MAP[c]?.title || c)}</option>`).join('')}</select>
      <label class="inline-field">Since <input type="date" value="${au.from}" data-change="au.set" data-k="from"></label><span class="grow"></span><span class="muted">${rows.length} entries</span></div>
    ${table({ cols: [{ label: 'When', html: (a) => `<span class="nowrap">${fmtStamp(a.at)}</span>` }, { label: 'Who', html: (a) => `${esc(uN(a.userId))}<br><small class="muted">${esc(ROLES[a.role]?.label || '')}</small>` }, { label: 'Area', html: (a) => chip(MODULE_MAP[a.coll]?.title || a.coll, 'lav') }, { label: 'Action', html: (a) => `${esc(a.summary)}${a.online === false ? ' ' + chip('made offline', 'butter') : ''}` }], rows: rows.slice(0, au.limit) })}
    ${rows.length > au.limit ? `<div class="center">${btn(`Show more (${rows.length - au.limit} older)`, 'au.more', { kind: 'ghost' })}</div>` : ''}`;
  },
});
on('au', {
  q: (el) => { au.q = el.value; nav.refresh(); },
  set: (el) => { au[el.dataset.k] = el.value; nav.refresh(); },
  more: () => { au.limit += 300; nav.refresh(); },
  csv: () => downloadCSV(`audit-log-${today()}`, ['Timestamp', 'User', 'Role', 'Area', 'Action', 'Record', 'Made offline'], [...V.all('audit')].sort((a, b) => b.at - a.at).map((a) => [new Date(a.at).toISOString(), uN(a.userId), ROLES[a.role]?.label || a.role, MODULE_MAP[a.coll]?.title || a.coll, a.summary, a.recId || '', a.online === false ? 'yes' : ''])),
});
