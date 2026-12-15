// Role dashboards. Each role sees what it acts on first; everything links to the full module.
import { V, me, role, can, focusDay, today, ws, put, prefs } from '../store.js';
import { register, vs, nav } from '../registry.js';
import { feeCard } from './fees.js';
import { esc, icon, chip, statusChip, btn, avatar, empty, fmtRel, on, toast, download } from '../ui.js';
import { minutes, nowHHMM, nextSchoolDay, ROLES, WORKFLOWS, STAFF_ROLES, subjName, fmtDate, fmtTime, userName, daySchedule, sectionDay, isSchoolDay, schoolDaysBack, schoolAttendance, syllabusPct, syllabusExpectedPct, canAct, wfStep, attendanceRec, attendancePct } from '../shared/core.js';
import { lineChart, barChart, splitBar, progress } from '../charts.js';
import { greeting, callName, checkinCard, timelineHTML, pendingItems, pendingHTML } from './ops.js?v=17';
import { dailySnapshot, principalReportPDF } from './reports.js';
import { approvalsWaiting, unreadCount } from './comms.js';
import { mail } from './email.js';
import { visitorStrip } from '../visitor.js';

const uN = (id) => userName(V, id);
const pct = (v) => (v == null ? '–' : `${Math.round(v)}%`);
const kpi = (label, value, { sub = '', tone = '', to = '', tip = '' } = {}) => `<${to ? `button type="button" data-act="ops.go" data-to="${to}"` : 'div'} class="kpi ${tone ? 'tone-' + tone : ''} ${to ? 'clickable' : ''}" ${tip ? `data-tip="${esc(tip)}"` : ''}><span class="kpi-l">${esc(label)}</span>${to ? icon('chevronRight',16) : ''}<span class="kpi-v">${value}</span>${sub ? `<small class="kpi-s">${sub}</small>` : ''}</${to ? 'button' : 'div'}>`;
const card = (title, body, { act = '', actLabel = 'Open', cls = '', tour = '' } = {}) => `<section class="card ${cls}" ${tour ? `data-tour="${tour}"` : ''}><header class="card-head"><h3 class="card-title">${esc(title)}</h3>${act ? `<button type="button" class="link" data-act="ops.go" data-to="${act}">${esc(actLabel)} ${icon('chevronRight', 14)}</button>` : ''}</header>${body}</section>`;

// Decorative campus clock follows the same local time as My Day.
function campus() {
  const [h, m] = nowHHMM().split(':').map(Number);
  const trees = (xs, color) => xs.map(([x,y,k]) => `<g transform="translate(${x} ${y}) scale(${k})">
    <path fill="${color}" d="M0 0Q-24 2 -15-38T0-85Q10-82 17-38T0 0"/>
    <path stroke="#1b3861" stroke-width="2" d="M0 14V-50M0-23l9-14M0-14l-10-14" fill="none"/></g>`).join('');
  const windows = Array.from({length:12},(_,i)=>`<path transform="translate(${175+i*21} 0)" d="M0 144v-15a5 5 0 0 1 10 0v15zM0 174v-14a5 5 0 0 1 10 0v14z"/>`).join('');
  return `<svg class="campus" aria-hidden="true" focusable="false" viewBox="0 0 520 210" xmlns="http://www.w3.org/2000/svg">
    <circle cx="402" cy="83" r="58" fill="#ffcf89"/>
    <path fill="#fff" opacity=".85" d="M76 77q5-9 22-9q18-32 42-6q19-5 25 8l29 7zM392 56q9-10 28-9q21-35 51-1l31 10z"/>
    <path fill="#b9ccef" d="M0 169Q80 138 133 106T237 99T363 115T520 73V210H0Z"/>
    <path fill="#879fd7" d="M0 199Q90 166 195 121T354 145T520 100V210H0Z"/>
    <path stroke="#3c5183" stroke-width="2" stroke-linecap="round" fill="none" d="M176 47q9 0 13 7q3-7 12-7m9-16q6 0 9 5q3-5 9-5m-86 7q5 0 7 4q2-4 7-4"/>
    ${trees([[145,179,1.05],[105,182,.74],[433,180,1.24],[478,172,.9]],'#458997')}
    <path fill="#ffe1ad" d="M164 112h267v71H164z"/>
    <path fill="#445a98" d="M150 117l26-26h241l27 26z"/>
    <path stroke="#fff4db" stroke-width="5" d="M164 149h267M161 118h273"/>
    <g fill="#5267a4">${windows}</g>
    <path fill="#fff3d7" d="M267 180V78h60v102z"/>
    <path stroke="#253e72" stroke-width="2" d="M297 57V9"/>
    <path fill="#ed7555" d="M298 10l27 8-27 8z"/>
    <path fill="#30497e" d="M259 78l38-41 38 41z"/>
    <path fill="#506cb0" d="M259 78l38-41-12 41z"/>
    <circle cx="297" cy="102" r="17" fill="#fff" stroke="#314673" stroke-width="3"/>
    <g stroke="#263d69" stroke-linecap="round"><path stroke-width="3" d="M297 102v-8" transform="rotate(${h*30+m/2} 297 102)"/><path stroke-width="2" d="M297 102v-13" transform="rotate(${m*6} 297 102)"/></g>
    <path d="M254 143l43-21 43 21zM282 181v-19a15 15 0 0 1 30 0v19" fill="#314673"/>
    <path fill="#fff7df" d="M261 143h10v40h-10zM322 143h10v40h-10z"/>
    <path fill="#5877af" d="M252 179h90v6h-90z"/>
    <path fill="#417b80" d="M0 210q68-43 241-24q115-5 279-24v48z"/>
    <path fill="#ffdea9" d="M271 185h53l54 25H223z"/>
    ${trees([[84,199,1.15],[127,195,.8],[167,195,.62],[405,196,.7],[461,192,1.5],[507,195,1.06]],'#236572')}
    <path fill="#24456a" d="M0 210q60-31 116-16q71-22 125 16zm349 0q58-35 105-21q37-28 66-13v34z"/>
  </svg>`;
}

function stat(value, label, target) {
  const jump = target === 'todo';
  const action = jump ? 'dash.tasks' : target === 'myday' ? 'dash.day' : 'ops.go';
  const attrs = target === 'myday' ? `data-date="${focusDay()}"` : `data-to="#/${target}"`;
  const body = `<b>${esc(String(value))}</b><span>${esc(label)}</span>`;
  if (!target || (!jump && !can(target, 'view'))) return `<div class="hero-stats">${body}</div>`;
  return `<button type="button" class="hero-stats" data-act="${action}" ${attrs}>${body}${icon('chevronRight', 15)}</button>`;
}

function hero(extra = '') {
  const u = me();
  const d = focusDay();
  const note = d !== today() ? `<span class="hero-note">${icon('info', 14)} No school today. Showing ${fmtDate(d, 'long')}.</span>` : '';
  return `<section class="hero" style="--rc:${ROLES[role()].color}">
    ${campus()}<div class="hero-txt"><small class="hero-date">${esc(fmtDate(today(), 'long'))}</small><h1>${greeting()}, ${esc(callName(u))}</h1>${note}</div>
    <div class="hero-side">${extra}</div></section>${prefs.visitor ? visitorStrip() : ''}`;
}
function announcementsCard(limit = 3) {
  const aud = role() === 'student_leader' ? ['Everyone', 'Students', 'Student leaders'] : null;
  const list = [...V.all('announcements')].filter((a) => !aud || aud.includes(a.audience)).sort((a, b) => (b.pinned - a.pinned) || b.at - a.at).slice(0, limit);
  return card('Announcements', list.length ? `<ul class="ann-list">${list.map((a) => `<li class="${a.acks?.[me().id] ? '' : 'unread'}"><div><b>${a.pinned ? icon('pin', 13) + ' ' : ''}${esc(a.title)}</b><p class="muted clamp2">${esc(a.body)}</p><small class="muted">${esc(uN(a.by))} · ${fmtRel(a.at)} · ${esc(a.audience)}</small></div>${a.acks?.[me().id] ? '' : btn('Mark read', 'dash.ack', { kind: 'ghost', size: 'sm', attrs: `data-id="${a.id}"` })}</li>`).join('')}</ul>` : '<p class="muted">No announcements.</p>', { act: '#/announcements', actLabel: 'All' });
}
function upcomingCard(days = 14) {
  const d = today();
  const end = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
  const list = V.all('events').filter((e) => e.date >= d && e.date <= end && e.wf?.status !== 'rejected').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  return card('Coming up', list.length ? `<ul class="mini-agenda">${list.map((e) => `<li><span class="date-badge"><b>${e.date.slice(8)}</b><small>${new Date(e.date).toLocaleDateString('en-GB', { month: 'short' })}</small></span><div><b>${esc(e.title)}</b><br><small class="muted">${esc(e.category)}${e.venue ? ' · ' + esc(e.venue) : ''}</small></div></li>`).join('')}</ul>` : '<p class="muted">Nothing in the next two weeks.</p>', { act: '#/calendar', actLabel: 'Calendar' });
}
function approvalsCard(limit = 4) {
  const u = me();
  const list = Object.keys(WORKFLOWS).flatMap((c) => V.all(c).filter((r) => canAct(r, c, u)).map((r) => ({ c, r }))).sort((a, b) => a.r.createdAt - b.r.createdAt);
  return card(`Needs your decision${list.length ? ` (${list.length})` : ''}`, list.length ? `<ul class="decide-list">${list.slice(0, limit).map(({ c, r }) => `<li><div><small class="muted">${esc(WORKFLOWS[c].label)} · ${esc(wfStep(r, c)?.label || '')}</small><br><button type="button" class="link strong" data-act="reg.open" data-mod="${c}" data-id="${r.id}">${esc(r.title || r.topic || r.item || r.purpose || `${r.type} · ${uN(r.userId)}`)}</button><br><small class="muted">${esc(uN(r.userId || r.createdBy))}${c === 'leaves' ? ` · ${fmtDate(r.from, 'day')}${r.to !== r.from ? '–' + fmtDate(r.to, 'day') : ''}` : ''}</small></div><div class="decide">${btn('Approve', 'reg.wf', { kind: 'success', size: 'sm', ic: 'tick', attrs: `data-mod="${c}" data-id="${r.id}" data-a="approve"` })}${btn('Return', 'reg.wf', { kind: 'ghost', size: 'sm', attrs: `data-mod="${c}" data-id="${r.id}" data-a="return"` })}</div></li>`).join('')}</ul>` : `<div class="all-clear">${icon('stamp', 20)}<span>Nothing waiting for you.</span></div>`, { act: '#/approvals', actLabel: 'All approvals', tour: 'dash-approvals' });
}
function attendanceTrend(n = 15) {
  const days = schoolDaysBack(V, today(), n).filter((d) => d <= today());
  const vals = days.map((d) => schoolAttendance(V, d).pct);
  return lineChart({ series: [{ name: 'Students present', values: vals }], labels: days.map((d) => fmtDate(d, 'short').replace(/ \d{4}$/, '')), min: 70, max: 100, suffix: '%', decimals: 1, title: `Student attendance, last ${days.length} school days` });
}
function staffSplit(s) {
  return `${splitBar([{ label: 'On time', value: s.present - s.late, color: '#2A9D8F' }, { label: 'Late', value: s.late, color: '#D98A1F' }, { label: 'On leave', value: s.onLeave, color: '#6F5AB8' }, { label: 'Absent', value: s.absent, color: '#D0606F' }, { label: 'Not yet in', value: s.notYet, color: '#C9C3D6' }], { title: 'Staff presence today' })}`;
}
function syllabusBySubject() {
  const exp = syllabusExpectedPct(V, today());
  const by = {};
  for (const r of V.all('syllabus')) (by[r.subject] ||= []).push(syllabusPct(r));
  const items = Object.entries(by).map(([k, v]) => ({ label: subjName(k), value: v.reduce((a, b) => a + b, 0) / v.length, note: `${v.length} class(es)` })).sort((a, b) => a.value - b.value);
  return barChart({ items, max: 100, suffix: '%', target: exp, targetLabel: `Expected by today: ${Math.round(exp)}%`, title: 'Syllabus completion by subject' });
}
function reportCard() {
  return `<section class="card report-cta" data-tour="dash-report"><div>${icon('award', 26)}</div><div><h3>Consolidated daily report</h3><p class="muted">Attendance, staff presence, cover, approvals, safety, syllabus and the week ahead on one page.</p></div><div class="mini-actions">${btn('Download PDF', 'dash.report', { kind: 'primary', ic: 'download' })}${can('email', 'own') ? btn('Email to me', 'dash.mailReport', { kind: 'secondary', ic: 'mail' }) : ''}</div></section>`;
}

// ------------------------------------------------------------------ per role
function lessonPreview(items, date) {
  const now = nowHHMM();
  const remaining = items.filter(x => !x.coveredBy && (date > today() || x.end > now));
  if (!remaining.length && date === today()) {
    date = nextSchoolDay(V, date);
    remaining.push(...daySchedule(V, me().id, date).filter(x => !x.coveredBy));
  }
  const slots = remaining.slice(0, 2).map((x, i) => {
    const live = date === today() && x.start <= now;
    const overlap = i > 0 && x.start < remaining[i - 1].end;
    const label = overlap ? 'Schedule conflict' : live ? 'In progress' : i ? 'After that' : 'Up next';
    const title = x.sectionId ? [x.kind === 'cover' ? 'Cover' : 'P' + x.n, V.get('sections', x.sectionId)?.name || x.sectionId, subjName(x.subject)].join(' · ') : x.title;
    const delta = minutes(live ? x.end : x.start) - minutes(now);
    const timing = date === today() && delta < 60 && (!i || live) ? ' · ' + (live ? delta + ' min left' : 'in ' + delta + ' min') : '';
    const elapsed = live ? 100 * (minutes(now) - minutes(x.start)) / Math.max(1, minutes(x.end) - minutes(x.start)) : 0;
    return `<div class="day-slot${live ? ' day-live' : ''}${overlap ? ' day-conflict' : ''}"><small>${label}${timing}</small><strong>${esc(title)}</strong>
      <span>${fmtTime(x.start)} – ${fmtTime(x.end)}${x.room ? ' · ' + esc(x.room) : ''}</span>
      ${live ? progress(elapsed, {tone:'mint', label:'Time elapsed for ' + title}) : ''}</div>`;
  });
  return `<section class="card day-preview" aria-label="Schedule preview">
    ${date > today() ? `<strong class="next-school-date">${fmtDate(date, 'long')}</strong>` : ''}
    ${slots.join('') || '<strong>No scheduled lessons or duties</strong>'}
    ${btn('View ' + fmtDate(date, 'day'), 'dash.day', {kind:'soft', attrs:`data-date="${date}"`})}
  </section>`;
}

function registerQueue(s) {
  const date = focusDay();
  if (date !== today() || !s.att.sections) return '';
  const missing = V.all('sections').filter(sec => !attendanceRec(V, sec.id, date));
  const links = missing.map(sec => btn(sec.name || sec.id, 'ops.goAtt', {
    size:'sm', kind:'soft', attrs:`data-s="${esc(sec.id)}" data-date="${date}"`
  }));
  return `<section class="card register-queue">
    <header class="card-head"><h3 class="card-title">${missing.length ? 'Attendance still needed' : 'All registers received'}</h3>
    ${chip(s.att.taken + ' of ' + s.att.sections, missing.length ? 'butter' : 'mint')}</header>
    ${progress(100 * s.att.taken / s.att.sections, {tone:'mint',label:'Registers received'})}
    ${links.length ? `<div class="register-links">${links.join('')}</div>` : ''}
  </section>`;
}

const DASH = {
  principal() {
    const s = dailySnapshot(focusDay());
    const waiting = approvalsWaiting();
    return `${hero(`${stat(waiting, `decisions waiting`, 'approvals')}${stat(s.emergencies.length ? s.emergencies.length : '0', `active alerts`, 'emergency')}`)}
    ${registerQueue(s)}
    <div class="kpis">${kpi('Student attendance', pct(s.att.pct), { sub: `${s.att.taken}/${s.att.sections} classes recorded`, tone: s.att.pct != null && s.att.pct < 88 ? 'peach' : 'mint', to: '#/attendance' })}${kpi('Staff present', `${s.present}<small>/${s.staff.length}</small>`, { sub: `${s.late} late · ${s.onLeave} on leave`, to: '#/checkins' })}${kpi('Periods covered', `${s.covered}<small>/${s.unc.length}</small>`, { sub: s.unc.length - s.covered ? `${s.unc.length - s.covered} still uncovered` : 'All covered', tone: s.unc.length - s.covered ? 'rose' : 'mint', to: '#/substitutions' })}${kpi('Approvals', waiting, { sub: `${s.approvals.length} pending in total`, tone: waiting ? 'butter' : '', to: '#/approvals' })}${kpi('Syllabus pace', pct(s.sylAvg), { sub: `Expected ${pct(s.expected)}`, tone: s.sylAvg < s.expected - 8 ? 'peach' : '', to: '#/syllabus' })}${kpi('Open incidents', s.incidents.filter((i) => !['Closed', 'Resolved'].includes(i.status)).length, { sub: `${s.maint.length} maintenance open`, to: '#/incidents' })}</div>
    ${feeCard()}
    <div class="grid-2-1">${card('Student attendance trend', attendanceTrend(), { act: '#/attendance', actLabel: 'Attendance' })}${approvalsCard()}</div>
    <div class="grid-2">${card('Syllabus pace', syllabusBySubject(), { act: '#/syllabus', actLabel: 'Tracker' })}${card('Staff today', `${staffSplit(s)}${s.ck.filter((x) => x.l || x.c?.status === 'Absent').length ? `<h4 class="sub-h">Away today</h4><ul class="people-mini">${s.ck.filter((x) => x.l || x.c?.status === 'Absent').map((x) => `<li>${avatar(x.u, 26)}<span>${esc(x.u.name)}</span>${chip(x.l ? x.l.type : 'Absent', x.l ? 'lav' : 'rose')}</li>`).join('')}</ul>` : ''}`, { act: '#/checkins', actLabel: 'Live board' })}</div>
    ${reportCard()}
    <div class="grid-2">${announcementsCard()}${upcomingCard()}</div>`;
  },
  vice_principal() {
    const s = dailySnapshot(focusDay());
    const open = s.unc.filter((u) => !u.cover);
    const notIn = s.ck.filter((x) => !x.l && !x.c?.inAt && x.c?.status !== 'Absent');
    return `${hero(`${stat(open.length, `uncovered periods`, 'substitutions')}${stat(notIn.length, `staff not yet in`, 'checkins')}`)}
    ${registerQueue(s)}
    <div class="kpis">${kpi('Staff checked in', `${s.present}<small>/${s.staff.length}</small>`, { sub: `${s.late} late`, to: '#/checkins' })}${kpi('Uncovered periods', open.length, { sub: `${s.covered} already covered`, tone: open.length ? 'rose' : 'mint', to: '#/substitutions' })}${kpi('Room changes', s.rooms.length, { sub: 'today', to: '#/roomChanges' })}${kpi('Student attendance', pct(s.att.pct), { sub: `${s.att.taken}/${s.att.sections} recorded`, to: '#/attendance' })}${kpi('Approvals', approvalsWaiting(), { tone: approvalsWaiting() ? 'butter' : '', to: '#/approvals' })}${kpi('Open incidents', s.incidents.filter((i) => !['Closed', 'Resolved'].includes(i.status)).length, { to: '#/incidents' })}</div>
    <div class="grid-2">${card('Cover gaps', open.length ? `<ul class="gap-list">${open.map((g) => `<li><span class="gap-p">P${g.period}</span><div><b>${esc(g.sectionId)} · ${esc(subjName(g.subject))}</b><br><small class="muted">${esc(uN(g.absentId))} is away</small></div>${btn('Find cover', 'ops.sbSuggest', { kind: 'soft', size: 'sm', attrs: `data-p="${g.period}" data-s="${g.sectionId}"` })}</li>`).join('')}</ul><div class="mini-actions">${btn('Auto-allocate all', 'ops.sbAuto', { kind: 'primary', ic: 'wand' })}</div>` : `<div class="all-clear">${icon('tick', 20)}<span>Every period is covered.</span></div>`, { act: '#/substitutions', actLabel: 'Substitutions', tour: 'dash-gaps' })}
    ${card('Staff presence', `${staffSplit(s)}${notIn.length ? `<h4 class="sub-h">Not checked in yet</h4><ul class="people-mini">${notIn.slice(0, 8).map((x) => `<li>${avatar(x.u, 26)}<span>${esc(x.u.name)}</span>${btn('Front desk check-in', 'ops.ciFor', { kind: 'ghost', size: 'sm', attrs: `data-u="${x.u.id}"` })}</li>`).join('')}</ul>` : ''}`, { act: '#/checkins', actLabel: 'Live board' })}</div>
    <div class="grid-2-1">${card('Student attendance trend', attendanceTrend(), { act: '#/attendance', actLabel: 'Attendance' })}${approvalsCard()}</div>
    ${reportCard()}
    <div class="grid-2">${announcementsCard()}${upcomingCard()}</div>`;
  },
  coordinator() {
    const exp = syllabusExpectedPct(V, today());
    const syl = V.all('syllabus');
    const behind = syl.map((r) => ({ r, p: syllabusPct(r) })).filter((x) => x.p < exp - 10).sort((a, b) => a.p - b.p);
    const series = V.all('examSeries').find((s) => s.status === 'Marks entry open');
    const sheets = series ? V.all('marks').filter((m) => m.examId === series.id) : [];
    const lp = V.all('lessonPlans').filter((l) => l.wf?.status === 'pending');
    const papers = V.all('exams').filter((x) => x.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
    const noInv = papers.flatMap((p) => (p.sections || []).filter((sec) => !V.all('invigilation').some((d) => d.paperId === p.id && d.sectionId === sec && d.invigilatorId)));
    return `${hero(`${stat(behind.length, `classes behind pace`, 'syllabus')}${stat(lp.length, `lesson plans to review`, 'lessonPlans')}`)}
    <div class="kpis">${kpi('Syllabus average', pct(syl.length ? syl.reduce((a, r) => a + syllabusPct(r), 0) / syl.length : 0), { sub: `Expected ${pct(exp)}`, to: '#/syllabus' })}${kpi('Behind pace', behind.length, { sub: 'more than 10 points behind', tone: behind.length ? 'peach' : 'mint', to: '#/syllabus' })}${kpi('Lesson plans', lp.length, { sub: 'awaiting review', tone: lp.length ? 'butter' : '', to: '#/lessonPlans' })}${kpi('Marks sheets', `${sheets.filter((m) => m.status !== 'Draft').length}<small>/${sheets.length}</small>`, { sub: series ? `${esc(series.name)} submitted` : 'No open series', to: '#/marks' })}${kpi('Upcoming papers', papers.length, { sub: papers[0] ? `next ${fmtDate(papers[0].date, 'day')}` : '', to: '#/exams' })}${kpi('Invigilation gaps', noInv.length, { tone: noInv.length ? 'rose' : 'mint', to: '#/invigilation' })}</div>
    <div class="grid-2">${card('Syllabus pace', syllabusBySubject(), { act: '#/syllabus', actLabel: 'Tracker' })}${card('Behind pace', behind.length ? `<ul class="gap-list">${behind.slice(0, 7).map(({ r, p }) => `<li><span class="gap-p">${esc(r.sectionId)}</span><div><b>${esc(subjName(r.subject))}</b> · ${esc(uN(r.teacherId))}<br>${progress(p, { tone: 'peach', label: `${Math.round(p)}%` })}<small class="muted">${Math.round(p)}% done · ${Math.round(exp - p)} points behind</small></div>${btn('Message', 'dir.msg', { kind: 'ghost', size: 'sm', attrs: `data-id="${r.teacherId}"` })}</li>`).join('')}</ul>` : `<div class="all-clear">${icon('tick', 20)}<span>Every class is on pace.</span></div>`, { act: '#/syllabus', actLabel: 'All classes' })}</div>
    <div class="grid-2-1">${card(series ? `Marks entry · ${series.name}` : 'Marks entry', sheets.length ? `${splitBar([{ label: 'Locked', value: sheets.filter((m) => m.status === 'Locked').length, color: '#6F5AB8' }, { label: 'Submitted', value: sheets.filter((m) => m.status === 'Submitted').length, color: '#2A9D8F' }, { label: 'Draft', value: sheets.filter((m) => m.status === 'Draft').length, color: '#D98A1F' }], { title: 'Marks sheet status' })}<ul class="people-mini">${sheets.filter((m) => m.status === 'Draft').slice(0, 6).map((m) => `<li><span class="gap-p">${esc(m.sectionId)}</span><span>${esc(subjName(m.subject))} · ${esc(uN(m.teacherId))}</span>${statusChip('Draft')}</li>`).join('')}</ul>` : '<p class="muted">No exam series is open for marks entry.</p>', { act: '#/marks', actLabel: 'Marks' })}${approvalsCard()}</div>
    <div class="grid-2">${announcementsCard()}${upcomingCard()}</div>`;
  },
  teacher() {
    const u = me();
    const d = focusDay();
    const items = daySchedule(V, u.id, d);
    const todo = pendingItems(u, d);
    const changes = items.filter(x => !x.coveredBy && (x.change || x.kind === 'cover') && (d > today() || x.end > nowHHMM()));
    const ct = V.all('sections').find((s) => s.classTeacherId === u.id);
    const tiles = [
      ct && can('attendance', 'own') ? ['check', d > today() ? 'Preview register' : attendanceRec(V, ct.id, d) ? 'Review attendance' : 'Take attendance', `ops.goAtt" data-date="${d}" data-s="${esc(ct.id)}`, 'mint', 'tile-attendance'] : null,
      can('exbooks', 'own') ? ['notebook', 'Exercise books', 'ops.go" data-to="#/exbooks', 'lav', 'tile-books'] : null,
      can('homework', 'own') ? ['book', 'Set homework', 'ops.go" data-to="#/homework', 'sky'] : null,
      can('marks', 'own') ? ['edit', 'Enter marks', 'ops.go" data-to="#/marks', 'butter'] : null,
      can('leaves', 'own') ? ['plane', 'Apply for leave', 'reg.new" data-mod="leaves', 'peach', 'tile-leave'] : null,
      can('labBooking', 'own') ? ['flask', 'Book a lab', 'ops.go" data-to="#/labBooking', 'mint'] : null,
    ].filter(Boolean);
    return `${hero(`${stat(items.filter(x => !x.coveredBy && (x.kind === 'class' || x.kind === 'cover')).length, `periods ${d === today() ? 'today' : 'on ' + fmtDate(d, 'day')}`, 'myday')}${stat(todo.length, `to do`, 'todo')}`)}
    <div class="teacher-start">${lessonPreview(items, d)}
    ${d === today() ? checkinCard(true) : ''}</div>
    ${changes.length ? `<div class="callout callout-peach" data-tour="dash-changes">${icon('swap', 20)}<div><b>Changes to your day</b><ul>${changes.map((x) => `<li>P${x.n} ${esc(x.sectionId)}: ${x.kind === 'cover' ? `you are covering for ${esc(uN(x.forTeacher))}` : ''}${x.change ? `${x.kind === 'cover' ? ', ' : ''}room moved to <b>${esc(x.room)}</b> (${esc(x.change.reason || 'room change')})` : ''}</li>`).join('')}</ul></div></div>` : ''}
    <div class="quick-tiles" role="group" aria-label="Quick actions">${tiles.map(([ic, l, act, tone, tour]) => `<button type="button" class="qtile tone-${tone}" data-act="${act}" ${tour ? `data-tour="${tour}"` : ''}>${icon(ic, 26)}<span>${esc(l)}</span></button>`).join('')}</div>
    <div class="grid-2-1">${card(d === today() ? 'Your day' : `Your day · ${fmtDate(d, 'day')}`, timelineHTML(items, d), { act: '#/myday', actLabel: 'My Day', tour: 'timeline' })}${card('To do', pendingHTML(todo), { cls: 'teacher-todo' })}</div>
    <div class="grid-2">${announcementsCard()}${upcomingCard()}</div>`;
  },
  admin_staff() {
    const s = dailySnapshot(focusDay());
    const notIn = s.ck.filter((x) => !x.l && !x.c?.inAt && x.c?.status !== 'Absent');
    const bookings = [...V.all('labBooking'), ...V.all('roomBooking')].filter((b) => b.wf?.status === 'pending');
    const todayBk = [...V.all('labBooking').map((b) => ({ ...b, k: 'Lab' })), ...V.all('roomBooking').map((b) => ({ ...b, k: 'Room' }))].filter((b) => b.date === focusDay() && b.wf?.status === 'approved').sort((a, b) => a.period - b.period);
    const purch = V.all('purchases').filter((p) => p.wf?.status === 'pending');
    const lf = V.all('lostFound').filter((x) => x.status === 'Unclaimed');
    const b = mail.badge();
    const fails = mail.log.filter((e) => ['failed', 'bounced', 'blocked'].includes(e.status)).length;
    return `${hero(`${stat(s.maint.length, `maintenance open`, 'maintenance')}${stat(bookings.length + purch.length, `requests to process`, null)}`)}
    ${checkinCard(true)}
    <div class="kpis">${kpi('Staff not yet in', notIn.length, { sub: `${s.present} checked in`, to: '#/checkins' })}${kpi('Maintenance open', s.maint.length, { sub: `${s.maint.filter((m) => ['Urgent', 'High'].includes(m.priority)).length} urgent or high`, tone: s.maint.some((m) => m.priority === 'Urgent') ? 'rose' : '', to: '#/maintenance' })}${kpi('Low stock', s.lowStock.length, { sub: 'at or below reorder level', tone: s.lowStock.length ? 'peach' : '', to: '#/inventory' })}${kpi('Bookings pending', bookings.length, { to: '#/roomBooking' })}${kpi('Purchases pending', purch.length, { to: '#/purchases' })}${kpi('Lost & found', lf.length, { sub: 'unclaimed items', to: '#/lostFound' })}</div>
    ${feeCard()}
    <div class="grid-2">${card('Front desk', notIn.length ? `<ul class="people-mini">${notIn.slice(0, 10).map((x) => `<li>${avatar(x.u, 26)}<span>${esc(x.u.name)}<br><small class="muted">${esc(x.u.title || '')}</small></span>${btn('Check in', 'ops.ciFor', { kind: 'soft', size: 'sm', attrs: `data-u="${x.u.id}"` })}</li>`).join('')}</ul>` : `<div class="all-clear">${icon('tick', 20)}<span>Everyone is in or accounted for.</span></div>`, { act: '#/checkins', actLabel: 'Check-in board' })}
    ${card('Email delivery', `<div class="mode-banner mode-${b.tone}">${icon('mail', 18)}<div><b>${esc(b.label)}</b><br><small>${esc(b.detail || '')}</small></div></div><div class="kv"><span>Sent from this device</span><b>${mail.log.length}</b><span>Delivered</span><b>${mail.log.filter((e) => e.status === 'delivered').length}</b><span>Scheduled</span><b>${mail.log.filter((e) => e.status === 'scheduled').length}</b><span>Problems</span><b class="${fails ? 'bad-text' : ''}">${fails}</b></div>`, { act: '#/email', actLabel: 'Email workspace' })}</div>
    <div class="grid-2">${card('Bookings today', todayBk.length ? `<ul class="people-mini">${todayBk.map((x) => `<li><span class="gap-p">P${x.period}</span><span><b>${esc(x.resource)}</b> · ${esc(x.sectionId || '')}<br><small class="muted">${esc(x.purpose || '')} · ${esc(uN(x.by))}</small></span>${chip(x.k, 'sky')}</li>`).join('')}</ul>` : '<p class="muted">No bookings today.</p>', { act: '#/labBooking', actLabel: 'Lab booking' })}
    ${card('Maintenance', s.maint.length ? `<ul class="people-mini">${s.maint.slice(0, 6).map((m) => `<li>${chip(m.priority, m.priority === 'Urgent' ? 'rose' : m.priority === 'High' ? 'peach' : 'gray')}<span><b>${esc(m.location)}</b><br><small class="muted">${esc(m.issue)}</small></span>${statusChip(m.status)}</li>`).join('')}</ul>` : '<p class="muted">Nothing open.</p>', { act: '#/maintenance', actLabel: 'Board' })}</div>
    <div class="grid-2">${approvalsCard()}${announcementsCard()}</div>`;
  },
  student_leader() {
    const u = me();
    const d = focusDay();
    const sec = u.section;
    const day = sec ? sectionDay(V, sec, d) : [];
    const tasks = V.all('tasks').filter((t) => (t.assignees || []).includes(u.id) && t.status !== 'Done');
    const rounds = V.all('exbooks').filter((r) => r.sectionId === sec && !r.closed);
    return `${hero(`${stat(sec || '-', `your class`, null)}${stat(tasks.length, `open duties`, 'tasks')}`)}
    <div class="grid-2-1">${card(`Class ${sec} · ${d === today() ? 'today' : fmtDate(d, 'day')}`, day.length ? `<ol class="day-tl">${day.map((p) => `<li class="slot-row ${p.substitution ? 'cover' : ''}"><div class="slot-time"><b>P${p.n}</b><span>${fmtTime(p.start)}</span></div><div class="slot-main"><b>${esc(subjName(p.subject))}</b> · ${esc(uN(p.teacherId))}<div class="slot-meta">${icon('mapPin', 13)} ${p.change ? `<b class="changed">${esc(p.room)}</b> <small>(moved)</small>` : esc(p.room || '')}${p.substitution ? ` · ${chip('Substitute', 'peach')}` : ''}</div></div></li>`).join('')}</ol>` : empty('No classes'), { act: '#/timetable', actLabel: 'Timetable' })}
    ${card('My duties', tasks.length ? `<ul class="people-mini">${tasks.map((t) => `<li>${statusChip(t.status)}<span><b>${esc(t.title)}</b><br><small class="muted">Due ${fmtDate(t.due, 'day')} · from ${esc(uN(t.by))}</small></span></li>`).join('')}</ul>` : '<p class="muted">No open duties.</p>', { act: '#/tasks', actLabel: 'Tasks' })}</div>
    <div class="grid-2">${card('Notebook hand-offs', rounds.length ? `<ul class="people-mini">${rounds.map((r) => { const e = Object.values(r.entries || {}); return `<li>${icon('notebook', 18)}<span><b>${esc(subjName(r.subject))}</b> · ${esc(r.title)}<br><small class="muted">${e.filter((x) => x.st === 'submitted' || x.st === 'corrected').length} with teacher · ${e.filter((x) => x.st === 'pending').length} not submitted · ${e.filter((x) => x.st === 'missing').length} missing</small></span>${btn('Open', 'ops.openBook', { kind: 'ghost', size: 'sm', attrs: `data-id="${r.id}"` })}</li>`; }).join('')}</ul>` : '<p class="muted">No open notebook rounds for your class.</p>', { act: '#/exbooks', actLabel: 'Exercise books' })}
    ${announcementsCard()}</div>
    <div class="grid-2">${upcomingCard()}${card('Report something', `<div class="quick-tiles small">${[['search', 'Lost or found item', 'reg.new" data-mod="lostFound'], ['wrench', 'Something broken', 'reg.new" data-mod="maintenance'], ['shield', 'Safety concern', 'reg.new" data-mod="incidents'], ['door', 'Book a room', 'reg.new" data-mod="roomBooking']].map(([ic, l, act]) => `<button type="button" class="qtile tone-lav" data-act="${act}">${icon(ic, 22)}<span>${esc(l)}</span></button>`).join('')}</div>`)}</div>`;
  },
};

register('dashboard', { render: () => (DASH[role()] || DASH.teacher)() + (prefs.visitor ? '' : visitorStrip()) });
on('dash', {
  tasks: () => {
    const panel = document.querySelector('.teacher-todo');
    if (!panel) return;
    panel.tabIndex = -1;
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start' });
  },
  day: el => { vs('myday').date = el.dataset.date; nav.go('#/myday'); },
  ack: (el) => { const a = V.get('announcements', el.dataset.id); put('announcements', { ...a, acks: { ...(a.acks || {}), [me().id]: Date.now() } }, `Read announcement: ${a.title}`); },
  report: async () => { download(`daily-report-${focusDay()}.pdf`, await principalReportPDF(focusDay())); toast('Consolidated daily report downloaded'); document.dispatchEvent(new CustomEvent('tour:done', { detail: 'report-daily' })); },
  mailReport: () => { const st = vs('email'); st.brief = { kind: 'principal', userId: me().id, date: focusDay() }; st.tab = 'briefings'; nav.go('#/email'); toast('Preview your consolidated report, then press “Send this now”.'); },
});
export { unreadCount };
