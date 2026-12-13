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
  if (s.mode === 'live' && s.sandbox) return 'This test sender can only deliver to the Resend account owner.';
  if (s.mode === 'live') return 'We’ll email a 6-digit code to confirm your address.';
  if (s.mode === 'blocked') return 'Email delivery is paused. You can still explore the demo.';
  if (REMOTE && s.mode !== 'demo') return 'The email server may take up to a minute to respond.';
  return 'Emails are simulated and appear in Email Workspace › Outbox.';
};

// ------------------------------------------------------------------ the guide
export const GUIDE = [
  ['sparkle', 'A fictional school, safe to try', 'Greenfield Valley Public School is made up: 250 students, 30 staff, a full timetable. Change anything. Principals can reset it from Settings.'],
  ['userSwap', 'Play any role', 'Principal, Vice Principal, Coordinator, Teacher, Office staff or Student leader. Each sees their own dashboard and only what that role may do. Switch any time from the top bar.'],
  ['zap', 'Guided missions', 'Each role starts with a short tutorial that highlights exactly where to click. Replay it from Help.'],
  STATIC
    ? ['mail', 'Emails, simulated', 'When your actions would email people (approve leave, move a room, post an announcement), School OS writes the email and lists it in Email Workspace › Outbox. This online preview sends nothing.']
    : ['mail', 'Real emails, to you', 'Give your email and confirm it with a code. When your actions would email people (approve leave, move a room, post an announcement), you get one copy that shows who would have received it.'],
  ['cloud', 'Works offline', 'Changes save on this device first and sync when the connection returns. Every change is recorded in the Audit Log.'],
  ['contrast', 'Pastel, White or Black', 'Pick a look with the half-circle button in the top bar. Text size, high contrast and reduced motion are in Settings.'],
];
const guideHTML = () => `<ul class="guide-list">${GUIDE.map(([ic, h, p]) => `<li><span class="g-ic">${icon(ic, 20)}</span><div><b>${esc(h)}</b><span>${esc(p)}</span></div></li>`).join('')}</ul>`;

export function openGuide() {
  const v = visitor();
  modal({
    title: 'How this demo works', size: 'lg', subtitle: 'School OS by TEL Education · prepared for the 2027 session',
    body: `${guideHTML()}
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
export async function visitorPass({ first = true } = {}) {
  // Give the status check a moment, even when the email server is waking up.
  if (!STATIC && !['live', 'demo', 'blocked'].includes(mail.status?.mode)) {
    await Promise.race([mail.checkStatus().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  }
  return new Promise((resolve) => {
    const opener = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'vis-screen' + (first ? ' first' : '');
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'vis-h');
    document.body.appendChild(wrap);

    let step = STATIC ? 'preview' : 'email';
    let pending = null, poll = null, cooldown = null, resendAt = 0;
    let busy = false, resending = false, closed = false, deliveryCheck = 0;
    const draft = { name: visitor()?.name || '', school: visitor()?.school || '', email: visitor()?.email || '', optIn: true, tomorrow: !!visitor()?.wantTomorrow };
    const close = (result) => {
      if (closed) return;
      closed = true;
      clearTimeout(poll);
      clearInterval(cooldown);
      document.removeEventListener('keydown', onEscape, true);
      wrap.remove();
      if (!first && opener?.isConnected) opener.focus();
      resolve(result);
    };
    const skip = () => {
      if (first && (step === 'email' || STATIC)) {
        prefs.visitorSkipped = true;
        savePrefs();
      }
      close(first && (step === 'code' || step === 'done') ? visitor() : null);
    };
    const onEscape = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      skip();
    };
    document.addEventListener('keydown', onEscape, true);

    const skipButton = `<button type="button" class="btn btn-ghost" data-vis="skip">${first ? 'Skip for now' : 'Cancel'}</button>`;
    const actions = (label) => `<div class="vis-actions"><button type="submit" class="btn btn-primary">${label}</button>${skipButton}</div>`;
    const proceed = (label) => `<div class="vis-actions"><button type="button" class="btn btn-primary" data-vis="done">${label}</button></div>`;
    const error = (name) => `<p id="vis-error-${name}" class="vis-err" aria-live="polite" aria-atomic="true"></p>`;
    const render = () => {
      const guide = `<aside class="vis-side">
        <span class="vis-logo" role="img" aria-label="TEL Education"></span>
        <h2>How this demo works</h2>
        <ul class="vis-points"><li>Explore a fictional school.</li><li>Try any role and follow its guided tour.</li>
          <li>${STATIC ? 'Find simulated emails in the Outbox.' : 'See the emails your actions create.'}</li></ul>
        <details><summary>More about this demo</summary>
          <p>Switch roles and themes from the top bar. Replay tours from Help.</p>
          <p>Changes save on this device${STATIC ? '.' : ' and sync when you reconnect.'} Principals can reset the school in Settings.</p>
        </details>
      </aside>`;
      let main;
      if (step === 'preview') {
        main = `<div class="vis-form"><h1 id="vis-h" tabindex="-1">Explore School OS</h1>
          <p>This preview simulates email. Open Email Workspace › Outbox to see what your actions create.</p>
          ${proceed(first ? (prefs.role ? 'Open School OS' : 'Choose a role') : 'Done')}
        </div>`;
      } else if (step === 'email') {
        main = `<form class="vis-form" data-vis="start" novalidate>
          <h1 id="vis-h" tabindex="-1">Get demo emails</h1>
          <p class="muted">${esc(modeNote())}</p>
          <div class="vis-fields">
            <div><label class="field"><span>Your name <i>optional</i></span><input name="name" autocomplete="name" value="${esc(draft.name)}" maxlength="60" aria-describedby="vis-error-name"></label>${error('name')}</div>
            <div><label class="field"><span>School <i>optional</i></span><input name="school" autocomplete="organization" value="${esc(draft.school)}" maxlength="100" aria-describedby="vis-error-school"></label>${error('school')}</div>
          </div>
          <label class="field"><span>Email address</span><input name="email" type="email" inputmode="email" autocomplete="email" required maxlength="254" value="${esc(draft.email)}" aria-describedby="vis-error-email"></label>
          ${error('email')}
          <label class="chk"><input type="checkbox" name="optIn" ${draft.optIn ? 'checked' : ''}><span>Send me copies of demo emails (up to 25 a day)</span></label>
          ${REMOTE ? '' : `<label class="chk"><input type="checkbox" name="tomorrow" ${draft.tomorrow ? 'checked' : ''}><span>Send tomorrow’s 7:00 AM briefing for my role</span></label>`}
          ${error('request')}
          ${actions('Continue')}
          <small class="muted">You can remove your email in Settings.</small>
        </form>`;
      } else if (step === 'code') {
        main = `<form class="vis-form" data-vis="verify" novalidate>
          <h1 id="vis-h" tabindex="-1">Check your inbox</h1>
          <p>Enter the code for <b>${esc(pending?.masked || draft.email)}</b> within 15 minutes.</p>
          <label class="field"><span>6-digit code</span><input name="code" class="code-in" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" required aria-describedby="vis-error-code"></label>
          ${error('code')}
          <p class="vis-delivery" role="status">Sending your code…</p>
          ${error('request')}
          ${actions('Confirm email')}
          <div class="vis-actions vis-secondary"><button type="button" class="btn btn-ghost" data-vis="resend">Send a new code</button><button type="button" class="btn btn-ghost" data-vis="back">Use a different email</button></div>
        </form>`;
      } else {
        const v = visitor();
        const verified = v?.status === 'verified';
        main = `<div class="vis-form"><h1 id="vis-h" tabindex="-1">${verified ? 'Your email is confirmed' : 'Demo emails are simulated'}</h1>
          <p>${verified ? `Your welcome email is on its way to <b>${esc(v.email)}</b>.` : 'Find simulated emails in Email Workspace › Outbox.'}</p>
          ${proceed(first ? (!prefs.seenStory ? 'Start the demo' : prefs.role ? 'Open School OS' : 'Choose a role') : 'Done')}
        </div>`;
      }
      wrap.innerHTML = `<div class="vis-card">${guide}<div class="vis-main">${!first && step !== 'email' && step !== 'code' ? `<button type="button" class="icon-btn vis-x" data-vis="skip" aria-label="Close">${icon('x')}</button>` : ''}${main}</div></div>`;
      wrap.scrollTop = 0;
      wrap.querySelector(step === 'code' ? '.code-in' : '#vis-h')?.focus();
      updateActions();
    };

    const showError = (name, message) => {
      const region = wrap.querySelector('#vis-error-' + name);
      if (region) region.textContent = message;
      const field = wrap.querySelector(`input[name="${name}"]`);
      if (!field) return;
      if (message) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    };
    const requestError = (ex) => ex.name === 'AbortError'
      ? 'The email server took too long. Please try again.'
      : ex.noServer || ex.offline || ex.status >= 500
        ? 'Could not reach the email server. Please try again.'
        : ex.message;
    const updateActions = () => {
      const submit = wrap.querySelector('[type=submit]');
      const back = wrap.querySelector('[data-vis=back]');
      const resend = wrap.querySelector('[data-vis=resend]');
      if (submit) {
        submit.disabled = busy;
        submit.textContent = step === 'email'
          ? (busy ? 'Setting up email…' : 'Continue')
          : (busy && !resending ? 'Checking code…' : 'Confirm email');
      }
      if (back) back.disabled = busy;
      if (resend) {
        const seconds = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
        resend.disabled = busy || seconds > 0;
        resend.textContent = resending ? 'Sending…' : seconds ? `Resend in ${seconds}s` : 'Send a new code';
      }
    };
    const startCooldown = () => {
      resendAt = Date.now() + 30000;
      clearInterval(cooldown);
      cooldown = setInterval(() => {
        updateActions();
        if (Date.now() >= resendAt) clearInterval(cooldown);
      }, 250);
      updateActions();
    };
    const watchCode = () => {
      clearTimeout(poll);
      const check = ++deliveryCheck;
      const box = wrap.querySelector('.vis-delivery');
      box.classList.remove('bad');
      box.textContent = 'Sending your code…';
      const tick = async () => {
        try {
          const r = await api('api/visitor/me');
          if (closed || check !== deliveryCheck || !box.isConnected) return;
          const codeEmail = r.emails.find((e) => e.category === 'visitor-code');
          if (['failed', 'blocked'].includes(codeEmail?.status)) {
            box.classList.add('bad');
            box.textContent = 'The code could not be delivered. Resend it or use a different email.';
            return;
          }
          if (['sent', 'delivered'].includes(codeEmail?.status)) {
            box.textContent = 'Code sent. Check spam if you don’t see it.';
            return;
          }
        } catch (ex) {
          if (closed || check !== deliveryCheck || !box.isConnected) return;
          box.textContent = ex.status === 401 ? ex.message : 'Delivery status is unavailable. You can still enter your code.';
          if (ex.status === 401) return;
        }
        poll = setTimeout(tick, 3000);
      };
      tick();
    };
    const save = (v, extra = {}) => {
      prefs.visitor = { ...(prefs.visitor || {}), ...v, ...extra };
      prefs.visitorSkipped = false;
      savePrefs();
      document.dispatchEvent(new CustomEvent('visitor:changed'));
    };
    const validate = (form) => {
      const fields = form.elements;
      const errors = {};
      if (step === 'code') {
        if (!/^[0-9]{6}$/.test(fields.code.value)) errors.code = 'Enter the 6 digits from the email.';
      } else {
        for (const name of ['name', 'school', 'email']) {
          draft[name] = fields[name].value.trim();
          fields[name].value = draft[name];
        }
        draft.optIn = fields.optIn.checked;
        draft.tomorrow = !!fields.tomorrow?.checked;
        if (draft.name.length > 60) errors.name = 'Use 60 characters or fewer for your name.';
        if (draft.school.length > 100) errors.school = 'Use 100 characters or fewer for your school.';
        if (draft.email.length > 254) errors.email = 'Use 254 characters or fewer for your email address.';
        else if (!draft.email || fields.email.validity.typeMismatch || !/\.[a-z]{2,}$/i.test(draft.email)) errors.email = 'Enter a valid email address.';
      }
      for (const name of (step === 'code' ? ['code'] : ['name', 'school', 'email'])) showError(name, errors[name] || '');
      const firstInvalid = Object.keys(errors)[0];
      if (firstInvalid) fields[firstInvalid].focus();
      return !firstInvalid;
    };
    wrap.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (closed || busy) return;
      const form = e.target;
      showError('request', '');
      if (!validate(form)) return;
      busy = true;
      updateActions();
      try {
        if (step === 'email') {
          const r = await api('api/visitor/start', { ...draft, ws: prefs.ws, userId: prefs.role ? me()?.id : '', role: prefs.role || '' }, { timeout: 75000 });
          if (closed) return;
          if (visitor()?.id) api('api/visitor/forget', {}).catch(() => {});
          pending = r;
          save({ ...r.visitor, token: r.token, id: r.id, masked: r.masked, wantTomorrow: draft.tomorrow });
          step = r.needsCode ? 'code' : 'done';
          render();
          if (step === 'code') {
            startCooldown();
            watchCode();
          } else syncTomorrow();
        } else {
          const r = await api('api/visitor/verify', { code: form.elements.code.value });
          if (closed) return;
          clearTimeout(poll);
          clearInterval(cooldown);
          save(r.visitor);
          step = 'done';
          render();
          syncTomorrow();
          toast('Email confirmed');
        }
      } catch (ex) {
        if (closed) return;
        const field = step === 'code' && ex.status === 400 ? form.elements.code
          : step === 'email' && ex.status === 400 ? form.elements.email : null;
        showError(field?.name || 'request', requestError(ex));
        field?.focus();
      } finally {
        busy = false;
        if (!closed) updateActions();
      }
    });
    wrap.addEventListener('click', async (e) => {
      const a = e.target.closest('button[data-vis]')?.dataset.vis;
      if (closed) return;
      if (a === 'skip') return skip();
      if (a === 'done') {
        if (STATIC && first) {
          prefs.visitorSkipped = true;
          savePrefs();
        }
        return close(visitor());
      }
      if (busy) return;
      if (a === 'back') {
        clearTimeout(poll);
        clearInterval(cooldown);
        step = 'email';
        render();
        wrap.querySelector('input[name=email]').focus();
      } else if (a === 'resend' && Date.now() >= resendAt) {
        busy = resending = true;
        updateActions();
        showError('request', '');
        try {
          await api('api/visitor/resend', {});
          if (closed) return;
          const code = wrap.querySelector('.code-in');
          code.value = '';
          showError('code', '');
          startCooldown();
          watchCode();
          code.focus();
        } catch (ex) {
          if (!closed) showError('request', requestError(ex));
        } finally {
          busy = resending = false;
          if (!closed) updateActions();
        }
      }
    });
    wrap.addEventListener('input', ({ target }) => {
      if (target.tagName !== 'INPUT') return;
      showError(target.name, '');
      showError('request', '');
      if (target.name === 'code') {
        target.value = target.value.replace(/\D/g, '').slice(0, 6);
        if (target.value.length === 6 && !busy) target.form.requestSubmit();
      }
    });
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
