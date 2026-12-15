// Shared, DOM-free domain logic. Imported by the browser app AND by server.js,
// so schedules, permissions and briefings are computed the same way everywhere.

export const ROLES = {
  principal: { label: 'Principal', color: '#7C68C4', blurb: 'Whole-school overview, approvals, consolidated reports and emergency notices.' },
  vice_principal: { label: 'Vice Principal', color: '#4E8BC9', blurb: 'Daily operations: staff presence, substitutions, discipline and leave.' },
  coordinator: { label: 'Academic Coordinator', color: '#3F9C7B', blurb: 'Syllabus pace, lesson plans, exams, invigilation and results.' },
  teacher: { label: 'Teacher', color: '#D27A52', blurb: 'Your day, attendance, homework, exercise books and marks, in a few taps.' },
  admin_staff: { label: 'Administrative Staff', color: '#B8892B', blurb: 'Office, inventory, bookings, maintenance, parents and email.' },
  student_leader: { label: 'Student Leader', color: '#C4607A', blurb: 'Class timetable, notices, events, duties and notebook hand-offs.' },
};
export const ROLE_ORDER = Object.keys(ROLES);
export const STAFF_ROLES = ['principal', 'vice_principal', 'coordinator', 'teacher', 'admin_staff'];

export const SUBJECTS = {
  ENG: { name: 'English', color: '#7C68C4' },
  MAT: { name: 'Mathematics', color: '#4E8BC9' },
  SCI: { name: 'Science', color: '#3F9C7B' },
  SST: { name: 'Social Science', color: '#D27A52' },
  HIN: { name: 'Hindi', color: '#C4607A' },
  SKT: { name: 'Sanskrit', color: '#B8892B' },
  CS: { name: 'Computer Science', color: '#4F8A99' },
  PE: { name: 'Physical Education', color: '#62994A' },
  ART: { name: 'Art', color: '#B45FA0' },
  MUS: { name: 'Music', color: '#8E6F52' },
  LIB: { name: 'Library', color: '#7A7590' },
};
export const subjName = (c) => SUBJECTS[c]?.name || c || 'Free';

export const BELL = [
  { n: 1, start: '08:05', end: '08:45' }, { n: 2, start: '08:45', end: '09:25' }, { n: 3, start: '09:25', end: '10:05' },
  { n: 4, start: '10:25', end: '11:05' }, { n: 5, start: '11:05', end: '11:45' }, { n: 6, start: '11:45', end: '12:25' },
  { n: 7, start: '13:00', end: '13:40' }, { n: 8, start: '13:40', end: '14:20' },
];
export const BREAKS = [
  { after: 3, label: 'Short break', start: '10:05', end: '10:25' },
  { after: 6, label: 'Lunch', start: '12:25', end: '13:00' },
];
export const SCHOOL_DAY = { reportBy: '07:45', assembly: '07:50', dismissal: '14:20', staffOut: '15:00' };
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// ------------------------------------------------------------------ dates
export const pad = (n) => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseISO(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
export function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
export const weekday = (s) => (parseISO(s).getDay() + 6) % 7; // 0 = Monday
export const minutes = (hhmm) => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
export const nowHHMM = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export function fmtDate(s, style = 'short') {
  if (!s) return '';
  const d = parseISO(s);
  const o = style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
    : style === 'day' ? { weekday: 'short', day: 'numeric', month: 'short' }
    : { day: 'numeric', month: 'short', year: 'numeric' };
  return d.toLocaleDateString('en-GB', o);
}
export function fmtTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}
export const isHoliday = (V, s) => V.all('events').some((e) => e.category === 'Holiday' && e.date <= s && (e.endDate || e.date) >= s);
export const isSchoolDay = (V, s) => weekday(s) < 5 && !isHoliday(V, s);
export function schoolDaysBack(V, s, n) {
  const out = [];
  let d = s;
  for (let guard = 0; out.length < n && guard < 120; guard++) { if (isSchoolDay(V, d)) out.unshift(d); d = addDays(d, -1); }
  return out;
}
export function nextSchoolDay(V, s) { let d = addDays(s, 1); for (let i = 0; i < 30 && !isSchoolDay(V, d); i++) d = addDays(d, 1); return d; }

// ------------------------------------------------------------------ data view
export function makeView(colls) {
  const idx = {};
  const index = (c) => (idx[c] ||= new Map((colls[c] || []).map((r) => [r.id, r])));
  return { all: (c) => colls[c] || [], get: (c, id) => index(c).get(id), where: (c, f) => (colls[c] || []).filter(f) };
}
export const userName = (V, id) => V.get('users', id)?.name || (id ? 'Unknown' : '-');
export const firstName = (V, id) => { const u = V.get('users', id); return u ? (u.salutation ? `${u.salutation} ${u.name.split(' ').slice(-1)[0]}` : u.name.split(' ')[0]) : ''; };
export const studentName = (V, id) => V.get('students', id)?.name || 'Unknown student';

// ------------------------------------------------------------------ schedule
export const leaveOn = (V, uid, date) => V.all('leaves').find((l) => l.userId === uid && l.wf?.status === 'approved' && l.from <= date && l.to >= date);
export function isAbsent(V, uid, date) {
  if (leaveOn(V, uid, date)) return true;
  return V.get('checkins', `${date}_${uid}`)?.status === 'Absent';
}
const activeSub = (s) => s.status !== 'Cancelled';
export function roomFor(V, sectionId, date, period, baseRoom) {
  const ch = V.all('roomChanges').find((r) => r.date === date && r.sectionId === sectionId && (Number(r.period) === period || r.period === 'all'));
  return ch ? { room: ch.toRoom, change: ch } : { room: baseRoom, change: null };
}
export function coverFor(V, date, sectionId, period) {
  return V.all('substitutions').find((s) => s.date === date && s.sectionId === sectionId && s.period === period && activeSub(s));
}
export function sectionDay(V, sectionId, date) {
  const w = weekday(date);
  const tt = V.get('timetable', sectionId);
  if (!tt || w > 4) return [];
  return BELL.map((b, i) => {
    const slot = tt.grid[w]?.[i] || {};
    const sub = coverFor(V, date, sectionId, b.n);
    const { room, change } = roomFor(V, sectionId, date, b.n, slot.r);
    return { ...b, sectionId, subject: slot.s, teacherId: sub ? sub.subId : slot.t, originalTeacherId: slot.t, substitution: sub || null, room, change };
  });
}
export function daySchedule(V, uid, date) {
  const w = weekday(date);
  const out = [];
  if (w <= 4) {
    for (const tt of V.all('timetable')) {
      (tt.grid[w] || []).forEach((slot, i) => {
        if (slot.t !== uid) return;
        const b = BELL[i];
        const { room, change } = roomFor(V, tt.id, date, b.n, slot.r);
        const cover = coverFor(V, date, tt.id, b.n);
        out.push({ ...b, sectionId: tt.id, subject: slot.s, room, change, kind: 'class', coveredBy: cover?.subId || null });
      });
    }
    for (const s of V.all('substitutions')) {
      if (s.date !== date || s.subId !== uid || !activeSub(s)) continue;
      const b = BELL.find((x) => x.n === s.period);
      const slot = V.get('timetable', s.sectionId)?.grid[w]?.[s.period - 1] || {};
      const { room, change } = roomFor(V, s.sectionId, date, s.period, slot.r);
      out.push({ ...b, sectionId: s.sectionId, subject: slot.s, room, change, kind: 'cover', forTeacher: s.absentId, subId: s.id });
    }
  }
  for (const d of V.all('invigilation')) {
    if (d.date === date && (d.invigilatorId === uid || d.relieverId === uid)) out.push({ n: 'D', start: d.start, end: d.end, kind: 'duty', room: d.room, title: `Invigilation: ${d.paperTitle || 'Exam'}` });
  }
  for (const m of V.all('meetings')) {
    if (m.date === date && (m.attendees || []).includes(uid)) out.push({ n: 'M', start: m.start, end: m.end, kind: 'meeting', room: m.location, title: m.title, meetingId: m.id });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
export function freeTeachers(V, date, period) {
  const w = weekday(date);
  const busy = new Set();
  for (const tt of V.all('timetable')) { const s = tt.grid[w]?.[period - 1]; if (s?.t) busy.add(s.t); }
  for (const s of V.all('substitutions')) if (s.date === date && s.period === period && activeSub(s)) busy.add(s.subId);
  return V.all('users').filter((u) => ['teacher', 'coordinator', 'vice_principal'].includes(u.role) && !busy.has(u.id) && !isAbsent(V, u.id, date));
}
export function rankSubstitutes(V, date, period, subject, sectionId) {
  const w = weekday(date);
  const weekStart = addDays(date, -w);
  const teachesClass = new Set();
  const tt = V.get('timetable', sectionId);
  if (tt) for (const d of tt.grid) for (const s of d) if (s.t) teachesClass.add(s.t);
  return freeTeachers(V, date, period).map((u) => {
    let load = 0;
    for (const t of V.all('timetable')) for (const s of t.grid[w] || []) if (s.t === u.id) load++;
    const weekSubs = V.all('substitutions').filter((s) => s.subId === u.id && s.date >= weekStart && s.date <= addDays(weekStart, 6) && activeSub(s)).length;
    const todaySubs = V.all('substitutions').filter((s) => s.subId === u.id && s.date === date && activeSub(s)).length;
    const same = (u.subjects || []).includes(subject);
    const knows = teachesClass.has(u.id);
    const score = 100 - (load + todaySubs) * 7 - weekSubs * 9 + (same ? 30 : 0) + (knows ? 14 : 0) - (u.role !== 'teacher' ? 15 : 0);
    const reasons = [];
    if (same) reasons.push(`Teaches ${subjName(subject)}`);
    if (knows) reasons.push('Knows this class');
    reasons.push(`${load + todaySubs} periods today`);
    reasons.push(`${weekSubs} covers this week`);
    return { user: u, score, reasons, load: load + todaySubs, weekSubs };
  }).sort((a, b) => b.score - a.score);
}
export function uncoveredPeriods(V, date) {
  const w = weekday(date);
  if (w > 4) return [];
  const out = [];
  for (const tt of V.all('timetable')) {
    (tt.grid[w] || []).forEach((slot, i) => {
      if (!slot.t || !isAbsent(V, slot.t, date)) return;
      out.push({ date, period: i + 1, sectionId: tt.id, subject: slot.s, absentId: slot.t, cover: coverFor(V, date, tt.id, i + 1) || null });
    });
  }
  return out.sort((a, b) => a.period - b.period || a.sectionId.localeCompare(b.sectionId));
}

// ------------------------------------------------------------------ attendance & academics
export const attendanceRec = (V, sectionId, date) => V.get('attendance', `${sectionId}_${date}`);
export function attendancePct(rec) {
  const v = Object.values(rec?.marks || {});
  if (!v.length) return null;
  return (v.filter((x) => x === 'P' || x === 'L').length / v.length) * 100;
}
export function schoolAttendance(V, date) {
  let tot = 0, pres = 0, taken = 0;
  const sections = V.all('sections');
  for (const s of sections) {
    const r = attendanceRec(V, s.id, date);
    if (!r) continue;
    taken++;
    const v = Object.values(r.marks || {});
    tot += v.length;
    pres += v.filter((x) => x === 'P' || x === 'L').length;
  }
  return { pct: tot ? (pres / tot) * 100 : null, taken, sections: sections.length, present: pres, total: tot };
}
export function syllabusPct(rec) {
  const ch = rec?.chapters || [];
  if (!ch.length) return 0;
  return (ch.reduce((a, c) => a + (c.status === 'Completed' ? 1 : c.status === 'In progress' ? 0.5 : 0), 0) / ch.length) * 100;
}
export function syllabusExpectedPct(V, date) {
  const ws = V.get('settings', 'workspace') || {};
  const start = ws.sessionStart || addDays(date, -150);
  const end = ws.sessionEnd || addDays(date, 150);
  const t = (parseISO(date) - parseISO(start)) / (parseISO(end) - parseISO(start));
  return Math.max(0, Math.min(100, t * 100));
}
export const bookStatusLabel = { pending: 'Not submitted', submitted: 'Submitted', corrected: 'Corrected', returned: 'Returned', missing: 'Missing', exempt: 'Exempt' };

// ------------------------------------------------------------------ modules & permissions
// Levels: none < view < own (create + manage own records) < edit (manage all) < full (edit + delete + approve + configure)
export const LEVELS = ['none', 'view', 'own', 'edit', 'full'];
const P = (p, vp, c, t, a, s) => ({ principal: p, vice_principal: vp, coordinator: c, teacher: t, admin_staff: a, student_leader: s });
export const MODULES = [
  { id: 'dashboard', title: 'Dashboard', group: 'Home', icon: 'home', perm: P('full', 'full', 'full', 'full', 'full', 'full') },
  { id: 'myday', title: 'My Day', group: 'Home', icon: 'sun', perm: P('view', 'view', 'view', 'view', 'view', 'view') },
  { id: 'timetable', title: 'Timetable', group: 'Daily Operations', icon: 'grid', perm: P('full', 'full', 'full', 'view', 'view', 'view') },
  { id: 'roomChanges', title: 'Classroom Changes', group: 'Daily Operations', icon: 'swap', perm: P('full', 'full', 'full', 'view', 'edit', 'view') },
  { id: 'checkins', title: 'Teacher Check-ins', group: 'Daily Operations', icon: 'clock', perm: P('full', 'full', 'view', 'own', 'edit', 'none') },
  { id: 'substitutions', title: 'Substitutions', group: 'Daily Operations', icon: 'userSwap', perm: P('full', 'full', 'edit', 'view', 'view', 'none') },
  { id: 'attendance', title: 'Attendance', group: 'Daily Operations', icon: 'check', perm: P('full', 'full', 'view', 'own', 'view', 'none') },
  { id: 'leaves', title: 'Leave Requests', group: 'Daily Operations', icon: 'plane', perm: P('full', 'full', 'edit', 'own', 'own', 'none') },
  { id: 'homework', title: 'Homework', group: 'Academics', icon: 'book', perm: P('view', 'view', 'edit', 'own', 'none', 'view') },
  { id: 'exbooks', title: 'Exercise Books', group: 'Academics', icon: 'notebook', perm: P('view', 'view', 'edit', 'own', 'none', 'own') },
  { id: 'syllabus', title: 'Syllabus Tracker', group: 'Academics', icon: 'layers', perm: P('view', 'view', 'full', 'own', 'none', 'none') },
  { id: 'lessonPlans', title: 'Lesson Plans', group: 'Academics', icon: 'clipboard', perm: P('view', 'view', 'full', 'own', 'none', 'none') },
  { id: 'exams', title: 'Exam Schedule', group: 'Academics', icon: 'calendarCheck', perm: P('full', 'full', 'full', 'view', 'view', 'view') },
  { id: 'invigilation', title: 'Invigilation', group: 'Academics', icon: 'eye', perm: P('full', 'full', 'full', 'view', 'view', 'none') },
  { id: 'marks', title: 'Marks Entry', group: 'Academics', icon: 'edit', perm: P('view', 'view', 'full', 'own', 'none', 'none') },
  { id: 'analytics', title: 'Performance', group: 'Academics', icon: 'chart', perm: P('view', 'view', 'view', 'view', 'none', 'none') },
  { id: 'messages', title: 'Messages', group: 'Communication', icon: 'chat', perm: P('own', 'own', 'own', 'own', 'own', 'own') },
  { id: 'announcements', title: 'Announcements', group: 'Communication', icon: 'megaphone', perm: P('full', 'full', 'edit', 'view', 'edit', 'view') },
  { id: 'emergency', title: 'Emergency Notices', group: 'Communication', icon: 'alert', perm: P('full', 'full', 'view', 'view', 'view', 'view') },
  { id: 'email', title: 'Email Workspace', group: 'Communication', icon: 'mail', perm: P('full', 'full', 'edit', 'own', 'edit', 'none') },
  { id: 'parentComms', title: 'Parent Communication', group: 'Communication', icon: 'users', perm: P('full', 'full', 'edit', 'own', 'edit', 'none') },
  { id: 'ptm', title: 'PTM Scheduling', group: 'Communication', icon: 'handshake', perm: P('full', 'full', 'full', 'own', 'edit', 'none') },
  { id: 'meetings', title: 'Meetings', group: 'Communication', icon: 'video', perm: P('full', 'full', 'edit', 'own', 'own', 'none') },
  { id: 'directory', title: 'Staff Directory', group: 'Communication', icon: 'idcard', perm: P('full', 'full', 'view', 'view', 'edit', 'view') },
  { id: 'tasks', title: 'Tasks & Deadlines', group: 'Workflows', icon: 'tasks', perm: P('full', 'full', 'edit', 'own', 'own', 'own') },
  { id: 'approvals', title: 'Approvals', group: 'Workflows', icon: 'stamp', perm: P('full', 'full', 'edit', 'none', 'edit', 'none') },
  { id: 'events', title: 'Events', group: 'Workflows', icon: 'sparkle', perm: P('full', 'full', 'edit', 'view', 'edit', 'view') },
  { id: 'calendar', title: 'School Calendar', group: 'Workflows', icon: 'calendar', perm: P('full', 'full', 'edit', 'view', 'edit', 'view') },
  { id: 'documents', title: 'Documents', group: 'Workflows', icon: 'folder', perm: P('full', 'full', 'edit', 'view', 'edit', 'view') },
  { id: 'inventory', title: 'Inventory', group: 'Campus', icon: 'box', perm: P('full', 'full', 'view', 'view', 'full', 'none') },
  { id: 'purchases', title: 'Purchase Requests', group: 'Campus', icon: 'cart', perm: P('full', 'full', 'own', 'own', 'full', 'none') },
  { id: 'labBooking', title: 'Lab Booking', group: 'Campus', icon: 'flask', perm: P('full', 'full', 'full', 'own', 'edit', 'none') },
  { id: 'roomBooking', title: 'Room Booking', group: 'Campus', icon: 'door', perm: P('full', 'full', 'full', 'own', 'edit', 'own') },
  { id: 'lostFound', title: 'Lost & Found', group: 'Campus', icon: 'search', perm: P('full', 'full', 'edit', 'own', 'full', 'own') },
  { id: 'maintenance', title: 'Maintenance', group: 'Campus', icon: 'wrench', perm: P('full', 'full', 'own', 'own', 'full', 'own') },
  { id: 'incidents', title: 'Incident Reports', group: 'Campus', icon: 'shield', perm: P('full', 'full', 'edit', 'own', 'own', 'own') },
  { id: 'fees', title: 'Fees & Payments', group: 'Administration', icon: 'rupee', perm: P('full', 'view', 'none', 'none', 'full', 'none') },
  { id: 'reports', title: 'Reports', group: 'Administration', icon: 'download', perm: P('full', 'full', 'edit', 'own', 'edit', 'none') },
  { id: 'audit', title: 'Audit Log', group: 'Administration', icon: 'history', perm: P('full', 'view', 'none', 'none', 'none', 'none') },
  { id: 'settings', title: 'Settings', group: 'Administration', icon: 'settings', perm: P('full', 'own', 'own', 'own', 'own', 'own') },
];
export const MODULE_MAP = Object.fromEntries(MODULES.map((m) => [m.id, m]));
export function permLevel(overrides, role, mod) {
  return overrides?.[mod]?.[role] || MODULE_MAP[mod]?.perm[role] || 'none';
}
export const can = (overrides, role, mod, need = 'view') => LEVELS.indexOf(permLevel(overrides, role, mod)) >= LEVELS.indexOf(need);

// ------------------------------------------------------------------ approval workflows
export const WORKFLOWS = {
  leaves: { label: 'Leave request', steps: [{ roles: ['coordinator', 'vice_principal', 'principal'], label: 'Recommendation' }, { roles: ['vice_principal', 'principal'], label: 'Final approval' }] },
  lessonPlans: { label: 'Lesson plan', steps: [{ roles: ['coordinator', 'vice_principal', 'principal'], label: 'Academic review' }] },
  events: { label: 'Event proposal', steps: [{ roles: ['vice_principal', 'principal'], label: 'Operations review' }, { roles: ['principal'], label: 'Principal approval' }] },
  purchases: { label: 'Purchase request', steps: [{ roles: ['admin_staff', 'principal'], label: 'Office verification' }, { roles: ['principal'], label: 'Principal sanction' }] },
  labBooking: { label: 'Lab booking', steps: [{ roles: ['coordinator', 'admin_staff', 'vice_principal', 'principal'], label: 'Lab in-charge approval' }] },
  roomBooking: { label: 'Room booking', steps: [{ roles: ['admin_staff', 'coordinator', 'vice_principal', 'principal'], label: 'Office approval' }] },
};
export const wfStep = (rec, coll) => WORKFLOWS[coll]?.steps[rec?.wf?.step ?? 0];
export function canAct(rec, coll, user) {
  if (!rec?.wf || rec.wf.status !== 'pending' || !user) return false;
  if (rec.createdBy === user.id || rec.userId === user.id) return false; // nobody approves their own request
  return !!wfStep(rec, coll)?.roles.includes(user.role);
}
