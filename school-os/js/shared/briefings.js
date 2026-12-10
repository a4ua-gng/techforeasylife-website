// Email composition shared by the browser (previews, workspace) and the server (scheduled briefings).
import {
  BELL, fmtDate, fmtTime, subjName, userName, studentName, daySchedule, uncoveredPeriods, schoolAttendance,
  attendanceRec, attendancePct, nextSchoolDay, isSchoolDay, syllabusPct, syllabusExpectedPct, ROLES, addDays, leaveOn,
} from './core.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Merge fields: {{name}}, {{first_name}}, {{date}}, {{school}} ...
export const renderTemplate = (str, vars) => String(str || '').replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k) => (vars[k.toLowerCase()] ?? m));

// A deliberately small "markdown": **bold**, *italic*, [text](url), "- " lists, blank-line paragraphs.
export function textToHtml(text) {
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" style="color:#5B47A8">$1</a>');
  return String(text || '').split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
      return `<ul style="margin:0 0 14px;padding-left:20px">${lines.map((l) => `<li style="margin:4px 0">${inline(l.replace(/^\s*[-•]\s+/, ''))}</li>`).join('')}</ul>`;
    }
    return `<p style="margin:0 0 14px;line-height:1.6">${lines.map(inline).join('<br>')}</p>`;
  }).join('');
}

const C = { ink: '#2A2540', muted: '#6E6888', line: '#E8E3EF', lav: '#F3EFFB', lavDeep: '#5B47A8', mint: '#E6F5EE', mintDeep: '#2F7D61', cream: '#FBF8F1', peach: '#FCEDE4', rose: '#FBE6EA', roseDeep: '#A8424F' };

export function emailShell(settings, { title, preheader = '', body, footerNote = '', appUrl = '' }) {
  const school = esc(settings?.schoolName || 'Your School');
  const logo = appUrl ? `<img src="${esc(appUrl)}/assets/tel-logo-plum.png" alt="TEL Education" width="88" style="display:block;border:0;height:auto">` : `<div style="font:700 13px/1 Georgia,serif;letter-spacing:2px;color:${C.lavDeep}">TEL&nbsp;EDUCATION</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${C.cream};color:${C.ink};font-family:'Segoe UI',Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${C.cream}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#fff;border:1px solid ${C.line};border-radius:18px;overflow:hidden">
<tr><td style="background:${C.lav};padding:22px 28px;border-bottom:1px solid ${C.line}">
<table role="presentation" width="100%"><tr><td>${logo}<div style="margin-top:10px;font:600 12px/1.4 'Segoe UI',Arial,sans-serif;color:${C.muted};letter-spacing:.6px;text-transform:uppercase">${school} · School OS</div></td></tr></table>
<h1 style="margin:10px 0 0;font:600 24px/1.25 Georgia,'Palatino Linotype',serif;color:${C.ink}">${esc(title)}</h1>
</td></tr>
<tr><td style="padding:24px 28px 8px;font-size:15px;line-height:1.6;color:${C.ink}">${body}</td></tr>
<tr><td style="padding:16px 28px 26px;border-top:1px solid ${C.line};font-size:12px;line-height:1.6;color:${C.muted}">
${footerNote ? esc(footerNote) + '<br>' : ''}Sent by School OS by TEL Education for ${school}. Change what you receive in Settings › Notifications.
</td></tr></table></td></tr></table></body></html>`;
}

const h2 = (t) => `<h2 style="margin:22px 0 10px;font:600 16px/1.3 Georgia,'Palatino Linotype',serif;color:${C.ink}">${esc(t)}</h2>`;
const pill = (t, bg, fg) => `<span style="display:inline-block;padding:2px 8px;border-radius:999px;background:${bg};color:${fg};font-size:12px;font-weight:600">${esc(t)}</span>`;
const list = (items) => items.length ? `<ul style="margin:0 0 6px;padding-left:20px">${items.map((i) => `<li style="margin:5px 0">${i}</li>`).join('')}</ul>` : `<p style="margin:0;color:${C.muted}">Nothing pending.</p>`;
function table(head, rows) {
  if (!rows.length) return `<p style="margin:0;color:${C.muted}">Nothing scheduled.</p>`;
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px">
<tr>${head.map((x) => `<th align="left" style="padding:8px 8px;border-bottom:2px solid ${C.line};font-size:12px;color:${C.muted};text-transform:uppercase;letter-spacing:.4px">${esc(x)}</th>`).join('')}</tr>
${rows.map((r) => `<tr>${r.map((c) => `<td style="padding:9px 8px;border-bottom:1px solid ${C.line};vertical-align:top">${c}</td>`).join('')}</tr>`).join('')}</table>`;
}
const callout = (html, tone = 'lav') => `<div style="margin:0 0 16px;padding:12px 14px;border-radius:12px;background:${{ lav: C.lav, mint: C.mint, rose: C.rose, peach: C.peach }[tone]}">${html}</div>`;

function scheduleRows(V, uid, date) {
  return daySchedule(V, uid, date).map((s) => {
    const what = s.kind === 'class' || s.kind === 'cover'
      ? `${esc(V.get('sections', s.sectionId)?.name || s.sectionId)} · ${esc(subjName(s.subject))}${s.kind === 'cover' ? ' ' + pill(`Cover for ${userName(V, s.forTeacher)}`, C.peach, '#9A5432') : ''}${s.coveredBy ? ' ' + pill(`Covered by ${userName(V, s.coveredBy)}`, C.mint, C.mintDeep) : ''}`
      : `${esc(s.title)}`;
    const room = s.change ? `<s style="color:${C.muted}">${esc(s.change.fromRoom)}</s> → <strong>${esc(s.room)}</strong>` : esc(s.room || '-');
    return [`<strong>${s.kind === 'class' || s.kind === 'cover' ? 'P' + s.n : s.kind === 'duty' ? 'Duty' : 'Meet'}</strong>`, `${fmtTime(s.start)}–${fmtTime(s.end)}`, what, room];
  });
}

function pendingFor(V, uid, date) {
  const items = [];
  for (const t of V.all('tasks')) if ((t.assignees || []).includes(uid) && t.status !== 'Done' && t.due && t.due <= addDays(date, 2)) items.push(`Task: <strong>${esc(t.title)}</strong> · due ${fmtDate(t.due, 'day')}${t.due < date ? ' ' + pill('Overdue', C.rose, C.roseDeep) : ''}`);
  for (const r of V.all('exbooks')) {
    if (r.teacherId !== uid || r.closed) continue;
    const ent = Object.values(r.entries || {});
    const toReturn = ent.filter((e) => e.st === 'submitted' || e.st === 'corrected').length;
    if (toReturn && r.dueReturn && r.dueReturn <= addDays(date, 1)) items.push(`Return <strong>${toReturn} ${esc(subjName(r.subject))} notebooks</strong> to ${esc(r.sectionId)} (${esc(r.title)}) by ${fmtDate(r.dueReturn, 'day')}`);
    const missing = ent.filter((e) => e.st === 'missing').length;
    if (missing) items.push(`${missing} notebook(s) marked missing in ${esc(r.sectionId)} · ${esc(r.title)}`);
  }
  for (const h of V.all('homework')) if (h.teacherId === uid && h.due === date) items.push(`Homework due today: <strong>${esc(h.title)}</strong> (${esc(h.sectionId)})`);
  for (const lp of V.all('lessonPlans')) if (lp.teacherId === uid && lp.wf?.status === 'returned') items.push(`Lesson plan needs revision: <strong>${esc(lp.topic)}</strong>`);
  for (const m of V.all('marks')) if (m.teacherId === uid && m.status === 'Draft') items.push(`Marks entry not submitted: ${esc(m.sectionId)} · ${esc(subjName(m.subject))}`);
  return items;
}

function leadershipGlance(V, date) {
  const staff = V.all('users').filter((u) => u.role !== 'student_leader');
  const checked = staff.filter((u) => V.get('checkins', `${date}_${u.id}`)?.inAt).length;
  const onLeave = staff.filter((u) => leaveOn(V, u.id, date));
  const unc = uncoveredPeriods(V, date);
  const pending = ['leaves', 'events', 'purchases', 'lessonPlans', 'labBooking', 'roomBooking'].reduce((n, c) => n + V.all(c).filter((r) => r.wf?.status === 'pending').length, 0);
  const incidents = V.all('incidents').filter((i) => i.status !== 'Closed').length;
  const urgent = V.all('maintenance').filter((m) => m.status !== 'Resolved' && m.priority === 'Urgent').length;
  return { staff, checked, onLeave, unc, pending, incidents, urgent };
}

export function buildBriefing(kind, V, uid, date, opts = {}) {
  const user = V.get('users', uid);
  if (!user) return null;
  const settings = V.get('settings', 'workspace') || {};
  const first = user.salutation ? `${user.salutation} ${user.name.split(' ').slice(-1)[0]}` : user.name.split(' ')[0];
  const nice = fmtDate(date, 'long');
  const isLead = ['principal', 'vice_principal'].includes(user.role);
  const emergencies = V.all('emergencies').filter((e) => e.active);
  const shell = (title, preheader, body, footerNote) => {
    const html = emailShell(settings, { title, preheader, body, footerNote, appUrl: opts.appUrl });
    const text = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<(br|\/p|\/li|\/tr|\/h1|\/h2)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, ' ').replace(/\n\s+/g, '\n').trim();
    return { subject: title, html, text };
  };

  if (kind === 'morning' || kind === 'schedule') {
    let body = `<p style="margin:0 0 14px">Good morning, ${esc(first)}. Here is your ${kind === 'schedule' ? 'schedule' : 'briefing'} for <strong>${esc(nice)}</strong>.</p>`;
    if (!isSchoolDay(V, date)) body += callout('Today is not a school day in the calendar. Enjoy the break.', 'mint');
    for (const e of emergencies) body += callout(`<strong style="color:${C.roseDeep}">${esc(e.level)}: ${esc(e.title)}</strong><br>${esc(e.body)}`, 'rose');
    const rows = scheduleRows(V, uid, date);
    if (rows.length || !['principal', 'admin_staff'].includes(user.role)) body += h2('Your day') + table(['', 'Time', 'Class / activity', 'Room'], rows);
    const changes = daySchedule(V, uid, date).filter((s) => s.change);
    if (changes.length) body += h2('Classroom changes') + list(changes.map((s) => `P${s.n} ${esc(s.sectionId)}: ${esc(s.change.fromRoom)} → <strong>${esc(s.room)}</strong>${s.change.reason ? ` (${esc(s.change.reason)})` : ''}`));
    if (kind === 'morning') {
      if (isLead) {
        const g = leadershipGlance(V, date);
        body += h2('School at a glance') + list([
          `Staff on leave: <strong>${g.onLeave.length}</strong>${g.onLeave.length ? ' (' + g.onLeave.map((u) => esc(u.name)).join(', ') + ')' : ''}`,
          `Periods needing cover: <strong>${g.unc.length}</strong>, still open: <strong>${g.unc.filter((x) => !x.cover).length}</strong>`,
          `Approvals waiting: <strong>${g.pending}</strong> · Open incidents: <strong>${g.incidents}</strong> · Urgent maintenance: <strong>${g.urgent}</strong>`,
        ]);
      }
      body += h2('Needs your attention') + list(pendingFor(V, uid, date));
      const anns = V.all('announcements').filter((a) => a.at >= Date.parse(addDays(date, -3)) || a.pinned).slice(-3).reverse();
      if (anns.length) body += h2('Announcements') + list(anns.map((a) => `<strong>${esc(a.title)}</strong>: ${esc(String(a.body).slice(0, 160))}`));
      const evs = V.all('events').filter((e) => e.date >= date && e.date <= addDays(date, 2) && e.category !== 'Holiday');
      if (evs.length) body += h2('Coming up') + list(evs.map((e) => `${fmtDate(e.date, 'day')}: <strong>${esc(e.title)}</strong> · ${esc(e.venue || '')}`));
    }
    return shell(kind === 'schedule' ? `Your schedule · ${fmtDate(date, 'day')}` : `Morning briefing · ${fmtDate(date, 'day')}`, `${rows.length} items today`, body);
  }

  if (kind === 'eod') {
    const sched = daySchedule(V, uid, date);
    const next = nextSchoolDay(V, date);
    let body = `<p style="margin:0 0 14px">Good evening, ${esc(first)}. Here is how ${esc(nice)} went.</p>`;
    const classTeacher = V.all('sections').find((s) => s.classTeacherId === uid);
    const done = [];
    done.push(`Periods on your timetable: <strong>${sched.filter((s) => s.kind === 'class' && !s.coveredBy).length}</strong>, covers taken: <strong>${sched.filter((s) => s.kind === 'cover').length}</strong>`);
    if (classTeacher) {
      const r = attendanceRec(V, classTeacher.id, date);
      done.push(r ? `Attendance for ${esc(classTeacher.name)}: <strong>${Math.round(attendancePct(r))}%</strong> present` : `Attendance for ${esc(classTeacher.name)} was <strong>not recorded</strong> today ${pill('Action needed', C.rose, C.roseDeep)}`);
    }
    let logged = 0;
    for (const r of V.all('exbooks')) for (const l of r.log || []) if (l.by === uid && String(l.atISO || '').startsWith(date)) logged++;
    if (logged) done.push(`Exercise-book updates recorded: <strong>${logged}</strong>`);
    const finished = V.all('tasks').filter((t) => (t.assignees || []).includes(uid) && t.status === 'Done' && t.doneOn === date).length;
    if (finished) done.push(`Tasks completed: <strong>${finished}</strong>`);
    body += h2('Today') + list(done);
    body += h2('Still open') + list(pendingFor(V, uid, next));
    const tomorrow = scheduleRows(V, uid, next);
    body += h2(`Tomorrow · ${fmtDate(next, 'day')}`) + table(['', 'Time', 'Class / activity', 'Room'], tomorrow.slice(0, 4)) + (tomorrow.length > 4 ? `<p style="margin:6px 0 0;color:${C.muted}">+${tomorrow.length - 4} more in School OS</p>` : '');
    return shell(`End-of-day summary · ${fmtDate(date, 'day')}`, 'Your day in review', body);
  }

  if (kind === 'principal') {
    const g = leadershipGlance(V, date);
    const att = schoolAttendance(V, date);
    let body = `<p style="margin:0 0 14px">Consolidated daily report for <strong>${esc(nice)}</strong>, prepared for ${esc(user.name)} (${esc(ROLES[user.role]?.label || '')}).</p>`;
    for (const e of emergencies) body += callout(`<strong style="color:${C.roseDeep}">Active ${esc(e.level)}: ${esc(e.title)}</strong>`, 'rose');
    body += table(['Measure', 'Today'], [
      ['Staff checked in', `<strong>${g.checked}</strong> of ${g.staff.length}`],
      ['Staff on approved leave', `<strong>${g.onLeave.length}</strong>`],
      ['Student attendance', att.pct == null ? 'Not recorded yet' : `<strong>${att.pct.toFixed(1)}%</strong> (${att.taken}/${att.sections} classes recorded)`],
      ['Substitutions arranged', `<strong>${g.unc.filter((x) => x.cover).length}</strong> of ${g.unc.length} periods`],
      ['Pending approvals', `<strong>${g.pending}</strong>`],
      ['Open incidents', `<strong>${g.incidents}</strong>`],
      ['Urgent maintenance', `<strong>${g.urgent}</strong>`],
    ]);
    const low = V.all('sections').map((s) => ({ s, p: attendancePct(attendanceRec(V, s.id, date)) })).filter((x) => x.p != null && x.p < 85);
    body += h2('Classes below 85% attendance') + list(low.map((x) => `${esc(x.s.name)}: <strong>${x.p.toFixed(0)}%</strong>`));
    const missing = V.all('sections').filter((s) => !attendanceRec(V, s.id, date));
    if (missing.length) body += h2('Attendance not recorded') + `<p style="margin:0">${missing.map((s) => esc(s.name)).join(', ')}</p>`;
    const inc = V.all('incidents').filter((i) => i.date === date);
    body += h2('Incidents reported today') + list(inc.map((i) => `${pill(i.severity, i.severity === 'High' ? C.rose : C.peach, i.severity === 'High' ? C.roseDeep : '#9A5432')} <strong>${esc(i.type)}</strong> at ${esc(i.location)}: ${esc(String(i.description).slice(0, 120))}`));
    const exp = syllabusExpectedPct(V, date);
    const behind = V.all('syllabus').map((r) => ({ r, p: syllabusPct(r) })).filter((x) => x.p < exp - 15).sort((a, b) => a.p - b.p).slice(0, 6);
    body += h2('Syllabus running behind') + list(behind.map((x) => `${esc(x.r.sectionId)} ${esc(subjName(x.r.subject))}: <strong>${x.p.toFixed(0)}%</strong> (expected about ${exp.toFixed(0)}%) · ${esc(userName(V, x.r.teacherId))}`));
    const low2 = V.all('inventory').filter((i) => Number(i.qty) <= Number(i.min));
    if (low2.length) body += h2('Low stock') + list(low2.map((i) => `${esc(i.name)}: ${i.qty} ${esc(i.unit || '')} left (minimum ${i.min})`));
    const next = nextSchoolDay(V, date);
    const evs = V.all('events').filter((e) => e.date === next);
    const ex = V.all('exams').filter((e) => e.date === next);
    body += h2(`Tomorrow · ${fmtDate(next, 'day')}`) + list([...evs.map((e) => `Event: <strong>${esc(e.title)}</strong> (${esc(e.venue || '')})`), ...ex.map((e) => `Exam: ${esc(e.title)} · ${esc((e.sections || []).join(', '))} · ${fmtTime(e.start)}`)]);
    return shell(`Daily principal's report · ${fmtDate(date, 'day')}`, `Attendance ${att.pct == null ? 'pending' : att.pct.toFixed(1) + '%'} · ${g.pending} approvals waiting`, body, 'Confidential: for school leadership.');
  }
  return null;
}

export const BRIEFING_KINDS = {
  morning: { label: 'Morning briefing', defaultTime: '07:00' },
  eod: { label: 'End-of-day summary', defaultTime: '16:30' },
  principal: { label: "Principal's consolidated report", defaultTime: '17:00' },
  schedule: { label: 'Daily schedule only', defaultTime: '07:00' },
};
export { BELL };
