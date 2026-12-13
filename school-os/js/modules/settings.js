// Settings: profile, notifications, email delivery, school branding, accessibility,
// onboarding, data & sync, workspaces, and the role-permission matrix.
import { V, me, role, can, level, put, prefs, savePrefs, ws, state, syncNow, syncStatus, workspaces, openWorkspace, renameWorkspace, resetWorkspace, exportBackup, importBackup, api, today } from '../store.js';
import { register, vs, nav, resetViewState } from '../registry.js';
import { esc, icon, chip, btn, toast, confirm, formModal, on, download, avatar, fmtStamp } from '../ui.js';
import { ROLES, ROLE_ORDER, STAFF_ROLES, MODULES, LEVELS, permLevel, MODULE_MAP } from '../shared/core.js';
import { DEMO_USERS } from '../seed.js';
import { mail, validEmail, isFictional } from './email.js';
import { emailShell } from '../shared/briefings.js';
import { visitorCard } from '../visitor.js';

const st = vs('settings', { tab: 'profile' });
const TABS = [
  ['profile', 'Profile', 'idcard', () => true],
  ['notifications', 'Notifications', 'bell', () => role() !== 'student_leader' || true],
  ['email', 'Email & delivery', 'mail', () => true],
  ['accessibility', 'Accessibility', 'type', () => true],
  ['onboarding', 'Story & tutorial', 'play', () => true],
  ['school', 'School & branding', 'sparkle', () => can('settings', 'full')],
  ['permissions', 'Roles & permissions', 'lock', () => can('settings', 'full')],
  ['data', 'Data & sync', 'cloud', () => true],
  ['workspaces', 'Workspaces', 'layers', () => can('settings', 'full')],
];
const THEMES = { lavender: ['Lavender', '#8B76CF'], mint: ['Mint', '#4BAE8A'], peach: ['Peach', '#E0885F'], sky: ['Sky', '#4E8BC9'] };
const changed = () => document.dispatchEvent(new CustomEvent('prefs:changed'));
const heading = (title, help) => `<header class="set-head"><h2 class="card-title">${title}</h2><p class="muted">${help}</p></header>`;
const row = (label, control, help = '') => `<div class="set-row"><div class="set-l"><b>${label}</b>${help ? `<small class="muted">${help}</small>` : ''}</div><div class="set-c field">${control}</div></div>`;
const sw = (id, label, on_, act, attrs = '') => `<label class="switch"><input type="checkbox" id="${id}" ${on_ ? 'checked' : ''} data-change="${act}" ${attrs}><span class="switch-ui"></span><span class="sr-only">${esc(label)}</span></label>`;

function profileTab() {
  const u = me();
  const people = role() === 'teacher' ? V.all('users').filter((x) => x.role === 'teacher') : role() === 'student_leader' ? V.all('users').filter((x) => x.role === 'student_leader') : V.all('users').filter((x) => x.role === role());
  return `<section class="card">${heading('Profile', 'Manage your directory contact details. Changes save automatically.')}<div class="profile-head">${avatar(u, 64)}<div><h3>${esc(u.salutation ? u.salutation + ' ' : '')}${esc(u.name)}</h3><p class="muted">${esc(u.title || ROLES[u.role].label)} · ${esc(u.department || '')}</p>${chip(ROLES[role()].label, 'lav')}</div></div>
    ${row('Phone', `<input type="tel" value="${esc(u.phone || '')}" data-change="set.profile" data-k="phone" aria-label="Phone">`)}
    ${row('Directory email', `<input type="email" value="${esc(u.email || '')}" data-change="set.profile" data-k="email" aria-label="Directory email">`, 'Shown in the staff directory. Briefings go to the address under Notifications.')}
    ${people.length > 1 ? row('Demo: view as', `<select data-change="set.person" aria-label="Person">${people.map((p) => `<option value="${p.id}" ${p.id === u.id ? 'selected' : ''}>${esc(p.name)} · ${esc(p.title || '')}</option>`).join('')}</select>`, 'Explore the same role as a different person, e.g. another teacher with a different timetable.') : ''}
  </section>`;
}
function notifTab() {
  const u = me();
  const p = V.get('notifPrefs', u.id) || { id: u.id };
  const lead = ['principal', 'vice_principal'].includes(role());
  const b = mail.badge();
  const fict = p.email && isFictional(p.email);
  const rowT = (k, label, help) => row(label, `<div class="inline set-schedule">${sw('np-' + k, label, p[k]?.on, 'set.np', `data-k="${k}"`)}<input type="time" value="${esc(p[k]?.time || '')}" data-change="set.npTime" data-k="${k}" aria-label="${esc(label)} time" ${p[k]?.on ? '' : 'disabled'}></div>`, help);
  const rowS = (k, label, help) => row(label, sw('np-' + k, label, p[k]?.on, 'set.np', `data-k="${k}"`), help);
  return `<section class="card" data-tour="set-email">
    ${heading('Briefing email', 'Choose the address for your briefings, reminders and alerts.')}
    <div class="mode-banner mode-${b.tone}">${icon('mail', 18)}<div><b>${esc(b.label)}</b><br><small>${esc(b.detail || '')}</small></div></div>
    ${row('Your email address', `<div class="inline"><input type="email" id="np-email" value="${esc(p.email || '')}" placeholder="name@yourschool.org" autocomplete="email" aria-label="Your email address">${btn('Save email', 'set.saveEmail', { kind: 'primary', ic: 'tick' })}</div>${fict ? '<small class="warn-text">This is a fictional demo address. Real delivery is blocked for it.</small>' : ''}`, 'Saved in this school workspace.')}
    <div class="mini-actions">${btn('Send me a test email', 'set.testEmail', { kind: 'secondary', ic: 'send', attrs: p.email ? '' : 'disabled' })}${btn('Preview my morning briefing', 'set.preview', { kind: 'ghost', ic: 'eye' })}</div>
  </section>
  <section class="card">${heading('Scheduled emails', `Set school-day delivery times in ${esc(ws().timezone || 'the school time zone')}.`)}
    ${rowT('morning', 'Morning briefing', 'Your periods, rooms, room changes, covers, duties, meetings and deadlines for the day.')}
    ${rowT('eod', 'End-of-day summary', 'What was done, what is still pending, and tomorrow at a glance.')}
    ${lead ? rowT('principal', 'Consolidated daily report', 'Whole-school attendance, staff presence, cover, approvals, incidents and syllabus pace.') : ''}
  </section>
  <section class="card">${heading('Instant emails', 'Choose what can trigger an email. In-app notifications stay on.')}
    ${rowS('roomChanges', 'Classroom changes', 'When a class you teach moves room.')}
    ${rowS('substitutions', 'Substitution assigned', 'When you are asked to cover a period.')}
    ${rowS('reminders', 'Reminders and deadlines', 'Tasks, marks entry, lesson plans and meetings.')}
    ${rowS('approvals', 'Approval requests and decisions', 'When something needs your decision, or your request is decided.')}
    ${rowS('emergencies', 'Emergency notices', 'Strongly recommended.')}
  </section>`;
}
function emailTab() {
  const s = mail.status;
  const b = mail.badge();
  const modes = [
    ['DEMO (simulated)', 'butter', 'Messages are simulated and appear in the Outbox. No email is sent in this mode.'],
    ['LIVE via Resend', 'mint', 'The server sends real email from a verified school domain. Check the Outbox for delivery status.'],
    ['LIVE (test sender)', 'sky', 'Using Resend’s onboarding@resend.dev test sender. Resend only delivers to the account owner’s own address. Verify a domain before rollout.'],
    ['PAUSED', 'rose', 'The sender domain is not verified in Resend, or the hourly safety limit was reached. Nothing is sent until fixed.'],
  ];
  return `${visitorCard()}<section class="card">${heading('Delivery mode', 'Check whether this workspace can send real email.')}<div class="mode-banner mode-${b.tone} big">${icon('mail', 22)}<div><b>${esc(b.label)}</b><br><small>${esc(b.detail || '')}</small></div>${btn('Check status', 'set.recheck', { kind: 'primary', ic: 'refresh' })}</div>
    ${s.from ? row('Sender', `<code>${esc(s.from)}</code>`) : ''}${s.domain ? row('Domain', `${esc(s.domain)} ${chip(s.domainStatus || 'unknown', s.domainStatus === 'verified' ? 'mint' : 'peach')}`) : ''}${s.hourlyLimit ? row('Safety limit', `${esc(String(s.sentLastHour ?? 0))} / ${esc(String(s.hourlyLimit))} this hour`) : ''}
    <ul class="mode-list">${modes.map(([l, t, d]) => `<li>${chip(l, t)}<span>${esc(d)}</span></li>`).join('')}</ul>
    <p class="callout callout-lav">${icon('lock', 18)}<span><b>API keys never enter the browser.</b> The Resend key lives only in the server’s <code>.env</code> file. This screen cannot read or change it, by design.</span></p></section>
  <section class="card">${heading('Server access code', 'If your school requires an access code, save it on this device.')}
    ${row('Access code', `<div class="inline"><input type="password" id="set-code" value="${esc(prefs.accessCode || '')}" autocomplete="off" aria-label="Access code">${btn('Save code', 'set.code', { kind: 'primary' })}</div>`)}</section>
  ${can('settings', 'full') ? `<section class="card">${heading('Live email setup', 'Share these steps with the person who manages your school server.')}<ol class="steps-list">
    <li>Create a Resend account and add the school’s sending domain (e.g. <code>mail.yourschool.org</code>). Add the DNS records Resend shows and wait for <b>Verified</b>.</li>
    <li>On the server, copy <code>.env.example</code> to <code>.env</code> and set <code>RESEND_API_KEY</code> and <code>RESEND_FROM="School OS &lt;briefings@mail.yourschool.org&gt;"</code>.</li>
    <li>Optional: <code>EMAIL_ALLOWED_DOMAINS</code> to restrict recipients during a pilot, and <code>RESEND_WEBHOOK_SECRET</code> for instant delivery updates.</li>
    <li>Restart the server. This banner turns green: “LIVE via Resend”.</li></ol></section>` : ''}`;
}
function a11yTab() {
  const look = prefs.look || 'pastel';
  return `<section class="card">${heading('Colour style', 'Choose how School OS looks on this device. Changes save automatically.')}
    ${row('Theme', `<div class="look-pick" role="radiogroup" aria-label="Look">${[['pastel', 'Pastel colour'], ['white', 'White'], ['black', 'Black']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${look === k}" class="look-sw look-${k} ${look === k ? 'on' : ''}" data-act="app.look" data-v="${k}"><i aria-hidden="true"></i><span>${l}</span></button>`).join('')}</div>`, 'White and Black are the TEL black-and-white looks. Switch any time with the half-circle button in the top bar.')}</section>
  <section class="card">${heading('Reading and display', 'Adjust text, contrast and motion for this device.')}
    ${row('Text size', `<div class="inline"><input type="range" min="0.9" max="1.35" step="0.05" value="${prefs.fontScale}" data-change="set.pref" data-k="fontScale" aria-label="Text size"><b>${Math.round(prefs.fontScale * 100)}%</b></div>`)}
    ${row('High contrast', sw('a-contrast', 'High contrast', prefs.contrast, 'set.pref', 'data-k="contrast"'), 'Darker text and stronger borders.')}
    ${row('Reduce motion', sw('a-motion', 'Reduce motion', prefs.reduceMotion, 'set.pref', 'data-k="reduceMotion"'), 'Turns off animations and the cinematic intro movement.')}
    ${row('Dyslexia-friendly text', sw('a-dys', 'Dyslexia-friendly text', prefs.dyslexia, 'set.pref', 'data-k="dyslexia"'), 'Wider letter and line spacing.')}
    ${row('Simple mode', sw('a-easy', 'Simple mode', prefs.easyMode, 'set.pref', 'data-k="easyMode"'), 'Shows only the modules you use most, with larger buttons. Recommended for teachers new to School OS.')}
  </section><section class="card">${heading('Sound and captions', 'Choose how the story and tutorial play on this device.')}
    ${row('Story and tutorial audio', sw('a-audio', 'Story and tutorial audio', prefs.audio, 'set.pref', 'data-k="audio"'))}
    ${row('Captions', sw('a-cc', 'Captions', prefs.captions, 'set.pref', 'data-k="captions"'))}</section>`;
}
function onboardTab() {
  const done = Object.keys(prefs.tutorialDone || {}).filter((k) => prefs.tutorialDone[k]);
  return `<section class="card onboard-card"><div class="onboard-art">${icon('play', 30)}</div><div>${heading('The story of School OS', 'Watch a two-minute introduction to a school day with School OS.')}${btn('Play the story', 'set.story', { kind: 'primary', ic: 'play' })}</div></section>
  <section class="card onboard-card"><div class="onboard-art">${icon('zap', 30)}</div><div>${heading(`Guided tutorial for ${esc(ROLES[role()].label)}`, "Follow step-by-step instructions for your role.")}<p class="muted">Completed roles: ${done.length ? done.map((k) => esc(ROLES[k]?.label || k)).join(', ') : 'none yet'}.</p><div class="mini-actions">${btn('Start tutorial', 'set.tour', { kind: 'primary', ic: 'zap' })}${btn('Reset progress', 'set.resetTour', { kind: 'ghost' })}</div></div></section>`;
}
function schoolTab() {
  const w = ws();
  const f = (k, label, type = 'text', help = '') => row(label, `<input type="${type}" value="${esc(w[k] || '')}" data-change="set.ws" data-k="${k}" aria-label="${esc(label)}">`, help);
  return `<section class="card">${heading('School identity', 'Set the school name, contact details and branding. Changes save automatically.')}
    ${f('schoolName', 'School name')}${f('shortName', 'Short name')}${f('motto', 'Motto')}${f('address', 'Address')}${f('phone', 'Office phone', 'tel')}
    ${row('Logo', `<div class="inline">${w.logo ? `<img src="${esc(w.logo)}" alt="" class="logo-prev">` : `<span class="logo-prev tel-mark" aria-hidden="true"></span>`}<label class="btn btn-secondary set-file">${icon('upload', 16)}<span>Upload</span><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-label="Upload school logo" data-change="set.logo"></label>${w.logo ? btn('Use TEL Education logo', 'set.noLogo', { kind: 'ghost', size: 'sm' }) : ''}</div>`, 'Shown in the sidebar, PDFs and emails. PNG or SVG with a transparent background works best.')}
    ${row('Accent colour', `<div class="theme-pick">${Object.entries(THEMES).map(([k, [l, c]]) => `<button type="button" class="theme-sw ${(w.theme || 'lavender') === k ? 'on' : ''}" style="--c:${c}" data-act="set.theme" data-t="${k}" aria-label="${l}" aria-pressed="${(w.theme || 'lavender') === k}"><i></i>${l}</button>`).join('')}</div>`)}
  </section><section class="card">${heading('Academic session', 'Set the school calendar dates and local time zone.')}
    ${f('session', 'Session label', 'text', 'e.g. 2027–28')}${f('sessionStart', 'Session starts', 'date')}${f('sessionEnd', 'Session ends', 'date')}
    ${row('Time zone', `<select data-change="set.ws" data-k="timezone" aria-label="Time zone">${['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Kathmandu', 'Asia/Dhaka', 'Europe/London', 'Africa/Nairobi', 'America/New_York'].map((z) => `<option ${z === w.timezone ? 'selected' : ''}>${z}</option>`).join('')}</select>`, 'Used for scheduled briefings.')}
  </section>`;
}
function permTab() {
  const ov = V.get('settings', 'permissions')?.overrides || {};
  const groups = [...new Set(MODULES.map((m) => m.group))];
  return `<section class="card"><div class="card-head">${heading('Roles and permissions', 'Choose what each role can do. Changes apply immediately across this workspace.')}${btn('Restore defaults', 'set.permReset', { kind: 'ghost', ic: 'refresh' })}</div>
  <p class="muted">View allows reading. Own allows managing your own records. Edit allows managing all records. Full adds deletion, approval and configuration.</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="Permissions by role"><table class="tbl perm-grid"><thead><tr><th>Module</th>${ROLE_ORDER.map((r) => `<th>${esc(ROLES[r].label)}</th>`).join('')}</tr></thead><tbody>
  ${groups.map((g) => `<tr class="grp"><th colspan="${ROLE_ORDER.length + 1}">${esc(g)}</th></tr>${MODULES.filter((m) => m.group === g).map((m) => `<tr><th>${esc(m.title)}</th>${ROLE_ORDER.map((r) => { const lv = permLevel(ov, r, m.id); const locked = (m.id === 'settings' || m.id === 'dashboard') && r === 'principal'; return `<td><select class="perm ${ov[m.id]?.[r] ? 'changed' : ''} lv-${lv}" data-change="set.perm" data-m="${m.id}" data-r="${r}" ${locked ? 'disabled' : ''} aria-label="${esc(m.title)} for ${esc(ROLES[r].label)}">${LEVELS.map((l) => `<option ${l === lv ? 'selected' : ''}>${l}</option>`).join('')}</select></td>`; }).join('')}</tr>`).join('')}`).join('')}
  </tbody></table></div></section>`;
}
function dataTab() {
  const s = syncStatus();
  let bytes = 0;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('schoolos:')) bytes += (localStorage.getItem(k) || '').length * 2; } } catch { /* ignore */ }
  return `<section class="card">${heading('Sync', 'Changes save on this device first and upload when the server is available.')}<div class="mode-banner mode-${s.tone === 'ok' ? 'mint' : s.tone === 'offline' ? 'gray' : s.tone === 'warn' ? 'peach' : s.tone === 'local' ? 'butter' : 'sky'} big">${icon(s.tone === 'offline' ? 'cloudOff' : 'cloud', 22)}<div><b>${esc(s.label)}</b><br><small>${esc(s.detail || '')}</small></div>${btn('Sync now', 'set.sync', { kind: 'primary', ic: 'refresh' })}</div>
    <p class="muted">If two people edit the same record, the latest change takes effect. Both edits are kept in the audit log.</p>
    ${row('Changes waiting to upload', `<b>${state.outbox.length}</b>`)}${row('Stored on this device', `<b>${(bytes / 1048576).toFixed(1)} MB</b>`)}</section>
  <section class="card">${heading('Backup', 'Download a copy of this workspace or restore it from a saved backup.')}${row('Download a full backup', btn('Export backup (.json)', 'set.export', { kind: 'primary', ic: 'download' }), 'Includes every record in this workspace. Keep it somewhere safe: it contains student data.')}
    ${can('settings', 'full') ? row('Restore from backup', `<label class="btn btn-secondary set-file">${icon('upload', 16)}<span>Import backup…</span><input type="file" accept="application/json,.json" aria-label="Import backup" data-change="set.import"></label>`, 'Replaces the data in this workspace.') : ''}</section>
  ${can('settings', 'full') && ws().demo ? `<section class="card danger-zone">${heading('Reset demo data', 'Restore the original fictional school data and discard changes in this demo workspace.')}${btn('Reset to fresh demo data', 'set.reset', { kind: 'danger', ic: 'refresh' })}</section>` : ''}`;
}
function wsTab() {
  const list = workspaces();
  return `<section class="card"><div class="card-head"><div>${heading('School workspaces', 'Each workspace keeps its own data, branding, people and permissions.')}</div>${btn('New workspace', 'set.newWs', { kind: 'primary', ic: 'plus' })}</div>
  <ul class="ws-list">${list.map((w) => `<li class="${w.id === prefs.ws ? 'on' : ''}"><span class="ws-ic">${icon('layers', 18)}</span><div><b>${esc(w.name)}</b><br><small class="muted">ID: ${esc(w.id)}${w.id === prefs.ws ? ' · current' : ''}</small></div><div class="mini-actions">${w.id !== prefs.ws ? btn('Open', 'set.openWs', { kind: 'soft', size: 'sm', attrs: `data-id="${esc(w.id)}"` }) : chip('Open now', 'mint')}${btn('Rename', 'set.renameWs', { kind: 'ghost', size: 'sm', attrs: `data-id="${esc(w.id)}"` })}</div></li>`).join('')}</ul></section>`;
}

register('settings', {
  render(params) {
    if (params?.[0] && TABS.some((t) => t[0] === params[0])) st.tab = params[0];
    const tabs = TABS.filter((t) => t[3]());
    if (!tabs.some((t) => t[0] === st.tab)) st.tab = 'profile';
    const body = { profile: profileTab, notifications: notifTab, email: emailTab, accessibility: a11yTab, onboarding: onboardTab, school: schoolTab, permissions: permTab, data: dataTab, workspaces: wsTab }[st.tab]();
    return `<div class="page-head"><div><h1>Settings</h1><p>Display preferences apply to this device. School-wide settings apply to everyone in ${esc(ws().schoolName || 'this school')}.</p></div></div>
    <div class="settings"><nav class="set-nav" aria-label="Settings sections">${tabs.map(([k, l, ic]) => `<button type="button" class="set-tab ${st.tab === k ? 'on' : ''}" data-act="set.tab" data-t="${k}" aria-current="${st.tab === k}">${icon(ic, 17)}<span>${esc(l)}</span></button>`).join('')}</nav><div class="set-body">${body}</div></div>`;
  },
});

on('set', {
  tab: (el) => { st.tab = el.dataset.t; history.replaceState(null, '', `#/settings/${st.tab}`); nav.refresh(); },
  profile: (el) => { const u = me(); put('users', { ...u, [el.dataset.k]: el.value.trim() }, `Updated profile ${el.dataset.k}`); toast('Saved'); },
  person: (el) => { prefs.userByRole[role()] = el.value; savePrefs(); changed(); toast(`Now viewing as ${V.get('users', el.value)?.name}`); nav.refresh(); },
  saveEmail: () => {
    const v = document.getElementById('np-email').value.trim();
    if (v && !validEmail(v)) return toast('That does not look like an email address.', { tone: 'error' });
    const u = me(); const p = V.get('notifPrefs', u.id) || { id: u.id };
    put('notifPrefs', { ...p, email: v }, v ? 'Updated briefing email address' : 'Removed briefing email address');
    toast(v ? (isFictional(v) ? 'Saved. This fictional address cannot receive real email.' : 'Briefing address saved.') : 'Email removed');
    document.dispatchEvent(new CustomEvent('tour:done', { detail: 'set-email' }));
  },
  np: (el) => { const u = me(); const p = V.get('notifPrefs', u.id) || { id: u.id }; put('notifPrefs', { ...p, [el.dataset.k]: { ...(p[el.dataset.k] || {}), on: el.checked } }, false); toast(el.checked ? 'Turned on' : 'Turned off'); },
  npTime: (el) => { const u = me(); const p = V.get('notifPrefs', u.id); put('notifPrefs', { ...p, [el.dataset.k]: { ...(p[el.dataset.k] || {}), time: el.value } }, false); toast(`Schedule saved for ${el.value}`); },
  testEmail: async () => {
    const p = V.get('notifPrefs', me().id);
    if (!p?.email) return toast('Save an email address first.', { tone: 'warn' });
    const html = emailShell(ws(), { title: 'Test email from School OS', preheader: 'Your email settings work.', body: `<p style="margin:0 0 14px">Hello ${esc(me().name.split(' ')[0])},</p><p style="margin:0 0 14px">This is a test from School OS for <b>${esc(ws().schoolName || '')}</b>. If you can read this, your morning briefings and alerts will reach you here.</p><p style="margin:0;color:#7A7590;font-size:13px">Sent ${esc(new Date().toLocaleString('en-GB'))}.</p>` });
    await mail.send([{ to: [p.email], toNames: [me().name], subject: 'School OS test email', html, text: 'This is a test email from School OS. Your email settings work.', category: 'test' }]);
    toast(`${mail.badge().label}: test queued. Track it in Email › Outbox.`);
  },
  preview: () => { const s = vs('email'); s.brief = { kind: 'morning', userId: me().id, date: today() }; s.tab = 'briefings'; nav.go('#/email'); },
  recheck: async () => { await mail.checkStatus(); nav.refresh(); toast(mail.badge().label); },
  code: async () => { prefs.accessCode = document.getElementById('set-code').value.trim(); savePrefs(); state.server = 'unknown'; await mail.checkStatus(); syncNow(); toast('Access code saved on this device'); nav.refresh(); },
  pref: (el) => { const k = el.dataset.k; prefs[k] = el.type === 'checkbox' ? el.checked : Number(el.value); savePrefs(); changed(); nav.refresh(); },
  story: () => document.dispatchEvent(new CustomEvent('story:play')),
  tour: () => document.dispatchEvent(new CustomEvent('tour:start', { detail: { force: true } })),
  resetTour: async () => { if (!(await confirm('Clear completed tutorial progress for all roles on this device?', { danger: true, okLabel: 'Reset progress' }))) return; prefs.tutorialDone = {}; savePrefs(); toast('Tutorial progress reset'); nav.refresh(); },
  ws: (el) => { const w = ws(); put('settings', { ...w, [el.dataset.k]: el.value.trim() }, `School settings: ${el.dataset.k} updated`); changed(); toast('Saved for everyone'); },
  theme: (el) => { put('settings', { ...ws(), theme: el.dataset.t }, `School theme set to ${el.dataset.t}`); changed(); nav.refresh(); },
  logo: (el) => {
    const f = el.files[0]; if (!f) return;
    if (f.size > 600e3) return toast('Please use a logo under 600 KB.', { tone: 'error' });
    const r = new FileReader(); r.onload = () => { put('settings', { ...ws(), logo: r.result }, 'Uploaded school logo'); changed(); toast('Logo updated'); nav.refresh(); }; r.readAsDataURL(f);
  },
  noLogo: () => { const w = { ...ws() }; delete w.logo; put('settings', w, 'Restored TEL Education logo'); changed(); nav.refresh(); },
  perm: (el) => {
    const cur = V.get('settings', 'permissions') || { id: 'permissions', overrides: {} };
    const ov = structuredClone(cur.overrides || {});
    const def = MODULE_MAP[el.dataset.m].perm[el.dataset.r];
    (ov[el.dataset.m] ||= {});
    if (el.value === def) delete ov[el.dataset.m][el.dataset.r]; else ov[el.dataset.m][el.dataset.r] = el.value;
    put('settings', { ...cur, overrides: ov }, `Permission: ${MODULE_MAP[el.dataset.m].title} for ${ROLES[el.dataset.r].label} set to ${el.value}`);
    toast('Permission updated'); changed();
  },
  permReset: async () => { if (!(await confirm('Restore the default permissions for every role?'))) return; put('settings', { ...(V.get('settings', 'permissions') || { id: 'permissions' }), overrides: {} }, 'Permissions restored to defaults'); changed(); nav.refresh(); },
  sync: async () => { await syncNow(); nav.refresh(); toast(syncStatus().label); },
  export: () => { download(`school-os-backup-${prefs.ws}-${today()}.json`, JSON.stringify(exportBackup()), 'application/json'); toast('Backup downloaded'); },
  import: (el) => {
    const f = el.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = async () => { try { const j = JSON.parse(r.result); if (!(await confirm('Replace all data in this workspace with the backup?', { danger: true, okLabel: 'Replace' }))) return; importBackup(j); toast('Backup restored'); nav.go('#/dashboard'); } catch (e) { toast(e.message || 'Could not read the file.', { tone: 'error' }); } };
    r.readAsText(f);
  },
  reset: async () => {
    if (!(await confirm('Reset the demo school? All changes made in this demo will be discarded and the original fictional data restored.', { danger: true, okLabel: 'Reset demo' }))) return;
    try { await api('api/workspace/reset', { ws: prefs.ws }); } catch { /* no server: local reset only */ }
    await resetWorkspace(); resetViewState(); mail.log = []; mail.save(); toast('Demo data restored'); nav.go('#/dashboard');
  },
  newWs: () => formModal({
    title: 'New school workspace', intro: 'Start empty for a real school, or with a copy of the demo data for training.',
    fields: [{ key: 'name', label: 'School name', required: true, wide: true }, { key: 'kind', label: 'Start with', type: 'select', required: true, options: [{ value: 'blank', label: 'An empty school (just you as Principal)' }, { value: 'demo', label: 'A copy of the demo school' }] }],
    submitLabel: 'Create and open',
    onSubmit: async (v) => {
      const id = v.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) + '-' + Math.random().toString(36).slice(2, 6);
      await openWorkspace(id, { kind: v.kind, info: { schoolName: v.name } }); resetViewState();
      renameWorkspace(id, v.name);
      if (v.kind === 'blank') { prefs.role = 'principal'; savePrefs(); }
      mail.load(); changed(); toast(`Opened ${v.name}`); nav.go('#/dashboard');
    },
  }),
  openWs: async (el) => { await openWorkspace(el.dataset.id); resetViewState(); mail.load(); changed(); toast(`Opened ${workspaces().find((w) => w.id === el.dataset.id)?.name}`); nav.go('#/dashboard'); },
  renameWs: (el) => formModal({ title: 'Rename workspace', fields: [{ key: 'name', label: 'Name', required: true }], values: { name: workspaces().find((w) => w.id === el.dataset.id)?.name }, onSubmit: (v) => { renameWorkspace(el.dataset.id, v.name); nav.refresh(); } }),
});
