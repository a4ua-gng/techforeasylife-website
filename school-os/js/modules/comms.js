// Communication & coordination: messages, emergency notices, directory, calendar, PTM, approvals.
import { V, me, role, can, level, put, patch, notify, today, focusDay, ws, uid } from '../store.js';
import { register, vs, nav, strip } from '../registry.js';
import { esc, icon, chip, statusChip, btn, toast, modal, confirm, table, empty, fmtStamp, fmtRel, on, avatar, formModal, optUsers, optStudents, downloadCSV, download } from '../ui.js';
import { ROLES, STAFF_ROLES, WORKFLOWS, wfStep, canAct, fmtDate, fmtTime, userName, studentName, addDays, weekday, parseISO, iso, leaveOn, subjName, minutes, pad } from '../shared/core.js';
import { CONFIGS, decisionPrompt, openDetail } from './registers.js';
import { instantEmail, mail } from './email.js';
import { PDF, pdfLogo } from '../pdf.js';

const uN = (id) => userName(V, id);

// ------------------------------------------------------------------ messages
const msg = vs('messages', { thread: null, q: '' });
const myThreads = () => V.all('threads').filter((t) => (t.members || []).includes(me()?.id)).sort((a, b) => (b.posts?.slice(-1)[0]?.at || b.updatedAt) - (a.posts?.slice(-1)[0]?.at || a.updatedAt));
export const unreadCount = () => myThreads().filter((t) => { const last = t.posts?.slice(-1)[0]; return last && last.by !== me()?.id && (t.readBy?.[me()?.id] || 0) < last.at; }).length;
const threadTitle = (t) => (t.kind === 'channel' ? `# ${t.title}` : t.members.filter((m) => m !== me()?.id).map(uN).join(', '));
register('messages', {
  render() {
    const ts = myThreads();
    if (!msg.thread || !ts.some((t) => t.id === msg.thread)) msg.thread = window.innerWidth > 900 ? ts[0]?.id : null;
    const t = msg.thread ? V.get('threads', msg.thread) : null;
    if (t) { const last = t.posts?.slice(-1)[0]; if (last && (t.readBy?.[me().id] || 0) < last.at) setTimeout(() => put('threads', { ...t, readBy: { ...(t.readBy || {}), [me().id]: Date.now() } }, false), 0); }
    return `<div class="page-head"><div><h1>Messages</h1><p>Staff channels and direct messages. Messages written offline are sent when you reconnect.</p></div><div class="head-actions">${btn('New message', 'msg.new', { kind: 'primary', ic: 'plus' })}</div></div>
    <div class="chat ${t ? 'has-thread' : ''}">
      <aside class="chat-list">${ts.map((x) => { const last = x.posts?.slice(-1)[0]; const unread = last && last.by !== me().id && (x.readBy?.[me().id] || 0) < last.at; return `<button type="button" class="chat-item ${x.id === msg.thread ? 'on' : ''} ${unread ? 'unread' : ''}" data-act="msg.open" data-id="${x.id}">${x.kind === 'channel' ? `<span class="chan-ic">${icon('chat', 16)}</span>` : avatar(V.get('users', x.members.find((m) => m !== me().id)), 34)}<span class="ci-txt"><b>${esc(threadTitle(x))}</b><small class="muted clamp1">${last ? esc(`${last.by === me().id ? 'You' : uN(last.by).split(' ')[0]}: ${last.text}`) : 'No messages yet'}</small></span><small class="muted">${last ? fmtRel(last.at) : ''}</small></button>`; }).join('') || '<p class="muted pad">No conversations yet.</p>'}</aside>
      <section class="chat-main">${t ? `<header class="chat-head"><button type="button" class="icon-btn back-btn" data-act="msg.close" aria-label="Back">${icon('chevronLeft')}</button><div><b>${esc(threadTitle(t))}</b><br><small class="muted">${t.members.length} member(s)</small></div></header>
        <div class="chat-posts" id="chat-posts">${(t.posts || []).map((p, i, arr) => { const mine = p.by === me().id; const showName = !mine && (i === 0 || arr[i - 1].by !== p.by); return `<div class="post ${mine ? 'mine' : ''}">${showName ? `<small class="post-name">${esc(uN(p.by))}</small>` : ''}<div class="bubble">${esc(p.text)}</div><small class="post-time">${fmtStamp(p.at)}${p.offline ? ' · sent offline' : ''}</small></div>`; }).join('') || '<p class="muted pad">Say hello.</p>'}</div>
        <form class="chat-compose" data-submit="msg.send"><textarea id="chat-in" rows="2" placeholder="Write a message…" aria-label="Message"></textarea><button type="submit" class="btn btn-primary">${icon('send', 16)}<span>Send</span></button></form>` : `<div class="pad">${empty('Choose a conversation', 'Or start a new one with the button above.')}</div>`}</section>
    </div>`;
  },
  mount() { const p = document.getElementById('chat-posts'); if (p) p.scrollTop = p.scrollHeight; },
});
on('msg', {
  open: (el) => { msg.thread = el.dataset.id; nav.refresh(); setTimeout(() => document.getElementById('chat-in')?.focus(), 50); },
  close: () => { msg.thread = null; nav.refresh(); },
  send: () => {
    const inp = document.getElementById('chat-in'); const text = inp.value.trim(); if (!text) return;
    const t = V.get('threads', msg.thread);
    inp.value = '';
    put('threads', { ...t, posts: [...(t.posts || []), { id: uid('m'), by: me().id, at: Date.now(), text, offline: !navigator.onLine }], readBy: { ...(t.readBy || {}), [me().id]: Date.now() } }, false);
    notify(t.members.filter((m) => m !== me().id), { title: `${me().name} · ${t.kind === 'channel' ? t.title : 'direct message'}`, body: text.slice(0, 120), link: '#/messages', kind: 'message' });
  },
  new: () => {
    const people = V.all('users').filter((u) => u.id !== me().id && (role() !== 'student_leader' || STAFF_ROLES.includes(u.role)));
    formModal({
      title: 'New message', fields: [{ key: 'to', label: 'To', type: 'multi', options: people.map((u) => ({ value: u.id, label: `${u.name} · ${u.title || ROLES[u.role].label}` })), required: true, wide: true }, { key: 'title', label: 'Group name (for 3+ people)', placeholder: 'Optional' }, { key: 'text', label: 'Message', type: 'textarea', rows: 3, required: true, wide: true }],
      submitLabel: 'Send',
      onSubmit: (v) => {
        const members = [me().id, ...v.to].sort();
        let t = V.all('threads').find((x) => x.kind === 'dm' && x.members.slice().sort().join() === members.join());
        const post = { id: uid('m'), by: me().id, at: Date.now(), text: v.text };
        t = put('threads', t ? { ...t, posts: [...t.posts, post] } : { kind: v.to.length > 1 && v.title ? 'channel' : 'dm', title: v.title || '', members, posts: [post], readBy: { [me().id]: Date.now() } }, false);
        notify(v.to, { title: `Message from ${me().name}`, body: v.text.slice(0, 120), link: '#/messages', kind: 'message' });
        msg.thread = t.id; nav.go('#/messages');
      },
    });
  },
});

// ------------------------------------------------------------------ emergency notices
const LEVEL_TONE = { Drill: 'sky', Alert: 'peach', Critical: 'rose' };
const PRESETS = {
  'Fire evacuation': 'Evacuate now using the nearest exit. Teachers take the class register. Assemble by house on the main ground. Do not use the lifts.',
  'Lockdown': 'Lock doors, close blinds, keep students away from windows and stay silent. Wait for the all-clear from the Principal\'s office.',
  'Weather: early dismissal': 'School closes early today due to severe weather. Buses leave at 12:00. Parents have been informed.',
  'Medical emergency': 'Keep corridors near the medical room clear. First-aid team to the medical room. Classes continue as normal.',
};
register('emergency', {
  render() {
    const all = [...V.all('emergencies')].sort((a, b) => b.at - a.at);
    const active = all.filter((e) => e.active);
    const staff = V.all('users').filter((u) => STAFF_ROLES.includes(u.role));
    return `<div class="page-head"><div><h1>Emergency Notices</h1><p>Issue a notice that appears instantly on every screen in School OS until it is resolved, with acknowledgement tracking${can('emergency', 'full') ? ' and optional email to all staff' : ''}.</p></div><div class="head-actions">${can('emergency', 'full') ? btn('Issue notice', 'em.new', { kind: 'danger', ic: 'alert', attrs: 'data-tour="em-new"' }) : ''}</div></div>
    ${active.length ? active.map((e) => { const acks = Object.keys(e.acks || {}); return `<section class="card em-card em-${e.level.toLowerCase()}"><div class="em-head">${chip(e.level, LEVEL_TONE[e.level])}<h3>${esc(e.title)}</h3><small class="muted">${esc(uN(e.by))} · ${fmtStamp(e.at)}</small></div><p class="prewrap">${esc(e.body)}</p>
      <div class="em-progress"><b>${acks.filter((id) => staff.some((s) => s.id === id)).length}/${staff.length}</b> staff acknowledged<div class="chips-wrap">${staff.filter((s) => !acks.includes(s.id)).slice(0, 18).map((s) => chip(s.name, 'gray')).join('')}</div></div>
      <div class="mini-actions">${!e.acks?.[me().id] ? btn('Acknowledge', 'em.ack', { kind: 'primary', ic: 'tick', attrs: `data-id="${e.id}"` }) : chip('You acknowledged', 'mint')}${can('emergency', 'full') ? btn('Resolve (all clear)', 'em.resolve', { kind: 'secondary', ic: 'flag', attrs: `data-id="${e.id}"` }) : ''}</div></section>`; }).join('') : `<div class="all-clear big">${icon('shield', 24)}<span>No active emergency notices.</span></div>`}
    <h3 class="section-title">History</h3>
    ${table({ cols: [{ label: 'Issued', html: (e) => fmtStamp(e.at) }, { label: 'Notice', html: (e) => `${chip(e.level, LEVEL_TONE[e.level])} <b>${esc(e.title)}</b>` }, { label: 'By', html: (e) => esc(uN(e.by)) }, { label: 'Acknowledged', html: (e) => String(Object.keys(e.acks || {}).length) }, { label: 'Status', html: (e) => (e.active ? statusChip('Open') : `${chip('Resolved', 'mint')}<br><small class="muted">${fmtStamp(e.resolvedAt)}</small>`) }], rows: all })}`;
  },
});
on('em', {
  new: () => formModal({
    title: 'Issue emergency notice', intro: 'Everyone using School OS sees this immediately as a banner until you resolve it.',
    fields: [{ key: 'preset', label: 'Start from', type: 'select', options: Object.keys(PRESETS) }, { key: 'level', label: 'Level', type: 'select', options: ['Drill', 'Alert', 'Critical'], required: true, default: 'Alert' }, { key: 'title', label: 'Title', required: true, wide: true }, { key: 'body', label: 'Instructions', type: 'textarea', rows: 4, required: true, wide: true }, { key: 'email', label: 'Email', type: 'toggle', text: 'Also email every staff member who saved an address', default: true }],
    onMount: null, submitLabel: 'Issue now',
    onSubmit: async (v) => {
      const rec = put('emergencies', { title: v.title, body: v.body, level: v.level, by: me().id, at: Date.now(), active: true, acks: { [me().id]: Date.now() } }, `Issued ${v.level} notice: ${v.title}`);
      notify(V.all('users').map((u) => u.id).filter((id) => id !== me().id), { title: `${v.level}: ${v.title}`, body: v.body.slice(0, 140), link: '#/emergency', kind: 'emergency' });
      if (v.email) { const n = await instantEmail('emergencies', V.all('users').filter((u) => STAFF_ROLES.includes(u.role)).map((u) => u.id), { subject: `${v.level.toUpperCase()}: ${v.title}`, intro: v.body, link: 'Emergency Notices' }); toast(`Notice issued${n ? ` · emailed to ${n} staff (${mail.badge().label})` : ''}`); }
      else toast('Notice issued to everyone');
      document.dispatchEvent(new CustomEvent('tour:done', { detail: 'em-new' }));
      return rec;
    },
  }),
  ack: (el) => { const e = V.get('emergencies', el.dataset.id); put('emergencies', { ...e, acks: { ...(e.acks || {}), [me().id]: Date.now() } }, `Acknowledged: ${e.title}`); toast('Acknowledged'); },
  resolve: async (el) => { const e = V.get('emergencies', el.dataset.id); if (!(await confirm(`Mark “${e.title}” as resolved?`, { okLabel: 'All clear' }))) return; put('emergencies', { ...e, active: false, resolvedAt: Date.now(), resolvedBy: me().id }, `Resolved notice: ${e.title}`); notify(V.all('users').map((u) => u.id), { title: `All clear: ${e.title}`, body: 'The emergency notice has been resolved.', kind: 'info' }); toast('Resolved. Banner removed for everyone.'); },
});
// preset wiring for the issue form
document.addEventListener('change', (e) => { if (e.target.id === 'f_preset' && PRESETS[e.target.value]) { const f = e.target.closest('form'); f.querySelector('[name=title]').value = e.target.value; f.querySelector('[name=body]').value = PRESETS[e.target.value]; if (e.target.value === 'Fire evacuation') f.querySelector('[name=level]').value = 'Drill'; } });

// ------------------------------------------------------------------ directory
const dir = vs('directory', { q: '', dept: '' });
register('directory', {
  render() {
    const student = role() === 'student_leader';
    let people = V.all('users').filter((u) => STAFF_ROLES.includes(u.role) || (!student && u.role === 'student_leader'));
    const depts = [...new Set(people.map((u) => u.department))].sort();
    if (dir.dept) people = people.filter((u) => u.department === dir.dept);
    if (dir.q) { const q = dir.q.toLowerCase(); people = people.filter((u) => `${u.name} ${u.title} ${u.department} ${(u.subjects || []).map(subjName).join(' ')} ${u.classTeacherOf || ''}`.toLowerCase().includes(q)); }
    people.sort((a, b) => ['principal', 'vice_principal', 'coordinator', 'teacher', 'admin_staff', 'student_leader'].indexOf(a.role) - ['principal', 'vice_principal', 'coordinator', 'teacher', 'admin_staff', 'student_leader'].indexOf(b.role) || a.name.localeCompare(b.name));
    return `<div class="page-head"><div><h1>Staff Directory</h1><p>Find anyone by name, subject, department or class.</p></div><div class="head-actions">${can('directory', 'edit') ? btn('CSV', 'dir.csv', { ic: 'download' }) : ''}</div></div>
    <div class="toolbar"><label class="search-box">${icon('search', 16)}<input id="dir-q" type="search" placeholder="Search people, subjects, classes…" value="${esc(dir.q)}" data-input="dir.q" aria-label="Search"></label><select data-change="dir.dept" aria-label="Department"><option value="">All departments</option>${depts.map((d) => `<option ${d === dir.dept ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select><span class="grow"></span><span class="muted">${people.length} people</span></div>
    <div class="people-grid">${people.map((u) => { const c = V.get('checkins', `${today()}_${u.id}`); const l = leaveOn(V, u.id, today()); return `<article class="card person dir">${avatar(u, 46)}<div class="person-txt"><b>${esc(u.salutation ? u.salutation + ' ' : '')}${esc(u.name)}</b><small>${esc(u.title || ROLES[u.role].label)}</small><small class="muted">${esc(u.department)}${u.classTeacherOf ? ` · Class teacher ${esc(u.classTeacherOf)}` : ''}</small>
      <span class="dir-meta">${(u.subjects || []).map((s) => chip(subjName(s), 'lav')).join('')}${STAFF_ROLES.includes(u.role) ? (l ? chip('On leave', 'peach') : c?.inAt ? chip('In school', 'mint') : '') : ''}</span>
      ${!student ? `<small class="muted">${icon('mail', 12)} ${esc(u.email || '')}${u.phone ? ` · ${icon('phone', 12)} ${esc(u.phone)}` : ''}</small>` : ''}</div>
      ${u.id !== me().id ? `<button type="button" class="icon-btn" data-act="dir.msg" data-id="${u.id}" aria-label="Message ${esc(u.name)}" title="Message">${icon('chat', 17)}</button>` : ''}</article>`; }).join('') || empty('Nobody matches', 'Try a different search.')}</div>`;
  },
});
on('dir', {
  q: (el) => { dir.q = el.value; nav.refresh(); },
  dept: (el) => { dir.dept = el.value; nav.refresh(); },
  msg: (el) => { const members = [me().id, el.dataset.id].sort(); let t = V.all('threads').find((x) => x.kind === 'dm' && x.members.slice().sort().join() === members.join()); if (!t) t = put('threads', { kind: 'dm', members, posts: [], readBy: {} }, false); msg.thread = t.id; nav.go('#/messages'); },
  csv: () => downloadCSV(`staff-directory-${today()}`, ['Name', 'Title', 'Role', 'Department', 'Subjects', 'Class teacher of', 'Email', 'Phone'], V.all('users').filter((u) => STAFF_ROLES.includes(u.role)).map((u) => [u.name, u.title, ROLES[u.role].label, u.department, (u.subjects || []).map(subjName).join('; '), u.classTeacherOf || '', u.email, u.phone])),
});

// ------------------------------------------------------------------ calendar
const cal = vs('calendar', { month: null, day: null });
const CAT_TONE = { Holiday: 'mint', Exam: 'peach', PTM: 'sky', Meeting: 'lav', Sports: 'butter', Academic: 'lav', Cultural: 'rose', 'Co-curricular': 'sky', Leave: 'gray' };
function itemsOn(d) {
  const lead = ['principal', 'vice_principal', 'coordinator'].includes(role());
  const out = [];
  for (const e of V.all('events')) if (e.date <= d && (e.endDate || e.date) >= d && e.wf?.status !== 'rejected') out.push({ t: e.title, cat: e.category, sub: e.venue, pending: e.wf?.status === 'pending', act: `reg.open" data-mod="events" data-id="${e.id}` });
  const papers = V.all('exams').filter((x) => x.date === d);
  if (papers.length) { const bySeries = {}; papers.forEach((p) => (bySeries[p.seriesId] = [...(bySeries[p.seriesId] || []), p])); for (const [s, ps] of Object.entries(bySeries)) out.push({ t: `${V.get('examSeries', s)?.name || 'Exam'}: ${[...new Set(ps.map((p) => subjName(p.subject)))].join(', ')}`, cat: 'Exam', sub: `${ps.length} paper(s)`, act: 'ops.go" data-to="#/exams' }); }
  for (const m of V.all('meetings')) if (m.date === d && (lead || (m.attendees || []).includes(me()?.id))) out.push({ t: m.title, cat: 'Meeting', sub: `${fmtTime(m.start)} · ${m.location}`, act: `reg.open" data-mod="meetings" data-id="${m.id}` });
  for (const p of V.all('ptm')) if (p.date === d) out.push({ t: p.title, cat: 'PTM', sub: `${fmtTime(p.start)}–${fmtTime(p.end)}`, act: 'ops.go" data-to="#/ptm' });
  if (lead) for (const l of V.all('leaves')) if (l.wf?.status === 'approved' && l.from <= d && l.to >= d) out.push({ t: `${uN(l.userId)} on leave`, cat: 'Leave', sub: l.type, act: `reg.open" data-mod="leaves" data-id="${l.id}` });
  return out;
}
register('calendar', {
  render() {
    const m = (cal.month ||= today().slice(0, 7));
    const first = parseISO(m + '-01');
    const start = addDays(m + '-01', -((first.getDay() + 6) % 7));
    const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    const sel = cal.day || today();
    const label = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const selItems = itemsOn(sel);
    return `<div class="page-head"><div><h1>School Calendar</h1><p>Events, exams, PTMs, meetings and holidays in one place${['principal', 'vice_principal', 'coordinator'].includes(role()) ? ', plus staff leave' : ''}.</p></div><div class="head-actions">${btn('CSV', 'cal.csv', { ic: 'download' })}${can('events', 'own') ? btn('Add event', 'cal.add', { kind: 'primary', ic: 'plus' }) : ''}</div></div>
    <div class="grid-2-1"><section class="card cal">
      <div class="cal-head"><button type="button" class="icon-btn" data-act="cal.mv" data-d="-1" aria-label="Previous month">${icon('chevronLeft')}</button><h3>${esc(label)}</h3><button type="button" class="icon-btn" data-act="cal.mv" data-d="1" aria-label="Next month">${icon('chevronRight')}</button>${btn('Today', 'cal.today', { kind: 'ghost', size: 'sm' })}</div>
      <div class="cal-grid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="cal-dow">${d}</div>`).join('')}
      ${days.map((d) => { const it = itemsOn(d); const hol = it.some((x) => x.cat === 'Holiday'); return `<button type="button" class="cal-day ${d.slice(0, 7) !== m ? 'out' : ''} ${d === today() ? 'is-today' : ''} ${d === sel ? 'sel' : ''} ${hol ? 'hol' : ''} ${weekday(d) > 4 ? 'wkend' : ''}" data-act="cal.day" data-d="${d}" aria-label="${fmtDate(d, 'long')}, ${it.length} items"><span class="cal-n">${Number(d.slice(8))}</span>${it.slice(0, 3).map((x) => `<span class="cal-ev tone-${CAT_TONE[x.cat] || 'lav'}">${esc(x.t)}</span>`).join('')}${it.length > 3 ? `<span class="cal-more">+${it.length - 3}</span>` : ''}</button>`; }).join('')}</div>
      <div class="legend">${Object.entries(CAT_TONE).map(([k, t]) => `<span><i class="lg-${t}"></i>${esc(k)}</span>`).join('')}</div>
    </section>
    <section class="card"><h3 class="card-title">${esc(fmtDate(sel, 'long'))}</h3>${selItems.length ? `<ul class="agenda">${selItems.map((x) => `<li><button type="button" class="agenda-item" data-act="${x.act}"><span class="ag-bar tone-${CAT_TONE[x.cat] || 'lav'}"></span><span><b>${esc(x.t)}</b>${x.pending ? ' ' + chip('Pending approval', 'butter') : ''}<br><small class="muted">${esc(x.cat)}${x.sub ? ' · ' + esc(x.sub) : ''}</small></span></button></li>`).join('')}</ul>` : '<p class="muted">Nothing scheduled.</p>'}
    ${can('events', 'own') ? btn('Add event on this day', 'cal.add', { kind: 'soft', ic: 'plus', attrs: `data-d="${sel}"` }) : ''}</section></div>`;
  },
});
on('cal', {
  mv: (el) => { const d = parseISO((cal.month || today().slice(0, 7)) + '-01'); d.setMonth(d.getMonth() + Number(el.dataset.d)); cal.month = iso(d).slice(0, 7); nav.refresh(); },
  today: () => { cal.month = today().slice(0, 7); cal.day = today(); nav.refresh(); },
  day: (el) => { cal.day = el.dataset.d; nav.refresh(); },
  add: (el) => import('./registers.js').then((m) => m.openForm('events', null, { date: el.dataset.d || cal.day || today() })),
  csv: () => { const m = cal.month || today().slice(0, 7); const rows = []; for (let i = 0; i < 31; i++) { const d = addDays(m + '-01', i); if (!d.startsWith(m)) break; for (const x of itemsOn(d)) rows.push([d, x.cat, x.t, x.sub || '']); } downloadCSV(`calendar-${m}`, ['Date', 'Type', 'Title', 'Details'], rows); },
});

// ------------------------------------------------------------------ PTM
const pt = vs('ptm', { id: null });
const slotTime = (p, k) => { const t = minutes(p.start) + k * p.slotMins; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };
const slotCount = (p) => Math.floor((minutes(p.end) - minutes(p.start)) / p.slotMins);
register('ptm', {
  render() {
    const sessions = [...V.all('ptm')].sort((a, b) => b.date.localeCompare(a.date));
    const p = V.get('ptm', pt.id) || sessions[0];
    if (!p) return `<div class="page-head"><div><h1>PTM Scheduling</h1></div><div class="head-actions">${can('ptm', 'edit') ? btn('New PTM', 'ptm.new', { kind: 'primary', ic: 'plus' }) : ''}</div></div>${empty('No PTM scheduled')}`;
    pt.id = p.id;
    let teachers = p.teachers;
    if (level('ptm') === 'own') teachers = teachers.filter((t) => t === me().id);
    const n = slotCount(p);
    const booked = Object.keys(p.bookings || {}).length;
    return `<div class="page-head"><div><h1>PTM Scheduling</h1><p>Ten-minute slots per teacher, booked on behalf of parents, with attendance and remarks.</p></div><div class="head-actions"><select data-change="ptm.pick" aria-label="PTM">${sessions.map((s) => `<option value="${s.id}" ${s.id === p.id ? 'selected' : ''}>${esc(s.title)} · ${fmtDate(s.date, 'day')}</option>`).join('')}</select>${btn('Schedule PDF', 'ptm.pdf', { ic: 'download' })}${can('email', 'own') ? btn('Invite parents', 'ptm.invite', { ic: 'mail' }) : ''}${can('ptm', 'edit') ? btn('New PTM', 'ptm.new', { kind: 'primary', ic: 'plus' }) : ''}</div></div>
    <div class="kpis kpis-sm"><div class="kpi"><span class="kpi-l">Date</span><span class="kpi-v sm">${fmtDate(p.date, 'day')}</span></div><div class="kpi"><span class="kpi-l">Time</span><span class="kpi-v sm">${fmtTime(p.start)}–${fmtTime(p.end)}</span></div><div class="kpi"><span class="kpi-l">Slots booked</span><span class="kpi-v">${booked}<small>/${n * p.teachers.length}</small></span></div><div class="kpi"><span class="kpi-l">Classes</span><span class="kpi-v sm">${esc(p.sections.join(', '))}</span></div></div>
    <div class="table-wrap"><table class="tbl ptm-grid"><thead><tr><th>Time</th>${teachers.map((t) => `<th>${esc(uN(t))}<br><small class="muted">${esc(V.get('users', t)?.classTeacherOf ? 'Class teacher ' + V.get('users', t).classTeacherOf : '')}</small></th>`).join('')}</tr></thead><tbody>
    ${Array.from({ length: n }, (_, k) => `<tr><th>${fmtTime(slotTime(p, k))}</th>${teachers.map((t) => { const b = p.bookings?.[`${t}_${k}`]; return `<td>${b ? `<button type="button" class="slot slot-${(b.status || 'Booked').toLowerCase().replace(/\W/g, '')}" data-act="ptm.slot" data-k="${t}_${k}">${esc(studentName(V, b.studentId))}<br><small>${esc(b.status || 'Booked')}</small></button>` : `<button type="button" class="slot slot-free" data-act="ptm.slot" data-k="${t}_${k}" aria-label="Book ${esc(uN(t))} ${fmtTime(slotTime(p, k))}">+ Book</button>`}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div>`;
  },
});
on('ptm', {
  pick: (el) => { pt.id = el.value; nav.refresh(); },
  slot: (el) => {
    const p = V.get('ptm', pt.id); const key = el.dataset.k; const [tid, k] = [key.split('_').slice(0, -1).join('_'), Number(key.split('_').pop())];
    const b = p.bookings?.[key];
    const canEdit = can('ptm', 'edit') || tid === me().id;
    if (!canEdit) return toast('Only the office or this teacher can change this slot.', { tone: 'warn' });
    const sec = V.get('users', tid)?.classTeacherOf;
    formModal({
      title: `${uN(tid)} · ${fmtTime(slotTime(p, k))}`, size: 'sm',
      fields: [{ key: 'studentId', label: 'Student / parent', type: 'select', options: () => optStudents(sec), required: true }, { key: 'status', label: 'Status', type: 'select', options: ['Booked', 'Attended', 'No-show'], default: 'Booked' }, { key: 'remarks', label: 'Remarks', type: 'textarea', rows: 2 }],
      values: b || {}, submitLabel: b ? 'Save' : 'Book slot',
      extraActions: b ? [{ label: 'Free this slot', kind: 'ghost', onClick: () => { const bk = { ...p.bookings }; delete bk[key]; put('ptm', { ...p, bookings: bk }, `Freed PTM slot ${uN(tid)} ${slotTime(p, k)}`); toast('Slot freed'); } }] : [],
      onSubmit: (v) => {
        const dup = Object.entries(p.bookings || {}).find(([kk, x]) => kk !== key && x.studentId === v.studentId && kk.startsWith(tid + '_'));
        if (dup) throw new Error(`${studentName(V, v.studentId)} already has a slot with this teacher.`);
        put('ptm', { ...p, bookings: { ...(p.bookings || {}), [key]: v } }, `PTM ${b ? 'updated' : 'booked'}: ${studentName(V, v.studentId)} with ${uN(tid)} at ${slotTime(p, k)}`);
        toast(b ? 'Saved' : 'Slot booked');
      },
    });
  },
  new: () => formModal({
    title: 'New PTM', fields: [{ key: 'title', label: 'Title', required: true, wide: true }, { key: 'date', label: 'Date', type: 'date', required: true, default: addDays(today(), 7) }, { key: 'start', label: 'Start', type: 'time', required: true, default: '09:00' }, { key: 'end', label: 'End', type: 'time', required: true, default: '11:00' }, { key: 'slotMins', label: 'Minutes per slot', type: 'number', required: true, default: 10, min: 5 }, { key: 'sections', label: 'Classes', type: 'multi', options: () => V.all('sections').map((s) => ({ value: s.id, label: s.name })), required: true, wide: true }],
    onSubmit: (v) => {
      if (v.end <= v.start) throw new Error('End must be after start.');
      const teachers = v.sections.map((s) => V.get('sections', s)?.classTeacherId).filter(Boolean);
      const r = put('ptm', { ...v, teachers, bookings: {}, by: me().id }, `Scheduled PTM: ${v.title}`);
      put('events', { title: v.title, date: v.date, category: 'PTM', venue: 'Classrooms', inChargeId: me().id, wf: { status: 'approved', step: 2, trail: [] } }, false);
      notify(teachers, { title: `PTM scheduled: ${fmtDate(v.date, 'day')}`, body: `${fmtTime(v.start)}–${fmtTime(v.end)} for ${v.sections.join(', ')}`, link: '#/ptm', kind: 'info' });
      pt.id = r.id; toast('PTM created with slots for each class teacher');
    },
  }),
  invite: () => { const p = V.get('ptm', pt.id); const st = vs('email'); st.draft = { id: null, to: V.all('students').filter((s) => p.sections.includes(s.section)).map((s) => ({ email: s.guardianEmail, name: `Parent of ${s.name}`, studentName: s.name, studentId: s.id })), subject: 'Parent–Teacher Meeting on {{date}}', body: V.get('emailTemplates', 'tpl_ptm')?.body || '', template: 'tpl_ptm', scheduleAt: '', vars: { date: fmtDate(p.date, 'long'), class: p.sections.join(', ') } }; st.tab = 'compose'; nav.go('#/email'); toast('Invitation drafted for every family. Review and send.'); },
  pdf: async () => {
    const p = V.get('ptm', pt.id);
    const pdf = new PDF({ title: p.title, subtitle: `${fmtDate(p.date, 'long')} · ${fmtTime(p.start)}–${fmtTime(p.end)}`, school: ws().schoolName, landscape: p.teachers.length > 4, logo: await pdfLogo(document.documentElement.dataset.logo) });
    pdf.table(['Time', ...p.teachers.map(uN)], Array.from({ length: slotCount(p) }, (_, k) => [fmtTime(slotTime(p, k)), ...p.teachers.map((t) => { const b = p.bookings?.[`${t}_${k}`]; return b ? `${studentName(V, b.studentId)}${b.status !== 'Booked' ? ` (${b.status})` : ''}` : ''; })]));
    download(`ptm-${p.date}.pdf`, pdf.output());
  },
});

// ------------------------------------------------------------------ approvals inbox
const ap = vs('approvals', { tab: 'mine' });
function allRequests() {
  const out = [];
  for (const coll of Object.keys(WORKFLOWS)) for (const r of V.all(coll)) if (r.wf) out.push({ coll, r });
  return out;
}
const reqTitle = (coll, r) => strip(CONFIGS[coll]?.columns[0].html(r) || r.title || '').slice(0, 90);
register('approvals', {
  render() {
    const u = me();
    const reqs = allRequests();
    const mine = reqs.filter(({ coll, r }) => canAct(r, coll, u));
    const pending = reqs.filter(({ r }) => r.wf.status === 'pending');
    const decided = reqs.filter(({ r }) => r.wf.trail?.some((t) => t.by === u.id)).sort((a, b) => Math.max(...b.r.wf.trail.map((t) => t.at)) - Math.max(...a.r.wf.trail.map((t) => t.at)));
    const list = ap.tab === 'mine' ? mine : ap.tab === 'all' ? pending : decided;
    return `<div class="page-head"><div><h1>Approvals</h1><p>Leave, lesson plans, events, purchases and bookings that need a decision. Requesters are notified the moment you act.</p></div></div>
    <div class="tabs">${[['mine', `Waiting for you`, mine.length], ['all', 'All pending', pending.length], ['done', 'Decided by you', decided.length]].map(([k, l, n]) => `<button type="button" class="tab ${ap.tab === k ? 'on' : ''}" data-act="ap.tab" data-t="${k}"><span>${l}</span><b class="count-pill">${n}</b></button>`).join('')}</div>
    ${list.length ? `<div class="approval-list" data-tour="approvals-list">${list.map(({ coll, r }) => { const req = r.userId || r.createdBy || r.by || r.teacherId; const stp = wfStep(r, coll); return `<article class="card appr">
      <div class="appr-main"><div class="appr-top">${chip(WORKFLOWS[coll].label, 'lav')} ${statusChip(r.wf.status === 'returned' ? 'Needs revision' : r.wf.status)}${r.wf.status === 'pending' ? `<small class="muted">Step ${r.wf.step + 1}/${WORKFLOWS[coll].steps.length}: ${esc(stp?.label || '')}</small>` : ''}</div>
        <h3><button type="button" class="link" data-act="reg.open" data-mod="${coll}" data-id="${r.id}">${esc(reqTitle(coll, r))}</button></h3>
        <p class="muted">${avatar(V.get('users', req), 22)} ${esc(uN(req))} · ${fmtRel(r.createdAt)}${coll === 'leaves' ? ` · ${esc(r.type)} · ${fmtDate(r.from, 'day')}${r.to !== r.from ? '–' + fmtDate(r.to, 'day') : ''}` : ''}${coll === 'purchases' ? ` · ₹${Number(r.estCost).toLocaleString('en-IN')}` : ''}${coll.endsWith('Booking') ? ` · ${esc(r.resource)} · ${fmtDate(r.date, 'day')} P${r.period}` : ''}</p>
        ${r.reason || r.purpose || r.description ? `<p class="clamp2">${esc(r.reason || r.purpose || r.description)}</p>` : ''}
        ${r.wf.trail?.length ? `<small class="muted">${r.wf.trail.map((t) => `${uN(t.by)}: ${t.action}${t.note ? ` (“${t.note}”)` : ''}`).map(esc).join(' → ')}</small>` : ''}</div>
      ${canAct(r, coll, u) ? `<div class="appr-acts">${btn('Approve', 'reg.wf', { kind: 'success', ic: 'tick', attrs: `data-mod="${coll}" data-id="${r.id}" data-a="approve"` })}${btn('Return', 'reg.wf', { kind: 'secondary', attrs: `data-mod="${coll}" data-id="${r.id}" data-a="return"` })}${btn('Reject', 'reg.wf', { kind: 'ghost', attrs: `data-mod="${coll}" data-id="${r.id}" data-a="reject"` })}</div>` : ''}
    </article>`; }).join('')}</div>` : `<div class="all-clear big">${icon('stamp', 24)}<span>${ap.tab === 'mine' ? 'Nothing is waiting for your decision.' : 'Nothing here.'}</span></div>`}`;
  },
});
on('ap', { tab: (el) => { ap.tab = el.dataset.t; nav.refresh(); } });
export const approvalsWaiting = () => allRequests().filter(({ coll, r }) => canAct(r, coll, me())).length;
