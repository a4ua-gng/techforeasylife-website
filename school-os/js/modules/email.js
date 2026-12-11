// Email: client service (talks to the server's Resend proxy) + the Email Workspace screen.
import { V, me, role, prefs, api, STATIC, put, remove, uid, can, ws, today, syncNow, focusDay, notify } from '../store.js';
import { register, vs, nav, live } from '../registry.js';
import { esc, icon, chip, statusChip, btn, toast, modal, confirm, table, fmtStamp, fmtRel, on, empty, formModal, drawer, optUsers } from '../ui.js';
import { emailShell, textToHtml, renderTemplate, buildBriefing, BRIEFING_KINDS } from '../shared/briefings.js';
import { ROLES, fmtDate, STAFF_ROLES, userName } from '../shared/core.js';

// ================================================================== service
const FICTIONAL = /(^|\.)(example|test|invalid|localhost)$|^example\.(com|org|net)$/i;
export const isFictional = (email) => FICTIONAL.test(String(email).split('@')[1] || '');
const EMAIL_RE = /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[a-z]{2,}$/i;
export const validEmail = (e) => EMAIL_RE.test(String(e || '').trim());

export const mail = {
  status: { mode: 'unknown', reason: 'Checking…' },
  log: [],
  listeners: new Set(),
  key: () => 'schoolos:emaillog:' + prefs.ws,
  load() { try { this.log = JSON.parse(localStorage.getItem(this.key()) || '[]'); } catch { this.log = []; } },
  save() { try { localStorage.setItem(this.key(), JSON.stringify(this.log.slice(-500))); } catch { /* full */ } this.emit(); },
  emit() { for (const f of this.listeners) f(); for (const f of live) f(); },
  async checkStatus() {
    try { this.status = await api('api/email/status'); }
    catch (e) { this.status = e.noServer ? { mode: 'local', reason: STATIC ? 'Online preview: emails are written and listed in the Outbox, never sent.' : 'No School OS server: emails are simulated in this browser.' } : e.status === 401 ? { mode: 'locked', reason: 'Enter the access code in Settings › Email & delivery.' } : { mode: 'offline', reason: 'Server unreachable. Emails wait in the outbox until you reconnect.' }; }
    this.emit();
    return this.status;
  },
  badge() {
    const s = this.status;
    if (s.mode === 'live' && s.publicDemo) return { tone: 'mint', label: 'Email: LIVE (copies to you)', detail: 'Real email via Resend. The school’s emails go to fictional people, so you get a copy of each one at the address you confirmed.' };
    if (s.mode === 'live' && s.sandbox) return { tone: 'sky', label: 'Email: LIVE (test sender)', detail: s.reason };
    if (s.mode === 'live') return { tone: 'mint', label: 'Email: LIVE via Resend', detail: `${s.reason} Sender: ${s.from}` };
    if (s.mode === 'blocked') return { tone: 'rose', label: 'Email: PAUSED', detail: s.reason };
    if (s.mode === 'demo') return { tone: 'butter', label: 'Email: DEMO (simulated)', detail: s.reason };
    if (s.mode === 'local') return { tone: 'butter', label: STATIC ? 'Email: DEMO (online preview)' : 'Email: DEMO (no server)', detail: s.reason };
    if (s.mode === 'locked') return { tone: 'peach', label: 'Email: code needed', detail: s.reason };
    if (s.mode === 'unknown') return { tone: 'gray', label: 'Email: checking…', detail: s.reason };
    return { tone: 'gray', label: 'Email: offline', detail: s.reason };
  },
  alerts() { return this.log.filter((e) => e.alert && !e.alertSeen); },
  merge(serverItems) {
    const byId = new Map(this.log.map((e) => [e.id, e]));
    let newAlerts = 0;
    for (const s of serverItems) {
      const cur = byId.get(s.id);
      if (s.alert && (!cur || !cur.alert)) newAlerts++;
      byId.set(s.id, { ...(cur || {}), ...s, html: cur?.html, alertSeen: cur?.alertSeen && cur.status === s.status });
    }
    this.log = [...byId.values()].sort((a, b) => a.createdAt - b.createdAt);
    this.save();
    if (newAlerts) {
      toast(`${newAlerts} email(s) failed to deliver. Open Email Workspace › Outbox.`, { tone: 'error' });
      notify([me()?.id], { title: 'Email delivery failure', body: `${newAlerts} message(s) bounced or failed.`, link: '#/email', kind: 'alert' });
    }
  },
  async refresh(deep = false) {
    try {
      const res = deep ? await api('api/email/refresh', { ws: prefs.ws }, { timeout: 60000 }) : await api(`api/email/log?ws=${encodeURIComponent(prefs.ws)}`);
      this.merge(res.emails || []);
    } catch { /* offline: keep local log */ }
  },
  /** messages: [{to:[emails], toNames, subject, html, text, category, scheduledAt}] */
  async send(messages) {
    const recs = messages.map((m) => ({ ...m, id: m.id || uid('em'), createdAt: Date.now(), status: 'waiting', mode: '-', requestedBy: { userId: me()?.id, role: role() }, events: [{ at: Date.now(), status: 'waiting', note: 'Saved in outbox' }] }));
    this.log.push(...recs);
    this.save();
    await this.flush(recs.map((r) => r.id));
    return recs;
  },
  async flush(ids = null) {
    const pending = this.log.filter((e) => e.status === 'waiting' && (!ids || ids.includes(e.id)));
    if (!pending.length) return;
    try {
      const res = await api('api/email/send', { ws: prefs.ws, messages: pending.map(({ id, to, toNames, subject, html, text, category, scheduledAt }) => ({ id, to, toNames, subject, html, text, category, scheduledAt })) }, { timeout: 60000 });
      this.status = { ...this.status, ...res.mode };
      for (const r of res.results) { const e = this.log.find((x) => x.id === r.id); if (e) Object.assign(e, { status: r.status, mode: r.mode, error: r.error }); }
      if (res.visitorCopy) document.dispatchEvent(new CustomEvent('visitor:copy', { detail: res.visitorCopy }));
      this.save();
      setTimeout(() => this.refresh(), 2500);
      setTimeout(() => this.refresh(), 9000);
    } catch (e) {
      if (e.noServer) {
        for (const p of pending) Object.assign(p, { status: 'simulated', mode: 'local', events: [...p.events, { at: Date.now(), status: 'simulated', note: 'No server: simulated in this browser' }] });
        this.save();
      } else if (e.status === 403 || e.status === 401) {
        for (const p of pending) Object.assign(p, { status: 'failed', error: e.message, alert: true });
        this.save();
        toast(e.message, { tone: 'error' });
      } // offline: stay "waiting"; flushed on reconnect
    }
  },
  async cancel(id) {
    const e = this.log.find((x) => x.id === id);
    try { await api('api/email/cancel', { ws: prefs.ws, id }); }
    catch (err) { if (!err.noServer) { toast(err.message, { tone: 'error' }); return; } }
    if (e) { e.status = 'canceled'; this.save(); }
    toast('Scheduled email cancelled');
  },
};
mail.load();
window.addEventListener('online', () => { mail.checkStatus(); mail.flush(); });
setInterval(() => { if (navigator.onLine) { mail.flush(); mail.refresh(); } }, 60000);

export const senderLine = () => { const u = me(); return `${u?.salutation ? u.salutation + ' ' : ''}${u?.name || ''}${u?.title ? ', ' + u.title : ''}`; };
export const baseVars = (u) => ({
  name: u ? `${u.salutation ? u.salutation + ' ' : ''}${u.name}` : 'Parent', first_name: u ? (u.salutation ? `${u.salutation} ${u.name.split(' ').slice(-1)[0]}` : u.name.split(' ')[0]) : 'Parent',
  date: fmtDate(today(), 'long'), school: ws().schoolName || '', sender: senderLine(),
});

/** Instant notifications by email, honouring each person's preferences. */
export async function instantEmail(category, userIds, { subject, intro, lines = [], link = '' }) {
  if (role() === 'student_leader') return 0; // student leaders cannot send email; staff get in-app notices
  const out = [];
  for (const id of new Set(userIds.filter(Boolean))) {
    const u = V.get('users', id), pref = V.get('notifPrefs', id);
    // Staff who have not set their own address use their directory address. In the demo those are
    // fictional (@greenfield.example): the server marks them simulated and mails the visitor one copy.
    const addr = validEmail(pref?.email) ? pref.email : u?.email;
    if (!u || !addr || !validEmail(addr) || (pref && pref[category] && !pref[category].on)) continue;
    const body = `<p style="margin:0 0 14px">Dear ${esc(baseVars(u).first_name)},</p><p style="margin:0 0 14px">${esc(intro)}</p>${lines.length ? `<ul style="padding-left:20px;margin:0 0 14px">${lines.map((l) => `<li style="margin:4px 0">${l}</li>`).join('')}</ul>` : ''}${link ? `<p style="margin:0;color:#6E6888">Open School OS › ${esc(link)} for details.</p>` : ''}`;
    const html = emailShell(ws(), { title: subject, preheader: intro, body });
    out.push({ to: [addr], toNames: [u.name], subject, html, text: `${intro}\n${lines.map((l) => '- ' + l.replace(/<[^>]+>/g, '')).join('\n')}`, category });
  }
  if (out.length) await mail.send(out);
  return out.length;
}

// ================================================================== workspace screen
const st = vs('email', { tab: 'compose', draft: null, filter: 'all', previewIdx: 0 });
const blankDraft = () => ({ id: null, to: [], subject: '', body: 'Dear {{first_name}},\n\n\n\nRegards,\n{{sender}}', template: '', scheduleAt: '', vars: {} });
const STD_VARS = ['name', 'first_name', 'date', 'school', 'sender'];
const extraVars = (d) => [...new Set([...(`${d.subject} ${d.body}`).matchAll(/\{\{\s*([a-z_]+)\s*\}\}/gi)].map((m) => m[1].toLowerCase()))].filter((v) => !STD_VARS.includes(v));
function renderFor(d, rcpt) {
  const u = rcpt?.userId ? V.get('users', rcpt.userId) : null;
  const vars = { ...baseVars(u), ...(rcpt?.studentName ? { student: rcpt.studentName, name: rcpt.name, first_name: 'Parent' } : {}), ...(d.vars || {}) };
  if (!u && !rcpt?.studentName && rcpt?.name) { vars.name = rcpt.name; vars.first_name = rcpt.name.split(' ')[0]; }
  const subject = renderTemplate(d.subject, vars);
  const html = emailShell(ws(), { title: subject || '(no subject)', preheader: renderTemplate(d.body, vars).slice(0, 90), body: textToHtml(renderTemplate(d.body, vars)) });
  return { subject, html, text: renderTemplate(d.body, vars) };
}

function modeBanner() {
  const b = mail.badge();
  const s = mail.status;
  const what = s.mode === 'live' ? 'Real emails will be delivered through Resend.' : s.mode === 'blocked' ? 'Sending is paused until the sender domain is verified.' : 'Nothing is delivered. Messages are simulated so you can explore safely.';
  return `<div class="mode-banner mode-${b.tone}">${icon(s.mode === 'live' ? 'send' : 'info', 18)}<div><strong>${esc(b.label)}</strong> · ${esc(what)}<br><small>${esc(b.detail || '')}</small></div>${can('settings', 'own') ? `<button type="button" class="btn btn-ghost sm" data-act="email.recheck">${icon('refresh', 14)}<span>Re-check</span></button>` : ''}</div>`;
}

// Update the preview pane in place while typing (a full re-render would steal the caret).
function livePreview() {
  const d = st.draft; if (!d) return;
  const shown = new Set([...document.querySelectorAll('[data-input="email.var"]')].map((x) => x.dataset.var));
  const need = extraVars(d);
  if (need.length !== shown.size || need.some((v) => !shown.has(v))) return nav.refresh(); // new merge field: show its input
  const prev = d.to.length ? d.to[Math.min(st.previewIdx, d.to.length - 1)] : { name: me()?.name, userId: me()?.id };
  const r = renderFor(d, prev);
  const subj = document.querySelector('.compose-preview .preview-subj'); if (subj) subj.textContent = r.subject || '(no subject)';
  const fr = document.querySelector('.compose-preview .preview-frame'); if (fr) fr.srcdoc = r.html;
}

function composeView() {
  const d = (st.draft ||= blankDraft());
  const tpls = V.all('emailTemplates');
  const extras = extraVars(d);
  const prev = d.to.length ? d.to[Math.min(st.previewIdx, d.to.length - 1)] : { name: me()?.name, userId: me()?.id };
  const r = renderFor(d, prev);
  const fict = d.to.filter((t) => isFictional(t.email)).length;
  return `<div class="compose">
    <div class="card compose-form">
      <div class="field"><label>To</label>
        <div class="rcpts" data-tour="email-recipients">${d.to.map((t, i) => `<span class="rcpt ${isFictional(t.email) ? 'rcpt-demo' : ''}" title="${esc(t.email)}">${esc(t.name || t.email)}<button type="button" data-act="email.rmRcpt" data-i="${i}" aria-label="Remove ${esc(t.name || t.email)}">${icon('x', 12)}</button></span>`).join('')}
        <button type="button" class="btn btn-soft sm" data-act="email.pick">${icon('plus', 14)}<span>Add recipients</span></button></div>
        ${fict ? `<small class="help warn-text">${fict} recipient(s) use fictional demo addresses (…@greenfield.example). They are never delivered, even in live mode. Add a real address to test delivery.</small>` : ''}
      </div>
      <div class="row2">
        <div class="field"><label for="em-tpl">Template</label><select id="em-tpl" data-change="email.tpl"><option value="">Choose a template…</option>${tpls.map((t) => `<option value="${t.id}" ${d.template === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="em-when">Send</label><input id="em-when" type="datetime-local" value="${esc(d.scheduleAt)}" data-input="email.when" min="${new Date(Date.now() - new Date().getTimezoneOffset() * 60e3).toISOString().slice(0, 16)}"><small class="help">Leave empty to send now.</small></div>
      </div>
      <div class="field"><label for="em-subj">Subject</label><input id="em-subj" value="${esc(d.subject)}" data-input="email.subject" placeholder="Subject line"></div>
      <div class="field"><label for="em-body">Message</label>
        <div class="md-tools"><button type="button" data-act="email.md" data-md="**" title="Bold"><b>B</b></button><button type="button" data-act="email.md" data-md="*" title="Italic"><i>I</i></button><button type="button" data-act="email.md" data-md="- " title="List">• List</button><span class="help">Merge fields: {{first_name}} {{name}} {{date}} {{school}} {{sender}}</span></div>
        <textarea id="em-body" rows="11" data-input="email.body">${esc(d.body)}</textarea></div>
      ${extras.length ? `<div class="row2">${extras.map((v) => `<div class="field"><label for="ev-${v}">{{${esc(v)}}}</label><input id="ev-${v}" value="${esc(d.vars?.[v] || '')}" data-input="email.var" data-var="${v}" placeholder="Value for ${esc(v)}"></div>`).join('')}</div>` : ''}
      <div class="compose-actions">
        ${btn('Save draft', 'email.saveDraft', { ic: 'file' })}
        ${btn('New', 'email.newDraft', { kind: 'ghost', ic: 'plus' })}
        <span class="grow"></span>
        <button type="button" class="btn btn-primary" data-act="email.send" data-tour="email-send">${icon('send', 16)}<span>${d.scheduleAt ? 'Schedule' : 'Send'}${d.to.length ? ` to ${d.to.length}` : ''}</span></button>
      </div>
    </div>
    <div class="card compose-preview">
      <div class="preview-head"><strong>Preview</strong>${d.to.length > 1 ? `<select data-change="email.previewFor" aria-label="Preview for recipient">${d.to.map((t, i) => `<option value="${i}" ${i === st.previewIdx ? 'selected' : ''}>${esc(t.name || t.email)}</option>`).join('')}</select>` : `<span class="muted">as ${esc(prev?.name || 'recipient')}</span>`}</div>
      <div class="preview-subj">${esc(r.subject || '(no subject)')}</div>
      <iframe class="preview-frame" sandbox="" title="Email preview" srcdoc="${esc(r.html)}"></iframe>
    </div>
  </div>`;
}

function outboxView() {
  const items = [...mail.log].reverse().filter((e) => st.filter === 'all' || (st.filter === 'problems' ? ['failed', 'bounced', 'complained', 'blocked'].includes(e.status) : st.filter === 'scheduled' ? e.status === 'scheduled' : e.status === st.filter));
  const counts = (f) => mail.log.filter(f).length;
  const alerts = mail.alerts();
  return `${alerts.length ? `<div class="mode-banner mode-rose">${icon('alert', 18)}<div><strong>${alerts.length} delivery failure(s)</strong><br><small>${alerts.slice(0, 3).map((a) => `${esc(a.to.join(', '))}: ${esc(a.error || a.status)}`).join('<br>')}</small></div><button type="button" class="btn btn-ghost sm" data-act="email.ackAlerts">Mark as seen</button></div>` : ''}
  <div class="toolbar">${['all', 'sent', 'delivered', 'scheduled', 'waiting', 'simulated', 'problems'].map((f) => `<button type="button" class="seg ${st.filter === f ? 'on' : ''}" data-act="email.filter" data-f="${f}">${f === 'problems' ? 'Problems' : f.replace(/^./, (c) => c.toUpperCase())} <b>${f === 'all' ? mail.log.length : f === 'problems' ? counts((e) => ['failed', 'bounced', 'complained', 'blocked'].includes(e.status)) : counts((e) => e.status === f)}</b></button>`).join('')}<span class="grow"></span>${btn('Refresh status', 'email.refresh', { ic: 'refresh', kind: 'ghost' })}</div>
  ${table({
    cols: [
      { label: 'To', html: (e) => `${esc((e.toNames?.filter(Boolean).length ? e.toNames : e.to).slice(0, 2).join(', '))}${e.to.length > 2 ? ` +${e.to.length - 2}` : ''}<br><small class="muted">${esc(e.to[0] || '')}</small>` },
      { label: 'Subject', html: (e) => `${esc(e.subject)}<br><small class="muted">${esc(e.category || '')}</small>` },
      { label: 'Mode', html: (e) => chip(e.mode === 'live' ? 'Live' : e.mode === '-' ? 'Pending' : 'Demo', e.mode === 'live' ? 'mint' : 'butter') },
      { label: 'Status', html: (e) => `${statusChip(e.status)}${e.error ? `<br><small class="${e.status === 'simulated' ? 'muted' : 'err-text'}">${esc(e.error)}</small>` : ''}` },
      { label: 'When', html: (e) => `${e.scheduledAt && e.status === 'scheduled' ? 'Scheduled ' + fmtStamp(Number(new Date(e.scheduledAt))) : fmtRel(e.sentAt || e.createdAt)}` },
      { label: '', cls: 'right', html: (e) => `${btn('View', 'email.view', { kind: 'ghost', size: 'sm', attrs: `data-id="${e.id}"` })}${e.status === 'scheduled' ? btn('Cancel', 'email.cancel', { kind: 'ghost', size: 'sm', attrs: `data-id="${e.id}"` }) : ''}${['failed', 'bounced', 'blocked'].includes(e.status) ? btn('Retry', 'email.retry', { kind: 'ghost', size: 'sm', attrs: `data-id="${e.id}"` }) : ''}` },
    ],
    rows: items,
    emptyHTML: empty('No emails yet', 'Messages you send or schedule appear here with live delivery status.'),
  })}`;
}

function draftsView() {
  const mine = V.all('emailDrafts').filter((d) => d.by === me()?.id || can('email', 'full'));
  return mine.length ? `<div class="cards">${mine.map((d) => `<div class="card mini"><div class="mini-head"><strong>${esc(d.subject || '(no subject)')}</strong>${chip(`${(d.to || []).length} recipients`, 'lav')}</div><p class="muted clamp2">${esc(d.body || '')}</p><small class="muted">By ${esc(userName(V, d.by))} · ${fmtRel(d.updatedAt)}${d.note ? ' · ' + esc(d.note) : ''}</small><div class="mini-actions">${btn('Open', 'email.openDraft', { kind: 'soft', size: 'sm', attrs: `data-id="${d.id}"` })}${btn('Delete', 'email.delDraft', { kind: 'ghost', size: 'sm', attrs: `data-id="${d.id}"` })}</div></div>`).join('')}</div>` : empty('No drafts', 'Use “Save draft” while composing to keep a message for later.');
}

function templatesView() {
  return `<div class="toolbar"><span class="muted">Templates keep wording consistent. Use {{merge_fields}} for personal details.</span><span class="grow"></span>${btn('New template', 'email.newTpl', { kind: 'primary', ic: 'plus' })}</div>
  <div class="cards">${V.all('emailTemplates').map((t) => `<div class="card mini"><div class="mini-head"><strong>${esc(t.name)}</strong>${chip(t.category || 'general', 'sky')}</div><p class="muted"><b>${esc(t.subject)}</b></p><p class="muted clamp2">${esc(t.body)}</p><div class="mini-actions">${btn('Use', 'email.useTpl', { kind: 'soft', size: 'sm', attrs: `data-id="${t.id}"` })}${can('email', 'edit') ? btn('Edit', 'email.editTpl', { kind: 'ghost', size: 'sm', attrs: `data-id="${t.id}"` }) + btn('Delete', 'email.delTpl', { kind: 'ghost', size: 'sm', attrs: `data-id="${t.id}"` }) : ''}</div></div>`).join('')}</div>`;
}

function briefingsView() {
  const b = (st.brief ||= { kind: ['principal', 'vice_principal'].includes(role()) ? 'principal' : 'morning', userId: me()?.id, date: focusDay() });
  const lead = can('email', 'full');
  const kinds = Object.entries(BRIEFING_KINDS).filter(([k]) => k !== 'principal' || ['principal', 'vice_principal'].includes(V.get('users', b.userId)?.role));
  if (!kinds.some(([k]) => k === b.kind)) b.kind = 'morning';
  const m = buildBriefing(b.kind, V, b.userId, b.date, {});
  const pref = V.get('notifPrefs', b.userId) || {};
  return `<div class="compose">
    <div class="card compose-form">
      <h3 class="card-title">Personalised briefings</h3>
      <p class="muted">School OS builds each person's briefing from live data: their periods, room changes, covers, duties, deadlines and notices. The server sends them automatically at each person's chosen time.</p>
      <div class="field"><label for="bf-k">Briefing</label><select id="bf-k" data-change="email.bkind">${kinds.map(([k, v]) => `<option value="${k}" ${k === b.kind ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></div>
      ${lead ? `<div class="field"><label for="bf-u">For</label><select id="bf-u" data-change="email.buser">${optUsers((u) => STAFF_ROLES.includes(u.role)).map((o) => `<option value="${o.value}" ${o.value === b.userId ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>` : ''}
      <div class="field"><label for="bf-d">Date</label><input id="bf-d" type="date" value="${b.date}" data-change="email.bdate"></div>
      <div class="kv"><span>Delivery address</span><b>${pref.email ? esc(pref.email) : '<span class="warn-text">Not set</span>'}</b><span>Automatic sending</span><b>${pref[b.kind === 'schedule' ? 'morning' : b.kind]?.on ? `On at ${esc(pref[b.kind === 'schedule' ? 'morning' : b.kind].time)}` : 'Off'}</b></div>
      <div class="compose-actions">${btn('Notification settings', 'email.prefs', { kind: 'ghost', ic: 'settings' })}<span class="grow"></span><button type="button" class="btn btn-primary" data-act="email.sendBrief" ${pref.email ? '' : 'disabled title="Add an email address in Settings first"'}>${icon('send', 16)}<span>Send this now</span></button></div>
      ${!pref.email && b.userId === me()?.id ? `<p class="help">Add your email address in <a href="#/settings" data-act="email.prefs">Settings › Notifications</a> to receive briefings.</p>` : ''}
    </div>
    <div class="card compose-preview"><div class="preview-head"><strong>Preview</strong><span class="muted">${esc(userName(V, b.userId))}</span></div><div class="preview-subj">${esc(m?.subject || 'Nothing to send')}</div><iframe class="preview-frame tall" sandbox="" title="Briefing preview" srcdoc="${esc(m?.html || '')}"></iframe></div>
  </div>`;
}

register('email', {
  render() {
    const tabs = [['compose', 'Compose', 'edit'], ['outbox', `Outbox`, 'send'], ['drafts', 'Drafts', 'file'], ['templates', 'Templates', 'copy'], ['briefings', 'Briefings', 'sun']];
    const body = { compose: composeView, outbox: outboxView, drafts: draftsView, templates: templatesView, briefings: briefingsView }[st.tab]();
    const fails = mail.alerts().length;
    return `<div class="page-head"><div><h1>Email Workspace</h1><p>Compose, schedule and track school email. ${STATIC ? 'In this online preview every email is simulated and listed in the Outbox.' : 'Your Resend API key stays on the server and never reaches this page.'}</p></div></div>
    ${modeBanner()}
    <div class="tabs" role="tablist">${tabs.map(([k, l, ic]) => `<button type="button" role="tab" aria-selected="${st.tab === k}" class="tab ${st.tab === k ? 'on' : ''}" data-act="email.tab" data-tab="${k}">${icon(ic, 16)}<span>${l}</span>${k === 'outbox' && fails ? `<b class="dot-badge">${fails}</b>` : ''}</button>`).join('')}</div>
    ${body}`;
  },
});

function recipientPicker() {
  const d = st.draft;
  const groups = [
    ['All staff', () => V.all('users').filter((u) => STAFF_ROLES.includes(u.role))],
    ['All teachers', () => V.all('users').filter((u) => u.role === 'teacher')],
    ['Leadership', () => V.all('users').filter((u) => ['principal', 'vice_principal', 'coordinator'].includes(u.role))],
    ['Administrative staff', () => V.all('users').filter((u) => u.role === 'admin_staff')],
    ['Class teachers', () => V.all('users').filter((u) => u.classTeacherOf)],
    ...[...new Set(V.all('users').filter((u) => u.role === 'teacher').map((u) => u.department))].map((dep) => [`${dep} department`, () => V.all('users').filter((u) => u.department === dep)]),
  ];
  const emailOf = (u) => V.get('notifPrefs', u.id)?.email || u.email;
  modal({
    title: 'Add recipients', size: 'lg',
    body: `<div class="picker">
      <section><h4>Staff groups</h4><div class="chips-wrap">${groups.map(([g], i) => `<button type="button" class="chip-btn" data-g="${i}">${esc(g)}</button>`).join('')}</div>
      <h4>Parents of a class</h4><div class="chips-wrap">${V.all('sections').map((s) => `<button type="button" class="chip-btn" data-p="${s.id}">${esc(s.name)}</button>`).join('')}</div></section>
      <section><h4>Individual people</h4><input type="search" class="pick-filter" placeholder="Search staff…" aria-label="Search staff"><div class="pick-list">${V.all('users').filter((u) => STAFF_ROLES.includes(u.role)).sort((a, b) => a.name.localeCompare(b.name)).map((u) => `<label class="multi-opt"><input type="checkbox" value="${u.id}" ${d.to.some((t) => t.userId === u.id) ? 'checked' : ''}><span>${esc(u.name)} <small class="muted">· ${esc(u.title || ROLES[u.role].label)} · ${esc(emailOf(u))}</small></span></label>`).join('')}</div></section>
      <section><h4>Real email address</h4><p class="help">Type any address (for example your own) to test genuine delivery.</p><div class="inline-form"><input type="email" class="pick-email" placeholder="name@yourschool.edu.in" aria-label="Email address"><button type="button" class="btn btn-soft pick-add">Add</button></div><p class="form-error" hidden></p></section>
    </div>`,
    onMount(el) {
      const add = (list) => {
        for (const r of list) {
          if (!d.to.some((t) => t.email === r.email)) d.to.push(r);
          if (r.userId) { const cb = el.querySelector(`.pick-list input[value="${r.userId}"]`); if (cb) cb.checked = true; }
        }
        toast(`${d.to.length} recipient(s) selected`);
      };
      el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => add(groups[b.dataset.g][1]().map((u) => ({ email: emailOf(u), name: u.name, userId: u.id })))));
      el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => add(V.all('students').filter((s) => s.section === b.dataset.p).map((s) => ({ email: s.guardianEmail, name: `Parent of ${s.name}`, studentName: s.name, studentId: s.id })))));
      el.querySelector('.pick-filter').oninput = (e) => { const q = e.target.value.toLowerCase(); el.querySelectorAll('.pick-list .multi-opt').forEach((o) => (o.style.display = o.textContent.toLowerCase().includes(q) ? '' : 'none')); };
      el.querySelector('.pick-add').onclick = () => {
        const inp = el.querySelector('.pick-email'), v = inp.value.trim().toLowerCase(), err = el.querySelector('.form-error');
        if (!validEmail(v)) { err.hidden = false; err.textContent = 'That does not look like a valid email address.'; return; }
        err.hidden = true; add([{ email: v, name: v }]); inp.value = '';
      };
    },
    actions: [{ label: 'Done', kind: 'primary', onClick: (close, el) => {
      const chosen = new Set([...el.querySelectorAll('.pick-list input:checked')].map((c) => c.value));
      d.to = d.to.filter((t) => !t.userId || chosen.has(t.userId));
      for (const id of chosen) if (!d.to.some((t) => t.userId === id)) { const u = V.get('users', id); d.to.push({ email: emailOf(u), name: u.name, userId: id }); }
      nav.refresh();
    } }],
  });
}

on('email', {
  tab: (el) => { st.tab = el.dataset.tab; if (st.tab === 'outbox') mail.refresh(); nav.refresh(); },
  pick: () => recipientPicker(),
  rmRcpt: (el) => { st.draft.to.splice(Number(el.dataset.i), 1); nav.refresh(); },
  tpl: (el) => { const t = V.get('emailTemplates', el.value); if (t) { Object.assign(st.draft, { subject: t.subject, body: t.body, template: t.id }); } nav.refresh(); },
  when: (el) => { st.draft.scheduleAt = el.value; },
  subject: (el) => { st.draft.subject = el.value; livePreview(); },
  body: (el) => { st.draft.body = el.value; livePreview(); },
  var: (el) => { (st.draft.vars ||= {})[el.dataset.var] = el.value; livePreview(); },
  previewFor: (el) => { st.previewIdx = Number(el.value); nav.refresh(); },
  md: (el) => {
    const ta = document.getElementById('em-body'); const m = el.dataset.md; const [s, e] = [ta.selectionStart, ta.selectionEnd];
    const sel = ta.value.slice(s, e) || 'text';
    const ins = m === '- ' ? sel.split('\n').map((l) => '- ' + l).join('\n') : m + sel + m;
    ta.value = ta.value.slice(0, s) + ins + ta.value.slice(e); st.draft.body = ta.value; nav.refresh();
  },
  newDraft: () => { st.draft = blankDraft(); nav.refresh(); },
  saveDraft: () => {
    const d = st.draft;
    const rec = put('emailDrafts', { id: d.id || undefined, by: me()?.id, to: d.to, subject: d.subject, body: d.body, template: d.template, scheduleAt: d.scheduleAt, vars: d.vars }, `Saved email draft “${d.subject || '(no subject)'}”`);
    d.id = rec.id; toast('Draft saved'); nav.refresh();
  },
  openDraft: (el) => { const r = V.get('emailDrafts', el.dataset.id); st.draft = { ...blankDraft(), ...r, to: r.to || [] }; st.tab = 'compose'; nav.refresh(); },
  delDraft: async (el) => { if (await confirm('Delete this draft?', { danger: true, okLabel: 'Delete' })) { remove('emailDrafts', el.dataset.id, 'Deleted email draft'); toast('Draft deleted'); } },
  send: async () => {
    const d = st.draft;
    if (!d.to.length) return toast('Add at least one recipient', { tone: 'warn' });
    if (!d.subject.trim()) return toast('Add a subject line', { tone: 'warn' });
    const missing = extraVars(d).filter((v) => !d.vars?.[v] && !(v === 'student' && d.to.every((t) => t.studentName)));
    if (missing.length) return toast(`Fill in the merge field(s): ${missing.join(', ')}`, { tone: 'warn' });
    const when = d.scheduleAt ? new Date(d.scheduleAt) : null;
    if (when && when < Date.now() - 60e3) return toast('The scheduled time is in the past', { tone: 'warn' });
    await mail.checkStatus();
    const live = mail.status.mode === 'live';
    const fict = d.to.filter((t) => isFictional(t.email));
    const ok = await confirm(`${when ? 'Schedule' : 'Send'} ${d.to.length} personalised email(s)${when ? ` for ${when.toLocaleString('en-GB')}` : ''}?`, {
      title: live ? 'Send real email' : 'Send in demo mode', okLabel: when ? 'Schedule' : 'Send',
      detail: `<div class="mode-banner mode-${live ? 'mint' : 'butter'}">${icon(live ? 'send' : 'info', 16)}<div>${live ? '<strong>Live:</strong> real messages will be delivered through Resend.' : '<strong>Demo:</strong> nothing leaves the server; delivery is simulated.'}${fict.length ? `<br><small>${fict.length} fictional demo address(es) will be ${live ? 'skipped' : 'simulated'}.</small>` : ''}</div></div>`,
    });
    if (!ok) return;
    const msgs = d.to.map((t) => { const r = renderFor(d, t); return { to: [t.email], toNames: [t.name], subject: r.subject, html: r.html, text: r.text, category: V.get('emailTemplates', d.template)?.category || 'workspace', scheduledAt: when ? when.toISOString() : null }; });
    await mail.send(msgs);
    put('audit', { id: uid('a'), at: Date.now(), userId: me()?.id, role: role(), action: 'email', coll: 'email', summary: `${when ? 'Scheduled' : 'Sent'} “${d.subject}” to ${d.to.length} recipient(s) (${live ? 'live' : 'demo'})` }, false);
    if (d.id) remove('emailDrafts', d.id, false);
    st.draft = blankDraft(); st.tab = 'outbox'; st.filter = 'all';
    toast(when ? 'Email scheduled' : live ? 'Email handed to Resend' : 'Email simulated (demo mode)');
    nav.refresh();
  },
  filter: (el) => { st.filter = el.dataset.f; nav.refresh(); },
  refresh: async () => { await mail.refresh(true); toast('Delivery status refreshed'); nav.refresh(); },
  recheck: async () => { await mail.checkStatus(); toast(mail.badge().label); nav.refresh(); },
  ackAlerts: async () => { for (const e of mail.log) if (e.alert) e.alertSeen = true; mail.save(); try { await api('api/email/ack', { ws: prefs.ws }); } catch { /* ignore */ } nav.refresh(); },
  cancel: async (el) => { if (await confirm('Cancel this scheduled email?', { okLabel: 'Cancel email', danger: true })) { await mail.cancel(el.dataset.id); nav.refresh(); } },
  retry: async (el) => {
    const e = mail.log.find((x) => x.id === el.dataset.id);
    let html = e.html;
    if (!html) { try { html = (await api(`api/email/item?ws=${prefs.ws}&id=${e.id}`)).html; } catch { /* none */ } }
    if (!html) return toast('The original message body is not available on this device.', { tone: 'warn' });
    await mail.send([{ to: e.to, toNames: e.toNames, subject: e.subject, html, text: e.text || '', category: e.category }]);
    toast('Retry queued'); nav.refresh();
  },
  view: async (el) => {
    const e = mail.log.find((x) => x.id === el.dataset.id);
    let full = e;
    if (!e.html) { try { full = { ...e, ...(await api(`api/email/item?ws=${prefs.ws}&id=${e.id}`)) }; } catch { /* local only */ } }
    drawer({
      title: e.subject, subtitle: `${statusChip(e.status)} ${chip(e.mode === 'live' ? 'Live' : 'Demo', e.mode === 'live' ? 'mint' : 'butter')}`, width: 640,
      body: `<div class="kv"><span>To</span><b>${esc(e.to.join(', '))}</b><span>Category</span><b>${esc(e.category || '')}</b><span>Created</span><b>${fmtStamp(e.createdAt)}</b>${e.resendId ? `<span>Resend ID</span><b class="mono">${esc(e.resendId)}</b>` : ''}${e.error ? `<span>Problem</span><b class="err-text">${esc(e.error)}</b>` : ''}${e.skipped?.length ? `<span>Skipped</span><b>${esc(e.skipped.map((s) => `${s.email} (${s.reason})`).join(', '))}</b>` : ''}</div>
      <h4>Delivery timeline</h4><ol class="timeline">${(full.events || []).map((v) => `<li><span class="tl-dot"></span><div>${statusChip(v.status)} <small class="muted">${fmtStamp(v.at)}</small>${v.note ? `<br><small>${esc(v.note)}</small>` : ''}</div></li>`).join('') || '<li class="muted">No events yet</li>'}</ol>
      ${full.html ? `<h4>Message</h4><iframe class="preview-frame tall" sandbox="" title="Message" srcdoc="${esc(full.html)}"></iframe>` : ''}`,
    });
  },
  newTpl: () => tplForm(),
  editTpl: (el) => tplForm(V.get('emailTemplates', el.dataset.id)),
  delTpl: async (el) => { if (await confirm('Delete this template?', { danger: true, okLabel: 'Delete' })) remove('emailTemplates', el.dataset.id, 'Deleted email template'); },
  useTpl: (el) => { const t = V.get('emailTemplates', el.dataset.id); st.draft = { ...blankDraft(), subject: t.subject, body: t.body, template: t.id }; st.tab = 'compose'; nav.refresh(); },
  bkind: (el) => { st.brief.kind = el.value; nav.refresh(); },
  buser: (el) => { st.brief.userId = el.value; nav.refresh(); },
  bdate: (el) => { st.brief.date = el.value; nav.refresh(); },
  prefs: (el, ev) => { ev?.preventDefault?.(); nav.go('#/settings/notifications'); },
  sendBrief: async () => {
    const b = st.brief, pref = V.get('notifPrefs', b.userId);
    if (!pref?.email) return toast('No email address saved for this person', { tone: 'warn' });
    await syncNow();
    try {
      const res = await api('api/briefings/send', { ws: prefs.ws, kind: b.kind, userIds: [b.userId], date: b.date });
      if (res.visitorCopy) document.dispatchEvent(new CustomEvent('visitor:copy', { detail: res.visitorCopy }));
      const r = res.results[0];
      if (r.error) return toast(r.error, { tone: 'error' });
      await mail.refresh();
      toast(res.mode?.mode === 'live' ? `Briefing sent to ${pref.email}` : 'Briefing simulated (demo mode)');
    } catch (e) {
      if (!e.noServer && !e.offline) return toast(e.message, { tone: 'error' });
      const m = buildBriefing(b.kind, V, b.userId, b.date, {});
      await mail.send([{ to: [pref.email], toNames: [userName(V, b.userId)], subject: m.subject, html: m.html, text: m.text, category: b.kind }]);
      toast(e.offline ? 'Offline: briefing saved in the outbox' : 'Briefing simulated (no server)');
    }
    nav.refresh();
  },
});

function tplForm(t = null) {
  formModal({
    title: t ? 'Edit template' : 'New template',
    fields: [{ key: 'name', label: 'Template name', required: true }, { key: 'category', label: 'Audience', type: 'select', options: ['staff', 'parents', 'general'], required: true }, { key: 'subject', label: 'Subject', required: true, wide: true }, { key: 'body', label: 'Message', type: 'textarea', rows: 9, required: true, wide: true, help: 'Use {{first_name}}, {{date}}, {{school}}, {{sender}} or your own {{fields}}.' }],
    values: t || { category: 'staff', body: 'Dear {{first_name}},\n\n\n\nRegards,\n{{sender}}' },
    onSubmit: (v) => { put('emailTemplates', { ...(t || {}), ...v }, `${t ? 'Updated' : 'Created'} email template “${v.name}”`); toast('Template saved'); },
  });
}
