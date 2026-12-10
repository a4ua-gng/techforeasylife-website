// Academics: syllabus tracker, marks entry and performance analytics.
import { V, me, role, can, level, put, today, ws } from '../store.js';
import { register, vs, nav } from '../registry.js';
import { esc, icon, chip, statusChip, subjChip, btn, toast, confirm, table, empty, on, download, downloadCSV, fmtStamp } from '../ui.js';
import { subjName, fmtDate, userName, syllabusPct, syllabusExpectedPct, attendanceRec, schoolDaysBack } from '../shared/core.js';
import { progress, barChart, lineChart, columnChart, SERIES } from '../charts.js';
import { PDF, pdfLogo } from '../pdf.js';

const MAIN = ['ENG', 'MAT', 'SCI', 'SST', 'HIN'];
const own = (mod) => level(mod) === 'own';

// ------------------------------------------------------------------ syllabus
const sy = vs('syllabus', { open: null, section: '' });
register('syllabus', {
  render() {
    const exp = syllabusExpectedPct(V, today());
    let recs = V.all('syllabus');
    if (own('syllabus')) recs = recs.filter((r) => r.teacherId === me().id);
    if (sy.section) recs = recs.filter((r) => r.sectionId === sy.section);
    recs = [...recs].sort((a, b) => a.sectionId.localeCompare(b.sectionId, undefined, { numeric: true }) || a.subject.localeCompare(b.subject));
    const behind = recs.filter((r) => syllabusPct(r) < exp - 15);
    const avg = recs.length ? recs.reduce((a, r) => a + syllabusPct(r), 0) / recs.length : 0;
    const open = sy.open ? V.get('syllabus', sy.open) : null;
    const editable = (r) => can('syllabus', 'edit') || r.teacherId === me().id;
    return `<div class="page-head"><div><h1>Syllabus Tracker</h1><p>Chapter-by-chapter progress against where the session calendar says each class should be (about <b>${exp.toFixed(0)}%</b> today).</p></div><div class="head-actions">${!own('syllabus') ? `<select data-change="sy.sec" aria-label="Class"><option value="">All classes</option>${V.all('sections').map((s) => `<option value="${s.id}" ${sy.section === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : ''}${btn('PDF report', 'sy.pdf', { ic: 'download' })}${btn('CSV', 'sy.csv', { ic: 'download' })}</div></div>
    <div class="kpis kpis-sm"><div class="kpi"><span class="kpi-l">Average completion</span><span class="kpi-v">${avg.toFixed(0)}%</span></div><div class="kpi"><span class="kpi-l">Expected by now</span><span class="kpi-v">${exp.toFixed(0)}%</span></div><div class="kpi ${behind.length ? 'tone-peach' : ''}"><span class="kpi-l">Running behind (15+ pts)</span><span class="kpi-v">${behind.length}</span></div></div>
    <div class="grid-2-1"><div>${table({
      cols: [
        { label: 'Class', html: (r) => `<b>${esc(r.sectionId)}</b> ${subjChip(r.subject)}` },
        { label: 'Teacher', html: (r) => esc(userName(V, r.teacherId)) },
        { label: 'Progress', html: (r) => { const p = syllabusPct(r); return `<div class="pct-cell"><b>${p.toFixed(0)}%</b>${progress(p, { tone: p < exp - 15 ? 'peach' : p >= exp ? 'mint' : 'lav', label: `${r.sectionId} ${subjName(r.subject)}` })}</div>`; } },
        { label: 'Chapters', html: (r) => `${r.chapters.filter((c) => c.status === 'Completed').length}/${r.chapters.length}` },
        { label: 'Pace', html: (r) => { const d = syllabusPct(r) - exp; return d < -15 ? statusChip('Behind') : d < 0 ? chip('Slightly behind', 'butter') : chip('On track', 'mint'); } },
      ], rows: recs, rowAttr: (r) => `class="clickable ${sy.open === r.id ? 'row-on' : ''}" data-act="sy.open" data-id="${r.id}" tabindex="0"`,
      emptyHTML: empty('No syllabus records', 'Syllabus plans appear here for the classes you teach.'),
    })}</div>
    <section class="card">${open ? `<h3 class="card-title">${esc(open.sectionId)} · ${esc(subjName(open.subject))}</h3><p class="muted">${esc(userName(V, open.teacherId))} · ${syllabusPct(open).toFixed(0)}% complete</p>
      <ol class="chapters">${open.chapters.map((c, i) => `<li class="ch ch-${c.status.replace(/\s/g, '-').toLowerCase()}"><span class="ch-n">${c.n}</span><span class="ch-t">${esc(c.title)}${c.doneOn ? `<small class="muted"> · ${fmtDate(c.doneOn, 'day')}</small>` : ''}</span>${editable(open) ? `<select data-change="sy.set" data-id="${open.id}" data-i="${i}" aria-label="Status of ${esc(c.title)}">${['Not started', 'In progress', 'Completed'].map((s) => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` : statusChip(c.status)}</li>`).join('')}</ol>
      ${editable(open) ? `<div class="inline-form"><input id="sy-new" placeholder="Add a chapter or unit" aria-label="New chapter"><button type="button" class="btn btn-soft sm" data-act="sy.add" data-id="${open.id}">Add</button></div>` : ''}` : `<h3 class="card-title">Furthest behind</h3>${barChart({ items: [...recs].sort((a, b) => syllabusPct(a) - syllabusPct(b)).slice(0, 8).map((r) => ({ label: `${r.sectionId} ${subjName(r.subject)}`, value: syllabusPct(r), note: userName(V, r.teacherId) })), max: 100, suffix: '%', target: exp, targetLabel: `Expected by today (${exp.toFixed(0)}%)`, title: 'Syllabus completion, lowest first' })}<p class="help">Select a row to update chapters.</p>`}</section></div>`;
  },
});
on('sy', {
  sec: (el) => { sy.section = el.value; sy.open = null; nav.refresh(); },
  open: (el) => { sy.open = el.dataset.id; nav.refresh(); },
  set: (el) => { const r = V.get('syllabus', el.dataset.id); const ch = structuredClone(r.chapters); const c = ch[Number(el.dataset.i)]; c.status = el.value; c.doneOn = el.value === 'Completed' ? today() : null; put('syllabus', { ...r, chapters: ch }, `${r.sectionId} ${subjName(r.subject)}: “${c.title}” → ${el.value}`); toast(`Saved · ${syllabusPct({ chapters: ch }).toFixed(0)}% complete`); },
  add: (el) => { const inp = document.getElementById('sy-new'); if (!inp.value.trim()) return; const r = V.get('syllabus', el.dataset.id); put('syllabus', { ...r, chapters: [...r.chapters, { n: r.chapters.length + 1, title: inp.value.trim(), status: 'Not started' }] }, `Added chapter to ${r.sectionId} ${subjName(r.subject)}`); },
  csv: () => downloadCSV(`syllabus-${today()}`, ['Class', 'Subject', 'Teacher', 'Completed %', 'Chapters done', 'Total chapters'], V.all('syllabus').map((r) => [r.sectionId, subjName(r.subject), userName(V, r.teacherId), syllabusPct(r).toFixed(1), r.chapters.filter((c) => c.status === 'Completed').length, r.chapters.length])),
  pdf: async () => {
    const exp = syllabusExpectedPct(V, today());
    const pdf = new PDF({ title: 'Syllabus completion report', subtitle: `${fmtDate(today(), 'long')} · expected progress about ${exp.toFixed(0)}%`, school: ws().schoolName, logo: await pdfLogo(document.documentElement.dataset.logo) });
    for (const s of V.all('sections')) { pdf.heading(s.name); pdf.bars(V.all('syllabus').filter((r) => r.sectionId === s.id).map((r) => ({ label: subjName(r.subject), value: syllabusPct(r), color: syllabusPct(r) < exp - 15 ? '#E0885F' : '#8B76CF' }))); }
    download(`syllabus-report-${today()}.pdf`, pdf.output());
  },
});

// ------------------------------------------------------------------ marks entry
const mk = vs('marks', { exam: null, sheet: null, draft: null });
function mySheets() {
  let rows = V.all('marks');
  if (own('marks')) rows = rows.filter((m) => m.teacherId === me().id);
  return rows;
}
register('marks', {
  render(params) {
    if (params?.[0] && V.get('marks', params[0])) { mk.sheet = params[0]; mk.exam = V.get('marks', params[0]).examId; }
    const series = V.all('examSeries').filter((s) => s.status !== 'Scheduled');
    if (!mk.exam || !series.some((s) => s.id === mk.exam)) mk.exam = series.find((s) => s.status === 'Marks entry open')?.id || series[0]?.id;
    const sheets = mySheets().filter((m) => m.examId === mk.exam).sort((a, b) => a.sectionId.localeCompare(b.sectionId, undefined, { numeric: true }) || a.subject.localeCompare(b.subject));
    const sheet = mk.sheet && V.get('marks', mk.sheet)?.examId === mk.exam ? V.get('marks', mk.sheet) : null;
    return `<div class="page-head"><div><h1>Marks Entry</h1><p>Type marks straight into the grid. Invalid values are caught as you type; drafts are saved on this device even offline.</p></div><div class="head-actions"><select data-change="mk.exam" aria-label="Exam">${series.map((s) => `<option value="${s.id}" ${s.id === mk.exam ? 'selected' : ''}>${esc(s.name)} (${esc(s.status)})</option>`).join('')}</select></div></div>
    ${sheet ? sheetView(sheet) : table({
      cols: [
        { label: 'Class', html: (m) => `<b>${esc(m.sectionId)}</b> ${subjChip(m.subject)}` },
        { label: 'Teacher', html: (m) => esc(userName(V, m.teacherId)) },
        { label: 'Entered', html: (m) => { const n = V.all('students').filter((s) => s.section === m.sectionId).length; const e = Object.keys(m.marks || {}).length; return `<div class="pct-cell"><b>${e}/${n}</b>${progress((e / n) * 100, { tone: e === n ? 'mint' : 'butter', label: 'Entered' })}</div>`; } },
        { label: 'Average', html: (m) => { const v = Object.values(m.marks || {}).filter((x) => typeof x === 'number'); return v.length ? `${((v.reduce((a, b) => a + b, 0) / v.length / m.max) * 100).toFixed(0)}%` : '-'; } },
        { label: 'Status', html: (m) => statusChip(m.status) },
      ], rows: sheets, rowAttr: (m) => `class="clickable" data-act="mk.open" data-id="${m.id}" tabindex="0"`,
      emptyHTML: empty('No mark sheets', 'Mark sheets appear for your classes once an exam is held.'),
    })}`;
  },
});
function sheetView(m) {
  const studs = V.all('students').filter((s) => s.section === m.sectionId).sort((a, b) => a.roll - b.roll);
  if (!mk.draft || mk.draft.id !== m.id) mk.draft = { id: m.id, marks: { ...(m.marks || {}) } };
  const d = mk.draft.marks;
  const editable = m.status !== 'Locked' && (can('marks', 'edit') || m.teacherId === me().id);
  const nums = Object.values(d).filter((x) => typeof x === 'number');
  const avg = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
  return `<div class="toolbar"><button type="button" class="btn btn-ghost" data-act="mk.back">${icon('chevronLeft', 16)}<span>All sheets</span></button><h3>${esc(m.sectionId)} · ${esc(subjName(m.subject))} · ${esc(V.get('examSeries', m.examId)?.name)}</h3>${statusChip(m.status)}<span class="grow"></span><span class="muted">Out of <b>${m.max}</b> · average ${nums.length ? ((avg / m.max) * 100).toFixed(1) + '%' : '-'} · entered ${Object.keys(d).length}/${studs.length}</span></div>
  <div class="table-wrap"><table class="tbl marks-grid"><thead><tr><th>Roll</th><th>Student</th><th>Marks</th><th>%</th></tr></thead><tbody>${studs.map((s, i) => { const v = d[s.id]; const pct = typeof v === 'number' ? (v / m.max) * 100 : null; return `<tr><td>${s.roll}</td><td>${esc(s.name)}</td><td><input class="mark-in ${pct != null && pct < 33 ? 'low' : ''}" id="mk-${i}" inputmode="decimal" value="${v ?? ''}" data-input="mk.val" data-s="${s.id}" data-i="${i}" ${editable ? '' : 'disabled'} aria-label="Marks for ${esc(s.name)}" placeholder="–"></td><td>${pct == null ? (v === 'AB' ? chip('Absent', 'gray') : '') : `<b class="${pct < 33 ? 'err-text' : ''}">${pct.toFixed(0)}%</b>`}</td></tr>`; }).join('')}</tbody></table></div>
  <p class="help">Type a number up to ${m.max}, or AB for absent. Press Enter to move down.</p>
  ${editable ? `<div class="toolbar sticky-bar">${btn('Save draft', 'mk.save', { ic: 'file' })}<span class="grow"></span>${btn('Submit for moderation', 'mk.submit', { kind: 'primary', ic: 'send' })}</div>` : ''}
  ${can('marks', 'full') && m.status === 'Submitted' ? `<div class="toolbar">${btn('Lock marks', 'mk.lock', { kind: 'primary', ic: 'lock' })}${btn('Return to teacher', 'mk.unlock', { kind: 'ghost' })}</div>` : ''}`;
}
function saveSheet(status) {
  const m = V.get('marks', mk.draft.id);
  put('marks', { ...m, marks: { ...mk.draft.marks }, status: status || (m.status === 'Submitted' ? 'Submitted' : 'Draft'), enteredBy: me().id, enteredAt: Date.now() }, `${status === 'Submitted' ? 'Submitted' : 'Saved'} marks: ${m.sectionId} ${subjName(m.subject)} (${V.get('examSeries', m.examId)?.name})`);
}
on('mk', {
  exam: (el) => { mk.exam = el.value; mk.sheet = null; nav.go('#/marks'); },
  open: (el) => { mk.sheet = el.dataset.id; nav.go('#/marks/' + el.dataset.id); },
  back: () => { mk.sheet = null; nav.go('#/marks'); },
  val: (el, ev) => {
    const m = V.get('marks', mk.draft.id);
    const raw = el.value.trim().toUpperCase();
    if (raw === '') delete mk.draft.marks[el.dataset.s];
    else if (raw === 'AB' || raw === 'A') mk.draft.marks[el.dataset.s] = 'AB';
    else { const n = Number(raw); if (Number.isNaN(n) || n < 0 || n > m.max) { el.classList.add('bad'); el.title = `Enter 0–${m.max} or AB`; return; } mk.draft.marks[el.dataset.s] = n; }
    el.classList.remove('bad'); el.title = '';
  },
  save: () => { saveSheet(); toast('Draft saved'); },
  submit: async () => {
    const m = V.get('marks', mk.draft.id);
    const missing = V.all('students').filter((s) => s.section === m.sectionId && mk.draft.marks[s.id] == null).length;
    if (missing && !(await confirm(`${missing} student(s) have no marks. Submit anyway?`, { okLabel: 'Submit' }))) return;
    saveSheet('Submitted'); toast('Submitted for moderation');
  },
  lock: () => { const m = V.get('marks', mk.draft.id); put('marks', { ...m, status: 'Locked', lockedBy: me().id }, `Locked marks: ${m.sectionId} ${subjName(m.subject)}`); toast('Marks locked'); },
  unlock: () => { const m = V.get('marks', mk.draft.id); put('marks', { ...m, status: 'Draft' }, `Returned marks to teacher: ${m.sectionId} ${subjName(m.subject)}`); toast('Returned to the teacher'); },
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.classList?.contains('mark-in')) { e.preventDefault(); document.getElementById('mk-' + (Number(e.target.dataset.i) + 1))?.focus(); }
});

// ------------------------------------------------------------------ analytics
const an = vs('analytics', { section: '', exam: null });
const pctOf = (m, sid) => (typeof m.marks?.[sid] === 'number' ? (m.marks[sid] / m.max) * 100 : null);
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
register('analytics', {
  render() {
    const series = V.all('examSeries').filter((s) => V.all('marks').some((m) => m.examId === s.id)).sort((a, b) => a.from.localeCompare(b.from));
    if (!an.exam) an.exam = series.filter((s) => s.status === 'Results published').slice(-1)[0]?.id || series[0]?.id;
    let secs = V.all('sections').map((s) => s.id);
    if (role() === 'teacher') secs = secs.filter((s) => V.all('marks').some((m) => m.sectionId === s && m.teacherId === me().id) || me().classTeacherOf === s);
    if (an.section && !secs.includes(an.section)) an.section = '';
    const scope = an.section ? [an.section] : secs;
    const sheets = V.all('marks').filter((m) => m.examId === an.exam && scope.includes(m.sectionId));
    const studs = V.all('students').filter((s) => scope.includes(s.section));
    const studentAvg = studs.map((s) => ({ s, v: avg(sheets.filter((m) => m.sectionId === s.section).map((m) => pctOf(m, s.id)).filter((x) => x != null)) })).filter((x) => x.v != null);
    const bySubject = MAIN.map((sub) => ({ label: subjName(sub), value: avg(sheets.filter((m) => m.subject === sub).flatMap((m) => studs.filter((s) => s.section === m.sectionId).map((s) => pctOf(m, s.id)).filter((x) => x != null))) || 0 }));
    const bands = [[0, 33, '<33'], [33, 50, '33–49'], [50, 60, '50–59'], [60, 75, '60–74'], [75, 90, '75–89'], [90, 101, '90+']];
    const dist = bands.map(([lo, hi, l]) => ({ label: l, value: studentAvg.filter((x) => x.v >= lo && x.v < hi).length, color: lo < 33 ? '#D98A1F' : SERIES[0] }));
    const bySection = scope.map((sec) => ({ label: sec, value: avg(studentAvg.filter((x) => x.s.section === sec).map((x) => x.v)) || 0 }));
    const trendSeries = (an.section ? [an.section] : []).concat(['School']).slice(0, 2).map((key, i) => ({ name: key === 'School' ? 'Whole school' : key, values: series.map((ex) => { const sh = V.all('marks').filter((m) => m.examId === ex.id && (key === 'School' ? scope.includes(m.sectionId) : m.sectionId === key)); return +(avg(sh.flatMap((m) => Object.keys(m.marks).map((sid) => pctOf(m, sid)).filter((x) => x != null))) || 0).toFixed(1); }) }));
    const atRisk = studentAvg.filter((x) => x.v < 40).sort((a, b) => a.v - b.v);
    const days = schoolDaysBack(V, today(), 20);
    const attPct = (s) => { let t = 0, p = 0; for (const d of days) { const m = attendanceRec(V, s.section, d)?.marks?.[s.id]; if (m) { t++; if (m !== 'A') p++; } } return t ? (p / t) * 100 : null; };
    const top = [...studentAvg].sort((a, b) => b.v - a.v).slice(0, 5);
    const overall = avg(studentAvg.map((x) => x.v));
    return `<div class="page-head"><div><h1>Student Performance</h1><p>Results by subject, class and student, with early warning for students who need support.</p></div><div class="head-actions">
      <select data-change="an.exam" aria-label="Exam">${series.map((s) => `<option value="${s.id}" ${s.id === an.exam ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <select data-change="an.sec" aria-label="Class"><option value="">${role() === 'teacher' ? 'All my classes' : 'Whole school'}</option>${secs.map((s) => `<option value="${s}" ${s === an.section ? 'selected' : ''}>${esc(V.get('sections', s)?.name)}</option>`).join('')}</select>
      ${btn('PDF', 'an.pdf', { ic: 'download' })}${btn('CSV', 'an.csv', { ic: 'download' })}</div></div>
    <div class="kpis kpis-sm"><div class="kpi"><span class="kpi-l">Average score</span><span class="kpi-v">${overall == null ? '-' : overall.toFixed(1) + '%'}</span></div><div class="kpi"><span class="kpi-l">Students assessed</span><span class="kpi-v">${studentAvg.length}</span></div><div class="kpi"><span class="kpi-l">Pass rate (33%+)</span><span class="kpi-v">${studentAvg.length ? ((studentAvg.filter((x) => x.v >= 33).length / studentAvg.length) * 100).toFixed(0) + '%' : '-'}</span></div><div class="kpi ${atRisk.length ? 'tone-peach' : ''}"><span class="kpi-l">Need support (&lt;40%)</span><span class="kpi-v">${atRisk.length}</span></div></div>
    <div class="grid-2">
      <section class="card"><h3 class="card-title">Average score by subject</h3>${barChart({ items: bySubject, max: 100, suffix: '%', decimals: 1, title: 'Average by subject' })}</section>
      <section class="card"><h3 class="card-title">Spread of student averages</h3>${columnChart({ items: dist, title: 'Number of students per score band' })}<p class="help">Students per score band. Amber marks the band below the pass mark.</p></section>
      <section class="card"><h3 class="card-title">Average across exams</h3>${lineChart({ series: trendSeries, labels: series.map((s) => s.name.replace('Periodic Test', 'PT').replace('Half-Yearly Examination', 'Half-yearly')), min: 0, max: 100, suffix: '%', decimals: 1, title: 'Average across exams' })}</section>
      <section class="card"><h3 class="card-title">${an.section ? 'Top performers' : 'Average by class'}</h3>${an.section ? `<ol class="ranked">${top.map((x, i) => `<li><span class="rank">${i + 1}</span><b>${esc(x.s.name)}</b><span class="grow"></span><b>${x.v.toFixed(1)}%</b></li>`).join('')}</ol>` : barChart({ items: bySection, max: 100, suffix: '%', decimals: 1, title: 'Average by class' })}</section>
    </div>
    <section class="card"><h3 class="card-title">Students who need support</h3>${table({ cols: [{ label: 'Student', html: (x) => `<b>${esc(x.s.name)}</b><br><small class="muted">${esc(x.s.section)} · Roll ${x.s.roll}</small>` }, { label: 'Average', html: (x) => `<b class="err-text">${x.v.toFixed(1)}%</b>` }, { label: 'Weakest subject', html: (x) => { const w = sheets.filter((m) => m.sectionId === x.s.section).map((m) => ({ sub: m.subject, p: pctOf(m, x.s.id) })).filter((y) => y.p != null).sort((a, b) => a.p - b.p)[0]; return w ? `${subjChip(w.sub)} ${w.p.toFixed(0)}%` : '-'; } }, { label: 'Attendance (20 days)', html: (x) => { const a = attPct(x.s); return a == null ? '-' : `<span class="${a < 75 ? 'err-text' : ''}">${a.toFixed(0)}%</span>`; } }, { label: 'Class teacher', html: (x) => esc(userName(V, V.get('sections', x.s.section)?.classTeacherId)) }], rows: atRisk.slice(0, 25), emptyHTML: `<div class="all-clear">${icon('sparkle', 20)}<span>No student is below 40% in this exam.</span></div>` })}</section>`;
  },
});
on('an', {
  exam: (el) => { an.exam = el.value; nav.refresh(); },
  sec: (el) => { an.section = el.value; nav.refresh(); },
  csv: () => {
    const sheets = V.all('marks').filter((m) => m.examId === an.exam && (!an.section || m.sectionId === an.section));
    const studs = V.all('students').filter((s) => !an.section || s.section === an.section).sort((a, b) => a.section.localeCompare(b.section, undefined, { numeric: true }) || a.roll - b.roll);
    downloadCSV(`results-${an.exam}-${an.section || 'school'}`, ['Class', 'Roll', 'Student', ...MAIN.map(subjName), 'Average %'], studs.map((s) => { const row = MAIN.map((sub) => { const m = sheets.find((x) => x.sectionId === s.section && x.subject === sub); return m?.marks?.[s.id] ?? ''; }); const p = avg(MAIN.map((sub) => { const m = sheets.find((x) => x.sectionId === s.section && x.subject === sub); return m ? pctOf(m, s.id) : null; }).filter((x) => x != null)); return [s.section, s.roll, s.name, ...row, p == null ? '' : p.toFixed(1)]; }));
  },
  pdf: async () => {
    const ex = V.get('examSeries', an.exam);
    const pdf = new PDF({ title: `Results analysis · ${ex?.name}`, subtitle: an.section ? V.get('sections', an.section)?.name : 'Whole school', school: ws().schoolName, logo: await pdfLogo(document.documentElement.dataset.logo) });
    const sheets = V.all('marks').filter((m) => m.examId === an.exam && (!an.section || m.sectionId === an.section));
    pdf.heading('Average by subject');
    pdf.bars(MAIN.map((sub) => ({ label: subjName(sub), value: avg(sheets.filter((m) => m.subject === sub).flatMap((m) => Object.keys(m.marks).map((sid) => pctOf(m, sid)).filter((x) => x != null))) || 0 })));
    pdf.heading('Average by class');
    pdf.bars([...new Set(sheets.map((m) => m.sectionId))].map((sec) => ({ label: sec, value: avg(sheets.filter((m) => m.sectionId === sec).flatMap((m) => Object.keys(m.marks).map((sid) => pctOf(m, sid)).filter((x) => x != null))) || 0 })));
    download(`results-${an.exam}.pdf`, pdf.output());
  },
});
