// Daily operations: My Day, timetable, teacher check-ins and substitutions.
import { V, me, role, can, put, patch, remove, restore, notify, focusDay, today, ws } from '../store.js';
import { register, vs, nav } from '../registry.js';
import { esc, icon, chip, statusChip, subjChip, btn, toast, modal, confirm, table, empty, fmtStamp, on, avatar, downloadCSV, download, formModal, optUsers } from '../ui.js';
import { BELL, BREAKS, SUBJECTS, SCHOOL_DAY, DAYS, subjName, fmtDate, fmtTime, userName, daySchedule, sectionDay, uncoveredPeriods, rankSubstitutes, leaveOn, isAbsent, addDays, weekday, minutes, nowHHMM, isSchoolDay, nextSchoolDay, schoolDaysBack, attendanceRec, STAFF_ROLES } from '../shared/core.js';
import { ROOMS } from '../seed.js';
import { barChart } from '../charts.js';
import { PDF, pdfLogo } from '../pdf.js';
import { instantEmail } from './email.js';

const uN = (id) => userName(V, id);
const secN = (id) => V.get('sections', id)?.name || id;
export const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
export const callName = (u) => (u?.salutation ? `${u.salutation} ${u.name.split(' ').slice(-1)[0]}` : u?.name?.split(' ')[0] || '');

// ------------------------------------------------------------------ check-in
export const myCheckin = (date = today()) => V.get('checkins', `${date}_${me()?.id}`);
export function checkinCard(compact = false) {
  const u = me();
  if (!u || !STAFF_ROLES.includes(u.role)) return '';
  const c = myCheckin();
  const onLeave = leaveOn(V, u.id, today());
  if (!isSchoolDay(V, today())) return `<div class="card checkin done">${icon('sun', 22)}<div><b>No school today</b><br><small class="muted">Check-in opens on ${fmtDate(nextSchoolDay(V, today()), 'day')}.</small></div></div>`;
  if (onLeave) return `<div class="card checkin done">${icon('plane', 22)}<div><b>You are on ${esc(onLeave.type.toLowerCase())} today</b><br><small class="muted">Your periods are being covered.</small></div></div>`;
  if (!c?.inAt) return `<div class="card checkin" data-tour="checkin"><div class="checkin-txt"><b>${compact ? 'Not checked in' : 'You have not checked in yet'}</b><small class="muted">Report by ${fmtTime(SCHOOL_DAY.reportBy)}. One tap records the time.</small></div><button type="button" class="btn btn-primary btn-lg pulse" data-act="ops.checkin" data-tour="checkin-btn">${icon('clock', 18)}<span>Check in now</span></button></div>`;
  return `<div class="card checkin done">${icon('tick', 22, 'ok-text')}<div><b>Checked in at ${fmtTime(c.inAt)}</b> ${statusChip(c.status)}<br><small class="muted">${c.outAt ? `Checked out at ${fmtTime(c.outAt)}` : 'Remember to check out when you leave.'}</small></div>${!c.outAt ? btn('Check out', 'ops.checkout', { kind: 'secondary', size: 'sm', ic: 'logout' }) : ''}</div>`;
}

// ------------------------------------------------------------------ My Day
const myState = vs('myday', { date: null });
function slotState(s, date) {
  if (date !== today()) return '';
  const n = nowHHMM();
  if (n >= s.start && n < s.end) return 'now';
  if (n >= s.end) return 'past';
  return '';
}
export function timelineHTML(items, date, { showClassLinks = true } = {}) {
  if (!items.length) return empty(isSchoolDay(V, date) ? 'Nothing on your timetable' : 'No school on this day', isSchoolDay(V, date) ? 'Free day. Check tasks and approvals.' : 'Enjoy the break.');
  const out = [];
  let lastN = 0;
  for (const s of items) {
    const br = BREAKS.find((b) => typeof s.n === 'number' && b.after < s.n && b.after >= lastN && lastN > 0);
    if (br) out.push(`<li class="tl-break"><span>${fmtTime(br.start)}</span><b>${esc(br.label)}</b></li>`);
    if (typeof s.n === 'number') lastN = s.n;
    const stt = slotState(s, date);
    const cls = s.kind === 'cover' ? 'cover' : s.kind === 'duty' ? 'duty' : s.kind === 'meeting' ? 'meeting' : '';
    const label = s.kind === 'class' || s.kind === 'cover' ? `${esc(secN(s.sectionId))} · ${subjChip(s.subject)}` : `<b>${esc(s.title)}</b>`;
    out.push(`<li class="slot-row ${cls} ${stt} ${s.coveredBy ? 'is-covered' : ''}">
      <div class="slot-time"><b>${s.kind === 'class' || s.kind === 'cover' ? 'P' + s.n : s.kind === 'duty' ? 'Duty' : 'Meet'}</b><span>${fmtTime(s.start)}</span></div>
      <div class="slot-main">${stt === 'now' ? '<span class="now-tag">Now</span>' : ''}<div class="slot-title">${label}</div>
        <div class="slot-meta">${icon('mapPin', 13)} ${s.change ? `<s>${esc(s.change.fromRoom)}</s> → <b class="changed">${esc(s.room)}</b> <small>(${esc(s.change.reason || 'room change')})</small>` : esc(s.room || '-')}
        ${s.kind === 'cover' ? ` · ${chip(`Covering for ${uN(s.forTeacher)}`, 'peach')}` : ''}${s.coveredBy ? ` · ${chip(`Covered by ${uN(s.coveredBy)}`, 'mint')}` : ''}</div></div>
      ${showClassLinks && s.sectionId ? `<div class="slot-acts">${can('attendance', 'own') ? `<button type="button" class="icon-btn" title="Attendance" aria-label="Attendance for ${esc(s.sectionId)}" data-act="ops.goAtt" data-date="${date}" data-s="${esc(s.sectionId)}">${icon('check', 16)}</button>` : ''}${can('exbooks', 'own') ? `<button type="button" class="icon-btn" title="Exercise books" aria-label="Exercise books for ${esc(s.sectionId)}" data-act="ops.goBooks" data-s="${s.sectionId}" data-sub="${s.subject}">${icon('notebook', 16)}</button>` : ''}</div>` : ''}
    </li>`);
  }
  return `<ol class="day-tl">${out.join('')}</ol>`;
}
export function pendingItems(u = me(), date = today()) {
  const items = [];
  if (!u) return items;
  const ct = V.all('sections').find((s) => s.classTeacherId === u.id);
  if (ct && date <= today() && isSchoolDay(V, date) && !attendanceRec(V, ct.id, date)) items.push({ ic: 'check', tone: 'rose', text: `Take attendance for ${ct.name}`, act: `ops.goAtt" data-date="${date}" data-s="${esc(ct.id)}`, tour: 'todo-attendance' });
  for (const r of V.all('exbooks')) {
    if (r.teacherId !== u.id || r.closed) continue;
    const e = Object.values(r.entries || {});
    const toRet = e.filter((x) => ['submitted', 'corrected'].includes(x.st)).length;
    if (toRet) items.push({ ic: 'notebook', tone: r.dueReturn <= date ? 'peach' : 'lav', text: `${toRet} ${subjName(r.subject)} notebooks to return to ${r.sectionId}${r.dueReturn ? ` by ${fmtDate(r.dueReturn, 'day')}` : ''}`, act: `ops.openBook" data-id="${r.id}` });
    const disp = e.filter((x) => x.dispute).length;
    if (disp) items.push({ ic: 'alert', tone: 'rose', text: `${disp} notebook dispute(s) to resolve in ${r.sectionId}`, act: `ops.openBook" data-id="${r.id}` });
  }
  for (const t of V.all('tasks')) if ((t.assignees || []).includes(u.id) && t.status !== 'Done' && t.due <= addDays(date, 2)) items.push({ ic: 'tasks', tone: t.due < date ? 'rose' : 'butter', text: `${t.title} · due ${fmtDate(t.due, 'day')}`, act: 'ops.go" data-to="#/tasks' });
  for (const lp of V.all('lessonPlans')) if (lp.teacherId === u.id && lp.wf?.status === 'returned') items.push({ ic: 'clipboard', tone: 'peach', text: `Revise lesson plan: ${lp.topic}`, act: 'ops.go" data-to="#/lessonPlans' });
  for (const m of V.all('marks')) if (m.teacherId === u.id && m.status === 'Draft') items.push({ ic: 'edit', tone: 'butter', text: `Finish marks: ${m.sectionId} ${subjName(m.subject)} (${V.get('examSeries', m.examId)?.name || ''})`, act: `ops.go" data-to="#/marks/${m.id}` });
  for (const h of V.all('homework')) if (h.teacherId === u.id && h.due === date && !Object.keys(h.submissions || {}).length) items.push({ ic: 'book', tone: 'lav', text: `Check homework “${h.title}” (${h.sectionId})`, act: 'ops.go" data-to="#/homework' });
  return items;
}
export const pendingHTML = (items) => (items.length ? `<ul class="todo">${items.map((i) => `<li><button type="button" class="todo-item tone-${i.tone}" data-act="${i.act}" ${i.tour ? `data-tour="${i.tour}"` : ''}>${icon(i.ic, 17)}<span>${esc(i.text)}</span>${icon('chevronRight', 16)}</button></li>`).join('')}</ul>` : `<div class="all-clear">${icon('sparkle', 20)}<span>All clear. Nothing waiting for you.</span></div>`);

register('myday', {
  render() {
    const u = me();
    const date = (myState.date ||= focusDay());
    const isStudent = role() === 'student_leader';
    const items = isStudent ? sectionDay(V, u.section, date).map((s) => ({ ...s, kind: 'class', title: '', coveredBy: s.substitution ? s.teacherId : null })) : daySchedule(V, u.id, date);
    const meetings = V.all('meetings').filter((m) => m.date === date && (m.attendees || []).includes(u.id));
    const evs = V.all('events').filter((e) => e.date <= date && (e.endDate || e.date) >= date);
    const tasks = V.all('tasks').filter((t) => (t.assignees || []).includes(u.id) && t.status !== 'Done');
    return `<div class="page-head"><div><p class="eyebrow">${esc(greeting())}, ${esc(callName(u))}</p><h1>${esc(fmtDate(date, 'long'))}</h1>${date !== today() ? `<p>${date === focusDay() && !isSchoolDay(V, today()) ? 'No school today, so here is the next school day.' : 'Viewing another day.'}</p>` : `<p>${items.filter((i) => i.kind === 'class' || i.kind === 'cover').length} periods${items.some((i) => i.kind === 'cover') ? `, including ${items.filter((i) => i.kind === 'cover').length} cover` : ''}${items.some((i) => i.change) ? ` · ${items.filter((i) => i.change).length} room change` : ''}.</p>`}</div>
      <div class="head-actions"><button type="button" class="icon-btn" data-act="ops.day" data-d="-1" aria-label="Previous day">${icon('chevronLeft')}</button>${btn('Today', 'ops.day', { kind: 'secondary', attrs: 'data-d="0"' })}<button type="button" class="icon-btn" data-act="ops.day" data-d="1" aria-label="Next day">${icon('chevronRight')}</button><input type="date" value="${date}" data-change="ops.setDay" aria-label="Pick a date"></div></div>
      <div class="grid-2-1">
        <div>${date === today() ? checkinCard() : ''}
          <section class="card" data-tour="timeline"><h3 class="card-title">${isStudent ? `${esc(secN(u.section))} timetable` : 'Your timetable'}</h3>${timelineHTML(items, date, { showClassLinks: !isStudent })}</section></div>
        <div>
          ${!isStudent ? `<section class="card"><h3 class="card-title">Needs your attention</h3>${pendingHTML(pendingItems(u, date))}</section>` : ''}
          <section class="card"><h3 class="card-title">Tasks</h3>${tasks.length ? `<ul class="todo">${tasks.slice(0, 6).map((t) => `<li><button type="button" class="todo-item tone-${t.due < today() ? 'rose' : 'lav'}" data-act="ops.go" data-to="#/tasks">${icon('tasks', 17)}<span>${esc(t.title)}<small class="muted"> · ${fmtDate(t.due, 'day')}</small></span>${icon('chevronRight', 16)}</button></li>`).join('')}</ul>` : '<p class="muted">No open tasks.</p>'}</section>
          ${meetings.length || evs.length ? `<section class="card"><h3 class="card-title">Also today</h3><ul class="plain">${meetings.map((m) => `<li>${icon('video', 15)} <b>${esc(m.title)}</b> · ${fmtTime(m.start)} · ${esc(m.location)}</li>`).join('')}${evs.map((e) => `<li>${icon('sparkle', 15)} <b>${esc(e.title)}</b> · ${esc(e.venue || '')}</li>`).join('')}</ul></section>` : ''}
        </div>
      </div>`;
  },
});

// ------------------------------------------------------------------ Timetable
const ttState = vs('timetable', { by: 'class', key: null });
register('timetable', {
  render() {
    const u = me();
    if (!ttState.key) ttState.key = ttState.by === 'class' ? (u.section || u.classTeacherOf || 'SECTION_FIRST') : u.id;
    if (ttState.key === 'SECTION_FIRST') ttState.key = V.all('sections')[0]?.id;
    const editable = can('timetable', 'full') && ttState.by === 'class';
    const teachers = V.all('users').filter((x) => ['teacher', 'vice_principal', 'coordinator'].includes(x.role)).sort((a, b) => a.name.localeCompare(b.name));
    const opts = ttState.by === 'class' ? V.all('sections').map((s) => [s.id, s.name]) : ttState.by === 'teacher' ? teachers.map((t) => [t.id, t.name]) : ROOMS.map((r) => [r, r]);
    const wToday = weekday(today());
    const cell = (d, p) => {
      if (ttState.by === 'class') return V.get('timetable', ttState.key)?.grid[d][p] || {};
      for (const t of V.all('timetable')) { const s = t.grid[d][p]; if ((ttState.by === 'teacher' && s.t === ttState.key) || (ttState.by === 'room' && s.r === ttState.key)) return { ...s, sec: t.id }; }
      return null;
    };
    const load = ttState.by === 'teacher' ? V.all('timetable').reduce((a, t) => a + t.grid.flat().filter((s) => s.t === ttState.key).length, 0) : null;
    return `<div class="page-head"><div><h1>Timetable</h1><p>The weekly timetable by class, teacher or room.${editable ? ' Click any period to change it; clashes are checked as you go.' : ''}</p></div><div class="head-actions">${btn('PDF', 'ops.ttPdf', { ic: 'download' })}${btn('CSV', 'ops.ttCsv', { ic: 'download' })}</div></div>
    <div class="toolbar"><span class="seg-group">${[['class', 'By class'], ['teacher', 'By teacher'], ['room', 'By room']].map(([k, l]) => `<button type="button" class="seg ${ttState.by === k ? 'on' : ''}" data-act="ops.ttBy" data-by="${k}">${l}</button>`).join('')}</span>
      <select data-change="ops.ttKey" aria-label="Choose">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === ttState.key ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
      ${load != null ? `<span class="muted">${load} periods a week</span>` : ''}</div>
    <div class="table-wrap"><table class="tbl tt"><thead><tr><th>Period</th>${DAYS.slice(0, 5).map((d, i) => `<th class="${i === wToday ? 'today' : ''}">${d}</th>`).join('')}</tr></thead><tbody>
    ${BELL.map((b, p) => `${BREAKS.find((x) => x.after === p) ? `<tr class="brk"><th>${esc(BREAKS.find((x) => x.after === p).label)}</th><td colspan="5">${fmtTime(BREAKS.find((x) => x.after === p).start)} – ${fmtTime(BREAKS.find((x) => x.after === p).end)}</td></tr>` : ''}
      <tr><th>P${b.n}<br><small class="muted">${fmtTime(b.start)}</small></th>${[0, 1, 2, 3, 4].map((d) => { const c = cell(d, p); return `<td class="${d === wToday ? 'today' : ''}">${c && c.s ? `<${editable ? `button type="button" data-act="ops.ttEdit" data-d="${d}" data-p="${p}"` : 'div'} class="tt-cell" style="--sc:${SUBJECTS[c.s]?.color}"><b>${esc(subjName(c.s))}</b><small>${esc(ttState.by === 'class' ? uN(c.t) : secN(c.sec))}</small><small class="muted">${esc(c.r || '')}</small></${editable ? 'button' : 'div'}>` : `<span class="muted">Free</span>`}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div>`;
  },
});

// ------------------------------------------------------------------ Check-ins
const ciState = vs('checkins', { date: null });
register('checkins', {
  render() {
    const date = (ciState.date ||= today());
    const lead = can('checkins', 'edit') || can('checkins', 'view') && role() !== 'teacher';
    const staff = V.all('users').filter((u) => STAFF_ROLES.includes(u.role)).sort((a, b) => a.name.localeCompare(b.name));
    const statusOf = (u) => { const c = V.get('checkins', `${date}_${u.id}`); const l = leaveOn(V, u.id, date); if (l) return { k: 'On leave', c, l }; if (c?.status === 'Absent') return { k: 'Absent', c }; if (c?.inAt) return { k: c.status, c }; return { k: date === today() && nowHHMM() < SCHOOL_DAY.assembly ? 'Not yet' : 'Not checked in', c }; };
    if (!lead) {
      const hist = schoolDaysBack(V, today(), 15).reverse().map((d) => ({ d, c: V.get('checkins', `${d}_${me().id}`), l: leaveOn(V, me().id, d) }));
      const onTime = hist.filter((h) => h.c?.status === 'On time').length, present = hist.filter((h) => h.c?.inAt).length;
      return `<div class="page-head"><div><h1>My check-ins</h1><p>One tap when you arrive. Your record is kept for the session.</p></div></div>${checkinCard()}
      <div class="kpis kpis-sm"><div class="kpi"><span class="kpi-l">Days present (last 15)</span><span class="kpi-v">${present}</span></div><div class="kpi"><span class="kpi-l">On time</span><span class="kpi-v">${present ? Math.round((onTime / present) * 100) : 0}%</span></div></div>
      ${table({ cols: [{ label: 'Date', html: (h) => fmtDate(h.d, 'day') }, { label: 'In', html: (h) => (h.c?.inAt ? fmtTime(h.c.inAt) : '-') }, { label: 'Out', html: (h) => (h.c?.outAt ? fmtTime(h.c.outAt) : '-') }, { label: 'Status', html: (h) => statusChip(h.l ? 'On leave' : h.c?.status || 'Not recorded') }], rows: hist })}`;
    }
    const rows = staff.map((u) => ({ u, ...statusOf(u) }));
    const count = (k) => rows.filter((r) => r.k === k).length;
    return `<div class="page-head"><div><h1>Teacher Check-ins</h1><p>Live staff presence. Anyone not checked in by ${fmtTime(SCHOOL_DAY.reportBy)} is flagged so covers can be arranged early.</p></div><div class="head-actions"><input type="date" value="${date}" data-change="ops.ciDate" aria-label="Date">${btn('CSV', 'ops.ciCsv', { ic: 'download' })}</div></div>
    ${me() && STAFF_ROLES.includes(me().role) && date === today() ? checkinCard(true) : ''}
    <div class="kpis kpis-sm"><div class="kpi"><span class="kpi-l">Checked in</span><span class="kpi-v">${count('On time') + count('Late')}<small>/${staff.length}</small></span></div><div class="kpi"><span class="kpi-l">Late</span><span class="kpi-v">${count('Late')}</span></div><div class="kpi"><span class="kpi-l">On leave</span><span class="kpi-v">${count('On leave')}</span></div><div class="kpi tone-peach"><span class="kpi-l">Not checked in</span><span class="kpi-v">${count('Not checked in') + count('Not yet') + count('Absent')}</span></div></div>
    <div class="people-grid">${rows.sort((a, b) => ['Not checked in', 'Absent', 'Not yet', 'Late', 'On leave', 'On time'].indexOf(a.k) - ['Not checked in', 'Absent', 'Not yet', 'Late', 'On leave', 'On time'].indexOf(b.k)).map((r) => `<div class="card person st-${r.k.replace(/\s+/g, '-').toLowerCase()}">${avatar(r.u, 38)}<div class="person-txt"><b>${esc(r.u.name)}</b><small class="muted">${esc(r.u.title || '')}</small><span>${statusChip(r.k)} ${r.c?.inAt ? `<small>${fmtTime(r.c.inAt)}${r.c.method === 'Front desk' ? ' · desk' : ''}</small>` : ''}</span></div>
      ${can('checkins', 'edit') && !r.l && !r.c?.inAt ? `<div class="person-acts">${btn('Check in', 'ops.ciFor', { kind: 'soft', size: 'sm', attrs: `data-u="${r.u.id}"` })}${r.k !== 'Absent' ? btn('Absent', 'ops.ciAbsent', { kind: 'ghost', size: 'sm', attrs: `data-u="${r.u.id}"` }) : ''}</div>` : ''}</div>`).join('')}</div>`;
  },
});

// ------------------------------------------------------------------ Substitutions
const sbState = vs('substitutions', { date: null });
register('substitutions', {
  render() {
    const date = (sbState.date ||= focusDay());
    const unc = uncoveredPeriods(V, date);
    const open = unc.filter((x) => !x.cover);
    const absentees = [...new Set(unc.map((x) => x.absentId))];
    const editable = can('substitutions', 'edit');
    const mine = V.all('substitutions').filter((s) => s.date === date && s.subId === me()?.id && s.status !== 'Cancelled');
    const ws0 = addDays(date, -weekday(date));
    const fairness = V.all('users').filter((u) => ['teacher', 'coordinator', 'vice_principal'].includes(u.role)).map((u) => ({ label: u.name, value: V.all('substitutions').filter((s) => s.subId === u.id && s.date >= ws0 && s.date <= addDays(ws0, 6) && s.status !== 'Cancelled').length })).filter((x) => x.value).sort((a, b) => b.value - a.value).slice(0, 8);
    return `<div class="page-head"><div><h1>Substitutions</h1><p>Every period of an absent teacher, with ranked suggestions: same subject first, then who knows the class, then whoever has had the fewest covers this week.</p></div>
      <div class="head-actions"><input type="date" value="${date}" data-change="ops.sbDate" aria-label="Date">${btn('Substitution chart (PDF)', 'ops.sbPdf', { ic: 'download' })}${editable && open.length ? btn(`Auto-allocate ${open.length} open`, 'ops.sbAuto', { kind: 'primary', ic: 'wand', attrs: 'data-tour="sb-auto"' }) : ''}</div></div>
    <div class="kpis kpis-sm"><div class="kpi"><span class="kpi-l">Teachers absent</span><span class="kpi-v">${absentees.length}</span></div><div class="kpi"><span class="kpi-l">Periods to cover</span><span class="kpi-v">${unc.length}</span></div><div class="kpi tone-mint"><span class="kpi-l">Covered</span><span class="kpi-v">${unc.length - open.length}</span></div><div class="kpi ${open.length ? 'tone-peach' : ''}"><span class="kpi-l">Still open</span><span class="kpi-v">${open.length}</span></div></div>
    ${mine.length ? `<div class="callout callout-lav">${icon('userSwap', 18)}<div>You are covering <b>${mine.map((s) => `P${s.period} ${s.sectionId}`).join(', ')}</b> on ${fmtDate(date, 'day')}.</div></div>` : ''}
    ${absentees.length ? `<div class="chips-wrap absent-list">${absentees.map((id) => { const l = leaveOn(V, id, date); return `<span class="chip chip-gray">${esc(uN(id))} · ${esc(l ? l.type : 'Absent')}</span>`; }).join('')}</div>` : ''}
    <div class="grid-2-1"><div>${table({
      cols: [
        { label: 'Period', html: (x) => `<b>P${x.period}</b><br><small class="muted">${fmtTime(BELL[x.period - 1].start)}</small>` },
        { label: 'Class', html: (x) => `${esc(secN(x.sectionId))}<br>${subjChip(x.subject)}` },
        { label: 'Absent', html: (x) => esc(uN(x.absentId)) },
        { label: 'Cover', html: (x) => (x.cover ? `<span class="who">${avatar(V.get('users', x.cover.subId), 26)}<b>${esc(uN(x.cover.subId))}</b></span>` : statusChip('Open')) },
        { label: '', cls: 'right', html: (x) => (editable ? (x.cover ? `${btn('Change', 'ops.sbSuggest', { kind: 'ghost', size: 'sm', attrs: `data-p="${x.period}" data-s="${x.sectionId}"` })}${btn('Cancel', 'ops.sbCancel', { kind: 'ghost', size: 'sm', attrs: `data-id="${x.cover.id}"` })}` : btn('Find cover', 'ops.sbSuggest', { kind: 'primary', size: 'sm', attrs: `data-p="${x.period}" data-s="${x.sectionId}"` })) : '') },
      ],
      rows: unc, rowAttr: (x) => (x.cover ? '' : 'class="row-warn"'),
      emptyHTML: empty('No covers needed', `Every teacher is in school on ${fmtDate(date, 'day')}.`),
    })}</div>
    <section class="card"><h3 class="card-title">Covers this week</h3>${fairness.length ? barChart({ items: fairness, suffix: '', title: 'Covers per teacher this week' }) : '<p class="muted">No covers yet this week.</p>'}<p class="help">Spreading covers evenly keeps the load fair.</p></section></div>`;
  },
});
function assignCover(date, period, sectionId, subId, quiet = false) {
  const x = uncoveredPeriods(V, date).find((u) => u.period === period && u.sectionId === sectionId);
  if (!x) return null;
  if (x.cover) put('substitutions', { ...x.cover, status: 'Cancelled' }, `Replaced cover for ${sectionId} P${period}`);
  const rec = put('substitutions', { id: `sb_${date}_${sectionId}_${period}`, date, period, sectionId, subject: x.subject, absentId: x.absentId, subId, status: 'Assigned', by: me()?.id }, `Assigned ${uN(subId)} to cover ${secN(sectionId)} P${period} (${fmtDate(date, 'day')})`);
  notify([subId], { title: `Cover: ${secN(sectionId)}, period ${period}`, body: `${subjName(x.subject)} for ${uN(x.absentId)} on ${fmtDate(date, 'day')}. Room: ${sectionDay(V, sectionId, date)[period - 1]?.room}.`, link: '#/myday', kind: 'cover' });
  instantEmail('substitutions', [subId], { subject: `Cover assigned: ${secN(sectionId)} P${period}`, intro: `Please cover ${subjName(x.subject)} for ${secN(sectionId)} in period ${period} (${fmtTime(BELL[period - 1].start)}) on ${fmtDate(date, 'long')}, in place of ${uN(x.absentId)}.`, link: 'My Day' });
  if (!quiet) toast(`${uN(subId)} assigned and notified`);
  return rec;
}
function suggestModal(date, period, sectionId) {
  const x = uncoveredPeriods(V, date).find((u) => u.period === period && u.sectionId === sectionId);
  const cands = rankSubstitutes(V, date, period, x.subject, sectionId).slice(0, 8);
  modal({
    title: `Cover ${secN(sectionId)} · Period ${period}`, subtitle: `${esc(subjName(x.subject))} for ${esc(uN(x.absentId))} · ${fmtDate(date, 'day')} ${fmtTime(BELL[period - 1].start)}`, size: 'md',
    body: cands.length ? `<ol class="cands">${cands.map((c, i) => `<li><button type="button" class="cand ${i === 0 ? 'best' : ''}" data-u="${c.user.id}">${avatar(c.user, 36)}<span><b>${esc(c.user.name)}</b>${i === 0 ? ' ' + chip('Best match', 'mint') : ''}<small class="muted">${esc(c.reasons.join(' · '))}</small></span>${icon('chevronRight', 16)}</button></li>`).join('')}</ol>` : empty('No one is free', 'Every eligible teacher is teaching in this period. Consider merging classes or a supervised library period.'),
    onMount: (el, close) => el.querySelectorAll('.cand').forEach((b) => (b.onclick = () => { assignCover(date, period, sectionId, b.dataset.u); close(); })),
    actions: [{ label: 'Close' }],
  });
}

// ------------------------------------------------------------------ PDF helpers
async function substitutionPdf(date) {
  const unc = uncoveredPeriods(V, date);
  const pdf = new PDF({ title: `Substitution chart · ${fmtDate(date, 'long')}`, school: ws().schoolName, subtitle: `${unc.length} periods · ${unc.filter((x) => x.cover).length} covered`, logo: await pdfLogo(document.documentElement.dataset.logo) });
  pdf.table(['Period', 'Time', 'Class', 'Subject', 'Absent teacher', 'Substitute', 'Room'], unc.map((x) => [`P${x.period}`, fmtTime(BELL[x.period - 1].start), secN(x.sectionId), subjName(x.subject), uN(x.absentId), x.cover ? uN(x.cover.subId) : 'OPEN', sectionDay(V, x.sectionId, date)[x.period - 1]?.room || '']), { widths: [0.08, 0.1, 0.12, 0.16, 0.2, 0.2, 0.14] });
  pdf.signature(['Vice Principal', 'Principal']);
  download(`substitutions-${date}.pdf`, pdf.output());
}

on('ops', {
  checkin: () => {
    const t = nowHHMM();
    const rec = put('checkins', { id: `${today()}_${me().id}`, userId: me().id, date: today(), inAt: t, status: t > SCHOOL_DAY.reportBy ? 'Late' : 'On time', method: 'App', online: navigator.onLine }, `Checked in at ${fmtTime(t)}`);
    toast(`Checked in at ${fmtTime(t)}${navigator.onLine ? '' : ' (saved offline, will sync)'}`);
    document.dispatchEvent(new CustomEvent('tour:done', { detail: 'checkin' }));
    return rec;
  },
  checkout: () => { patch('checkins', `${today()}_${me().id}`, { outAt: nowHHMM() }, `Checked out at ${fmtTime(nowHHMM())}`); toast('Checked out. Have a good evening.'); },
  day: (el) => { const d = Number(el.dataset.d); myState.date = d === 0 ? today() : addDays(myState.date || today(), d); nav.refresh(); },
  setDay: (el) => { if (el.value) { myState.date = el.value; nav.refresh(); } },
  go: (el) => nav.go(el.dataset.to),
  goAtt: (el) => { const a = vs('attendance'); a.section = el.dataset.s; a.date = el.dataset.date || today(); a.mode = 'class'; nav.go('#/attendance'); document.dispatchEvent(new CustomEvent('tour:done', { detail: 'todo-attendance' })); },
  goBooks: (el) => { const s = vs('exbooks'); s.section = el.dataset.s; s.subject = el.dataset.sub; s.round = null; nav.go('#/exbooks'); },
  openBook: (el) => { const r = V.get('exbooks', el.dataset.id); const s = vs('exbooks'); s.section = r.sectionId; s.subject = r.subject; s.round = r.id; nav.go('#/exbooks'); },
  ttBy: (el) => { ttState.by = el.dataset.by; ttState.key = el.dataset.by === 'class' ? V.all('sections')[0]?.id : el.dataset.by === 'teacher' ? (role() === 'teacher' ? me().id : V.all('users').find((u) => u.role === 'teacher')?.id) : ROOMS[0]; nav.refresh(); },
  ttKey: (el) => { ttState.key = el.value; nav.refresh(); },
  ttEdit: (el) => {
    const d = Number(el.dataset.d), p = Number(el.dataset.p), tt = V.get('timetable', ttState.key), cur = tt.grid[d][p];
    formModal({
      title: `${secN(tt.id)} · ${DAYS[d]} · Period ${p + 1}`, size: 'sm',
      fields: [{ key: 's', label: 'Subject', type: 'select', options: Object.entries(SUBJECTS).map(([k, v]) => ({ value: k, label: v.name })), required: true }, { key: 't', label: 'Teacher', type: 'select', options: () => optUsers((u) => ['teacher', 'coordinator', 'vice_principal'].includes(u.role)) }, { key: 'r', label: 'Room', type: 'select', options: ROOMS, required: true }],
      values: cur,
      onSubmit: (v) => {
        const clash = V.all('timetable').find((t) => t.id !== tt.id && v.t && t.grid[d][p].t === v.t);
        if (clash) throw new Error(`${uN(v.t)} already teaches ${secN(clash.id)} in this period.`);
        const roomClash = V.all('timetable').find((t) => t.id !== tt.id && t.grid[d][p].r === v.r && !['Sports Ground', 'Library'].includes(v.r));
        if (roomClash) throw new Error(`${v.r} is already used by ${secN(roomClash.id)} in this period.`);
        const grid = structuredClone(tt.grid); grid[d][p] = { s: v.s, t: v.t || null, r: v.r };
        put('timetable', { ...tt, grid }, `Timetable ${tt.id} ${DAYS[d]} P${p + 1}: ${subjName(cur.s)} (${uN(cur.t)}) → ${subjName(v.s)} (${uN(v.t)})`);
        if (v.t && v.t !== cur.t) notify([v.t, cur.t], { title: `Timetable change: ${secN(tt.id)}`, body: `${DAYS[d]} period ${p + 1} is now ${subjName(v.s)} with ${uN(v.t)}.`, link: '#/timetable', kind: 'info' });
        toast('Timetable updated', { undo: () => restore('timetable', tt) });
      },
    });
  },
  ttCsv: () => {
    const rows = [];
    for (const t of V.all('timetable')) t.grid.forEach((day, d) => day.forEach((s, p) => rows.push([t.id, DAYS[d], `P${p + 1}`, BELL[p].start, subjName(s.s), uN(s.t), s.r])));
    downloadCSV(`timetable-${today()}`, ['Class', 'Day', 'Period', 'Start', 'Subject', 'Teacher', 'Room'], rows);
  },
  ttPdf: async () => {
    const pdf = new PDF({ title: `Timetable · ${ttState.by === 'class' ? secN(ttState.key) : ttState.by === 'teacher' ? uN(ttState.key) : ttState.key}`, school: ws().schoolName, subtitle: `Session ${ws().session || ''}`, landscape: true, logo: await pdfLogo(document.documentElement.dataset.logo) });
    const rows = BELL.map((b, p) => [`P${b.n} ${b.start}`, ...[0, 1, 2, 3, 4].map((d) => {
      if (ttState.by === 'class') { const c = V.get('timetable', ttState.key)?.grid[d][p]; return c ? `${subjName(c.s)} · ${uN(c.t)} · ${c.r}` : ''; }
      for (const t of V.all('timetable')) { const s = t.grid[d][p]; if ((ttState.by === 'teacher' && s.t === ttState.key) || (ttState.by === 'room' && s.r === ttState.key)) return `${t.id} · ${subjName(s.s)}`; }
      return 'Free';
    })]);
    pdf.table(['Period', ...DAYS.slice(0, 5)], rows, { widths: [0.1, 0.18, 0.18, 0.18, 0.18, 0.18] });
    download(`timetable-${ttState.key}.pdf`, pdf.output());
  },
  ciDate: (el) => { ciState.date = el.value; nav.refresh(); },
  ciFor: (el) => { const t = nowHHMM(); const date = ciState.date || today(); put('checkins', { id: `${date}_${el.dataset.u}`, userId: el.dataset.u, date, inAt: t, status: t > SCHOOL_DAY.reportBy ? 'Late' : 'On time', method: 'Front desk', by: me().id }, `Front desk check-in for ${uN(el.dataset.u)} at ${fmtTime(t)}`); toast(`${uN(el.dataset.u)} checked in`); },
  ciAbsent: async (el) => {
    const date = ciState.date || today();
    if (!(await confirm(`Mark ${uN(el.dataset.u)} absent on ${fmtDate(date, 'day')}?`, { okLabel: 'Mark absent', detail: '<p class="muted">Their periods will appear in Substitutions for cover.</p>' }))) return;
    put('checkins', { id: `${date}_${el.dataset.u}`, userId: el.dataset.u, date, status: 'Absent', by: me().id, note: 'Marked absent by office' }, `Marked ${uN(el.dataset.u)} absent`);
    notify(V.all('users').filter((u) => u.role === 'vice_principal').map((u) => u.id), { title: `${uN(el.dataset.u)} absent today`, body: 'Their periods need cover.', link: '#/substitutions', kind: 'alert' });
    toast('Marked absent. Their periods are now in Substitutions.');
  },
  ciCsv: () => {
    const days = schoolDaysBack(V, ciState.date || today(), 20);
    const staff = V.all('users').filter((u) => STAFF_ROLES.includes(u.role));
    downloadCSV(`staff-checkins-${today()}`, ['Date', 'Staff', 'Role', 'In', 'Out', 'Status'], days.flatMap((d) => staff.map((u) => { const c = V.get('checkins', `${d}_${u.id}`); return [d, u.name, u.title, c?.inAt || '', c?.outAt || '', leaveOn(V, u.id, d) ? 'On leave' : c?.status || 'Not recorded']; })));
  },
  sbDate: (el) => { sbState.date = el.value; nav.refresh(); },
  sbSuggest: (el) => suggestModal(sbState.date || focusDay(), Number(el.dataset.p), el.dataset.s),
  sbCancel: async (el) => { const r = V.get('substitutions', el.dataset.id); if (await confirm(`Remove ${uN(r.subId)} from this cover?`, { okLabel: 'Remove' })) { put('substitutions', { ...r, status: 'Cancelled' }, `Cancelled cover by ${uN(r.subId)} for ${r.sectionId} P${r.period}`); notify([r.subId], { title: 'Cover cancelled', body: `${secN(r.sectionId)} period ${r.period} on ${fmtDate(r.date, 'day')}.`, kind: 'cover' }); toast('Cover removed', { undo: () => restore('substitutions', r) }); } },
  sbAuto: () => {
    const date = sbState.date || focusDay();
    let n = 0, fail = 0;
    for (const x of uncoveredPeriods(V, date).filter((u) => !u.cover)) { const c = rankSubstitutes(V, date, x.period, x.subject, x.sectionId)[0]; if (c) { assignCover(date, x.period, x.sectionId, c.user.id, true); n++; } else fail++; }
    toast(`${n} cover(s) allocated and teachers notified${fail ? `, ${fail} could not be filled` : ''}`, { tone: fail ? 'warn' : 'ok' });
    document.dispatchEvent(new CustomEvent('tour:done', { detail: 'sb-auto' }));
  },
  sbPdf: () => substitutionPdf(sbState.date || focusDay()),
});
