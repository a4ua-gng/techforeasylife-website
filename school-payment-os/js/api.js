// Talks to the School Payment OS server (email and test payments). The page also works with no
// server at all: then every email is shown on the parent's phone only, and checkout is a demo.
import { toast } from './util.js';

const META = document.querySelector('meta[name="spos-api"]')?.content || '';
export const STATIC = !!document.querySelector('meta[name="spos-static"]');
export const API_BASE = META ? META.replace(/\/?$/, '/') : '';
const PREFS = 'spos.prefs';
export const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREFS) || '{}'); } catch { return {}; } })();
export const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* private mode */ } };

export const config = { email: { mode: 'demo' }, pay: { mode: 'demo' }, server: STATIC && !API_BASE ? 'none' : 'unknown' };

export async function call(path, body, { timeout = 20000 } = {}) {
  if (STATIC && !API_BASE) throw Object.assign(new Error('No server in this preview'), { noServer: true });
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const v = prefs.visitor;
    const r = await fetch(API_BASE + path, {
      method: body ? 'POST' : 'GET', mode: API_BASE ? 'cors' : 'same-origin', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...(v?.id ? { 'X-Visitor': `${v.id}.${v.token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!(r.headers.get('content-type') || '').includes('application/json')) throw Object.assign(new Error('No School Payment OS server here'), { noServer: true });
    const data = await r.json();
    if (!r.ok) throw Object.assign(new Error(data.error || `HTTP ${r.status}`), { status: r.status, data });
    return data;
  } catch (e) {
    if (e.name === 'AbortError' || e instanceof TypeError) e.offline = true;
    throw e;
  } finally { clearTimeout(t); }
}

export async function loadConfig() {
  try {
    // A free host sleeps when idle: allow time for it to wake up.
    const c = await call('api/config', null, { timeout: 60000 });
    Object.assign(config, c, { server: 'online' });
  } catch (e) { config.server = e.noServer ? 'none' : 'offline'; }
  return config;
}

export const emailLive = () => config.server === 'online' && config.email.mode === 'live' && !!prefs.visitor?.id;

export async function startVisitor(email, name) {
  const r = await call('api/visitor/start', { email, name }, { timeout: 75000 });
  prefs.visitor = { id: r.id, token: r.token, email: r.email }; savePrefs();
  return r;
}
export async function forgetVisitor() {
  try { if (prefs.visitor?.id) await call('api/visitor/forget', {}); } catch { /* gone already */ }
  delete prefs.visitor; savePrefs();
}

// A real copy of the bill or receipt goes to the visitor's own inbox when they asked for it.
export async function mailCopy(kind, bill, payment) {
  if (!emailLive()) return null;
  try {
    const r = await call(kind === 'bill' ? 'api/email/bill' : 'api/email/receipt', { bill, payment }, { timeout: 60000 });
    const e = r.email;
    if (e.status === 'sent') toast(`A real ${kind === 'bill' ? 'bill' : 'receipt'} email is on its way to <b>${prefs.visitor.email}</b>.`);
    else if (e.status === 'held') toast(e.note, { tone: 'warn' });
    else if (e.status === 'failed') toast(`The email could not be sent: ${e.note}`, { tone: 'warn' });
    return e;
  } catch (e) {
    if (e.status === 401) { delete prefs.visitor; savePrefs(); }
    toast(e.offline ? 'The email server did not answer. The email still shows on the phone.' : e.message, { tone: 'warn' });
    return null;
  }
}
