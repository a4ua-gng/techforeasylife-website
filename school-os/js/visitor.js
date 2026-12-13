// Visitor email pass and the "How this demo works" guide.
// Anyone trying the demo can get the emails it creates at their own address. The server
// checks they own the address with a 6-digit code, sends one copy per action (never to the
// fictional people), and stops at a daily limit. The address lives only on the server and
// in this browser, and "Remove my email" deletes it.
import { prefs, savePrefs, api, STATIC, REMOTE, V, today, me, role, ROLES } from './store.js';
import { buildBriefing } from './shared/briefings.js';
import { esc, icon, toast, modal, btn, fmtRel, statusChip, on } from './ui.js';
import { mail } from './modules/email.js';
import { nav } from './registry.js';

export const visitor = () => prefs.visitor || null;
const active = () => { const v = visitor(); return !!(v && (v.status === 'verified' || v.status === 'simulated')); };
const modeNote = () => {
  const s = mail.status || {};
  if (s.mode === 'live' && s.sandbox) return { tone: 'butter', text: 'This server uses Resend’s test sender, which can only deliver to the Resend account owner. Other addresses will show “failed” until the school verifies its own sending domain.' };
  if (s.mode === 'live') return { tone: 'mint', text: 'Real email. You will get a 6-digit code first, then at most 25 demo emails a day.' };
  if (s.mode === 'blocked') return { tone: 'rose', text: 'Email sending is paused on this server. You can still explore everything.' };
  if (REMOTE && s.mode !== 'demo') return { tone: 'sky', text: 'Real email. You will get a 6-digit code first. The email server may take up to a minute to wake the first time.' };
  return { tone: 'sky', text: 'This server is in demo email mode: emails are simulated and listed in the Outbox. Nothing leaves the server.' };
};

// ------------------------------------------------------------------ the guide
export const GUIDE = [
  ['sparkle', 'A fictional school, safe to try', 'Greenfield Valley Public School is made up: 250 students, 30 staff, a full timetable. Change anything. Principals can reset it from Settings.'],
  ['userSwap', 'Play any role', 'Principal, Vice Principal, Coordinator, Teacher, Office staff or Student leader. Each sees their own dashboard and only what that role may do. Switch any time from the top bar.'],
  ['zap', 'Guided missions', 'Open Guided tutorial from the menu for a walkthrough of your role. You can also launch it from Help.'],
  STATIC
    ? ['mail', 'Emails, simulated', 'When your actions would email people (approve leave, move a room, post an announcement), School OS writes the email and lists it in Email Workspace › Outbox. This online preview sends nothing.']
    : ['mail', 'Real emails, to you', 'Give your email and confirm it with a code. When your actions would email people (approve leave, move a room, post an announcement), you get one copy that shows who would have received it.'],
  ['cloud', 'Works offline', 'Changes save on this device first and sync when the connection returns. Every change is recorded in the Audit Log.'],
  ['contrast', 'Pastel, White or Black', 'Pick a look with the half-circle button in the top bar. Text size, high contrast and reduced motion are in Settings.'],
];
const guideHTML = (compact = false) => `<ul class="guide-list ${compact ? 'compact' : ''}">${GUIDE.map(([ic, h, p]) => `<li><span class="g-ic">${icon(ic, 20)}</span><div><b>${esc(h)}</b><span>${esc(p)}</span></div></li>`).join('')}</ul>`;

const featureGuide = () => `<h4>Try a workflow</h4><ul class="guide-list">
  <li class="guide-workflow"><div><b>Plan the day</b><span>As a Teacher, open My Day to check your periods and rooms. As Vice Principal, open Daily Operations → Substitutions and try Auto-allocate for an uncovered period.</span></div></li>
  <li><div><b>Record attendance and track books</b><span>As a Teacher, open Daily Operations → Attendance, choose a class and mark a student absent or late. Open Academics → Exercise Books to check who submitted their notebook.</span></div></li>
  <li><div><b>Organise exams</b><span>As Coordinator, open Academics → Exam Schedule to review the exam series, then open Invigilation and use Auto-assign to try assigning duties.</span></div></li>
  <li><div><b>Review requests and reports</b><span>As Principal, open Workflows → Approvals and open a pending request to review it. Open Administration → Reports to generate a school report.</span></div></li>
  <li><div><b>See what families and staff receive</b><span>As Principal, open Communication → Announcements to publish a demo notice. Check Communication → Email Workspace → Outbox to see generated messages.</span></div></li>
</ul><p><a href="https://techforeasylife.in/contact.html#enquiry-schools" target="_blank" rel="noopener">Ask about School OS for your school</a></p>`;

export function openGuide() {
  const v = visitor();
  modal({
    title: 'How this demo works', size: 'lg', subtitle: 'School OS by TEL Education · prepared for the 2027 session',
    body: `${guideHTML()}
      ${featureGuide()}
      <h4>Emails in this demo</h4>
      ${STATIC ? `<div class="kv"><span>This preview</span><b>Emails are written and listed in Email Workspace › Outbox, never sent</b>
        <span>Never sent to</span><b>The fictional students, parents and staff</b>
        <span>Real delivery</span><b>The full School OS server sends real email through Resend. Ask TEL Education for a live demo.</b></div>` : `<div class="kv"><span>Your address</span><b>${v ? `${esc(v.email)} · ${v.status === 'verified' ? 'confirmed' : v.status === 'simulated' ? 'simulated (demo mode)' : 'waiting for the code'}` : 'Not given. <a href="#" data-act="vis.open">Get the emails</a>'}</b>
        <span>What you get</span><b>One copy per action, morning briefings on request, and optionally tomorrow’s 7:00 briefing</b>
        <span>Daily limit</span><b>25 emails per address</b>
        <span>Never sent to</span><b>The fictional students, parents and staff</b>
        <span>Server mode</span><b>${esc(mail.badge().label)}</b></div>`}
      <h4>For presenters</h4>
      <div class="kv"><span><code>?as=principal</code></span><b>Open straight into a role (also teacher, coordinator, vice_principal, admin_staff, student_leader)</b>
        <span><code>?as=teacher&amp;tour=1</code></span><b>Open a role with its tutorial</b>
        <span><code>?intro=1</code> or <code>?story=s8</code></span><b>Play the story, or jump to one scene</b>
        <span>In the story</span><b><kbd>Space</kbd> pause · <kbd>←</kbd> <kbd>→</kbd> scenes · <kbd>M</kbd> sound · <kbd>C</kbd> captions · <kbd>Esc</kbd> skip</b></div>`,
    actions: [{ label: 'Close' }, ...(v || STATIC ? [] : [{ label: 'Get the demo emails', kind: 'primary', onClick: () => { setTimeout(() => visitorPass({ first: false }), 220); } }])],
    onMount: (el, close) => el.addEventListener('click', (e) => { if (e.target.closest('[data-act="vis.open"]')) { e.preventDefault(); close(); visitorPass({ first: false }); } }),
  });
}

// ------------------------------------------------------------------ the pass screen
export function visitorPass({ first = true } = {}) {
  return new Promise(async (resolve) => {
    // Show the screen within a moment even if the email server is still waking up.
    if (!['live', 'demo', 'blocked'].includes(mail.status?.mode)) { try { await Promise.race([mail.checkStatus(), new Promise((r) => setTimeout(r, 2500))]); } catch { /* shown as demo */ } }
    const wrap = document.createElement('div');
    wrap.className = 'vis-screen' + (first ? ' first' : '');
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'vis-h');
    document.body.appendChild(wrap);
    let step = STATIC ? 'preview' : 'email', pending = null, poll = null, busy = false;
    const draft = { name: visitor()?.name || '', school: visitor()?.school || '', email: visitor()?.email || '', optIn: true, tomorrow: !!visitor()?.wantTomorrow };
    let closed = false;
    const close = (result) => { if (closed) return; closed = true; clearInterval(poll); wrap.inert = true; wrap.classList.add('out'); setTimeout(() => wrap.remove(), 300); document.removeEventListener('keydown', esc_); resolve(result); };
    const esc_ = (e) => { if (e.key === 'Escape' && !first) close(null); };
    document.addEventListener('keydown', esc_);
    const note = modeNote();
    const render = () => {
      const left = `<aside class="vis-side"><span class="vis-logo" role="img" aria-label="TEL Education"></span><h2>How this demo works</h2>${guideHTML(true)}</aside>`;
      let main = '';
      if (step === 'preview') {
        main = `<div class="vis-form vis-done"><span class="vis-badge">${icon('mail', 34)}</span><small class="eyebrow">Online preview</small><h1 id="vis-h">Everything works here, emails are simulated</h1>
          <p>When something you do would email people, School OS writes the email and shows it in Email Workspace › Outbox instead of sending it. Your changes are saved in this browser only, so try anything.</p>
          <ul class="plain vis-next"><li>${icon('userSwap', 16)} ${prefs.role ? 'Switch roles any time from the top bar.' : 'Next, choose a role to play.'}</li><li>${icon('sparkle', 16)} Open Guided tutorial from the menu for a walkthrough.</li><li>${icon('refresh', 16)} Principals can restore the demo school from Settings.</li></ul>
          <div class="vis-actions"><button type="button" class="btn btn-primary btn-lg" data-vis="done">${icon('arrowRight', 18)}<span>${first ? (prefs.role ? 'Open School OS' : 'Choose a role') : 'Done'}</span></button></div>
          <small class="muted vis-privacy">${icon('shield', 14)} To see real emails arrive in your inbox, ask TEL Education for a live demo.</small></div>`;
      } else if (step === 'email') {
        main = `<form class="vis-form" data-vis="start" novalidate>
          <small class="eyebrow">Interactive demo</small><h1 id="vis-h">See how School OS runs a school day</h1>
          <p class="muted">Try covering a teacher’s absence, taking attendance or approving leave in a sample school. Add your email to see the briefings and alerts those actions create.</p>
          <div class="row2"><label class="field"><span>Your name <i>optional</i></span><input name="name" autocomplete="name" value="${esc(draft.name)}" maxlength="60"></label>
          <label class="field"><span>School <i>optional</i></span><input name="school" autocomplete="organization" value="${esc(draft.school)}" maxlength="100"></label></div>
          <label class="field"><span>Email address</span><input name="email" type="email" inputmode="email" autocomplete="email" required value="${esc(draft.email)}" placeholder="you@yourschool.edu.in"></label>
          <label class="chk"><input type="checkbox" name="optIn" ${draft.optIn ? 'checked' : ''}> <span>Send me a copy of the emails my actions create (at most 25 a day)</span></label>
          ${REMOTE ? '' : `<label class="chk"><input type="checkbox" name="tomorrow" ${draft.tomorrow ? 'checked' : ''}> <span>Also send me tomorrow’s 7:00 AM morning briefing for the role I play</span></label>`}
          <div class="callout callout-${note.tone} tight">${icon('info', 16)}<span>${esc(note.text)}</span></div>
          <p class="vis-err" role="alert" hidden></p>
          <div class="vis-actions"><button type="submit" class="btn btn-primary btn-lg">${icon('arrowRight', 18)}<span>${first ? 'Continue with email' : 'Continue'}</span></button>
            <button type="button" class="btn" data-vis="skip">${first ? 'Explore without email' : 'Cancel'}</button></div>
          <small class="muted vis-privacy">${icon('shield', 14)} Your address is used only for these demo emails. It is stored on this demo server and in this browser, and “Remove my email” in Settings deletes it.</small>
        </form>`;
      } else if (step === 'code') {
        main = `<form class="vis-form" data-vis="verify" novalidate>
          <small class="eyebrow">Step 2 of 2</small><h1 id="vis-h">Check your inbox</h1>
          <p>We sent a 6-digit code to <b>${esc(pending?.masked || draft.email)}</b>. It expires in 15 minutes.</p>
          <label class="field"><span>Code</span><input name="code" class="code-in" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required></label>
          <div class="vis-delivery" aria-live="polite">${icon('refresh', 14, 'spin')} Sending the code…</div>
          <p class="vis-err" role="alert" hidden></p>
          <div class="vis-actions"><button type="submit" class="btn btn-primary btn-lg">${icon('tick', 18)}<span>Confirm</span></button>
            <button type="button" class="btn btn-ghost" data-vis="resend">Send a new code</button><button type="button" class="btn btn-ghost" data-vis="back">Use a different email</button></div>
          ${first ? '<button type="button" class="btn-link" data-vis="later">Continue without confirming</button>' : ''}
        </form>`;
      } else {
        const v = visitor();
        main = `<div class="vis-form vis-done"><span class="vis-badge">${icon('check', 34)}</span><small class="eyebrow">You’re set</small><h1 id="vis-h">${v?.status === 'verified' ? 'Your email is confirmed' : 'Demo emails are simulated here'}</h1>
          <p>${v?.status === 'verified' ? `A welcome email with tips is on its way to <b>${esc(v.email)}</b>. From now on, when you do something that emails people, you get one copy.` : 'This server has no email account connected, so the emails are simulated. You will see each one in Email Workspace › Outbox.'}</p>
          <ul class="plain vis-next"><li>${icon('userSwap', 16)} ${!prefs.seenStory ? 'Next: a two-minute story of one school day, then choose a role.' : prefs.role ? 'Switch roles any time from the top bar.' : 'Next, choose a role to play.'}</li><li>${icon('mail', 16)} “Email me this briefing” is on your dashboard.</li><li>${icon('settings', 16)} Change or remove your email in Settings › Email & delivery.</li></ul>
          <div class="vis-actions"><button type="button" class="btn btn-primary btn-lg" data-vis="done">${icon('arrowRight', 18)}<span>${first ? (!prefs.seenStory ? 'Start the demo' : prefs.role ? 'Open School OS' : 'Choose a role') : 'Done'}</span></button></div></div>`;
      }
      wrap.innerHTML = `<div class="vis-card">${left}<div class="vis-main">${!first ? `<button type="button" class="icon-btn vis-x" data-vis="skip" aria-label="Close">${icon('x')}</button>` : ''}${main}</div></div>`;
      setTimeout(() => wrap.querySelector(step === 'code' ? '.code-in' : step === 'email' ? 'input[name=email]' : '[data-vis=done]')?.focus(), 60);
    };
    const err = (msg) => { const p = wrap.querySelector('.vis-err'); if (p) { p.textContent = msg; p.hidden = !msg; } };
    const watchCode = () => {
      clearInterval(poll);
      const tick = async () => {
        if (step !== 'code') return clearInterval(poll);
        try {
          const r = await api('api/visitor/me');
          const c = r.emails.find((e) => e.category === 'visitor-code');
          const box = wrap.querySelector('.vis-delivery'); if (!box || !c) return;
          if (c.status === 'failed' || c.status === 'blocked') { box.className = 'vis-delivery bad'; box.innerHTML = `${icon('alert', 14)} The code could not be delivered: ${esc(c.error || c.status)}`; clearInterval(poll); }
          else if (['sent', 'delivered'].includes(c.status)) box.innerHTML = `${icon('tick', 14)} Code ${c.status}. Check spam if you don’t see it.`;
        } catch { /* keep polling */ }
      };
      tick(); poll = setInterval(tick, 3000);
    };
    const save = (v, extra = {}) => { prefs.visitor = { ...(prefs.visitor || {}), ...v, ...extra }; prefs.visitorSkipped = false; savePrefs(); document.dispatchEvent(new CustomEvent('visitor:changed')); };
    wrap.addEventListener('submit', async (e) => {
      e.preventDefault(); if (busy) return;
      const f = e.target; err('');
      if (f.dataset.vis === 'start') {
        Object.assign(draft, { name: f.name.value.trim(), school: f.school.value.trim(), email: f.email.value.trim(), optIn: f.optIn.checked, tomorrow: !!f.tomorrow?.checked });
        if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(draft.email)) return err('Please enter a valid email address.');
        busy = true; f.querySelector('[type=submit]').disabled = true;
        try {
          if (visitor()?.id) api('api/visitor/forget', {}).catch(() => {});
          const r = await api('api/visitor/start', { ...draft, ws: prefs.ws, userId: prefs.role ? me()?.id : '', role: prefs.role || '' }, { timeout: 75000 });
          if (closed) return;
          pending = r;
          save({ ...r.visitor, token: r.token, id: r.id, masked: r.masked, wantTomorrow: draft.tomorrow });
          step = r.needsCode ? 'code' : 'done';
          if (step === 'done') { syncTomorrow(); if (first) { close(visitor()); return; } }
          render(); if (step === 'code') watchCode();
        } catch (ex) { err(ex.noServer || ex.offline ? 'The email server is not answering right now, so emails cannot be set up. You can skip and still explore everything.' : ex.message); f.querySelector('[type=submit]').disabled = false; }
        busy = false;
      } else if (f.dataset.vis === 'verify') {
        const code = f.code.value.replace(/\D/g, '');
        if (code.length !== 6) return err('Enter the 6 digits from the email.');
        busy = true;
        try { const r = await api('api/visitor/verify', { code }); if (closed) return; save(r.visitor); step = 'done'; syncTomorrow(); if (first) close(visitor()); else { render(); toast('Email confirmed'); } }
        catch (ex) { err(ex.message); }
        busy = false;
      }
    });
    wrap.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-vis]'); if (!b || b.tagName === 'FORM') return;
      const a = b.dataset.vis;
      if (a === 'skip') { if (first) { prefs.visitorSkipped = true; savePrefs(); } close(null); }
      else if (a === 'later' || a === 'done') { if (STATIC && first) { prefs.visitorSkipped = true; savePrefs(); } close(visitor()); }
      else if (a === 'back' && !busy) { clearInterval(poll); step = 'email'; render(); }
      else if (a === 'resend') { try { await api('api/visitor/resend', {}); toast('A new code is on its way'); watchCode(); } catch (ex) { err(ex.message); } }
    });
    wrap.addEventListener('input', (e) => { if (e.target.classList.contains('code-in')) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); if (e.target.value.length === 6) e.target.form.requestSubmit(); } });
    render();
  });
}

// The one-shot "tomorrow at 7:00" briefing follows the role the visitor plays.
export async function syncTomorrow() {
  const v = visitor();
  if (!v?.id || !v.wantTomorrow || !prefs.role || !active()) return;
  try { const r = await api('api/visitor/prefs', { tomorrow: true, ws: prefs.ws, userId: me()?.id, role: prefs.role }); prefs.visitor = { ...v, ...r.visitor }; savePrefs(); } catch { /* retry on next role change */ }
}

export async function emailMyBriefing(kind = role() === 'principal' || role() === 'vice_principal' ? 'principal' : 'morning') {
  const v = visitor();
  if (STATIC || !v) return visitorPass({ first: false });
  try {
    // A server without the school's data (public demo) gets the briefing built here in the browser.
    const built = REMOTE ? buildBriefing(kind, V, me()?.id, today(), { appUrl: location.href.split('#')[0] }) : null;
    if (REMOTE && !built) return toast('There is nothing in this briefing for today.', { tone: 'warn' });
    const r = await api('api/visitor/briefing', { ws: prefs.ws, userId: me()?.id, role: role(), kind, ...(built ? { mail: { ...built, toName: me()?.name || '' } } : {}) }, { timeout: 75000 });
    prefs.visitor = { ...v, ...r.visitor }; savePrefs();
    toast(v.status === 'simulated' ? 'Briefing simulated (demo email mode). See Settings › Email & delivery.' : `${kind === 'principal' ? 'Daily report' : 'Briefing'} for ${me()?.name} is on its way to ${v.email}`);
    nav.refresh();
  } catch (ex) { toast(ex.message, { tone: 'error' }); }
}

// Dashboard strip
export function visitorStrip() {
  if (STATIC) return `<div class="vis-strip">${icon('mail', 18)}<span><b>Online preview.</b> Emails are simulated and listed in Email Workspace › Outbox. Your changes stay in this browser.</span>${btn('How this demo works', 'vis.guide', { kind: 'ghost', size: 'sm' })}</div>`;
  const v = visitor();
  if (!v) return `<div class="vis-strip">${icon('mail', 18)}<span><b>Want the emails this demo creates?</b> Briefings, alerts and approvals, sent to your own inbox.</span>${btn('Get them by email', 'vis.open', { kind: 'primary', size: 'sm' })}${btn('How this demo works', 'vis.guide', { kind: 'ghost', size: 'sm' })}</div>`;
  const pend = v.status === 'pending';
  return `<div class="vis-strip ${pend ? 'pend' : ''}">${icon(pend ? 'pending' : 'mail', 18)}<span>${pend ? `<b>Confirm your email</b> to receive the demo emails at ${esc(v.email)}.` : `<b>Demo emails go to ${esc(v.email)}</b>${v.status === 'simulated' ? ' (simulated on this server)' : ''} · ${v.optIn ? `${v.sentToday || 0} of ${v.dailyLimit || 25} today` : 'copies paused'}`}</span>
    ${pend ? btn('Enter code', 'vis.open', { kind: 'primary', size: 'sm' }) : btn(role() === 'principal' || role() === 'vice_principal' ? 'Email me the daily report' : 'Email me this briefing', 'vis.brief', { kind: 'primary', size: 'sm', ic: 'send' })}${btn('How this demo works', 'vis.guide', { kind: 'ghost', size: 'sm' })}</div>`;
}

// Settings › Email & delivery card
let meCache = null;
export function visitorCard() {
  if (STATIC) return `<section class="card"><h3 class="card-title">${icon('mail', 18)} Emails in this preview</h3><p class="muted">This online preview has no email server, so every email School OS creates is simulated and listed in Email Workspace › Outbox. The full School OS server delivers real email through Resend, including a copy to visitors who confirm their own address. Ask TEL Education for a live demo.</p></section>`;
  const v = visitor();
  if (!meCache && v?.id) refreshMe();
  if (!v) return `<section class="card"><h3 class="card-title">${icon('mail', 18)} Your demo email pass</h3><p class="muted">Give your email to receive a copy of what this demo sends: briefings, approvals, room changes and announcements. At most 25 a day, never to the fictional people.</p>${btn('Get the demo emails', 'vis.open', { kind: 'primary', ic: 'mail' })}</section>`;
  const list = meCache?.emails || [];
  return `<section class="card"><h3 class="card-title">${icon('mail', 18)} Your demo email pass</h3>
    <div class="kv"><span>Address</span><b>${esc(v.email)}</b><span>Status</span><b>${v.status === 'verified' ? 'Confirmed' : v.status === 'simulated' ? 'Simulated (demo email mode)' : 'Waiting for the 6-digit code'}</b><span>Today</span><b>${v.sentToday || 0} of ${v.dailyLimit || 25} emails</b></div>
    <div class="set-row"><div class="set-l"><b>Send me copies</b><small class="muted">One copy of each email your actions create.</small></div><div class="set-c"><label class="switch"><input type="checkbox" ${v.optIn ? 'checked' : ''} data-change="vis.optIn"><span class="switch-ui"></span><span class="sr-only">Send me copies</span></label></div></div>
    <div class="set-row"><div class="set-l"><b>Tomorrow’s 7:00 briefing</b><small class="muted">${v.tomorrow?.at ? `Booked for ${new Date(v.tomorrow.at).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}${v.tomorrow.sent ? ' (sent)' : ''}` : 'One briefing, for the role you are playing.'}</small></div><div class="set-c"><label class="switch"><input type="checkbox" ${v.wantTomorrow ? 'checked' : ''} data-change="vis.tomorrow"><span class="switch-ui"></span><span class="sr-only">Tomorrow’s briefing</span></label></div></div>
    <div class="toolbar">${v.status === 'pending' ? btn('Enter code', 'vis.open', { kind: 'primary' }) : btn('Email me this briefing', 'vis.brief', { kind: 'primary', ic: 'send' })}${btn('Change email', 'vis.open', { ic: 'edit' })}${btn('Remove my email', 'vis.forget', { kind: 'ghost', ic: 'trash' })}</div>
    ${list.length ? `<h4>Sent to you</h4><table class="tbl"><thead><tr><th>Email</th><th>When</th><th>Status</th></tr></thead><tbody>${list.slice(0, 8).map((e) => `<tr><td>${esc(e.subject)}${e.error ? `<br><small class="muted">${esc(e.error)}</small>` : ''}</td><td>${fmtRel(e.at)}</td><td>${statusChip(e.status)}</td></tr>`).join('')}</tbody></table>` : ''}</section>`;
}
async function refreshMe() {
  try { meCache = await api('api/visitor/me'); prefs.visitor = { ...prefs.visitor, ...meCache.visitor }; savePrefs(); nav.refresh(); }
  catch (e) { meCache = { emails: [] }; if (e.status === 401) { prefs.visitor = null; savePrefs(); nav.refresh(); } }
}

on('vis', {
  open: () => visitorPass({ first: false }).then(() => { meCache = null; nav.refresh(); }),
  guide: () => openGuide(),
  brief: () => emailMyBriefing(),
  optIn: async (el) => { try { const r = await api('api/visitor/prefs', { optIn: el.checked }); prefs.visitor = { ...prefs.visitor, ...r.visitor }; savePrefs(); toast(el.checked ? 'Copies on' : 'Copies paused'); } catch (e) { toast(e.message, { tone: 'error' }); } },
  tomorrow: async (el) => {
    prefs.visitor = { ...prefs.visitor, wantTomorrow: el.checked }; savePrefs();
    if (el.checked) await syncTomorrow(); else { try { await api('api/visitor/prefs', { tomorrow: false }); } catch { /* ignore */ } }
    meCache = null; nav.refresh();
  },
  forget: async () => {
    try { await api('api/visitor/forget', {}); } catch (e) { if (e.status !== 401) { toast(e.message, { tone: 'error' }); return; } }
    prefs.visitor = null; savePrefs(); meCache = null; toast('Your email was removed from this demo'); nav.refresh();
  },
});

document.addEventListener('visitor:copy', (e) => {
  const v = visitor(); const d = e.detail || {};
  if (!v) return;
  if (d.capped) toast(`Daily limit reached: no more demo copies to ${v.email} today`, { tone: 'warn' });
  else if (d.id) { toast(`A demo copy is on its way to ${v.email}`); prefs.visitor = { ...v, sentToday: (v.sentToday || 0) + 1 }; savePrefs(); meCache = null; }
});
export { ROLES };
