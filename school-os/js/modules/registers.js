// Config-driven registers: one engine gives every list-type module search, filters,
// board view, detail drawer with history, approvals, quick actions and CSV/PDF export.
import { V, me, role, can, level, put, patch, remove, restore, notify, focusDay, today, ws, uid } from '../store.js';
import { register, vs, nav, live, strip } from '../registry.js';
import { esc, icon, chip, statusChip, subjChip, btn, toast, confirm, formModal, drawer, table, empty, fmtStamp, fmtRel, on, avatar, optUsers, optSections, optSubjects, optStudents, downloadCSV, download, modal } from '../ui.js';
import { MODULE_MAP, WORKFLOWS, wfStep, canAct, ROLES, BELL, subjName, fmtDate, fmtTime, userName, studentName, sectionDay, weekday, addDays, STAFF_ROLES } from '../shared/core.js';
import { ROOMS, LABS, BOOKABLE_ROOMS } from '../seed.js';
import { PDF, pdfLogo } from '../pdf.js';
import { instantEmail } from './email.js';

export const CONFIGS = {};
const uN = (id) => (id ? userName(V, id) : '-');
const secN = (id) => V.get('sections', id)?.name || id || '-';
const periodOpts = () => BELL.map((b) => ({ value: String(b.n), label: `Period ${b.n} (${fmtTime(b.start)}–${fmtTime(b.end)})` }));
const staffOpts = () => optUsers((u) => STAFF_ROLES.includes(u.role));
const teacherOpts = () => optUsers((u) => ['teacher', 'coordinator', 'vice_principal'].includes(u.role));
const wfLabel = (r, coll) => (r.wf ? (r.wf.status === 'pending' ? `Pending: ${wfStep(r, coll)?.label || ''}` : r.wf.status === 'returned' ? 'Needs revision' : r.wf.status.replace(/^./, (c) => c.toUpperCase())) : (r.status || 'Draft'));
const wfChip = (r, coll) => statusChip(r.wf ? (r.wf.status === 'returned' ? 'Needs revision' : r.wf.status) : r.status || 'Draft');
export const isMine = (r, u = me()) => !!u && (r.createdBy === u.id || r.userId === u.id || r.by === u.id || r.teacherId === u.id || r.reportedBy === u.id || r.inChargeId === u.id || r.assignedTo === u.id || (r.assignees || []).includes(u.id) || (r.attendees || []).includes(u.id) || r.invigilatorId === u.id);

function approvers(coll, rec) {
  const st = wfStep(rec, coll);
  return st ? V.all('users').filter((u) => st.roles.includes(u.role) && u.id !== rec.createdBy && u.id !== rec.userId).map((u) => u.id) : [];
}
export function startWorkflow(coll, rec) {
  if (!WORKFLOWS[coll]) return rec;
  return { ...rec, wf: { status: 'pending', step: 0, trail: [] } };
}
export async function decide(coll, id, action, note = '') {
  const rec = V.get(coll, id), u = me();
  if (!canAct(rec, coll, u)) return toast('You cannot act on this request.', { tone: 'warn' });
  const def = WORKFLOWS[coll];
  const wf = structuredClone(rec.wf);
  wf.trail.push({ by: u.id, role: u.role, action, note, at: Date.now(), step: wf.step });
  if (action === 'approve') {
    wf.step++;
    // Someone who may also sign the next step (e.g. the Principal) approves it in the same action.
    while (wf.step < def.steps.length && def.steps[wf.step].roles.includes(u.role)) {
      wf.trail.push({ by: u.id, role: u.role, action, note: 'Approved together with the previous step', at: Date.now(), step: wf.step });
      wf.step++;
    }
    wf.status = wf.step >= def.steps.length ? 'approved' : 'pending';
  }
  else wf.status = action === 'reject' ? 'rejected' : 'returned';
  const title = rec.title || rec.topic || rec.item || rec.type || def.label;
  put(coll, { ...rec, wf }, `${action === 'approve' ? 'Approved' : action === 'reject' ? 'Rejected' : 'Returned'} ${def.label.toLowerCase()} “${title}”${note ? `: ${note}` : ''}`);
  const owner = rec.userId || rec.createdBy || rec.teacherId;
  const msg = wf.status === 'approved' ? 'approved' : wf.status === 'pending' ? `moved to ${def.steps[wf.step].label}` : wf.status === 'rejected' ? 'rejected' : 'returned for changes';
  notify([owner], { title: `${def.label} ${msg}`, body: `${title}${note ? ` · “${note}”` : ''}`, link: `#/${coll}`, kind: 'approval' });
  if (wf.status === 'pending') notify(approvers(coll, { ...rec, wf }), { title: `${def.label} waiting for you`, body: title, link: '#/approvals', kind: 'approval' });
  instantEmail('approvals', [owner], { subject: `${def.label} ${msg}`, intro: `Your ${def.label.toLowerCase()} “${title}” was ${msg} by ${u.name}.`, lines: note ? [`Comment: ${esc(note)}`] : [], link: MODULE_MAP[coll]?.title });
  if (coll === 'leaves' && wf.status === 'approved') {
    const leadIds = V.all('users').filter((x) => ['vice_principal', 'coordinator'].includes(x.role)).map((x) => x.id);
    notify(leadIds, { title: `${uN(rec.userId)} on leave ${fmtDate(rec.from, 'day')}${rec.to !== rec.from ? ' – ' + fmtDate(rec.to, 'day') : ''}`, body: 'Their periods now appear under Substitutions.', link: '#/substitutions', kind: 'alert' });
  }
  toast(`Request ${msg}`);
  document.dispatchEvent(new CustomEvent('tour:done', { detail: 'decision' }));
}
export function decisionPrompt(coll, id, action) {
  const needNote = action !== 'approve';
  formModal({
    title: action === 'approve' ? 'Approve request' : action === 'reject' ? 'Reject request' : 'Return for changes', size: 'sm',
    fields: [{ key: 'note', label: needNote ? 'Reason (shared with the requester)' : 'Comment (optional)', type: 'textarea', rows: 3, required: needNote }],
    submitLabel: action === 'approve' ? 'Approve' : action === 'reject' ? 'Reject' : 'Return',
    onSubmit: (v) => decide(coll, id, action, v.note),
  });
}

// ------------------------------------------------------------------ configs
const C = (id, cfg) => { CONFIGS[id] = { id, coll: id, ...cfg }; register(id, { render: () => renderList(id) }); };

C('roomChanges', {
  noun: 'classroom change', desc: 'Move a class to another room for one period or the whole day. Affected teachers are notified straight away.',
  fields: [
    { key: 'date', label: 'Date', type: 'date', required: true, default: focusDay() },
    { key: 'sectionId', label: 'Class', type: 'select', options: optSections, required: true },
    { key: 'period', label: 'Period', type: 'select', options: () => [{ value: 'all', label: 'Whole day' }, ...periodOpts()], required: true },
    { key: 'toRoom', label: 'Move to room', type: 'select', options: ROOMS, required: true },
    { key: 'reason', label: 'Reason', placeholder: 'e.g. Smart board under repair', wide: true },
  ],
  prepare: (v) => ({ ...v, fromRoom: V.get('sections', v.sectionId)?.room, by: me()?.id }),
  validate: (v, prev) => {
    const clash = V.all('roomChanges').find((r) => r.id !== prev?.id && r.date === v.date && r.toRoom === v.toRoom && (r.period === v.period || r.period === 'all' || v.period === 'all'));
    if (clash) return `${v.toRoom} is already given to ${secN(clash.sectionId)} for ${clash.period === 'all' ? 'the whole day' : 'period ' + clash.period}.`;
    const bk = [...V.all('labBooking'), ...V.all('roomBooking')].find((b) => b.resource === v.toRoom && b.date === v.date && (String(b.period) === v.period || v.period === 'all') && b.wf?.status !== 'rejected');
    if (bk) return `${v.toRoom} is booked by ${secN(bk.sectionId) || uN(bk.by)} at that time (${bk.purpose}).`;
    return null;
  },
  columns: [
    { label: 'Date', html: (r) => `<b>${fmtDate(r.date, 'day')}</b>`, sort: (r) => r.date },
    { label: 'Class', html: (r) => esc(secN(r.sectionId)) },
    { label: 'Period', html: (r) => (r.period === 'all' ? 'Whole day' : `P${r.period}`) },
    { label: 'Room', html: (r) => `<s class="muted">${esc(r.fromRoom)}</s> → <b>${esc(r.toRoom)}</b>` },
    { label: 'Reason', html: (r) => esc(r.reason || '') },
    { label: 'By', html: (r) => esc(uN(r.by)) },
  ],
  filters: [['Today', (r) => r.date === today()], ['Upcoming', (r) => r.date >= today()], ['Past', (r) => r.date < today()]],
  defaultFilter: 'Upcoming',
  ownSeesAll: true,
  afterCreate: (r) => {
    const slots = sectionDay(V, r.sectionId, r.date).filter((s) => r.period === 'all' || String(s.n) === String(r.period));
    const teachers = [...new Set(slots.map((s) => s.teacherId).filter(Boolean))];
    notify(teachers, { title: `Classroom change: ${secN(r.sectionId)}`, body: `${r.period === 'all' ? 'All day' : 'Period ' + r.period} on ${fmtDate(r.date, 'day')} moves to ${r.toRoom}.`, link: '#/myday', kind: 'room' });
    instantEmail('roomChanges', teachers, { subject: `Room change: ${secN(r.sectionId)} → ${r.toRoom}`, intro: `${secN(r.sectionId)} moves from ${r.fromRoom} to ${r.toRoom} on ${fmtDate(r.date, 'long')} (${r.period === 'all' ? 'whole day' : 'period ' + r.period}).`, lines: r.reason ? [esc(r.reason)] : [], link: 'My Day' });
    if (teachers.length) toast(`${teachers.length} teacher(s) notified`);
  },
});

C('leaves', {
  noun: 'leave request', desc: 'Apply for leave in under a minute. Requests go to the coordinator, then to the Vice Principal or Principal.',
  fields: [
    { key: 'userId', label: 'Staff member', type: 'select', options: staffOpts, required: true, editLevel: 'edit' },
    { key: 'type', label: 'Leave type', type: 'select', options: ['Casual leave', 'Sick leave', 'Earned leave', 'Duty leave', 'Maternity / paternity leave', 'Compensatory off'], required: true },
    { key: 'from', label: 'From', type: 'date', required: true, default: addDays(today(), 1) },
    { key: 'to', label: 'To', type: 'date', required: true, default: addDays(today(), 1) },
    { key: 'halfDay', label: 'Half day', type: 'toggle', text: 'Half day only' },
    { key: 'reason', label: 'Reason', type: 'textarea', rows: 3, required: true, wide: true },
  ],
  defaults: () => ({ userId: me()?.id }),
  validate: (v) => (v.to < v.from ? '“To” date must be on or after the “From” date.' : null),
  workflow: true,
  ownKey: (r, u) => r.userId === u.id,
  columns: [
    { label: 'Staff', html: (r) => `<span class="who">${avatar(V.get('users', r.userId), 28)}${esc(uN(r.userId))}</span>` },
    { label: 'Type', html: (r) => esc(r.type) },
    { label: 'Dates', html: (r) => `${fmtDate(r.from, 'day')}${r.to !== r.from ? ' – ' + fmtDate(r.to, 'day') : ''}${r.halfDay ? ' (½)' : ''}`, sort: (r) => r.from },
    { label: 'Days', html: (r) => String(r.halfDay ? 0.5 : Math.round((new Date(r.to) - new Date(r.from)) / 864e5) + 1) },
    { label: 'Status', html: (r) => `${wfChip(r, 'leaves')}${r.wf?.status === 'pending' ? `<br><small class="muted">${esc(wfStep(r, 'leaves')?.label || '')}</small>` : ''}` },
  ],
  statusOf: (r) => r.wf?.status,
  statuses: ['pending', 'approved', 'rejected', 'returned'],
  kpis: (rows) => [['Pending', rows.filter((r) => r.wf?.status === 'pending').length], ['On leave today', rows.filter((r) => r.wf?.status === 'approved' && r.from <= today() && r.to >= today()).length], ['Approved this term', rows.filter((r) => r.wf?.status === 'approved').length]],
});

C('lessonPlans', {
  noun: 'lesson plan', desc: 'Plan lessons in a simple template and send them for academic review.',
  fields: [
    { key: 'teacherId', label: 'Teacher', type: 'select', options: teacherOpts, required: true, editLevel: 'edit' },
    { key: 'sectionId', label: 'Class', type: 'select', options: optSections, required: true },
    { key: 'subject', label: 'Subject', type: 'select', options: optSubjects, required: true },
    { key: 'week', label: 'Week starting', type: 'date', required: true, default: addDays(today(), 7 - weekday(today())) },
    { key: 'topic', label: 'Topic', required: true, wide: true },
    { key: 'objectives', label: 'Learning objectives', type: 'textarea', rows: 2, wide: true },
    { key: 'activities', label: 'Activities and timing', type: 'textarea', rows: 3, wide: true },
    { key: 'resources', label: 'Resources', wide: true },
    { key: 'assessment', label: 'Assessment / exit ticket', type: 'textarea', rows: 2, wide: true },
  ],
  defaults: () => ({ teacherId: me()?.id, subject: me()?.subjects?.[0] }),
  workflow: true,
  ownKey: (r, u) => r.teacherId === u.id,
  columns: [
    { label: 'Topic', html: (r) => `<b>${esc(r.topic)}</b>` },
    { label: 'Class', html: (r) => `${esc(r.sectionId)} · ${subjChip(r.subject)}` },
    { label: 'Teacher', html: (r) => esc(uN(r.teacherId)) },
    { label: 'Week', html: (r) => fmtDate(r.week, 'day'), sort: (r) => r.week },
    { label: 'Status', html: (r) => wfChip(r, 'lessonPlans') },
  ],
  statusOf: (r) => r.wf?.status || 'draft',
  statuses: ['draft', 'pending', 'approved', 'returned'],
  quick: [{ label: 'Resubmit for review', icon: 'send', when: (r) => r.wf?.status === 'returned' && isMine(r), apply: (r) => ({ wf: { ...r.wf, status: 'pending', step: 0 } }), msg: 'Resubmitted for review' },
    { label: 'Submit for review', icon: 'send', when: (r) => !r.wf && isMine(r), apply: () => ({ wf: { status: 'pending', step: 0, trail: [] }, status: undefined }), msg: 'Submitted for review' }],
  detail: (r) => `<div class="plan">${['objectives', 'activities', 'resources', 'assessment'].map((k) => `<h4>${k.replace(/^./, (c) => c.toUpperCase())}</h4><p>${esc(r[k] || '-')}</p>`).join('')}</div>`,
});

C('exams', {
  noun: 'exam paper', desc: 'Date sheet for every exam series, with paper status and setters.',
  fields: [
    { key: 'seriesId', label: 'Exam series', type: 'select', options: () => V.all('examSeries').map((s) => ({ value: s.id, label: s.name })), required: true },
    { key: 'title', label: 'Paper title', required: true, wide: true, placeholder: 'e.g. PT2 · Mathematics · Class 9' },
    { key: 'subject', label: 'Subject', type: 'select', options: optSubjects, required: true },
    { key: 'sections', label: 'Classes', type: 'multi', options: optSections, required: true, wide: true },
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'start', label: 'Start', type: 'time', required: true, default: '08:15' },
    { key: 'end', label: 'End', type: 'time', required: true, default: '09:45' },
    { key: 'max', label: 'Maximum marks', type: 'number', default: 40 },
    { key: 'paperSetter', label: 'Paper setter', type: 'select', options: teacherOpts },
    { key: 'paperStatus', label: 'Question paper', type: 'select', options: ['Awaited', 'Received', 'Moderated', 'Printed'], default: 'Awaited' },
  ],
  validate: (v, prev) => {
    const clash = V.all('exams').find((e) => e.id !== prev?.id && e.date === v.date && e.sections.some((s) => v.sections.includes(s)) && e.start < v.end && v.start < e.end);
    return clash ? `Clash: ${clash.title} is at the same time for ${clash.sections.filter((s) => v.sections.includes(s)).join(', ')}.` : null;
  },
  columns: [
    { label: 'Date', html: (r) => `<b>${fmtDate(r.date, 'day')}</b><br><small class="muted">${fmtTime(r.start)}–${fmtTime(r.end)}</small>`, sort: (r) => r.date + r.start },
    { label: 'Paper', html: (r) => `${esc(r.title)}<br><small class="muted">${esc(V.get('examSeries', r.seriesId)?.name || '')}</small>` },
    { label: 'Classes', html: (r) => esc((r.sections || []).join(', ')) },
    { label: 'Setter', html: (r) => esc(uN(r.paperSetter)) },
    { label: 'Paper', html: (r) => statusChip(r.paperStatus || 'Awaited') },
  ],
  filters: [['Upcoming', (r) => r.date >= today()], ['Past', (r) => r.date < today()]], defaultFilter: 'Upcoming',
  ownSeesAll: true,
  header: [{ label: 'Exam series', icon: 'layers', level: 'edit', run: seriesManager }],
});

C('invigilation', {
  noun: 'invigilation duty', desc: 'Fair, clash-free invigilation duties. Subject teachers never invigilate their own paper.',
  fields: [
    { key: 'paperId', label: 'Exam paper', type: 'select', options: () => V.all('exams').sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ value: e.id, label: `${fmtDate(e.date, 'day')} · ${e.title}` })), required: true, wide: true },
    { key: 'sectionId', label: 'Class', type: 'select', options: optSections, required: true },
    { key: 'room', label: 'Room', type: 'select', options: ROOMS, required: true },
    { key: 'invigilatorId', label: 'Invigilator', type: 'select', options: teacherOpts, required: true },
    { key: 'relieverId', label: 'Reliever (optional)', type: 'select', options: teacherOpts },
  ],
  prepare: (v) => { const p = V.get('exams', v.paperId); return { ...v, paperTitle: p.title, date: p.date, start: p.start, end: p.end, status: 'Assigned' }; },
  validate: (v, prev) => {
    const p = V.get('exams', v.paperId);
    const busy = V.all('invigilation').find((d) => d.id !== prev?.id && d.date === p.date && d.invigilatorId === v.invigilatorId && d.start < p.end && p.start < d.end);
    if (busy) return `${uN(v.invigilatorId)} already has a duty at that time (${busy.room}).`;
    if (V.all('timetable').some((t) => (p.sections || []).includes(t.id) && t.grid.some((d) => d.some((s) => s.t === v.invigilatorId && s.s === p.subject)))) return `${uN(v.invigilatorId)} teaches ${subjName(p.subject)} to these classes and should not invigilate this paper.`;
    return null;
  },
  ownKey: (r, u) => r.invigilatorId === u.id || r.relieverId === u.id,
  ownSeesAll: true,
  columns: [
    { label: 'Date', html: (r) => `<b>${fmtDate(r.date, 'day')}</b><br><small class="muted">${fmtTime(r.start)}–${fmtTime(r.end)}</small>`, sort: (r) => r.date + r.start },
    { label: 'Paper', html: (r) => esc(r.paperTitle) },
    { label: 'Room', html: (r) => `${esc(r.room)} · ${esc(r.sectionId)}` },
    { label: 'Invigilator', html: (r) => `<span class="who">${avatar(V.get('users', r.invigilatorId), 26)}${esc(uN(r.invigilatorId))}</span>` },
    { label: 'Reliever', html: (r) => esc(r.relieverId ? uN(r.relieverId) : '-') },
  ],
  filters: [['Upcoming', (r) => r.date >= today()], ['Mine', (r) => r.invigilatorId === me()?.id || r.relieverId === me()?.id]], defaultFilter: 'Upcoming',
  header: [{ label: 'Auto-assign', icon: 'wand', level: 'edit', run: autoInvigilate }],
  kpis: (rows) => { const c = {}; rows.forEach((r) => (c[r.invigilatorId] = (c[r.invigilatorId] || 0) + 1)); const v = Object.values(c); return [['Duties', rows.length], ['Invigilators', v.length], ['Max per person', v.length ? Math.max(...v) : 0]]; },
  pdfLandscape: false,
});

C('announcements', {
  noun: 'announcement', desc: 'Post notices to staff, students or parents and see who has read them.',
  fields: [
    { key: 'title', label: 'Title', required: true, wide: true },
    { key: 'body', label: 'Message', type: 'textarea', rows: 5, required: true, wide: true },
    { key: 'audience', label: 'Audience', type: 'select', options: ['Everyone', 'Staff', 'Teachers', 'Students', 'Parents'], required: true },
    { key: 'pinned', label: 'Pin', type: 'toggle', text: 'Pin to the top of dashboards' },
    { key: 'emailStaff', label: 'Email', type: 'toggle', text: 'Also email staff who opted in to reminders' },
  ],
  prepare: (v) => ({ ...v, by: me()?.id, at: Date.now(), acks: {} }),
  ownSeesAll: true,
  columns: [
    { label: 'Notice', html: (r) => `${r.pinned ? icon('pin', 14, 'pin') + ' ' : ''}<b>${esc(r.title)}</b><br><small class="muted clamp1">${esc(r.body)}</small>` },
    { label: 'Audience', html: (r) => chip(r.audience, 'lav') },
    { label: 'Posted', html: (r) => `${esc(uN(r.by))}<br><small class="muted">${fmtRel(r.at)}</small>`, sort: (r) => -r.at },
    { label: 'Read', html: (r) => `${Object.keys(r.acks || {}).length}${r.acks?.[me()?.id] ? ' ' + chip('You', 'mint') : ''}` },
  ],
  sortDefault: (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.at - a.at,
  quick: [{ label: 'Mark as read', icon: 'tick', when: (r) => !r.acks?.[me()?.id], apply: (r) => ({ acks: { ...(r.acks || {}), [me().id]: Date.now() } }), msg: 'Marked as read', anyone: true }],
  afterCreate: (r) => {
    const staff = V.all('users').filter((u) => STAFF_ROLES.includes(u.role) && u.id !== me()?.id).map((u) => u.id);
    notify(r.audience === 'Parents' ? [] : V.all('users').map((u) => u.id).filter((id) => id !== me()?.id), { title: `New notice: ${r.title}`, body: r.body.slice(0, 120), link: '#/announcements', kind: 'info' });
    if (r.emailStaff) instantEmail('reminders', staff, { subject: `Notice: ${r.title}`, intro: r.body, link: 'Announcements' });
  },
  detail: (r) => { const readers = Object.keys(r.acks || {}); const staff = V.all('users').filter((u) => STAFF_ROLES.includes(u.role)); return `<p class="prewrap">${esc(r.body)}</p><h4>Read by ${readers.length}</h4><div class="chips-wrap">${readers.map((id) => chip(uN(id), 'mint')).join('') || '<span class="muted">No one yet</span>'}</div>${r.audience !== 'Parents' && r.audience !== 'Students' ? `<h4>Not yet read</h4><div class="chips-wrap">${staff.filter((u) => !readers.includes(u.id)).map((u) => chip(u.name, 'gray')).join('')}</div>` : ''}`; },
});

C('parentComms', {
  noun: 'parent communication', desc: 'A single log of every call, email and meeting with parents, with follow-ups.',
  fields: [
    { key: 'studentId', label: 'Student', type: 'select', options: () => optStudents(), required: true, wide: true },
    { key: 'channel', label: 'Channel', type: 'select', options: ['Phone call', 'Email', 'Meeting', 'Diary note', 'SMS', 'Letter'], required: true },
    { key: 'date', label: 'Date', type: 'date', required: true, default: today() },
    { key: 'subject', label: 'Subject', required: true, wide: true },
    { key: 'summary', label: 'Summary', type: 'textarea', rows: 3, wide: true },
    { key: 'status', label: 'Status', type: 'select', options: ['Closed', 'Follow-up'], default: 'Closed' },
    { key: 'followUp', label: 'Follow up on', type: 'date' },
  ],
  prepare: (v) => ({ ...v, by: me()?.id }),
  columns: [
    { label: 'Date', html: (r) => fmtDate(r.date, 'day'), sort: (r) => r.date },
    { label: 'Student', html: (r) => { const s = V.get('students', r.studentId); return `<b>${esc(s?.name)}</b><br><small class="muted">${esc(s?.section)} · ${esc(s?.guardian)}</small>`; } },
    { label: 'Channel', html: (r) => chip(r.channel, 'sky') },
    { label: 'Subject', html: (r) => `${esc(r.subject)}<br><small class="muted clamp1">${esc(r.summary || '')}</small>` },
    { label: 'Status', html: (r) => `${statusChip(r.status)}${r.followUp ? `<br><small class="muted">by ${fmtDate(r.followUp, 'day')}</small>` : ''}` },
  ],
  statuses: ['Closed', 'Follow-up'],
  quick: [{ label: 'Email this parent', icon: 'mail', when: () => can('email', 'own'), run: (r) => { const s = V.get('students', r.studentId); import('./email.js').then(() => { const st = vs('email'); st.draft = { id: null, to: [{ email: s.guardianEmail, name: `Parent of ${s.name}`, studentName: s.name, studentId: s.id }], subject: `Regarding ${s.name}`, body: `Dear Parent,\n\n\n\nRegards,\n{{sender}}`, template: '', scheduleAt: '', vars: {} }; st.tab = 'compose'; nav.go('#/email'); }); } }],
});

C('meetings', {
  noun: 'meeting', desc: 'Schedule meetings, share agendas, record minutes and send calendar invites.',
  fields: [
    { key: 'title', label: 'Title', required: true, wide: true },
    { key: 'date', label: 'Date', type: 'date', required: true, default: focusDay() },
    { key: 'start', label: 'Start', type: 'time', required: true, default: '14:30' },
    { key: 'end', label: 'End', type: 'time', required: true, default: '15:15' },
    { key: 'location', label: 'Location', type: 'select', options: ROOMS.concat(['Principal\'s Office', 'Online (video call)']), required: true, default: 'Conference Room' },
    { key: 'attendees', label: 'Attendees', type: 'multi', options: staffOpts, required: true, wide: true },
    { key: 'agenda', label: 'Agenda', type: 'textarea', rows: 3, wide: true },
    { key: 'minutes', label: 'Minutes', type: 'textarea', rows: 3, wide: true },
  ],
  defaults: () => ({ attendees: [me()?.id] }),
  prepare: (v) => ({ ...v, by: me()?.id }),
  validate: (v, prev) => { const c = V.all('meetings').find((m) => m.id !== prev?.id && m.date === v.date && m.location === v.location && m.start < v.end && v.start < m.end); return c ? `${v.location} is already used by “${c.title}” at that time.` : v.end <= v.start ? 'End time must be after the start time.' : null; },
  columns: [
    { label: 'When', html: (r) => `<b>${fmtDate(r.date, 'day')}</b><br><small class="muted">${fmtTime(r.start)}–${fmtTime(r.end)}</small>`, sort: (r) => r.date + r.start },
    { label: 'Meeting', html: (r) => `<b>${esc(r.title)}</b><br><small class="muted">${esc(r.location)}</small>` },
    { label: 'People', html: (r) => `<span class="stack">${(r.attendees || []).slice(0, 5).map((id) => avatar(V.get('users', id), 26)).join('')}</span>${r.attendees.length > 5 ? ` +${r.attendees.length - 5}` : ''}` },
    { label: 'Minutes', html: (r) => (r.minutes ? chip('Recorded', 'mint') : chip('Pending', 'gray')) },
  ],
  filters: [['Upcoming', (r) => r.date >= today()], ['Past', (r) => r.date < today()]], defaultFilter: 'Upcoming',
  quick: [
    { label: 'Download invite (.ics)', icon: 'calendar', anyone: true, run: (r) => download(`${r.title.replace(/\W+/g, '-')}.ics`, ics(r), 'text/calendar') },
    { label: 'Email invitation', icon: 'mail', when: () => can('email', 'own'), run: async (r) => { const n = await instantEmail('reminders', r.attendees, { subject: `Meeting: ${r.title}`, intro: `${r.title} on ${fmtDate(r.date, 'long')}, ${fmtTime(r.start)}–${fmtTime(r.end)} in ${r.location}.`, lines: (r.agenda || '').split(/[;\n]/).filter(Boolean).map(esc), link: 'Meetings' }); toast(n ? `Invitation sent to ${n} attendee(s) with email set up` : 'No attendee has an email address saved yet'); } },
  ],
  afterCreate: (r) => notify(r.attendees.filter((id) => id !== me()?.id), { title: `Meeting: ${r.title}`, body: `${fmtDate(r.date, 'day')} ${fmtTime(r.start)} · ${r.location}`, link: '#/meetings', kind: 'info' }),
  detail: (r) => `<h4>Agenda</h4><p class="prewrap">${esc(r.agenda || '-')}</p><h4>Minutes</h4><p class="prewrap">${esc(r.minutes || 'Not recorded yet.')}</p><h4>Attendees</h4><div class="chips-wrap">${r.attendees.map((id) => chip(uN(id), 'lav')).join('')}</div>`,
});

C('events', {
  noun: 'event', desc: 'Propose and run school events with approvals, budgets and checklists.',
  fields: [
    { key: 'title', label: 'Event', required: true, wide: true },
    { key: 'category', label: 'Category', type: 'select', options: ['Academic', 'Co-curricular', 'Sports', 'Cultural', 'PTM', 'Holiday', 'Excursion', 'Assembly'], required: true },
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'endDate', label: 'End date (optional)', type: 'date' },
    { key: 'venue', label: 'Venue', required: true },
    { key: 'inChargeId', label: 'In charge', type: 'select', options: staffOpts, required: true },
    { key: 'budget', label: 'Budget (₹)', type: 'number', default: 0 },
    { key: 'description', label: 'Description', type: 'textarea', rows: 3, wide: true },
  ],
  defaults: () => ({ inChargeId: me()?.id }),
  workflow: true,
  prepare: (v) => (v.category === 'Holiday' ? { ...v, wf: { status: 'approved', step: 2, trail: [] } } : v),
  columns: [
    { label: 'Date', html: (r) => `<b>${fmtDate(r.date, 'day')}</b>${r.endDate ? `<br><small class="muted">to ${fmtDate(r.endDate, 'day')}</small>` : ''}`, sort: (r) => r.date },
    { label: 'Event', html: (r) => `<b>${esc(r.title)}</b><br><small class="muted">${esc(r.venue || '')}</small>` },
    { label: 'Category', html: (r) => chip(r.category, r.category === 'Holiday' ? 'mint' : 'lav') },
    { label: 'In charge', html: (r) => esc(uN(r.inChargeId)) },
    { label: 'Checklist', html: (r) => (r.checklist?.length ? `${r.checklist.filter((c) => c.done).length}/${r.checklist.length}` : '-') },
    { label: 'Status', html: (r) => wfChip(r, 'events') },
  ],
  statusOf: (r) => r.wf?.status, statuses: ['pending', 'approved', 'rejected'],
  filters: [['Upcoming', (r) => (r.endDate || r.date) >= today()], ['Past', (r) => (r.endDate || r.date) < today()]], defaultFilter: 'Upcoming',
  ownSeesAll: true,
  detail: (r) => `<p class="prewrap">${esc(r.description || '')}</p>${r.budget ? `<p><b>Budget:</b> ₹${Number(r.budget).toLocaleString('en-IN')}</p>` : ''}<h4>Checklist</h4><ul class="checklist">${(r.checklist || []).map((c, i) => `<li><label><input type="checkbox" data-act="reg.check" data-mod="events" data-id="${r.id}" data-i="${i}" ${c.done ? 'checked' : ''}> <span>${esc(c.t)}</span></label></li>`).join('')}</ul>${can('events', 'own') ? `<div class="inline-form"><input id="chk-new" placeholder="Add a checklist item" aria-label="New checklist item"><button type="button" class="btn btn-soft sm" data-act="reg.addCheck" data-mod="events" data-id="${r.id}">Add</button></div>` : ''}`,
});

C('documents', {
  noun: 'document', desc: 'Share circulars, policies and templates. Keep versions and see acknowledgements.',
  fields: [
    { key: 'title', label: 'Title', required: true, wide: true },
    { key: 'category', label: 'Category', type: 'select', options: ['Circulars', 'Academic policy', 'Examinations', 'HR', 'Safety', 'Templates', 'Minutes', 'Other'], required: true },
    { key: 'audience', label: 'Shared with', type: 'select', options: ['Everyone', 'Staff', 'Teachers', 'Leadership', 'Parents', 'Students'], required: true },
    { key: 'desc', label: 'Description', type: 'textarea', rows: 2, wide: true },
    { key: 'file', label: 'File (up to 2.5 MB)', type: 'file', wide: true },
  ],
  validate: (v, prev) => (!v.file && !prev?.file ? 'Please attach a file.' : null),
  prepare: (v, prev) => ({ ...v, by: prev?.by || me()?.id, at: Date.now(), version: prev ? (v.file !== prev.file ? (prev.version || 1) + 1 : prev.version) : 1, acks: prev?.acks || {} }),
  ownSeesAll: true,
  visible: (r) => { const rl = role(); return r.audience === 'Everyone' || (r.audience === 'Staff' && STAFF_ROLES.includes(rl)) || (r.audience === 'Teachers' && rl !== 'student_leader') || (r.audience === 'Leadership' && ['principal', 'vice_principal', 'coordinator'].includes(rl)) || (r.audience === 'Students' && true) || (r.audience === 'Parents' && rl !== 'student_leader') || can('documents', 'full'); },
  columns: [
    { label: 'Document', html: (r) => `${icon('file', 16)} <b>${esc(r.title)}</b><br><small class="muted">${esc(r.file?.name || '')} · v${r.version || 1} · ${Math.max(1, Math.round((r.file?.size || 0) / 1024))} KB</small>` },
    { label: 'Category', html: (r) => chip(r.category, 'sky') },
    { label: 'Shared with', html: (r) => esc(r.audience) },
    { label: 'Updated', html: (r) => `${esc(uN(r.by))}<br><small class="muted">${fmtRel(r.at)}</small>`, sort: (r) => -r.at },
  ],
  quick: [{ label: 'Download', icon: 'download', anyone: true, run: (r) => { const a = document.createElement('a'); a.href = r.file.dataUrl; a.download = r.file.name; a.click(); put('documents', { ...r, acks: { ...(r.acks || {}), [me().id]: Date.now() } }, `Downloaded “${r.title}”`); } }],
  detail: (r) => `<p>${esc(r.desc || '')}</p>${r.file?.type?.startsWith('text/') ? `<pre class="doc-preview">${esc(decodeURIComponent(r.file.dataUrl.split(',')[1] || ''))}</pre>` : r.file?.type?.startsWith('image/') ? `<img class="doc-img" src="${r.file.dataUrl}" alt="${esc(r.title)}">` : ''}<h4>Opened by</h4><div class="chips-wrap">${Object.keys(r.acks || {}).map((id) => chip(uN(id), 'mint')).join('') || '<span class="muted">No one yet</span>'}</div>`,
});

C('inventory', {
  noun: 'inventory item', desc: 'Stock levels across stores and labs, with movement history and low-stock alerts.',
  fields: [
    { key: 'name', label: 'Item', required: true, wide: true },
    { key: 'category', label: 'Category', type: 'select', options: ['Stationery', 'Laboratory', 'Sports', 'IT', 'Housekeeping', 'Furniture', 'Health', 'Music', 'Art', 'Library', 'Other'], required: true },
    { key: 'location', label: 'Location', required: true },
    { key: 'qty', label: 'Quantity', type: 'number', required: true, min: 0 },
    { key: 'unit', label: 'Unit', default: 'pcs' },
    { key: 'min', label: 'Minimum level', type: 'number', default: 0, min: 0 },
    { key: 'condition', label: 'Condition', type: 'select', options: ['Good', 'Fair', 'Needs repair', 'Condemned'], default: 'Good' },
  ],
  ownSeesAll: true,
  prepare: (v, prev) => ({ ...v, movements: prev?.movements || [{ at: Date.now(), delta: v.qty, by: me()?.id, note: 'Opening stock' }] }),
  columns: [
    { label: 'Item', html: (r) => `<b>${esc(r.name)}</b><br><small class="muted">${esc(r.category)} · ${esc(r.location)}</small>` },
    { label: 'In stock', html: (r) => `<b>${r.qty}</b> ${esc(r.unit || '')}`, sort: (r) => r.qty },
    { label: 'Minimum', html: (r) => String(r.min ?? '-') },
    { label: 'Level', html: (r) => (Number(r.qty) <= Number(r.min) ? statusChip('Low') : chip('OK', 'mint')) },
    { label: 'Condition', html: (r) => esc(r.condition || '') },
  ],
  filters: [['Low stock', (r) => Number(r.qty) <= Number(r.min)]],
  kpis: (rows) => [['Items', rows.length], ['Low stock', rows.filter((r) => Number(r.qty) <= Number(r.min)).length], ['Categories', new Set(rows.map((r) => r.category)).size]],
  quick: [
    { label: 'Stock in', icon: 'plus', level: 'edit', run: (r) => moveStock(r, 1) },
    { label: 'Issue / stock out', icon: 'minus', level: 'edit', run: (r) => moveStock(r, -1) },
    { label: 'Raise purchase request', icon: 'cart', when: () => can('purchases', 'own'), run: (r) => openForm('purchases', null, { item: r.name, qty: Math.max(1, Number(r.min) * 2 - Number(r.qty)), reason: `Stock at ${r.qty} ${r.unit}, minimum ${r.min}.` }) },
  ],
  detail: (r) => `<h4>Movements</h4>${table({ cols: [{ label: 'When', html: (m) => fmtStamp(m.at) }, { label: 'Change', html: (m) => `<b class="${m.delta < 0 ? 'err-text' : 'ok-text'}">${m.delta > 0 ? '+' : ''}${m.delta}</b>` }, { label: 'By', html: (m) => esc(uN(m.by)) }, { label: 'Note', html: (m) => esc(m.note || '') }], rows: [...(r.movements || [])].reverse() })}`,
});

C('purchases', {
  noun: 'purchase request', desc: 'Request purchases with estimates. The office verifies and the Principal sanctions.',
  fields: [
    { key: 'item', label: 'Item / service', required: true, wide: true },
    { key: 'qty', label: 'Quantity', type: 'number', required: true, min: 1, default: 1 },
    { key: 'estCost', label: 'Estimated cost (₹)', type: 'number', required: true, min: 0 },
    { key: 'vendor', label: 'Preferred vendor' },
    { key: 'reason', label: 'Why is it needed?', type: 'textarea', rows: 3, required: true, wide: true },
  ],
  prepare: (v) => ({ ...v, by: me()?.id }),
  workflow: true,
  columns: [
    { label: 'Item', html: (r) => `<b>${esc(r.item)}</b><br><small class="muted clamp1">${esc(r.reason)}</small>` },
    { label: 'Qty', html: (r) => String(r.qty) },
    { label: 'Estimate', html: (r) => `₹${Number(r.estCost || 0).toLocaleString('en-IN')}`, sort: (r) => -r.estCost },
    { label: 'Requested by', html: (r) => esc(uN(r.by)) },
    { label: 'Status', html: (r) => wfChip(r, 'purchases') },
  ],
  statusOf: (r) => r.wf?.status, statuses: ['pending', 'approved', 'rejected'],
  kpis: (rows) => [['Pending', rows.filter((r) => r.wf?.status === 'pending').length], ['Pending value', '₹' + rows.filter((r) => r.wf?.status === 'pending').reduce((a, r) => a + Number(r.estCost || 0), 0).toLocaleString('en-IN')], ['Approved value', '₹' + rows.filter((r) => r.wf?.status === 'approved').reduce((a, r) => a + Number(r.estCost || 0), 0).toLocaleString('en-IN')]],
});

const bookingCfg = (id, noun, resources, desc) => C(id, {
  noun, desc,
  fields: [
    { key: 'resource', label: id === 'labBooking' ? 'Laboratory' : 'Room', type: 'select', options: resources, required: true },
    { key: 'date', label: 'Date', type: 'date', required: true, default: focusDay() },
    { key: 'period', label: 'Period', type: 'select', options: periodOpts, required: true },
    { key: 'sectionId', label: 'Class (optional)', type: 'select', options: optSections },
    { key: 'purpose', label: 'Purpose', required: true, wide: true },
  ],
  prepare: (v) => ({ ...v, period: Number(v.period), by: me()?.id }),
  validate: (v, prev) => {
    const c = V.all(id).find((b) => b.id !== prev?.id && b.resource === v.resource && b.date === v.date && Number(b.period) === Number(v.period) && b.wf?.status !== 'rejected');
    if (c) return `${v.resource} is already ${c.wf?.status === 'pending' ? 'requested' : 'booked'} for period ${v.period} by ${uN(c.by)} (${c.purpose}).`;
    if (weekday(v.date) > 4) return 'Bookings can only be made for school days.';
    return null;
  },
  workflow: true,
  ownSeesAll: true,
  columns: [
    { label: 'When', html: (r) => `<b>${fmtDate(r.date, 'day')}</b><br><small class="muted">Period ${r.period} · ${fmtTime(BELL[r.period - 1]?.start)}</small>`, sort: (r) => r.date + String(r.period).padStart(2, '0') },
    { label: 'Resource', html: (r) => `<b>${esc(r.resource)}</b>` },
    { label: 'For', html: (r) => `${r.sectionId ? esc(secN(r.sectionId)) + '<br>' : ''}<small class="muted">${esc(r.purpose)}</small>` },
    { label: 'Booked by', html: (r) => esc(uN(r.by)) },
    { label: 'Status', html: (r) => wfChip(r, id) },
  ],
  statusOf: (r) => r.wf?.status, statuses: ['pending', 'approved', 'rejected'],
  filters: [['Upcoming', (r) => r.date >= today()], ['Mine', (r) => r.by === me()?.id]], defaultFilter: 'Upcoming',
  views: ['list', 'week'],
  weekResources: resources,
});
bookingCfg('labBooking', 'lab booking', LABS, 'Book science, computer and language labs by period. Double bookings are blocked automatically.');
bookingCfg('roomBooking', 'room booking', BOOKABLE_ROOMS, 'Book the AV room, auditorium, halls and meeting rooms without clashes.');

C('lostFound', {
  noun: 'lost & found item', desc: 'Every found item logged with where it is kept, and a signed hand-over when claimed.',
  fields: [
    { key: 'item', label: 'Item', required: true, wide: true },
    { key: 'foundAt', label: 'Found at', required: true },
    { key: 'foundOn', label: 'Found on', type: 'date', required: true, default: today() },
    { key: 'foundBy', label: 'Found by', required: true },
    { key: 'storedAt', label: 'Kept at', required: true, default: 'Front office shelf 1' },
    { key: 'status', label: 'Status', type: 'select', options: ['Unclaimed', 'Claimed', 'Handed over', 'Disposed'], default: 'Unclaimed' },
  ],
  ownSeesAll: true,
  columns: [
    { label: 'Item', html: (r) => `<b>${esc(r.item)}</b><br><small class="muted">Found at ${esc(r.foundAt)} by ${esc(r.foundBy)}</small>` },
    { label: 'Found', html: (r) => fmtDate(r.foundOn, 'day'), sort: (r) => r.foundOn },
    { label: 'Kept at', html: (r) => esc(r.storedAt) },
    { label: 'Status', html: (r) => `${statusChip(r.status)}${r.claimant ? `<br><small class="muted">${esc(r.claimant)}</small>` : ''}` },
  ],
  statuses: ['Unclaimed', 'Claimed', 'Handed over', 'Disposed'],
  kpis: (rows) => [['Unclaimed', rows.filter((r) => r.status === 'Unclaimed').length], ['Over 14 days', rows.filter((r) => r.status === 'Unclaimed' && r.foundOn < addDays(today(), -14)).length], ['Returned this month', rows.filter((r) => r.status === 'Handed over').length]],
  quick: [{ label: 'Hand over to owner', icon: 'handshake', level: 'edit', when: (r) => ['Unclaimed', 'Claimed'].includes(r.status), run: (r) => formModal({ title: 'Hand over item', size: 'sm', intro: esc(r.item), fields: [{ key: 'claimant', label: 'Received by (name & class)', required: true }, { key: 'proof', label: 'How ownership was confirmed', required: true, placeholder: 'e.g. Described name sticker inside' }], values: { claimant: r.claimant }, submitLabel: 'Record hand-over', onSubmit: (v) => { put('lostFound', { ...r, ...v, status: 'Handed over', handedBy: me().id, handedAt: Date.now() }, `Handed over “${r.item}” to ${v.claimant}`); toast('Hand-over recorded'); } }) },
    { label: 'Mark claimed', icon: 'flag', level: 'own', when: (r) => r.status === 'Unclaimed', run: (r) => formModal({ title: 'Claim item', size: 'sm', fields: [{ key: 'claimant', label: 'Claimed by', required: true }], submitLabel: 'Save', onSubmit: (v) => { put('lostFound', { ...r, claimant: v.claimant, status: 'Claimed' }, `Claim recorded for “${r.item}”`); toast('Claim recorded. The office will hand it over.'); } }) }],
  detail: (r) => (r.handedAt ? `<div class="callout callout-mint">${icon('handshake', 18)}<div>Handed over to <b>${esc(r.claimant)}</b> by ${esc(uN(r.handedBy))} on ${fmtStamp(r.handedAt)}.<br><small>Proof: ${esc(r.proof || '-')}</small></div></div>` : ''),
});

C('maintenance', {
  noun: 'maintenance request', desc: 'Report a fault in seconds. The estate team assigns, fixes and closes it.',
  fields: [
    { key: 'location', label: 'Where', required: true, placeholder: 'e.g. R-203 or Girls\' washroom, Block B' },
    { key: 'category', label: 'Type', type: 'select', options: ['Electrical', 'Plumbing', 'IT', 'Carpentry', 'Civil', 'Housekeeping', 'Security', 'Other'], required: true },
    { key: 'issue', label: 'What is wrong?', type: 'textarea', rows: 3, required: true, wide: true },
    { key: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium', required: true },
    { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Assigned', 'In progress', 'Resolved'], default: 'Open', editLevel: 'edit' },
    { key: 'assignedTo', label: 'Assigned to', type: 'select', options: () => optUsers((u) => u.role === 'admin_staff'), editLevel: 'edit' },
  ],
  prepare: (v, prev) => ({ ...v, reportedBy: prev?.reportedBy || me()?.id, reportedOn: prev?.reportedOn || today(), resolvedOn: v.status === 'Resolved' ? prev?.resolvedOn || today() : null }),
  ownKey: (r, u) => r.reportedBy === u.id,
  columns: [
    { label: 'Issue', html: (r) => `<b>${esc(r.issue)}</b><br><small class="muted">${esc(r.location)} · ${esc(r.category)}</small>` },
    { label: 'Priority', html: (r) => statusChip(r.priority), sort: (r) => ['Urgent', 'High', 'Medium', 'Low'].indexOf(r.priority) },
    { label: 'Reported', html: (r) => `${esc(uN(r.reportedBy))}<br><small class="muted">${fmtDate(r.reportedOn, 'day')}</small>` },
    { label: 'Assigned', html: (r) => esc(r.assignedTo ? uN(r.assignedTo) : 'Unassigned') },
    { label: 'Status', html: (r) => statusChip(r.status) },
  ],
  statuses: ['Open', 'Assigned', 'In progress', 'Resolved'],
  views: ['list', 'board'],
  kpis: (rows) => [['Open', rows.filter((r) => r.status !== 'Resolved').length], ['Urgent', rows.filter((r) => r.status !== 'Resolved' && r.priority === 'Urgent').length], ['Resolved', rows.filter((r) => r.status === 'Resolved').length]],
  quick: [
    { label: 'Assign to me', icon: 'check', level: 'edit', when: (r) => r.status !== 'Resolved' && r.assignedTo !== me()?.id && me()?.role === 'admin_staff', apply: () => ({ assignedTo: me().id, status: 'Assigned' }), msg: 'Assigned to you' },
    { label: 'Start work', icon: 'wrench', level: 'edit', when: (r) => ['Open', 'Assigned'].includes(r.status), apply: () => ({ status: 'In progress' }), msg: 'Marked in progress' },
    { label: 'Mark resolved', icon: 'tick', level: 'edit', when: (r) => r.status !== 'Resolved', apply: () => ({ status: 'Resolved', resolvedOn: today() }), msg: 'Resolved', notifyOwner: true },
  ],
  afterCreate: (r) => { if (['Urgent', 'High'].includes(r.priority)) notify(V.all('users').filter((u) => u.role === 'admin_staff').map((u) => u.id), { title: `${r.priority} maintenance: ${r.location}`, body: r.issue, link: '#/maintenance', kind: 'alert' }); },
});

C('incidents', {
  noun: 'incident report', desc: 'Record incidents with students involved, actions taken and follow-up. Confidential reports are visible only to leadership.',
  fields: [
    { key: 'type', label: 'Type', type: 'select', options: ['Injury', 'Health', 'Behaviour', 'Bullying concern', 'Safety', 'Property damage', 'Safeguarding', 'Other'], required: true },
    { key: 'severity', label: 'Severity', type: 'select', options: ['Low', 'Medium', 'High'], required: true, default: 'Low' },
    { key: 'date', label: 'Date', type: 'date', required: true, default: today() },
    { key: 'time', label: 'Time', type: 'time', default: new Date().toTimeString().slice(0, 5) },
    { key: 'location', label: 'Location', required: true },
    { key: 'students', label: 'Students involved', type: 'multi', options: () => optStudents(), wide: true },
    { key: 'description', label: 'What happened?', type: 'textarea', rows: 3, required: true, wide: true },
    { key: 'actionTaken', label: 'Action taken', type: 'textarea', rows: 2, wide: true },
    { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Under review', 'Follow-up', 'Closed'], default: 'Open' },
    { key: 'confidential', label: 'Confidential', type: 'toggle', text: 'Confidential (leadership only)' },
  ],
  prepare: (v, prev) => ({ ...v, by: prev?.by || me()?.id }),
  visible: (r) => !r.confidential || ['principal', 'vice_principal', 'coordinator'].includes(role()) || r.by === me()?.id,
  columns: [
    { label: 'Date', html: (r) => `<b>${fmtDate(r.date, 'day')}</b><br><small class="muted">${esc(r.time || '')}</small>`, sort: (r) => r.date },
    { label: 'Incident', html: (r) => `${r.confidential ? icon('lock', 13) + ' ' : ''}<b>${esc(r.type)}</b> · ${esc(r.location)}<br><small class="muted clamp1">${esc(r.description)}</small>` },
    { label: 'Students', html: (r) => esc((r.students || []).map((s) => studentName(V, s)).join(', ') || '-') },
    { label: 'Severity', html: (r) => statusChip(r.severity) },
    { label: 'Status', html: (r) => statusChip(r.status) },
  ],
  statuses: ['Open', 'Under review', 'Follow-up', 'Closed'],
  afterCreate: (r) => { if (r.severity === 'High' || r.type === 'Safeguarding' || r.type === 'Bullying concern') notify(V.all('users').filter((u) => ['principal', 'vice_principal'].includes(u.role)).map((u) => u.id), { title: `${r.severity} incident: ${r.type}`, body: `${r.location}: ${r.description.slice(0, 100)}`, link: '#/incidents', kind: 'alert' }); },
});

C('homework', {
  noun: 'homework', desc: 'Set homework and tick off submissions quickly. Student leaders see their class list.',
  fields: [
    { key: 'sectionId', label: 'Class', type: 'select', options: optSections, required: true },
    { key: 'subject', label: 'Subject', type: 'select', options: optSubjects, required: true },
    { key: 'title', label: 'Homework', required: true, wide: true },
    { key: 'details', label: 'Instructions', type: 'textarea', rows: 3, wide: true },
    { key: 'assignedOn', label: 'Set on', type: 'date', required: true, default: today() },
    { key: 'due', label: 'Due on', type: 'date', required: true, default: addDays(today(), 2) },
  ],
  defaults: () => ({ subject: me()?.subjects?.[0], sectionId: me()?.classTeacherOf || undefined }),
  prepare: (v, prev) => ({ ...v, teacherId: prev?.teacherId || me()?.id, submissions: prev?.submissions || {} }),
  validate: (v) => (v.due < v.assignedOn ? 'The due date must be after the date it is set.' : null),
  ownKey: (r, u) => r.teacherId === u.id,
  visible: (r) => role() !== 'student_leader' || r.sectionId === me()?.section,
  columns: [
    { label: 'Due', html: (r) => `<b>${fmtDate(r.due, 'day')}</b>${r.due < today() ? '' : r.due === today() ? ' ' + chip('Today', 'peach') : ''}`, sort: (r) => r.due },
    { label: 'Homework', html: (r) => `<b>${esc(r.title)}</b><br><small class="muted clamp1">${esc(r.details || '')}</small>` },
    { label: 'Class', html: (r) => `${esc(r.sectionId)} · ${subjChip(r.subject)}` },
    { label: 'Done', html: (r) => { const v = Object.values(r.submissions || {}); const n = V.all('students').filter((s) => s.section === r.sectionId).length; return v.length ? `${v.filter((x) => x === 'Done').length}/${n}` : '<span class="muted">Not checked</span>'; } },
  ],
  filters: [['Due soon', (r) => r.due >= today() && r.due <= addDays(today(), 3)], ['Past', (r) => r.due < today()]],
  detail: (r) => {
    const studs = V.all('students').filter((s) => s.section === r.sectionId);
    const editable = isMine(r) || can('homework', 'edit');
    return `<p class="prewrap">${esc(r.details || '')}</p><div class="toolbar"><h4>Submissions</h4><span class="grow"></span>${editable ? btn('Mark all done', 'reg.hwAll', { kind: 'soft', size: 'sm', attrs: `data-mod="homework" data-id="${r.id}"` }) : ''}</div>
    <div class="roster compact">${studs.map((s) => { const v = r.submissions?.[s.id] || ''; return `<div class="roster-row"><span class="roll">${s.roll}</span><span class="nm">${esc(s.name)}</span><span class="seg-group">${['Done', 'Late', 'Missing'].map((o) => `<button type="button" class="seg ${v === o ? 'on seg-' + o.toLowerCase() : ''}" ${editable ? `data-act="reg.hw" data-mod="homework" data-id="${r.id}" data-s="${s.id}" data-v="${o}"` : 'disabled'}>${o}</button>`).join('')}</span></div>`; }).join('')}</div>`;
  },
});

C('tasks', {
  noun: 'task', desc: 'Assign work with deadlines and track it on a board. Assignees get reminders.',
  fields: [
    { key: 'title', label: 'Task', required: true, wide: true },
    { key: 'details', label: 'Details', type: 'textarea', rows: 2, wide: true },
    { key: 'assignees', label: 'Assign to', type: 'multi', options: () => optUsers(), required: true, wide: true },
    { key: 'due', label: 'Due date', type: 'date', required: true, default: addDays(today(), 2) },
    { key: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High'], default: 'Medium' },
    { key: 'status', label: 'Status', type: 'select', options: ['To do', 'In progress', 'Done'], default: 'To do' },
  ],
  defaults: () => ({ assignees: [me()?.id] }),
  prepare: (v, prev) => ({ ...v, by: prev?.by || me()?.id, doneOn: v.status === 'Done' ? prev?.doneOn || today() : null }),
  views: ['board', 'list'],
  columns: [
    { label: 'Task', html: (r) => `<b>${esc(r.title)}</b>${r.details ? `<br><small class="muted clamp1">${esc(r.details)}</small>` : ''}` },
    { label: 'Assigned to', html: (r) => `<span class="stack">${(r.assignees || []).map((id) => avatar(V.get('users', id), 26)).join('')}</span>` },
    { label: 'Due', html: (r) => `${fmtDate(r.due, 'day')}${r.status !== 'Done' && r.due < today() ? ' ' + statusChip('Overdue') : ''}`, sort: (r) => r.due },
    { label: 'Priority', html: (r) => statusChip(r.priority) },
    { label: 'Status', html: (r) => statusChip(r.status) },
  ],
  statuses: ['To do', 'In progress', 'Done'],
  filters: [['Mine', (r) => (r.assignees || []).includes(me()?.id)], ['Overdue', (r) => r.status !== 'Done' && r.due < today()]],
  quick: [{ label: 'Start', icon: 'play', anyoneAssigned: true, when: (r) => r.status === 'To do', apply: () => ({ status: 'In progress' }), msg: 'Started' }, { label: 'Mark done', icon: 'tick', anyoneAssigned: true, when: (r) => r.status !== 'Done', apply: () => ({ status: 'Done', doneOn: today() }), msg: 'Task completed', notifyOwner: true }],
  afterCreate: (r) => { const others = r.assignees.filter((id) => id !== me()?.id); notify(others, { title: `New task: ${r.title}`, body: `Due ${fmtDate(r.due, 'day')} · from ${me()?.name}`, link: '#/tasks', kind: 'task' }); instantEmail('reminders', others, { subject: `New task: ${r.title}`, intro: `${me()?.name} assigned you a task due ${fmtDate(r.due, 'long')}.`, lines: r.details ? [esc(r.details)] : [], link: 'Tasks & Deadlines' }); },
});

// ------------------------------------------------------------------ engine: list view
const stateFor = (id) => vs('reg:' + id, { q: '', status: '', filter: CONFIGS[id].defaultFilter || '', view: CONFIGS[id].views?.[0] || 'list', sort: null });
export function visibleRows(id) {
  const cfg = CONFIGS[id], lv = level(id), u = me();
  let rows = V.all(cfg.coll);
  if (cfg.visible) rows = rows.filter(cfg.visible);
  if (lv === 'own' && !cfg.ownSeesAll) rows = rows.filter((r) => (cfg.ownKey ? cfg.ownKey(r, u) : isMine(r, u)));
  return rows;
}
function filteredRows(id) {
  const cfg = CONFIGS[id], s = stateFor(id);
  let rows = visibleRows(id);
  const f = cfg.filters?.find(([n]) => n === s.filter);
  if (f) rows = rows.filter(f[1]);
  if (s.status) rows = rows.filter((r) => String((cfg.statusOf ? cfg.statusOf(r) : r.status) || '').toLowerCase() === s.status.toLowerCase());
  if (s.q) { const q = s.q.toLowerCase(); rows = rows.filter((r) => strip(cfg.columns.map((c) => c.html(r)).join(' ')).toLowerCase().includes(q)); }
  const sc = cfg.columns.find((c) => c.sort);
  rows = [...rows].sort(cfg.sortDefault || ((a, b) => { const x = sc ? sc.sort(a) : a.updatedAt, y = sc ? sc.sort(b) : b.updatedAt; return (s.filter === 'Past' ? -1 : 1) * (x > y ? 1 : x < y ? -1 : 0) * (sc ? 1 : -1); }));
  return rows;
}
const canCreate = (id) => can(id, 'own');
const canEditRec = (id, r) => can(id, 'edit') || (can(id, 'own') && isMine(r) && !(r.wf && ['approved', 'rejected'].includes(r.wf.status)));

function renderList(id) {
  const cfg = CONFIGS[id], s = stateFor(id), mod = MODULE_MAP[id];
  const all = visibleRows(id);
  const rows = filteredRows(id);
  const statuses = cfg.statuses || [];
  const kpis = cfg.kpis ? cfg.kpis(all) : null;
  const head = `<div class="page-head"><div><h1>${esc(mod.title)}</h1><p>${esc(cfg.desc)}</p></div><div class="head-actions">
    ${(cfg.header || []).filter((h) => can(id, h.level || 'view')).map((h, i) => btn(h.label, 'reg.hdr', { kind: 'secondary', ic: h.icon, attrs: `data-mod="${id}" data-i="${i}"` })).join('')}
    <div class="menu-wrap">${btn('Export', 'reg.exportMenu', { kind: 'secondary', ic: 'download', attrs: `data-mod="${id}" aria-haspopup="true"` })}</div>
    ${canCreate(id) ? btn(`New ${cfg.noun}`, 'reg.new', { kind: 'primary', ic: 'plus', attrs: `data-mod="${id}" data-tour="new-${id}"` }) : ''}
  </div></div>`;
  const kpiHTML = kpis ? `<div class="kpis kpis-sm">${kpis.map(([l, v]) => `<div class="kpi"><span class="kpi-l">${esc(l)}</span><span class="kpi-v">${esc(v)}</span></div>`).join('')}</div>` : '';
  const toolbar = `<div class="toolbar">
    <label class="search-box">${icon('search', 16)}<input id="q-${id}" type="search" placeholder="Search ${esc(mod.title.toLowerCase())}…" value="${esc(s.q)}" data-input="reg.q" data-mod="${id}" aria-label="Search"></label>
    ${(cfg.filters || []).map(([n]) => `<button type="button" class="seg ${s.filter === n ? 'on' : ''}" data-act="reg.filter" data-mod="${id}" data-f="${esc(n)}">${esc(n)}</button>`).join('')}
    ${cfg.filters ? `<button type="button" class="seg ${!s.filter ? 'on' : ''}" data-act="reg.filter" data-mod="${id}" data-f="">All</button>` : ''}
    ${statuses.length ? `<select data-change="reg.status" data-mod="${id}" aria-label="Filter by status"><option value="">Any status</option>${statuses.map((x) => `<option value="${esc(x)}" ${s.status === x ? 'selected' : ''}>${esc(x.replace(/^./, (c) => c.toUpperCase()))}</option>`).join('')}</select>` : ''}
    <span class="grow"></span><span class="muted count">${rows.length} of ${all.length}</span>
    ${cfg.views ? `<span class="seg-group">${cfg.views.map((v) => `<button type="button" class="seg ${s.view === v ? 'on' : ''}" data-act="reg.view" data-mod="${id}" data-v="${v}" aria-label="${v} view">${icon(v === 'board' ? 'columns' : v === 'week' ? 'grid' : 'list', 15)}</button>`).join('')}</span>` : ''}
  </div>`;
  let body;
  if (s.view === 'board') body = boardView(id, rows);
  else if (s.view === 'week') body = weekView(id);
  else body = table({ cols: cfg.columns, rows, rowAttr: (r) => `class="clickable" data-act="reg.open" data-mod="${id}" data-id="${r.id}" tabindex="0"`, emptyHTML: empty(all.length ? 'No matches' : `No ${cfg.noun}s yet`, all.length ? 'Try clearing the search or filters.' : canCreate(id) ? `Create the first ${cfg.noun} with the button above.` : '', canCreate(id) && !all.length ? btn(`New ${cfg.noun}`, 'reg.new', { kind: 'primary', ic: 'plus', attrs: `data-mod="${id}"` }) : '') });
  return head + kpiHTML + toolbar + body;
}
function boardView(id, rows) {
  const cfg = CONFIGS[id];
  return `<div class="board">${cfg.statuses.map((stt) => { const items = rows.filter((r) => r.status === stt); return `<section class="lane" data-lane="${esc(stt)}"><header>${statusChip(stt)} <span class="muted">${items.length}</span></header>${items.map((r) => `<article class="card bcard clickable" data-act="reg.open" data-mod="${id}" data-id="${r.id}" tabindex="0">${strip(cfg.columns[0].html(r)).length > 90 ? `<b>${esc(strip(cfg.columns[0].html(r)).slice(0, 90))}…</b>` : cfg.columns[0].html(r)}<div class="bcard-meta">${cfg.columns.slice(1, 4).map((c) => `<span>${c.html(r)}</span>`).join('')}</div></article>`).join('') || '<p class="lane-empty">Nothing here</p>'}</section>`; }).join('')}</div>`;
}
function weekView(id) {
  const cfg = CONFIGS[id], s = stateFor(id);
  s.res ||= cfg.weekResources[0];
  s.week ||= addDays(today(), -weekday(today()) + (weekday(today()) > 4 ? 7 : 0));
  const days = [0, 1, 2, 3, 4].map((i) => addDays(s.week, i));
  const bks = V.all(id).filter((b) => b.resource === s.res && b.wf?.status !== 'rejected');
  return `<div class="toolbar"><select data-change="reg.res" data-mod="${id}" aria-label="Resource">${cfg.weekResources.map((r) => `<option ${r === s.res ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>
    <button type="button" class="icon-btn" data-act="reg.wk" data-mod="${id}" data-d="-7" aria-label="Previous week">${icon('chevronLeft')}</button><b>Week of ${fmtDate(s.week, 'day')}</b><button type="button" class="icon-btn" data-act="reg.wk" data-mod="${id}" data-d="7" aria-label="Next week">${icon('chevronRight')}</button></div>
  <div class="table-wrap"><table class="tbl grid-tbl"><thead><tr><th>Period</th>${days.map((d) => `<th>${fmtDate(d, 'day')}</th>`).join('')}</tr></thead><tbody>${BELL.map((b) => `<tr><th>P${b.n}<br><small class="muted">${fmtTime(b.start)}</small></th>${days.map((d) => { const x = bks.find((k) => k.date === d && Number(k.period) === b.n); return `<td>${x ? `<button type="button" class="slot slot-${x.wf?.status}" data-act="reg.open" data-mod="${id}" data-id="${x.id}">${esc(x.sectionId || '')} ${esc(x.purpose)}<br><small>${esc(uN(x.by))}</small></button>` : canCreate(id) ? `<button type="button" class="slot slot-free" data-act="reg.quickBook" data-mod="${id}" data-d="${d}" data-p="${b.n}" aria-label="Book ${esc(s.res)} period ${b.n} ${d}">+ Book</button>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ------------------------------------------------------------------ engine: detail drawer
let openDrawer = null;
function detailHTML(id, rec) {
  const cfg = CONFIGS[id];
  const u = me();
  const fieldRows = cfg.fields.filter((f) => f.type !== 'file' && rec[f.key] != null && rec[f.key] !== '' && !(Array.isArray(rec[f.key]) && !rec[f.key].length)).map((f) => {
    let v = rec[f.key];
    if (f.type === 'select' && typeof f.options === 'function') v = (f.options().find((o) => String(o.value) === String(v))?.label) ?? v;
    else if (f.type === 'multi') { const opts = typeof f.options === 'function' ? f.options() : f.options; v = v.map((x) => opts.find((o) => o.value === x)?.label || x).join(', '); }
    else if (f.type === 'date') v = fmtDate(v, 'long');
    else if (f.type === 'toggle') v = v ? 'Yes' : 'No';
    else if (f.type === 'time') v = fmtTime(v);
    return `<span>${esc(f.label)}</span><b class="prewrap">${esc(v)}</b>`;
  }).join('');
  const quick = (cfg.quick || []).filter((q) => (q.when ? q.when(rec) : true) && (q.anyone || (q.anyoneAssigned && (rec.assignees || []).includes(u?.id)) || can(id, q.level || 'edit') || (can(id, 'own') && isMine(rec))));
  const wfDef = WORKFLOWS[cfg.coll];
  const wf = rec.wf && wfDef ? `<h4>Approval</h4><ol class="steps">${wfDef.steps.map((sp, i) => { const t = rec.wf.trail.filter((x) => x.step === i || (x.step == null && i === 0)).slice(-1)[0]; const state = rec.wf.status === 'approved' || i < rec.wf.step ? 'done' : i === rec.wf.step && rec.wf.status === 'pending' ? 'now' : i === rec.wf.step ? rec.wf.status : 'todo'; return `<li class="step step-${state}"><span class="step-dot">${state === 'done' ? icon('tick', 12) : i + 1}</span><div><b>${esc(sp.label)}</b> <small class="muted">${esc(sp.roles.map((r) => ROLES[r].label).join(' / '))}</small>${t ? `<br><small>${esc(uN(t.by))}: ${esc(t.action)}${t.note ? ` · “${esc(t.note)}”` : ''} · ${fmtStamp(t.at)}</small>` : ''}</div></li>`; }).join('')}</ol>
    ${canAct(rec, cfg.coll, u) ? `<div class="decide">${btn('Approve', 'reg.wf', { kind: 'success', ic: 'tick', attrs: `data-mod="${id}" data-id="${rec.id}" data-a="approve"` })}${btn('Return for changes', 'reg.wf', { kind: 'secondary', ic: 'replay', attrs: `data-mod="${id}" data-id="${rec.id}" data-a="return"` })}${btn('Reject', 'reg.wf', { kind: 'danger', ic: 'x', attrs: `data-mod="${id}" data-id="${rec.id}" data-a="reject"` })}</div>` : ''}` : '';
  const hist = V.all('audit').filter((a) => a.recId === rec.id).sort((a, b) => b.at - a.at).slice(0, 12);
  return `${quick.length ? `<div class="quick">${quick.map((q) => btn(q.label, 'reg.quick', { kind: 'soft', ic: q.icon, attrs: `data-mod="${id}" data-id="${rec.id}" data-q="${cfg.quick.indexOf(q)}"` })).join('')}</div>` : ''}
    ${wf}
    ${cfg.detail ? `<div class="detail-extra">${cfg.detail(rec)}</div>` : ''}
    <h4>Details</h4><div class="kv">${fieldRows}</div>
    <h4>History</h4><ol class="timeline">${hist.map((a) => `<li><span class="tl-dot"></span><div><b>${esc(a.summary)}</b><br><small class="muted">${esc(uN(a.userId))} · ${fmtStamp(a.at)}${a.online === false ? ' · recorded offline' : ''}</small></div></li>`).join('') || `<li class="muted">Created ${fmtStamp(rec.createdAt)}${rec.createdBy ? ' by ' + esc(uN(rec.createdBy)) : ''}</li>`}</ol>
    <div class="drawer-foot">${canEditRec(id, rec) ? btn('Edit', 'reg.edit', { kind: 'secondary', ic: 'edit', attrs: `data-mod="${id}" data-id="${rec.id}"` }) : ''}${can(id, 'full') || (can(id, 'own') && isMine(rec) && rec.wf?.status !== 'approved') ? btn('Delete', 'reg.del', { kind: 'ghost', ic: 'trash', attrs: `data-mod="${id}" data-id="${rec.id}"` }) : ''}</div>`;
}
export function openDetail(id, recId) {
  const cfg = CONFIGS[id];
  const rec = V.get(cfg.coll, recId);
  if (!rec) return;
  const title = strip(cfg.columns[0].html(rec)).slice(0, 80);
  const d = drawer({ title: cfg.noun.replace(/^./, (c) => c.toUpperCase()), subtitle: esc(title), body: detailHTML(id, rec) });
  const upd = () => { const r = V.get(cfg.coll, recId); if (!r) { d.close(); live.delete(upd); return; } if (!document.body.contains(d.el)) { live.delete(upd); return; } d.setBody(detailHTML(id, r)); };
  live.add(upd);
  openDrawer = d;
}
export function openForm(id, rec = null, preset = {}) {
  const cfg = CONFIGS[id];
  const editAll = can(id, 'edit');
  const fields = cfg.fields.filter((f) => !f.editLevel || can(id, f.editLevel));
  const values = rec ? { ...rec } : { ...Object.fromEntries(cfg.fields.filter((f) => f.default !== undefined).map((f) => [f.key, typeof f.default === 'function' ? f.default() : f.default])), ...(cfg.defaults?.() || {}), ...preset };
  if (values.period != null) values.period = String(values.period);
  formModal({
    title: rec ? `Edit ${cfg.noun}` : `New ${cfg.noun}`,
    fields, values, submitLabel: rec ? 'Save changes' : cfg.workflow ? 'Submit' : 'Save', size: fields.length > 6 ? 'lg' : 'md',
    intro: cfg.workflow && !rec ? `This will be sent for approval: ${WORKFLOWS[cfg.coll].steps.map((s) => s.label).join(' → ')}.` : '',
    onSubmit: (v) => {
      for (const f of cfg.fields) if (f.editLevel && !can(id, f.editLevel)) v[f.key] = rec ? rec[f.key] : values[f.key];
      if (!editAll && cfg.fields.some((f) => f.key === 'userId')) v.userId = rec?.userId || me().id;
      let data = cfg.prepare ? cfg.prepare(v, rec) : v;
      const err = cfg.validate?.(data, rec);
      if (err) throw new Error(err);
      let saved;
      if (rec) {
        const resubmit = rec.wf?.status === 'returned' && isMine(rec);
        saved = put(cfg.coll, { ...rec, ...data, ...(resubmit ? { wf: { ...rec.wf, status: 'pending', step: 0 } } : {}) }, `Updated ${cfg.noun} “${strip(cfg.columns[0].html({ ...rec, ...data })).slice(0, 60)}”`);
        toast(resubmit ? 'Saved and resubmitted for review' : 'Changes saved', { undo: () => restore(cfg.coll, rec) });
      } else {
        if (cfg.workflow && !data.wf) data = startWorkflow(cfg.coll, data);
        saved = put(cfg.coll, data, `Created ${cfg.noun} “${strip(cfg.columns[0].html(data)).slice(0, 60)}”`);
        cfg.afterCreate?.(saved);
        if (saved.wf?.status === 'pending') notify(approvers(cfg.coll, saved), { title: `${WORKFLOWS[cfg.coll].label} waiting for you`, body: `${strip(cfg.columns[0].html(saved)).slice(0, 80)} · from ${me().name}`, link: '#/approvals', kind: 'approval' });
        toast(saved.wf?.status === 'pending' ? `Submitted. ${WORKFLOWS[cfg.coll].steps[0].label} is next.` : `${cfg.noun.replace(/^./, (c) => c.toUpperCase())} saved`, { undo: () => restore(cfg.coll, null, saved.id) });
      }
      return true;
    },
  });
}
async function exportList(id, kind) {
  const cfg = CONFIGS[id], mod = MODULE_MAP[id];
  const rows = filteredRows(id);
  const head = cfg.columns.map((c) => c.label || ' ');
  const data = rows.map((r) => cfg.columns.map((c) => strip(c.html(r))));
  const stamp = today();
  if (kind === 'csv') { downloadCSV(`${id}-${stamp}`, head, data); toast('CSV downloaded'); return; }
  const pdf = new PDF({ title: mod.title, school: ws().schoolName, subtitle: `${rows.length} record(s) · exported ${fmtDate(stamp, 'long')} by ${me()?.name}`, logo: await pdfLogo(document.documentElement.dataset.logo), landscape: head.length > 5 });
  if (cfg.kpis) pdf.kpis(cfg.kpis(visibleRows(id)).map(([label, value]) => ({ label, value })));
  pdf.table(head, data);
  download(`${id}-${stamp}.pdf`, pdf.output());
  toast('PDF downloaded');
}
function moveStock(r, sign) {
  formModal({
    title: sign > 0 ? 'Stock in' : 'Issue / stock out', size: 'sm', intro: `${esc(r.name)}: ${r.qty} ${esc(r.unit || '')} in stock`,
    fields: [{ key: 'qty', label: 'Quantity', type: 'number', required: true, min: 1 }, { key: 'note', label: sign > 0 ? 'Supplier / bill no.' : 'Issued to', required: true }],
    submitLabel: 'Record',
    onSubmit: (v) => {
      if (sign < 0 && v.qty > r.qty) throw new Error(`Only ${r.qty} available.`);
      const qty = Number(r.qty) + sign * v.qty;
      put('inventory', { ...r, qty, movements: [...(r.movements || []), { at: Date.now(), delta: sign * v.qty, by: me().id, note: v.note }] }, `${sign > 0 ? 'Stock in' : 'Issued'} ${v.qty} × ${r.name} (${v.note})`);
      if (qty <= Number(r.min)) { notify(V.all('users').filter((u) => u.role === 'admin_staff').map((u) => u.id), { title: `Low stock: ${r.name}`, body: `${qty} ${r.unit} left (minimum ${r.min}).`, link: '#/inventory', kind: 'alert' }); toast(`${r.name} is now below its minimum level`, { tone: 'warn' }); }
      else toast('Stock updated');
    },
  });
}
function ics(m) {
  const dt = (d, t) => `${d.replace(/-/g, '')}T${t.replace(':', '')}00`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TEL Education//School OS//EN', 'BEGIN:VEVENT', `UID:${m.id}@schoolos`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART:${dt(m.date, m.start)}`, `DTEND:${dt(m.date, m.end)}`, `SUMMARY:${m.title}`, `LOCATION:${m.location}`, `DESCRIPTION:${(m.agenda || '').replace(/\n/g, '\\n')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
function seriesManager() {
  modal({
    title: 'Exam series', size: 'md',
    body: table({ cols: [{ label: 'Series', html: (s) => `<b>${esc(s.name)}</b>` }, { label: 'Max marks', html: (s) => String(s.max) }, { label: 'Status', html: (s) => statusChip(s.status) }], rows: V.all('examSeries') }),
    actions: [{ label: 'Close' }, { label: 'Add series', kind: 'primary', onClick: () => { formModal({ title: 'New exam series', size: 'sm', fields: [{ key: 'name', label: 'Name', required: true }, { key: 'max', label: 'Maximum marks', type: 'number', required: true, default: 40 }, { key: 'from', label: 'Starts on', type: 'date', required: true }, { key: 'status', label: 'Status', type: 'select', options: ['Scheduled', 'Marks entry open', 'Results published'], default: 'Scheduled' }], onSubmit: (v) => { put('examSeries', v, `Created exam series “${v.name}”`); toast('Exam series added'); } }); } }],
  });
}
function autoInvigilate() {
  const papers = V.all('exams').filter((p) => p.date >= today());
  let made = 0, skipped = 0;
  const load = {};
  V.all('invigilation').forEach((d) => (load[d.invigilatorId] = (load[d.invigilatorId] || 0) + 1));
  const teachers = V.all('users').filter((u) => u.role === 'teacher');
  for (const p of papers) for (const sec of p.sections || []) {
    if (V.all('invigilation').some((d) => d.paperId === p.id && d.sectionId === sec)) continue;
    const subjTeachers = new Set(V.all('timetable').filter((t) => p.sections.includes(t.id)).flatMap((t) => t.grid.flat().filter((s) => s.s === p.subject).map((s) => s.t)));
    const cand = teachers.filter((t) => !subjTeachers.has(t.id) && !V.all('invigilation').some((d) => d.date === p.date && d.invigilatorId === t.id && d.start < p.end && p.start < d.end) && !V.all('leaves').some((l) => l.userId === t.id && l.wf?.status === 'approved' && l.from <= p.date && l.to >= p.date)).sort((a, b) => (load[a.id] || 0) - (load[b.id] || 0));
    if (!cand[0]) { skipped++; continue; }
    load[cand[0].id] = (load[cand[0].id] || 0) + 1;
    put('invigilation', { paperId: p.id, paperTitle: p.title, date: p.date, start: p.start, end: p.end, sectionId: sec, room: V.get('sections', sec)?.room || 'Exam hall', invigilatorId: cand[0].id, status: 'Assigned' }, `Auto-assigned ${uN(cand[0].id)} to ${p.title} (${sec})`);
    notify([cand[0].id], { title: 'Invigilation duty assigned', body: `${p.title} · ${fmtDate(p.date, 'day')} ${fmtTime(p.start)} · ${sec}`, link: '#/invigilation', kind: 'task' });
    made++;
  }
  toast(made ? `${made} duties assigned fairly${skipped ? `, ${skipped} could not be filled` : ''}` : 'Every paper already has an invigilator', { tone: made || !skipped ? 'ok' : 'warn' });
}

// ------------------------------------------------------------------ actions
on('reg', {
  new: (el) => openForm(el.dataset.mod),
  open: (el) => openDetail(el.dataset.mod, el.dataset.id),
  edit: (el) => openForm(el.dataset.mod, V.get(CONFIGS[el.dataset.mod].coll, el.dataset.id)),
  del: async (el) => {
    const cfg = CONFIGS[el.dataset.mod], rec = V.get(cfg.coll, el.dataset.id);
    if (!(await confirm(`Delete this ${cfg.noun}?`, { danger: true, okLabel: 'Delete', detail: '<p class="muted">You can undo straight after. The deletion is recorded in the audit log.</p>' }))) return;
    remove(cfg.coll, rec.id, `Deleted ${cfg.noun} “${strip(cfg.columns[0].html(rec)).slice(0, 60)}”`);
    openDrawer?.close();
    toast(`${cfg.noun.replace(/^./, (c) => c.toUpperCase())} deleted`, { undo: () => restore(cfg.coll, rec) });
  },
  quick: (el) => {
    const cfg = CONFIGS[el.dataset.mod], rec = V.get(cfg.coll, el.dataset.id), q = cfg.quick[Number(el.dataset.q)];
    if (q.run) return q.run(rec);
    const saved = patch(cfg.coll, rec.id, q.apply(rec), `${q.label}: ${strip(cfg.columns[0].html(rec)).slice(0, 60)}`);
    if (q.notifyOwner) notify([rec.createdBy, rec.by, rec.reportedBy].filter((x) => x && x !== me()?.id), { title: `${q.msg}: ${strip(cfg.columns[0].html(saved)).slice(0, 60)}`, body: `by ${me().name}`, link: `#/${el.dataset.mod}`, kind: 'info' });
    toast(q.msg || 'Updated', { undo: () => restore(cfg.coll, rec) });
  },
  wf: (el) => decisionPrompt(CONFIGS[el.dataset.mod].coll, el.dataset.id, el.dataset.a),
  q: (el) => { stateFor(el.dataset.mod).q = el.value; nav.refresh(); },
  filter: (el) => { stateFor(el.dataset.mod).filter = el.dataset.f; nav.refresh(); },
  status: (el) => { stateFor(el.dataset.mod).status = el.value; nav.refresh(); },
  view: (el) => { stateFor(el.dataset.mod).view = el.dataset.v; nav.refresh(); },
  res: (el) => { stateFor(el.dataset.mod).res = el.value; nav.refresh(); },
  wk: (el) => { const s = stateFor(el.dataset.mod); s.week = addDays(s.week, Number(el.dataset.d)); nav.refresh(); },
  quickBook: (el) => openForm(el.dataset.mod, null, { resource: stateFor(el.dataset.mod).res, date: el.dataset.d, period: el.dataset.p }),
  hdr: (el) => CONFIGS[el.dataset.mod].header[Number(el.dataset.i)].run(),
  exportMenu: (el) => {
    const id = el.dataset.mod;
    modal({ title: `Export ${MODULE_MAP[id].title}`, size: 'sm', body: '<p class="muted">Exports the rows currently shown, with your search and filters applied.</p>', actions: [{ label: 'CSV (Excel)', icon: 'download', onClick: () => exportList(id, 'csv') }, { label: 'PDF report', icon: 'file', kind: 'primary', onClick: () => exportList(id, 'pdf') }] });
  },
  check: (el) => { const r = V.get('events', el.dataset.id); const cl = structuredClone(r.checklist || []); cl[Number(el.dataset.i)].done = el.checked; put('events', { ...r, checklist: cl }, `${el.checked ? 'Ticked' : 'Unticked'} “${cl[Number(el.dataset.i)].t}” for ${r.title}`); },
  addCheck: (el) => { const inp = document.getElementById('chk-new'); if (!inp.value.trim()) return; const r = V.get('events', el.dataset.id); put('events', { ...r, checklist: [...(r.checklist || []), { t: inp.value.trim(), done: false }] }, `Added checklist item to ${r.title}`); },
  hw: (el) => { const r = V.get('homework', el.dataset.id); const cur = r.submissions?.[el.dataset.s]; put('homework', { ...r, submissions: { ...(r.submissions || {}), [el.dataset.s]: cur === el.dataset.v ? undefined : el.dataset.v } }, false); },
  hwAll: (el) => { const r = V.get('homework', el.dataset.id); const subs = {}; V.all('students').filter((s) => s.section === r.sectionId).forEach((s) => (subs[s.id] = r.submissions?.[s.id] || 'Done')); put('homework', { ...r, submissions: subs }, `Marked submissions for “${r.title}”`); toast('Everyone not yet marked is now “Done”'); },
});
export { exportList };
