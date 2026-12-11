// Local-first data store: every change is saved on this device immediately,
// queued in an outbox, and synchronised with the server whenever it is reachable.
import { can as canCore, permLevel, iso, isSchoolDay, nextSchoolDay, MODULE_MAP, ROLES } from './shared/core.js';
import { seedWorkspace, blankWorkspace, DEMO_USERS } from './seed.js';

const LS = 'schoolos:';
const lsGet = (k, d) => { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); return true; } catch (e) { console.warn('Storage full?', e); S.storageError = true; return false; } };

// Device-level preferences (not synced): onboarding, audio, accessibility, chosen role.
export const prefs = Object.assign({
  ws: 'greenfield', role: null, userByRole: { ...DEMO_USERS }, seenStory: false, tutorialDone: {}, audio: true, captions: true,
  fontScale: 1, contrast: false, reduceMotion: false, dyslexia: false, easyMode: true, accessCode: '', sidebarCollapsed: false,
}, lsGet('app', {}));
export const savePrefs = () => lsSet('app', prefs);

const S = {
  data: {}, arrays: {}, outbox: [], meta: { seq: 0, lastSync: 0 }, listeners: new Set(),
  server: 'unknown', syncing: false, lastError: '', storageError: false, saveTimer: null,
};
export const state = S;

// ---------------------------------------------------------------- reading
export const V = {
  all(c) { if (!S.arrays[c]) S.arrays[c] = S.data[c] ? Array.from(S.data[c].values()) : []; return S.arrays[c]; },
  get(c, id) { return S.data[c]?.get(id); },
  where(c, f) { return V.all(c).filter(f); },
};
export const ws = () => V.get('settings', 'workspace') || {};
export const me = () => V.get('users', prefs.userByRole[prefs.role] || DEMO_USERS[prefs.role]) || V.all('users').find((u) => u.role === prefs.role) || V.all('users')[0];
export const role = () => prefs.role || 'teacher';
export const overrides = () => V.get('settings', 'permissions')?.overrides || {};
export const can = (mod, need = 'view') => canCore(overrides(), role(), mod, need);
export const level = (mod) => permLevel(overrides(), role(), mod);
export const today = () => iso();
export const focusDay = () => (isSchoolDay(V, today()) ? today() : nextSchoolDay(V, today()));

// ---------------------------------------------------------------- writing
const uid = (p = 'r') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export { uid };
function setLocal(c, rec) {
  (S.data[c] ||= new Map()).set(rec.id, rec);
  S.arrays[c] = null;
}
function removeLocal(c, id) { S.data[c]?.delete(id); S.arrays[c] = null; }
function queue(op) {
  const key = op.coll + '/' + op.id;
  S.outbox = S.outbox.filter((o) => o.coll + '/' + o.id !== key);
  S.outbox.push(op);
}
function persistSoon() {
  clearTimeout(S.saveTimer);
  S.saveTimer = setTimeout(persistNow, 250);
}
export function persistNow() {
  clearTimeout(S.saveTimer);
  const out = {};
  for (const [c, m] of Object.entries(S.data)) out[c] = Array.from(m.values());
  lsSet('ws:' + prefs.ws, out);
  lsSet('outbox:' + prefs.ws, S.outbox);
  lsSet('meta:' + prefs.ws, S.meta);
}
let emitQueued = false;
function emit(info) {
  if (emitQueued) return;
  emitQueued = true;
  queueMicrotask(() => { emitQueued = false; for (const fn of S.listeners) { try { fn(info); } catch (e) { console.error(e); } } });
}
export const subscribe = (fn) => { S.listeners.add(fn); return () => S.listeners.delete(fn); };

function auditLog(action, coll, rec, summary) {
  if (coll === 'audit' || coll === 'notifications' || summary === false) return;
  const u = me();
  const a = { id: uid('a'), at: Date.now(), userId: u?.id, role: role(), action, coll, recId: rec?.id, summary: summary || `${action === 'delete' ? 'Deleted' : action === 'create' ? 'Created' : 'Updated'} ${MODULE_MAP[coll]?.title || coll} record`, online: navigator.onLine, createdAt: Date.now(), updatedAt: Date.now() };
  setLocal('audit', a);
  queue({ coll: 'audit', id: a.id, op: 'put', rec: a });
  const all = V.all('audit');
  if (all.length > 4000) for (const old of [...all].sort((x, y) => x.at - y.at).slice(0, all.length - 4000)) removeLocal('audit', old.id);
}

/** Create or replace a record. Returns the saved record. summary=false skips the audit entry. */
export function put(coll, rec, summary) {
  const now = Date.now();
  const prev = rec.id ? V.get(coll, rec.id) : null;
  const saved = { ...rec, id: rec.id || uid(coll.slice(0, 2)), createdAt: rec.createdAt || prev?.createdAt || now, updatedAt: Math.max(now, (prev?.updatedAt || 0) + 1) };
  if (!saved.createdBy && !prev) saved.createdBy = me()?.id;
  setLocal(coll, saved);
  queue({ coll, id: saved.id, op: 'put', rec: saved });
  auditLog(prev ? 'update' : 'create', coll, saved, summary);
  persistSoon();
  emit({ coll, id: saved.id });
  scheduleSync();
  return saved;
}
export function patch(coll, id, changes, summary) {
  const cur = V.get(coll, id);
  if (!cur) return null;
  return put(coll, { ...cur, ...(typeof changes === 'function' ? changes(structuredClone(cur)) : changes) }, summary);
}
export function remove(coll, id, summary) {
  const cur = V.get(coll, id);
  if (!cur) return null;
  removeLocal(coll, id);
  queue({ coll, id, op: 'del', ts: Date.now() });
  auditLog('delete', coll, cur, summary);
  persistSoon();
  emit({ coll, id });
  scheduleSync();
  return cur;
}
/** Restore a previous version (used by Undo). */
export function restore(coll, prev, createdId) {
  if (prev) put(coll, { ...prev }, `Undo: restored ${MODULE_MAP[coll]?.title || coll} record`);
  else if (createdId) remove(coll, createdId, `Undo: removed ${MODULE_MAP[coll]?.title || coll} record`);
}

export function notify(userIds, n) {
  for (const to of new Set(userIds.filter(Boolean))) {
    const rec = { id: uid('nt'), to, at: Date.now(), read: false, kind: n.kind || 'info', title: n.title, body: n.body || '', link: n.link || '' };
    setLocal('notifications', { ...rec, createdAt: rec.at, updatedAt: rec.at });
    queue({ coll: 'notifications', id: rec.id, op: 'put', rec: { ...rec, createdAt: rec.at, updatedAt: rec.at } });
  }
  persistSoon();
  emit({ coll: 'notifications' });
  scheduleSync();
}

// ---------------------------------------------------------------- server
// A static copy (built by tools/build-static.mjs, e.g. for a website preview) has no School OS
// server: it never calls the API, keeps data in this browser and simulates every email.
export const STATIC = !!document.querySelector('meta[name="schoolos-static"]');
// A copy hosted on a website can use a School OS server elsewhere for email only
// (<meta name="schoolos-api" content="https://…/">). The school's data then stays in each
// visitor's browser, and each browser gets its own private email log on the server.
const API_META = document.querySelector('meta[name="schoolos-api"]')?.content || '';
export const API_BASE = API_META ? API_META.replace(/\/?$/, '/') : '';
export const REMOTE = !!API_BASE && !STATIC;
const remoteWs = () => (prefs.remoteWs ||= 'pub-' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36), savePrefs(), prefs.remoteWs);
// Wake the email server early (a free host sleeps when idle; the intro covers the wait).
if (REMOTE) setTimeout(() => fetch(API_BASE + 'api/health', { mode: 'cors' }).catch(() => {}), 0);
export async function api(path, body, opts = {}) {
  if (STATIC) { S.server = 'none'; throw Object.assign(new Error('Online preview: no School OS server'), { noServer: true }); }
  if (REMOTE) {
    if (/^api\/(sync|workspace)/.test(path)) { S.server = 'none'; throw Object.assign(new Error('This demo keeps the school in your browser'), { noServer: true }); }
    path = API_BASE + path.replace(/([?&]ws=)[^&]*/, (_, k) => k + remoteWs());
    if (body && typeof body === 'object' && 'ws' in body) body = { ...body, ws: remoteWs() };
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), opts.timeout || 20000);
  try {
    const r = await fetch(path, {
      mode: REMOTE ? 'cors' : 'same-origin',
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', 'x-access-code': prefs.accessCode || '', 'x-role': role(), 'x-user': me()?.id || '', 'x-visitor': prefs.visitor?.id ? `${prefs.visitor.id}.${prefs.visitor.token}` : '' },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const type = r.headers.get('content-type') || '';
    if (!type.includes('application/json')) throw Object.assign(new Error('No School OS server at this address'), { noServer: true });
    const data = await r.json();
    if (!r.ok) throw Object.assign(new Error(data.error || `HTTP ${r.status}`), { status: r.status, data });
    if (!REMOTE) S.server = 'online';
    return data;
  } catch (e) {
    if (e.name === 'AbortError' || e instanceof TypeError) { if (!REMOTE) S.server = navigator.onLine ? 'unreachable' : 'offline'; e.offline = true; }
    else if (e.noServer) S.server = 'none';
    throw e;
  } finally { clearTimeout(t); }
}

let syncTimer = null;
export function scheduleSync(ms = 1200) { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, ms); }
export async function syncNow() {
  if (S.syncing) return;
  if (!navigator.onLine) { S.server = 'offline'; emit({ sync: true }); return; }
  S.syncing = true; emit({ sync: true });
  try {
    const ops = S.outbox.slice(0, 6000);
    const res = await api('api/sync', { ws: prefs.ws, since: S.meta.seq, ops }, { timeout: 60000 });
    const sent = new Set(ops.map((o) => o.coll + '/' + o.id + '/' + (o.rec?.updatedAt || o.ts)));
    S.outbox = S.outbox.filter((o) => !sent.has(o.coll + '/' + o.id + '/' + (o.rec?.updatedAt || o.ts)));
    let changed = 0;
    for (const { coll, rec } of res.changes || []) {
      const local = V.get(coll, rec.id);
      if (local && (local.updatedAt || 0) > (rec.updatedAt || 0)) continue;
      if (rec._deleted) { if (local) { removeLocal(coll, rec.id); changed++; } continue; }
      const { _seq, ...clean } = rec;
      setLocal(coll, clean); changed++;
    }
    S.meta.seq = res.seq; S.meta.lastSync = Date.now(); S.lastError = '';
    persistNow();
    if (changed) emit({ remote: true });
    if (S.outbox.length) scheduleSync(300);
  } catch (e) {
    S.lastError = e.message;
    if (e.status === 401) S.server = 'locked';
  } finally {
    S.syncing = false; emit({ sync: true });
  }
}
export function syncStatus() {
  const n = S.outbox.length;
  if (S.syncing) return { tone: 'sync', label: 'Syncing…', detail: `${n} change(s) uploading` };
  if (!navigator.onLine || S.server === 'offline') return { tone: 'offline', label: n ? `Offline · ${n} queued` : 'Offline', detail: 'Keep working. Changes are saved on this device and will sync when you reconnect.' };
  if (S.server === 'none') return { tone: 'local', label: 'Saved on device', detail: STATIC || REMOTE ? 'Your copy of the demo school is saved in this browser only.' : 'No School OS server found. Data is stored in this browser only.' };
  if (S.server === 'locked') return { tone: 'warn', label: 'Access code needed', detail: 'Enter the access code in Settings › Email & delivery.' };
  if (S.server === 'unreachable') return { tone: 'offline', label: `Server unreachable${n ? ` · ${n} queued` : ''}`, detail: S.lastError };
  if (n) return { tone: 'sync', label: `${n} change(s) pending`, detail: 'Waiting to upload.' };
  return { tone: 'ok', label: 'All changes synced', detail: S.meta.lastSync ? `Last sync ${new Date(S.meta.lastSync).toLocaleTimeString()}` : '' };
}

// ---------------------------------------------------------------- workspaces
export const workspaces = () => lsGet('workspaces', [{ id: 'greenfield', name: 'Greenfield Valley Public School (demo)' }]);
const saveWorkspaces = (list) => lsSet('workspaces', list);

function loadInto(colls) {
  S.data = {}; S.arrays = {};
  for (const [c, list] of Object.entries(colls)) for (const r of list) setLocal(c, r);
}
export async function openWorkspace(id, { kind = 'demo', info = {} } = {}) {
  prefs.ws = id; savePrefs();
  S.outbox = lsGet('outbox:' + id, []);
  S.meta = lsGet('meta:' + id, { seq: 0, lastSync: 0 });
  const local = lsGet('ws:' + id, null);
  if (local) { loadInto(local); emit({ remote: true }); syncNow(); return 'local'; }
  // Nothing on this device: try the server first (another device may have set it up).
  try {
    const res = await api('api/sync', { ws: id, since: 0, ops: [] }, { timeout: 30000 });
    if (res.changes?.length) {
      const colls = {};
      for (const { coll, rec } of res.changes) if (!rec._deleted) { const { _seq, ...clean } = rec; (colls[coll] ||= []).push(clean); }
      loadInto(colls);
      S.meta.seq = res.seq; S.meta.lastSync = Date.now();
      persistNow(); emit({ remote: true });
      return 'server';
    }
  } catch { /* offline or no server: create locally */ }
  const colls = kind === 'blank' ? blankWorkspace(info) : seedWorkspace(info);
  loadInto(colls);
  S.outbox = [];
  for (const [coll, list] of Object.entries(colls)) for (const rec of list) S.outbox.push({ coll, id: rec.id, op: 'put', rec });
  persistNow();
  const list = workspaces();
  if (!list.some((w) => w.id === id)) { list.push({ id, name: colls.settings[0].schoolName }); saveWorkspaces(list); }
  emit({ remote: true });
  syncNow();
  return 'created';
}
export function renameWorkspace(id, name) {
  const list = workspaces().map((w) => (w.id === id ? { ...w, name } : w));
  saveWorkspaces(list);
}
export async function resetWorkspace() {
  const id = prefs.ws;
  localStorage.removeItem(LS + 'ws:' + id);
  localStorage.removeItem(LS + 'outbox:' + id);
  localStorage.removeItem(LS + 'meta:' + id);
  const colls = seedWorkspace();
  loadInto(colls);
  S.outbox = [];
  const now = Date.now();
  // Bump timestamps so the fresh demo data wins over anything on the server.
  for (const [coll, list] of Object.entries(colls)) for (const rec of list) { rec.updatedAt = now + 1000; S.outbox.push({ coll, id: rec.id, op: 'put', rec }); }
  S.meta = { seq: 0, lastSync: 0 };
  persistNow(); emit({ remote: true }); syncNow();
}
export function exportBackup() {
  const out = { app: 'School OS by TEL Education', version: 1, workspace: prefs.ws, exportedAt: new Date().toISOString(), data: {} };
  for (const [c, m] of Object.entries(S.data)) out.data[c] = Array.from(m.values());
  return out;
}
export function importBackup(json) {
  if (!json?.data || typeof json.data !== 'object') throw new Error('This file is not a School OS backup.');
  const now = Date.now();
  loadInto(json.data);
  S.outbox = [];
  for (const [coll, list] of Object.entries(json.data)) for (const rec of list) { rec.updatedAt = now; S.outbox.push({ coll, id: rec.id, op: 'put', rec }); }
  persistNow(); emit({ remote: true }); syncNow();
}

window.addEventListener('online', () => { S.server = 'unknown'; emit({ sync: true }); syncNow(); });
window.addEventListener('offline', () => { S.server = 'offline'; emit({ sync: true }); });
setInterval(() => { if (navigator.onLine) syncNow(); }, 25000);
window.addEventListener('beforeunload', persistNow);
export { ROLES, DEMO_USERS };
