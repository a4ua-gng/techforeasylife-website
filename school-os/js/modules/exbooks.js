// Exercise-book tracker: student-wise submissions, corrections, returns, missing copies
// and a chain of custody for every bundle, so "I submitted it!" disputes can be settled with records.
import { V, me, role, can, level, put, focusDay, today, ws, uid, notify } from '../store.js';
import { register, vs, nav, live } from '../registry.js';
import { esc, icon, chip, statusChip, subjChip, btn, toast, modal, confirm, table, empty, fmtStamp, on, formModal, drawer, download, downloadCSV } from '../ui.js';
import { SUBJECTS, subjName, fmtDate, userName, addDays, bookStatusLabel } from '../shared/core.js';
import { splitBar } from '../charts.js';
import { PDF, pdfLogo } from '../pdf.js';

const st = vs('exbooks', { section: null, subject: null, round: null, sel: [] });
const ST = [['submitted', 'Submitted', '#7FA8D9'], ['corrected', 'Corrected', '#9C8AD8'], ['returned', 'Returned', '#5FB394'], ['missing', 'Missing', '#E08A8F'], ['pending', 'Not submitted', '#C9C3D6']];
const COLORS = Object.fromEntries(ST.map(([k, , c]) => [k, c]));
const ACTION_LABEL = { submitted: 'Submitted', corrected: 'Corrected', returned: 'Returned to student', missing: 'Marked missing', pending: 'Reset to not submitted', dispute: 'Dispute raised', resolved: 'Dispute resolved', exempt: 'Exempted', note: 'Note' };
const nowISO = () => { const d = new Date(); return `${today()}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function pairs() {
  const u = me();
  const out = new Set();
  if (role() === 'student_leader') { for (const subj of ['ENG', 'MAT', 'SCI', 'SST', 'HIN', 'SKT', 'CS']) out.add(`${u.section}|${subj}`); return [...out]; }
  if (can('exbooks', 'edit') || level('exbooks') === 'view') { for (const s of V.all('sections')) for (const subj of ['ENG', 'MAT', 'SCI', 'SST', 'HIN', 'SKT', 'CS']) out.add(`${s.id}|${subj}`); return [...out]; }
  for (const t of V.all('timetable')) for (const d of t.grid) for (const s of d) if (s.t === u.id && !['PE', 'MUS', 'LIB'].includes(s.s)) out.add(`${t.id}|${s.s}`);
  return [...out].sort();
}
const canEditRound = (r) => can('exbooks', 'edit') || (level('exbooks') === 'own' && role() === 'teacher' && r.teacherId === me().id);
const isMonitor = (r) => role() === 'student_leader' && me().section === r.sectionId;

function logEntry(r, sid, action, note = '') { return [...(r.log || []), { at: Date.now(), atISO: nowISO(), by: me().id, sid, action, note, online: navigator.onLine }]; }
function setStatus(r, sids, stt, note = '') {
  const entries = structuredClone(r.entries);
  let log = r.log || [];
  for (const sid of sids) {
    if (entries[sid]?.st === stt) continue;
    entries[sid] = { ...(entries[sid] || {}), st: stt, at: nowISO(), note: note || entries[sid]?.note || '', dispute: stt === 'pending' ? entries[sid]?.dispute : false };
    log = [...log, { at: Date.now(), atISO: nowISO(), by: me().id, sid, action: stt, note, online: navigator.onLine }];
  }
  const allBack = Object.values(entries).every((e) => ['returned', 'exempt', 'missing'].includes(e.st));
  put('exbooks', { ...r, entries, log, closed: allBack && Object.values(entries).some((e) => e.st === 'returned') ? true : r.closed && allBack }, `${bookStatusLabel[stt] || stt}: ${sids.length} notebook(s) · ${r.sectionId} ${subjName(r.subject)} · ${r.title}`);
}

function roundCard(r) {
  const e = Object.values(r.entries || {});
  const c = (k) => e.filter((x) => x.st === k).length;
  const disputes = e.filter((x) => x.dispute).length;
  const overdue = !r.closed && r.dueReturn && r.dueReturn < today() && (c('submitted') + c('corrected'));
  return `<button type="button" class="card round ${st.round === r.id ? 'on' : ''}" data-act="xb.open" data-id="${r.id}">
    <div class="round-top"><b>${esc(r.title)}</b>${r.closed ? chip('Closed', 'mint') : overdue ? chip('Return overdue', 'rose') : chip('Open', 'lav')}</div>
    <small class="muted">${esc(r.notebook)} · collected ${fmtDate(r.collectedOn, 'day')}${r.dueReturn ? ` · return by ${fmtDate(r.dueReturn, 'day')}` : ''}</small>
    <div class="mini-split">${ST.map(([k, , col]) => (c(k) ? `<span style="flex:${c(k)};background:${col}" title="${bookStatusLabel[k]}: ${c(k)}"></span>` : '')).join('')}</div>
    <small>${c('returned')} returned · ${c('submitted') + c('corrected')} with teacher · ${c('missing')} missing${disputes ? ` · <b class="err-text">${disputes} dispute</b>` : ''}</small>
  </button>`;
}

function roundView(r) {
  const studs = V.all('students').filter((s) => s.section === r.sectionId).sort((a, b) => a.roll - b.roll);
  const e = r.entries || {};
  const editable = canEditRound(r);
  const monitor = isMonitor(r);
  const counts = Object.fromEntries(ST.map(([k]) => [k, studs.filter((s) => (e[s.id]?.st || 'pending') === k).length]));
  const lastCount = [...(r.custody || [])].reverse().find((c) => c.count != null)?.count;
  const withTeacher = counts.submitted + counts.corrected + counts.returned;
  const mismatch = lastCount != null && !r.closed && lastCount !== counts.submitted + counts.corrected && counts.returned === 0;
  const sel = new Set(st.sel);
  return `<section class="card round-detail">
    <div class="round-head"><div><h3>${esc(r.title)}</h3><p class="muted">${esc(V.get('sections', r.sectionId)?.name)} · ${subjChip(r.subject)} · ${esc(r.notebook)} · teacher ${esc(userName(V, r.teacherId))}</p></div>
      <div class="head-actions">${btn('Register PDF', 'xb.pdf', { ic: 'download', attrs: `data-id="${r.id}"` })}${btn('CSV', 'xb.csv', { ic: 'download', attrs: `data-id="${r.id}"` })}${editable ? btn('Edit', 'xb.edit', { kind: 'ghost', ic: 'edit', attrs: `data-id="${r.id}"` }) : ''}</div></div>
    ${splitBar(ST.map(([k, l, c]) => ({ label: l, value: counts[k], color: c })), { title: 'Notebook status' })}
    ${mismatch ? `<div class="callout callout-rose">${icon('alert', 18)}<div><b>Count mismatch.</b> The last hand-over recorded <b>${lastCount}</b> notebooks, but ${counts.submitted + counts.corrected} ${counts.submitted + counts.corrected === 1 ? 'is' : 'are'} marked as with the teacher. Recount before returning.</div></div>` : ''}
    <div class="grid-2-1 tight">
      <div>
        ${editable || monitor ? `<div class="toolbar sticky-bar bulk ${sel.size ? 'has-sel' : ''}"><label class="chk"><input type="checkbox" data-act="xb.selAll" ${sel.size === studs.length ? 'checked' : ''} aria-label="Select all"> <span>${sel.size ? `${sel.size} selected` : 'Select'}</span></label>
          ${sel.size ? `${(editable ? ['submitted', 'corrected', 'returned', 'missing'] : ['submitted']).map((k) => btn(bookStatusLabel[k], 'xb.bulk', { kind: 'soft', size: 'sm', attrs: `data-st="${k}" data-id="${r.id}"` })).join('')}` : `<span class="muted">Tick students, then choose what happened.</span>`}
          <span class="grow"></span>${editable && counts.pending ? btn(`All remaining submitted`, 'xb.restSubmitted', { kind: 'ghost', size: 'sm', attrs: `data-id="${r.id}"` }) : ''}</div>` : ''}
        <div class="roster" data-tour="xb-roster">${studs.map((s) => { const en = e[s.id] || { st: 'pending' }; return `<div class="roster-row ${en.dispute ? 'is-dispute' : ''} st-${en.st}">
          ${editable || monitor ? `<input type="checkbox" class="row-chk" data-act="xb.sel" data-s="${s.id}" ${sel.has(s.id) ? 'checked' : ''} aria-label="Select ${esc(s.name)}">` : ''}
          <span class="roll">${s.roll}</span><span class="nm">${esc(s.name)}${en.dispute ? ` ${chip('Dispute', 'rose')}` : ''}${en.note ? `<small class="muted"> · ${esc(en.note)}</small>` : ''}</span>
          <span class="xb-status" style="--c:${COLORS[en.st] || '#ccc'}">${esc(bookStatusLabel[en.st] || en.st)}</span>
          ${editable ? `<span class="seg-group xb-seg">${['submitted', 'corrected', 'returned', 'missing'].map((k) => `<button type="button" class="seg ${en.st === k ? 'on' : ''}" data-act="xb.set" data-id="${r.id}" data-s="${s.id}" data-st="${k}" title="${bookStatusLabel[k]}">${k === 'submitted' ? 'In' : k === 'corrected' ? '✓' : k === 'returned' ? 'Back' : '?'}</button>`).join('')}</span>` : ''}
          <button type="button" class="icon-btn" data-act="xb.hist" data-s="${s.id}" data-sub="${r.subject}" title="Full history" aria-label="History for ${esc(s.name)}">${icon('history', 16)}</button>
        </div>`; }).join('')}</div>
        <p class="help">In = received by the teacher · ✓ = corrected · Back = returned to the student · ? = missing. Every tap is stored with your name and the time.</p>
      </div>
      <aside>
        <h4>Chain of custody</h4>
        <ol class="custody">${(r.custody || []).map((c, i) => `<li class="${c.ack ? 'ack' : 'unack'}"><span class="tl-dot"></span><div><b>${esc(c.from)}</b> → <b>${esc(c.to)}</b>${c.count != null ? ` · <b>${c.count}</b> notebooks` : ''}<br><small class="muted">${fmtStamp(c.at)}${c.by ? ' · logged by ' + esc(userName(V, c.by)) : ''}${c.note ? ` · ${esc(c.note)}` : ''}</small>
          ${c.ack ? `<br><small class="ok-text">${icon('tick', 12)} Acknowledged${c.ackBy ? ' by ' + esc(userName(V, c.ackBy)) : ''}</small>` : editable ? `<br>${btn('Acknowledge count', 'xb.ack', { kind: 'soft', size: 'sm', attrs: `data-id="${r.id}" data-i="${i}"` })}` : '<br><small class="warn-text">Awaiting teacher acknowledgement</small>'}</div></li>`).join('') || '<li class="muted">No hand-overs recorded.</li>'}</ol>
        ${editable || monitor ? btn('Record hand-over', 'xb.custody', { kind: 'secondary', ic: 'handshake', attrs: `data-id="${r.id}" data-tour="xb-custody"` }) : ''}
        <h4>Recent activity</h4>
        <ol class="timeline small">${[...(r.log || [])].reverse().slice(0, 8).map((l) => `<li><span class="tl-dot"></span><div>${esc(ACTION_LABEL[l.action] || l.action)}: <b>${esc(V.get('students', l.sid)?.name || '')}</b><br><small class="muted">${esc(userName(V, l.by))} · ${esc(l.atISO?.replace('T', ' ') || fmtStamp(l.at))}${l.note ? ' · ' + esc(l.note) : ''}</small></div></li>`).join('')}</ol>
      </aside>
    </div></section>`;
}

register('exbooks', {
  render() {
    const ps = pairs();
    if (!ps.length) return `<div class="page-head"><div><h1>Exercise Books</h1></div></div>${empty('No classes linked to you', 'Notebook tracking appears for the classes you teach.')}`;
    if (!st.section || !ps.includes(`${st.section}|${st.subject}`)) { const first = ps.find((p) => V.all('exbooks').some((r) => `${r.sectionId}|${r.subject}` === p)) || ps[0]; [st.section, st.subject] = first.split('|'); }
    const rounds = V.all('exbooks').filter((r) => r.sectionId === st.section && r.subject === st.subject).sort((a, b) => b.collectedOn.localeCompare(a.collectedOn));
    if (st.round && !rounds.some((r) => r.id === st.round)) st.round = null;
    if (!st.round && rounds[0]) st.round = rounds[0].id;
    const r = st.round ? V.get('exbooks', st.round) : null;
    const secs = [...new Set(ps.map((p) => p.split('|')[0]))];
    const subs = ps.filter((p) => p.startsWith(st.section + '|')).map((p) => p.split('|')[1]);
    const all = V.all('exbooks').filter((x) => ps.includes(`${x.sectionId}|${x.subject}`));
    const flagged = all.reduce((a, x) => a + Object.values(x.entries || {}).filter((en) => en.st === 'missing' || en.dispute).length, 0);
    const overdue = all.filter((x) => !x.closed && x.dueReturn < today() && Object.values(x.entries).some((en) => ['submitted', 'corrected'].includes(en.st))).length;
    const canNew = can('exbooks', 'own') && role() !== 'student_leader' && (can('exbooks', 'edit') || ps.length);
    return `<div class="page-head"><div><h1>Exercise Books</h1><p>Record every notebook collected, corrected and returned, student by student, with a signed chain of custody. Disputes are settled by the record.</p></div>
      <div class="head-actions">${btn('Find a student', 'xb.find', { ic: 'search' })}${canNew ? btn('New collection', 'xb.new', { kind: 'primary', ic: 'plus', attrs: 'data-tour="xb-new"' }) : ''}</div></div>
    <div class="kpis kpis-sm"><div class="kpi"><span class="kpi-l">Open collections</span><span class="kpi-v">${all.filter((x) => !x.closed).length}</span></div><div class="kpi ${overdue ? 'tone-peach' : ''}"><span class="kpi-l">Returns overdue</span><span class="kpi-v">${overdue}</span></div><div class="kpi ${flagged ? 'tone-peach' : ''}"><span class="kpi-l">Missing or disputed</span><span class="kpi-v">${flagged}</span></div></div>
    <div class="toolbar"><select data-change="xb.sec" aria-label="Class">${secs.map((s) => `<option value="${s}" ${s === st.section ? 'selected' : ''}>${esc(V.get('sections', s)?.name)}</option>`).join('')}</select>
      <span class="seg-group">${subs.map((s) => `<button type="button" class="seg ${s === st.subject ? 'on' : ''}" data-act="xb.sub" data-s="${s}">${esc(subjName(s))}</button>`).join('')}</span></div>
    ${rounds.length ? `<div class="rounds">${rounds.map(roundCard).join('')}</div>${r ? roundView(r) : ''}` : empty('No notebooks collected yet', `Start a collection for ${V.get('sections', st.section)?.name} ${subjName(st.subject)} when copies come in.`, canNew ? btn('New collection', 'xb.new', { kind: 'primary', ic: 'plus' }) : '')}`;
  },
});

function studentHistory(sid, subject) {
  const s = V.get('students', sid);
  const rounds = V.all('exbooks').filter((r) => r.sectionId === s.section && (!subject || r.subject === subject)).sort((a, b) => a.collectedOn.localeCompare(b.collectedOn));
  const rows = [];
  for (const r of rounds) {
    const evs = (r.log || []).filter((l) => l.sid === sid);
    rows.push({ r, evs, cur: r.entries?.[sid] });
  }
  const body = `<p class="muted">${esc(s.section)} · Roll ${s.roll} · ${esc(s.guardian)}</p>
    <div class="toolbar"><span class="seg-group">${[['', 'All subjects'], ...Object.keys(SUBJECTS).filter((k) => rounds.some((r) => r.subject === k) || k === subject).map((k) => [k, subjName(k)])].map(([k, l]) => `<button type="button" class="seg ${k === (subject || '') ? 'on' : ''}" data-act="xb.hist" data-s="${sid}" data-sub="${k}">${esc(l)}</button>`).join('')}</span><span class="grow"></span>${btn('Evidence PDF', 'xb.evidence', { kind: 'primary', ic: 'download', attrs: `data-s="${sid}" data-sub="${subject || ''}"` })}</div>
    ${rows.map(({ r, evs, cur }) => `<div class="hist-round"><div class="hist-head"><b>${esc(r.title)}</b> ${subjChip(r.subject)} <span class="xb-status" style="--c:${COLORS[cur?.st || 'pending']}">${esc(bookStatusLabel[cur?.st || 'pending'])}</span>${cur?.dispute ? chip('Dispute', 'rose') : ''}</div>
      <small class="muted">Collected ${fmtDate(r.collectedOn, 'day')} · teacher ${esc(userName(V, r.teacherId))} · hand-over count ${r.custody?.[1]?.count ?? r.custody?.[0]?.count ?? '-'}</small>
      <ol class="timeline small">${evs.map((l) => `<li><span class="tl-dot"></span><div><b>${esc(ACTION_LABEL[l.action] || l.action)}</b>${l.note ? ` · ${esc(l.note)}` : ''}<br><small class="muted">${esc(userName(V, l.by))} · ${esc(l.atISO?.replace('T', ' ') || '')}${l.online === false ? ' · recorded offline' : ''}</small></div></li>`).join('') || '<li class="muted">No entry for this student: the notebook was never recorded as received.</li>'}</ol>
      ${canEditRound(r) ? `<div class="mini-actions">${cur?.dispute ? btn('Resolve dispute', 'xb.resolve', { kind: 'soft', size: 'sm', attrs: `data-id="${r.id}" data-s="${sid}"` }) : btn('Raise dispute', 'xb.dispute', { kind: 'ghost', size: 'sm', attrs: `data-id="${r.id}" data-s="${sid}"` })}${btn('Add note', 'xb.note', { kind: 'ghost', size: 'sm', attrs: `data-id="${r.id}" data-s="${sid}"` })}</div>` : ''}</div>`).join('') || empty('No notebook records yet')}`;
  return { title: s.name, body };
}
let histDrawer = null;
function openHistory(sid, subject) {
  const h = studentHistory(sid, subject);
  if (histDrawer && document.body.contains(histDrawer.el)) { histDrawer.setBody(h.body); return; }
  histDrawer = drawer({ title: `Notebook history · ${h.title}`, body: h.body, width: 620 });
  const upd = () => { if (!document.body.contains(histDrawer.el)) { live.delete(upd); return; } histDrawer.setBody(studentHistory(histDrawer.sid, histDrawer.sub).body); };
  live.add(upd);
  histDrawer.sid = sid; histDrawer.sub = subject;
}

on('xb', {
  sec: (el) => { st.section = el.value; st.round = null; st.sel = []; const subs = pairs().filter((p) => p.startsWith(el.value + '|')).map((p) => p.split('|')[1]); if (!subs.includes(st.subject)) st.subject = subs[0]; nav.refresh(); },
  sub: (el) => { st.subject = el.dataset.s; st.round = null; st.sel = []; nav.refresh(); },
  open: (el) => { st.round = el.dataset.id; st.sel = []; nav.refresh(); },
  sel: (el) => { const s = new Set(st.sel); el.checked ? s.add(el.dataset.s) : s.delete(el.dataset.s); st.sel = [...s]; nav.refresh(); },
  selAll: (el) => { st.sel = el.checked ? V.all('students').filter((s) => s.section === st.section).map((s) => s.id) : []; nav.refresh(); },
  set: (el) => { const r = V.get('exbooks', el.dataset.id); const cur = r.entries[el.dataset.s]?.st; setStatus(r, [el.dataset.s], cur === el.dataset.st ? 'pending' : el.dataset.st); },
  bulk: (el) => { const r = V.get('exbooks', el.dataset.id); setStatus(r, st.sel, el.dataset.st); toast(`${st.sel.length} notebook(s) marked ${bookStatusLabel[el.dataset.st].toLowerCase()}`); st.sel = []; document.dispatchEvent(new CustomEvent('tour:done', { detail: 'xb-bulk' })); },
  restSubmitted: (el) => { const r = V.get('exbooks', el.dataset.id); const ids = Object.entries(r.entries).filter(([, e]) => e.st === 'pending').map(([k]) => k); setStatus(r, ids, 'submitted'); toast(`${ids.length} marked as submitted`); },
  new: () => {
    const ps = pairs();
    formModal({
      title: 'New notebook collection', intro: 'Everyone starts as “Not submitted”. Mark the notebooks in as they arrive, or tick all and mark them together.',
      fields: [
        { key: 'pair', label: 'Class and subject', type: 'select', options: ps.map((p) => { const [s, sub] = p.split('|'); return { value: p, label: `${V.get('sections', s)?.name} · ${subjName(sub)}` }; }), required: true, wide: true },
        { key: 'notebook', label: 'Notebook', type: 'select', options: ['Classwork', 'Homework', 'Lab record', 'Assignment file', 'Practice book'], required: true },
        { key: 'title', label: 'Work being checked', required: true, placeholder: 'e.g. Ch 7 Exercise 7.1–7.3' },
        { key: 'collectedOn', label: 'Collected on', type: 'date', required: true, default: today() },
        { key: 'dueReturn', label: 'Return by', type: 'date', required: true, default: addDays(today(), 3) },
        { key: 'monitorCount', label: 'Count handed over (optional)', type: 'number', min: 0, help: 'If the class monitor brought a bundle, record how many.' },
      ],
      values: { pair: `${st.section}|${st.subject}` },
      submitLabel: 'Start collection',
      onSubmit: (v) => {
        const [sectionId, subject] = v.pair.split('|');
        const teacherId = role() === 'teacher' ? me().id : V.all('timetable').find((t) => t.id === sectionId)?.grid.flat().find((s) => s.s === subject)?.t || me().id;
        const entries = Object.fromEntries(V.all('students').filter((s) => s.section === sectionId).map((s) => [s.id, { st: 'pending', at: nowISO(), note: '' }]));
        const custody = v.monitorCount != null ? [{ at: Date.now(), from: `Class monitor, ${sectionId}`, to: userName(V, teacherId), count: v.monitorCount, note: 'Bundle received', by: me().id, ack: role() === 'teacher', ackBy: role() === 'teacher' ? me().id : null }] : [];
        const r = put('exbooks', { id: uid('xb'), sectionId, subject, notebook: v.notebook, title: v.title, collectedOn: v.collectedOn, dueReturn: v.dueReturn, teacherId, entries, custody, log: [], closed: false }, `Started notebook collection: ${sectionId} ${subjName(subject)} · ${v.title}`);
        Object.assign(st, { section: sectionId, subject, round: r.id, sel: [] });
        toast('Collection started. Tick the notebooks you received.');
        document.dispatchEvent(new CustomEvent('tour:done', { detail: 'xb-new' }));
      },
    });
  },
  edit: (el) => {
    const r = V.get('exbooks', el.dataset.id);
    formModal({ title: 'Edit collection', size: 'sm', fields: [{ key: 'title', label: 'Work being checked', required: true }, { key: 'dueReturn', label: 'Return by', type: 'date', required: true }, { key: 'closed', label: 'Closed', type: 'toggle', text: 'Collection closed' }], values: r, onSubmit: (v) => { put('exbooks', { ...r, ...v }, `Edited notebook collection ${r.title}`); toast('Saved'); } });
  },
  custody: (el) => {
    const r = V.get('exbooks', el.dataset.id);
    const teacher = userName(V, r.teacherId);
    const inHand = Object.values(r.entries).filter((e) => ['submitted', 'corrected'].includes(e.st)).length;
    formModal({
      title: 'Record a hand-over', size: 'md', intro: 'Log every time the bundle changes hands. Counting together and acknowledging prevents “it was in the pile” disputes.',
      fields: [
        { key: 'from', label: 'From', type: 'select', options: [`Students of ${r.sectionId}`, `Class monitor, ${r.sectionId}`, teacher, 'Staffroom cupboard', 'Coordinator'], required: true },
        { key: 'to', label: 'To', type: 'select', options: [teacher, `Class monitor, ${r.sectionId}`, `Students of ${r.sectionId}`, 'Staffroom cupboard', 'Coordinator'], required: true },
        { key: 'count', label: 'Number of notebooks', type: 'number', required: true, min: 0, default: inHand || Object.keys(r.entries).length },
        { key: 'note', label: 'Note', placeholder: 'e.g. Counted together at the staffroom door' },
      ],
      values: isMonitor(r) ? { from: `Class monitor, ${r.sectionId}`, to: teacher } : {},
      submitLabel: 'Record hand-over',
      onSubmit: (v) => {
        if (v.from === v.to) throw new Error('“From” and “To” must be different.');
        const ack = role() === 'teacher' && v.to === teacher;
        put('exbooks', { ...r, custody: [...(r.custody || []), { at: Date.now(), ...v, by: me().id, ack, ackBy: ack ? me().id : null }] }, `Hand-over: ${v.from} → ${v.to}, ${v.count} notebooks (${r.sectionId} ${subjName(r.subject)})`);
        if (!ack && v.to === teacher) notify([r.teacherId], { title: `${v.count} ${subjName(r.subject)} notebooks handed to you`, body: `${r.sectionId} · ${r.title}. Please acknowledge the count.`, link: '#/exbooks', kind: 'task' });
        toast('Hand-over recorded');
        document.dispatchEvent(new CustomEvent('tour:done', { detail: 'xb-custody' }));
      },
    });
  },
  ack: (el) => { const r = V.get('exbooks', el.dataset.id); const c = structuredClone(r.custody); c[Number(el.dataset.i)] = { ...c[Number(el.dataset.i)], ack: true, ackBy: me().id, ackAt: Date.now() }; put('exbooks', { ...r, custody: c }, `Acknowledged hand-over count of ${c[Number(el.dataset.i)].count} (${r.sectionId} ${subjName(r.subject)})`); toast('Count acknowledged'); },
  hist: (el) => openHistory(el.dataset.s, el.dataset.sub || null),
  dispute: (el) => {
    const r = V.get('exbooks', el.dataset.id);
    formModal({ title: 'Raise a dispute', size: 'sm', fields: [{ key: 'note', label: 'What does the student or parent say?', type: 'textarea', rows: 3, required: true }], submitLabel: 'Record dispute', onSubmit: (v) => { const entries = structuredClone(r.entries); entries[el.dataset.s] = { ...entries[el.dataset.s], dispute: true, note: v.note }; put('exbooks', { ...r, entries, log: logEntry(r, el.dataset.s, 'dispute', v.note) }, `Dispute raised for ${V.get('students', el.dataset.s)?.name} (${r.title})`); toast('Dispute recorded with the full history'); } });
  },
  resolve: (el) => {
    const r = V.get('exbooks', el.dataset.id);
    formModal({ title: 'Resolve dispute', size: 'sm', fields: [{ key: 'outcome', label: 'Outcome', type: 'select', options: ['Found in bundle: now submitted', 'Not received: student to resubmit', 'Lost after hand-over: teacher to follow up', 'Exempted'], required: true }, { key: 'note', label: 'Note', type: 'textarea', rows: 2 }], submitLabel: 'Resolve', onSubmit: (v) => {
      const map = { 'Found in bundle: now submitted': 'submitted', 'Not received: student to resubmit': 'pending', 'Lost after hand-over: teacher to follow up': 'missing', Exempted: 'exempt' };
      const entries = structuredClone(r.entries); entries[el.dataset.s] = { ...entries[el.dataset.s], dispute: false, st: map[v.outcome], note: v.note || v.outcome, at: nowISO() };
      put('exbooks', { ...r, entries, log: logEntry(r, el.dataset.s, 'resolved', `${v.outcome}${v.note ? ' · ' + v.note : ''}`) }, `Dispute resolved for ${V.get('students', el.dataset.s)?.name}: ${v.outcome}`);
      toast('Dispute resolved');
    } });
  },
  note: (el) => { const r = V.get('exbooks', el.dataset.id); formModal({ title: 'Add a note', size: 'sm', fields: [{ key: 'note', label: 'Note', type: 'textarea', rows: 2, required: true }], onSubmit: (v) => { const entries = structuredClone(r.entries); entries[el.dataset.s] = { ...entries[el.dataset.s], note: v.note }; put('exbooks', { ...r, entries, log: logEntry(r, el.dataset.s, 'note', v.note) }, `Note added for ${V.get('students', el.dataset.s)?.name}`); } }); },
  find: () => {
    const opts = V.all('students').filter((s) => pairs().some((p) => p.startsWith(s.section + '|'))).sort((a, b) => a.name.localeCompare(b.name));
    modal({ title: 'Find a student', size: 'md', body: `<input type="search" class="pick-filter" placeholder="Type a name…" aria-label="Student name" autofocus><div class="pick-list">${opts.map((s) => `<button type="button" class="pick-row" data-s="${s.id}">${esc(s.name)} <small class="muted">${esc(s.section)} · Roll ${s.roll}</small></button>`).join('')}</div>`, onMount: (el, close) => { el.querySelector('.pick-filter').oninput = (e) => { const q = e.target.value.toLowerCase(); el.querySelectorAll('.pick-row').forEach((b) => (b.style.display = b.textContent.toLowerCase().includes(q) ? '' : 'none')); }; el.querySelectorAll('.pick-row').forEach((b) => (b.onclick = () => { close(); openHistory(b.dataset.s, null); })); } });
  },
  csv: (el) => { const r = V.get('exbooks', el.dataset.id); const studs = V.all('students').filter((s) => s.section === r.sectionId).sort((a, b) => a.roll - b.roll); downloadCSV(`notebooks-${r.sectionId}-${r.subject}-${r.collectedOn}`, ['Roll', 'Student', 'Status', 'Last updated', 'Note', 'Dispute'], studs.map((s) => { const e = r.entries[s.id] || {}; return [s.roll, s.name, bookStatusLabel[e.st || 'pending'], e.at || '', e.note || '', e.dispute ? 'Yes' : '']; })); },
  pdf: async (el) => {
    const r = V.get('exbooks', el.dataset.id);
    const studs = V.all('students').filter((s) => s.section === r.sectionId).sort((a, b) => a.roll - b.roll);
    const pdf = new PDF({ title: `Notebook register · ${r.sectionId} ${subjName(r.subject)}`, subtitle: `${r.title} · ${r.notebook} · collected ${fmtDate(r.collectedOn, 'long')} · teacher ${userName(V, r.teacherId)}`, school: ws().schoolName, logo: await pdfLogo(document.documentElement.dataset.logo) });
    const c = (k) => studs.filter((s) => (r.entries[s.id]?.st || 'pending') === k).length;
    pdf.kpis([{ label: 'Submitted', value: c('submitted') + c('corrected') + c('returned') }, { label: 'Corrected', value: c('corrected') + c('returned') }, { label: 'Returned', value: c('returned'), bg: '#E6F5EE' }, { label: 'Missing', value: c('missing'), bg: '#FBE6EA' }]);
    pdf.heading('Chain of custody');
    pdf.table(['When', 'From', 'To', 'Count', 'Acknowledged', 'Note'], (r.custody || []).map((x) => [fmtStamp(x.at), x.from, x.to, x.count ?? '', x.ack ? 'Yes' : 'No', x.note || '']), { widths: [0.16, 0.2, 0.2, 0.08, 0.12, 0.24] });
    pdf.heading('Students');
    pdf.table(['Roll', 'Student', 'Status', 'Updated', 'Note'], studs.map((s) => { const e = r.entries[s.id] || {}; return [s.roll, s.name, bookStatusLabel[e.st || 'pending'] + (e.dispute ? ' (dispute)' : ''), (e.at || '').replace('T', ' '), e.note || '']; }), { widths: [0.07, 0.3, 0.18, 0.17, 0.28] });
    pdf.signature(['Subject teacher', 'Class monitor', 'Coordinator']);
    download(`notebook-register-${r.sectionId}-${r.subject}.pdf`, pdf.output());
  },
  evidence: async (el) => {
    const s = V.get('students', el.dataset.s), sub = el.dataset.sub || null;
    const rounds = V.all('exbooks').filter((r) => r.sectionId === s.section && (!sub || r.subject === sub)).sort((a, b) => a.collectedOn.localeCompare(b.collectedOn));
    const pdf = new PDF({ title: `Notebook record · ${s.name}`, subtitle: `${s.section} · Roll ${s.roll}${sub ? ' · ' + subjName(sub) : ''} · prepared ${fmtDate(today(), 'long')} by ${me().name}`, school: ws().schoolName, logo: await pdfLogo(document.documentElement.dataset.logo) });
    pdf.para('This record lists every recorded event for this student\'s notebooks, with who recorded it and when. Entries cannot be silently changed: each change is added to the log and to the School OS audit trail.', { color: '#6E6888' });
    for (const r of rounds) {
      pdf.heading(`${subjName(r.subject)} · ${r.title}`);
      pdf.para(`Collected ${fmtDate(r.collectedOn, 'long')} · teacher ${userName(V, r.teacherId)} · current status: ${bookStatusLabel[r.entries?.[s.id]?.st || 'pending']}${r.entries?.[s.id]?.dispute ? ' (under dispute)' : ''} · hand-over counts: ${(r.custody || []).map((c) => c.count).filter((x) => x != null).join(' / ') || '-'}`);
      const evs = (r.log || []).filter((l) => l.sid === s.id);
      pdf.table(['When', 'Event', 'Recorded by', 'Note'], evs.length ? evs.map((l) => [(l.atISO || '').replace('T', ' '), ACTION_LABEL[l.action] || l.action, userName(V, l.by), l.note || '']) : [['-', 'No record of this notebook being received', '-', '']], { widths: [0.18, 0.22, 0.22, 0.38] });
    }
    pdf.signature(['Subject teacher', 'Coordinator', 'Parent']);
    download(`notebook-evidence-${s.name.replace(/\W+/g, '-')}.pdf`, pdf.output());
  },
});
