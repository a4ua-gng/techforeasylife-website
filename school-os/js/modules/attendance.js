// Student attendance: tap-to-mark roster, class overview, trends and registers.
import { V, me, role, can, level, put, focusDay, today, ws } from '../store.js';
import { register, vs, nav } from '../registry.js';
import { esc, icon, chip, statusChip, btn, toast, table, empty, on, downloadCSV, download, confirm, fmtStamp } from '../ui.js';
import { fmtDate, userName, attendanceRec, attendancePct, schoolAttendance, schoolDaysBack, isSchoolDay, addDays } from '../shared/core.js';
import { lineChart, progress } from '../charts.js';
import { PDF, pdfLogo } from '../pdf.js';
import { mail, baseVars } from './email.js';
import { emailShell, textToHtml, renderTemplate } from '../shared/briefings.js';

const st = vs('attendance', { section: null, date: null, draft: null, mode: null });
const MARKS = [['P', 'Present', 'mint'], ['A', 'Absent', 'rose'], ['L', 'Late', 'butter'], ['E', 'Excused', 'sky']];
export function mySections() {
  const u = me();
  if (can('attendance', 'edit') || level('attendance') === 'view') return V.all('sections').map((s) => s.id);
  const set = new Set();
  if (u.classTeacherOf) set.add(u.classTeacherOf);
  for (const t of V.all('timetable')) if (t.grid.some((d) => d.some((s) => s.t === u.id))) set.add(t.id);
  return [...set];
}
const canMark = (sec) => can('attendance', 'edit') || (level('attendance') === 'own' && mySections().includes(sec));

function studentPct(sid, sec, days) {
  let tot = 0, p = 0;
  for (const d of days) { const r = attendanceRec(V, sec, d); const m = r?.marks?.[sid]; if (m) { tot++; if (m !== 'A') p++; } }
  return tot ? (p / tot) * 100 : null;
}

function overview(date) {
  const secs = V.all('sections');
  const sa = schoolAttendance(V, date);
  const days = schoolDaysBack(V, date, 15);
  const trend = days.map((d) => schoolAttendance(V, d).pct);
  return `<div class="kpis kpis-sm"><div class="kpi"><span class="kpi-l">School attendance</span><span class="kpi-v">${sa.pct == null ? '-' : sa.pct.toFixed(1) + '%'}</span></div><div class="kpi"><span class="kpi-l">Classes recorded</span><span class="kpi-v">${sa.taken}<small>/${sa.sections}</small></span></div><div class="kpi"><span class="kpi-l">Students present</span><span class="kpi-v">${sa.present}<small>/${sa.total}</small></span></div></div>
  <div class="grid-2-1"><div>${table({
    cols: [
      { label: 'Class', html: (s) => `<b>${esc(s.name)}</b><br><small class="muted">${esc(userName(V, s.classTeacherId))}</small>` },
      { label: 'Status', html: (s) => { const r = attendanceRec(V, s.id, date); return r ? `${chip('Recorded', 'mint')}<br><small class="muted">${fmtStamp(r.takenAt)}</small>` : statusChip(date === today() ? 'Pending' : 'Not recorded'); } },
      { label: 'Present', html: (s) => { const p = attendancePct(attendanceRec(V, s.id, date)); return p == null ? '-' : `<div class="pct-cell"><b>${p.toFixed(0)}%</b>${progress(p, { tone: p < 85 ? 'peach' : 'mint', label: s.name })}</div>`; } },
      { label: 'Absent', html: (s) => { const r = attendanceRec(V, s.id, date); return r ? String(Object.values(r.marks).filter((m) => m === 'A').length) : '-'; } },
      { label: '', cls: 'right', html: (s) => btn(canMark(s.id) ? 'Open' : 'View', 'att.pick', { kind: 'ghost', size: 'sm', attrs: `data-s="${s.id}"` }) },
    ], rows: secs,
  })}</div><section class="card"><h3 class="card-title">Attendance, last 15 school days</h3>${lineChart({ series: [{ name: 'School', values: trend.map((v) => (v == null ? null : +v.toFixed(1))) }], labels: days.map((d) => fmtDate(d, 'day').replace(/^\w+ /, '')), min: 80, max: 100, suffix: '%', decimals: 1, title: 'Daily school attendance' })}</section></div>`;
}

function roster(sec, date) {
  const studs = V.all('students').filter((s) => s.section === sec).sort((a, b) => a.roll - b.roll);
  const rec = attendanceRec(V, sec, date);
  const key = `${sec}_${date}`;
  if (!st.draft || st.draft.key !== key) st.draft = { key, marks: rec ? { ...rec.marks } : Object.fromEntries(studs.map((s) => [s.id, 'P'])), dirty: !rec };
  const m = st.draft.marks;
  const editable = canMark(sec) && date <= today();
  const counts = Object.fromEntries(MARKS.map(([k]) => [k, Object.values(m).filter((v) => v === k).length]));
  const days = schoolDaysBack(V, date, 20);
  return `<div class="att-head card">
    <div><h3>${esc(V.get('sections', sec)?.name)} · ${fmtDate(date, 'long')}</h3><p class="muted">${rec ? `Recorded by ${esc(userName(V, rec.takenBy))} at ${fmtStamp(rec.takenAt)}${rec.editedAt ? ` · edited ${fmtStamp(rec.editedAt)}` : ''}` : 'Not recorded yet. Everyone starts as Present; tap only the exceptions.'}</p></div>
    <div class="att-counts">${MARKS.map(([k, l, t]) => `<span class="chip chip-${t}">${l} <b>${counts[k]}</b></span>`).join('')}</div>
  </div>
  <div class="roster" data-tour="att-roster">${studs.map((s) => { const v = m[s.id]; const pct = studentPct(s.id, sec, days); return `<div class="roster-row ${v === 'A' ? 'is-absent' : ''}">
      <span class="roll">${s.roll}</span><span class="nm">${esc(s.name)}${pct != null && pct < 75 ? ` <span class="chip chip-rose" title="Below 75% in the last 20 days">${pct.toFixed(0)}%</span>` : ''}</span>
      <span class="seg-group att-seg" role="radiogroup" aria-label="${esc(s.name)}">${MARKS.map(([k, l]) => `<button type="button" role="radio" aria-checked="${v === k}" class="seg ${v === k ? 'on seg-' + k : ''}" ${editable ? `data-act="att.mark" data-s="${s.id}" data-v="${k}"` : 'disabled'} title="${l}">${k}</button>`).join('')}</span></div>`; }).join('')}</div>
  ${editable ? `<div class="toolbar sticky-bar" data-tour="att-bar">${btn('Mark all present', 'att.allP', { kind: 'secondary', ic: 'tick' })}<span class="grow"></span>${st.draft.dirty ? '<span class="muted">Unsaved changes</span>' : ''}<button type="button" class="btn btn-primary btn-lg" data-act="att.save" data-tour="att-save">${icon('check', 18)}<span>${rec ? 'Save changes' : 'Save attendance'}</span></button></div>` : ''}
  ${rec && Object.values(rec.marks).includes('A') && can('email', 'own') ? `<div class="callout callout-lav">${icon('mail', 18)}<div><b>${Object.values(rec.marks).filter((x) => x === 'A').length} absent today.</b> Send each family a polite absence note.</div>${btn('Notify parents', 'att.notify', { kind: 'primary', size: 'sm' })}</div>` : ''}`;
}

register('attendance', {
  render() {
    const secs = mySections();
    const lead = can('attendance', 'edit') || level('attendance') === 'view';
    if (!st.date) st.date = focusDay();
    if (!st.section && !lead) st.section = me().classTeacherOf || secs[0];
    if (st.mode == null) st.mode = lead ? 'overview' : 'class';
    if (!secs.length) return `<div class="page-head"><div><h1>Attendance</h1></div></div>${empty('No classes assigned', 'Ask the coordinator to link you to a class.')}`;
    return `<div class="page-head"><div><h1>Attendance</h1><p>${lead ? 'Every class at a glance, with follow-up for low attendance.' : 'Tap only the students who are absent or late, then save. Works offline too.'}</p></div>
      <div class="head-actions">${lead ? `<span class="seg-group"><button type="button" class="seg ${st.mode === 'overview' ? 'on' : ''}" data-act="att.mode" data-m="overview">Overview</button><button type="button" class="seg ${st.mode === 'class' ? 'on' : ''}" data-act="att.mode" data-m="class">Class register</button></span>` : ''}
      ${st.mode === 'class' ? `<select data-change="att.sec" aria-label="Class">${secs.map((id) => `<option value="${id}" ${id === st.section ? 'selected' : ''}>${esc(V.get('sections', id)?.name)}</option>`).join('')}</select>` : ''}
      <input type="date" value="${st.date}" max="${today()}" data-change="att.date" aria-label="Date">
      ${btn('Monthly register', 'att.csv', { ic: 'download' })}${btn('PDF', 'att.pdf', { ic: 'download' })}</div></div>
    ${!isSchoolDay(V, st.date) ? `<div class="callout callout-butter">${icon('info', 18)}<div>${fmtDate(st.date, 'long')} is not a school day in the calendar.</div></div>` : ''}
    ${st.mode === 'overview' ? overview(st.date) : roster(st.section || secs[0], st.date)}`;
  },
});

on('att', {
  mode: (el) => { st.mode = el.dataset.m; if (!st.section) st.section = mySections()[0]; nav.refresh(); },
  pick: (el) => { st.section = el.dataset.s; st.mode = 'class'; nav.refresh(); },
  sec: (el) => { st.section = el.value; nav.refresh(); },
  date: (el) => { st.date = el.value; nav.refresh(); },
  mark: (el) => { st.draft.marks[el.dataset.s] = el.dataset.v; st.draft.dirty = true; nav.refresh(); },
  allP: () => { for (const k of Object.keys(st.draft.marks)) st.draft.marks[k] = 'P'; st.draft.dirty = true; nav.refresh(); },
  save: () => {
    const sec = st.section || mySections()[0], date = st.date;
    const prev = attendanceRec(V, sec, date);
    const absent = Object.values(st.draft.marks).filter((v) => v === 'A').length;
    put('attendance', { ...(prev || {}), id: `${sec}_${date}`, sectionId: sec, date, marks: { ...st.draft.marks }, takenBy: prev?.takenBy || me().id, takenAt: prev?.takenAt || Date.now(), ...(prev ? { editedAt: Date.now(), editedBy: me().id } : {}) }, `${prev ? 'Edited' : 'Recorded'} attendance for ${sec} on ${fmtDate(date, 'day')}: ${absent} absent`);
    st.draft.dirty = false;
    toast(`Attendance saved${navigator.onLine ? '' : ' offline, will sync'} · ${absent} absent`);
    document.dispatchEvent(new CustomEvent('tour:done', { detail: 'att-save' }));
  },
  notify: async () => {
    const sec = st.section, date = st.date, rec = attendanceRec(V, sec, date);
    const absentees = V.all('students').filter((s) => rec.marks[s.id] === 'A');
    if (!(await confirm(`Email an absence note to ${absentees.length} famil${absentees.length === 1 ? 'y' : 'ies'}?`, { okLabel: 'Send notes', detail: `<p class="muted">Mode: <b>${esc(mail.badge().label)}</b>. Demo parent addresses are fictional and are never delivered.</p>` }))) return;
    const tpl = V.get('emailTemplates', 'tpl_absent');
    const msgs = absentees.map((s) => {
      const vars = { ...baseVars(null), student: s.name, class: V.get('sections', sec)?.name, date: fmtDate(date, 'long') };
      const subject = renderTemplate(tpl?.subject || 'Absence today: {{student}}', vars);
      const body = renderTemplate(tpl?.body || 'Dear Parent,\n\n{{student}} was absent today.', vars);
      return { to: [s.guardianEmail], toNames: [s.guardian], subject, html: emailShell(ws(), { title: subject, body: textToHtml(body) }), text: body, category: 'parents' };
    });
    await mail.send(msgs);
    for (const s of absentees) put('parentComms', { studentId: s.id, channel: 'Email', date, subject: 'Absence note', summary: 'Automatic absence email from the attendance register.', status: 'Closed', by: me().id }, false);
    toast(`${msgs.length} absence note(s) queued · see Email › Outbox`);
  },
  csv: () => {
    const sec = st.section || mySections()[0];
    const month = st.date.slice(0, 7);
    const days = schoolDaysBack(V, st.date, 31).filter((d) => d.startsWith(month));
    const studs = V.all('students').filter((s) => s.section === sec).sort((a, b) => a.roll - b.roll);
    downloadCSV(`attendance-${sec}-${month}`, ['Roll', 'Student', ...days, 'Present %'], studs.map((s) => [s.roll, s.name, ...days.map((d) => attendanceRec(V, sec, d)?.marks?.[s.id] || ''), (studentPct(s.id, sec, days) ?? 0).toFixed(1)]));
    toast('Monthly register downloaded');
  },
  pdf: async () => {
    const date = st.date;
    if (st.mode === 'overview') {
      const pdf = new PDF({ title: `Attendance summary · ${fmtDate(date, 'long')}`, school: ws().schoolName, logo: await pdfLogo(document.documentElement.dataset.logo) });
      const sa = schoolAttendance(V, date);
      pdf.kpis([{ label: 'School attendance', value: sa.pct == null ? '-' : sa.pct.toFixed(1) + '%' }, { label: 'Classes recorded', value: `${sa.taken}/${sa.sections}` }, { label: 'Present', value: `${sa.present}/${sa.total}` }]);
      pdf.bars(V.all('sections').map((s) => ({ label: s.name, value: attendancePct(attendanceRec(V, s.id, date)) ?? 0 })));
      pdf.table(['Class', 'Class teacher', 'Present %', 'Absent', 'Recorded by'], V.all('sections').map((s) => { const r = attendanceRec(V, s.id, date); return [s.name, userName(V, s.classTeacherId), r ? attendancePct(r).toFixed(1) + '%' : 'Not recorded', r ? Object.values(r.marks).filter((m) => m === 'A').length : '-', r ? userName(V, r.takenBy) : '-']; }));
      return download(`attendance-summary-${date}.pdf`, pdf.output());
    }
    const sec = st.section, rec = attendanceRec(V, sec, date);
    const pdf = new PDF({ title: `Attendance register · ${V.get('sections', sec)?.name}`, subtitle: fmtDate(date, 'long'), school: ws().schoolName, logo: await pdfLogo(document.documentElement.dataset.logo) });
    const days = schoolDaysBack(V, date, 20);
    pdf.table(['Roll', 'Student', 'Today', '20-day %'], V.all('students').filter((s) => s.section === sec).sort((a, b) => a.roll - b.roll).map((s) => [s.roll, s.name, rec?.marks?.[s.id] || '-', (studentPct(s.id, sec, days) ?? 0).toFixed(1) + '%']), { widths: [0.1, 0.5, 0.15, 0.25] });
    pdf.signature(['Class teacher', 'Coordinator']);
    download(`attendance-${sec}-${date}.pdf`, pdf.output());
  },
});
