// UI kit: icons, chips, modals, forms, drawers, toasts, tables and downloads.
import { esc } from './shared/briefings.js';
import { ROLES, SUBJECTS, subjName, fmtDate } from './shared/core.js';
import { V } from './store.js';
export { esc };

// ------------------------------------------------------------------ icons
const P = {
  rupee: '<path d="M7 4h10M7 8.5h10M7 4c4.6 0 6.6 1.6 6.6 4.5S11.6 13 7 13l7.5 7"/>',
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  swap: '<path d="M7 4 3 8l4 4"/><path d="M3 8h13a4 4 0 0 1 4 4"/><path d="m17 20 4-4-4-4"/><path d="M21 16H8a4 4 0 0 1-4-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  userSwap: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="m17 7 3 3-3 3"/><path d="M20 10h-5"/>',
  check: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="m16 11 2 2 4-4"/>',
  tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  plane: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18M8 2v4M16 2v4M9 15h6"/>',
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M8 7h8"/>',
  notebook: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M9 2.5v19"/><path d="M12.5 7h3M12.5 11h3"/><path d="M3 6h3M3 10h3M3 14h3M3 18h3"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  clipboard: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 2.5h6v3H9z"/><path d="M8.5 11h7M8.5 15h5"/>',
  calendarCheck: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18M8 2v4M16 2v4"/><path d="m8.5 15 2.5 2.5 5-5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15v3M11.5 10v8M16 12v6M20.5 6v12"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.8 7L3 21l1.9-5.6A8 8 0 1 1 21 12z"/>',
  megaphone: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4.5M12 17.5v.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 7 8.5-7"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.2A5.5 5.5 0 0 1 21.5 20"/>',
  handshake: '<path d="m11 17 2 2a1.5 1.5 0 0 0 2-2"/><path d="m14 14 2.5 2.5a1.5 1.5 0 0 0 2-2l-3.8-3.8a3 3 0 0 0-4.2 0l-.9.9a1.5 1.5 0 0 1-2-2l2.8-2.8a5 5 0 0 1 5.6-1L21 7"/><path d="M21 3v8h-2"/><path d="M3 3v8h2l5 5"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',
  idcard: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><circle cx="8.5" cy="11" r="2.2"/><path d="M5.5 16a3 3 0 0 1 6 0"/><path d="M14 10h4.5M14 13.5h3"/>',
  tasks: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 9 1.5 1.5L11 8"/><path d="M13.5 9.5H17"/><path d="m7 15 1.5 1.5L11 14"/><path d="M13.5 15.5H17"/>',
  stamp: '<path d="M9 13V9.5a3 3 0 1 1 6 0V13"/><path d="M4 13h16v4H4z"/><path d="M6 21h12"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  folder: '<path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H10l2 2.5h6.5A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>',
  box: '<path d="m21 8-9-5-9 5v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3h2.5l2.5 12.5h11l2-8.5H6"/>',
  flask: '<path d="M9 3h6"/><path d="M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
  door: '<path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17"/><path d="M3 21h18"/><circle cx="15" cy="12.5" r=".9"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.5 17.3a1.8 1.8 0 0 0 2.6 2.6l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.3-.4-.4-2.3z"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="M12 8v4.5M12 15.5v.5"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3.5 2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', minus: '<path d="M5 12h14"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21h4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', chevronRight: '<path d="m9 6 6 6-6 6"/>', chevronLeft: '<path d="m15 6-6 6 6 6"/>', chevronDown: '<path d="m6 9 6 6 6-6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.5v.5"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"/>', replay: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  volume: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>', mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="m17 9 5 6M22 9l-5 6"/>',
  cc: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 10.2a2.5 2.5 0 1 0 0 3.6M17 10.2a2.5 2.5 0 1 0 0 3.6"/>',
  skip: '<path d="M5 5v14l10-7z"/><path d="M18 5v14"/>', filter: '<path d="M3 5h18l-7 8.5V19l-4 2v-7.5z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5A3.8 3.8 0 0 1 17.5 18z"/>', cloudOff: '<path d="M7 18a4.5 4.5 0 0 1-.5-9M10 5.3A6 6 0 0 1 18 10.5a3.8 3.8 0 0 1 1.6 6.8"/><path d="m3 3 18 18"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L21 15"/><path d="M21 20v-5h-5"/>',
  send: '<path d="M21 3 3 10.5l7 2.5 2.5 7z"/><path d="m21 3-11 10"/>', file: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/>',
  pin: '<path d="M12 17v5"/><path d="M8 3h8l-1 6 3 3v2H6v-2l3-3z"/>', arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.5M3.5 12h.5M3.5 18h.5"/>',
  columns: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  mapPin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>', award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>',
  type: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>', contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>', logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M4 4h16"/>', copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  wand: '<path d="m4 20 11-11M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 10l.6 1.4L21 12l-1.4.6L19 14l-.6-1.4L17 12l1.4-.6z"/>', zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
};
export const icon = (name, size = 18, cls = '') => `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.info}</svg>`;

// ------------------------------------------------------------------ small pieces
export const initials = (name) => String(name || '?').replace(/^(Dr|Mr|Ms|Mrs)\.?\s+/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
export function avatar(u, size = 34) {
  const c = ROLES[u?.role]?.color || '#7C68C4';
  return `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px;--ac:${c}" title="${esc(u?.name || '')}">${esc(initials(u?.name))}</span>`;
}
export const chip = (text, tone = 'gray', extra = '') => `<span class="chip chip-${tone}" ${extra}>${esc(text)}</span>`;
const TONES = {
  approved: 'mint', done: 'mint', completed: 'mint', resolved: 'mint', closed: 'mint', returned: 'mint', delivered: 'mint', sent: 'sky', 'on time': 'mint', present: 'mint', locked: 'mint', claimed: 'sky', 'handed over': 'mint', 'results published': 'mint', received: 'mint', submitted: 'sky', simulated: 'butter',
  pending: 'butter', 'in progress': 'sky', assigned: 'sky', scheduled: 'lav', queued: 'lav', open: 'peach', draft: 'gray', 'to do': 'gray', unclaimed: 'peach', 'follow-up': 'peach', 'under review': 'peach', 'marks entry open': 'butter', corrected: 'lav', awaited: 'butter',
  rejected: 'rose', failed: 'rose', bounced: 'rose', complained: 'rose', blocked: 'rose', missing: 'rose', late: 'peach', absent: 'rose', overdue: 'rose', urgent: 'rose', high: 'peach', medium: 'butter', low: 'gray', critical: 'rose', alert: 'peach', drill: 'sky', canceled: 'gray', cancelled: 'gray', disposed: 'gray', 'not submitted': 'gray', 'needs revision': 'peach', 'delivery_delayed': 'butter', exempt: 'gray',
};
export const statusChip = (s) => chip(s === 'delivery_delayed' ? 'Delayed' : String(s || '-').replace(/^./, (c) => c.toUpperCase()), TONES[String(s || '').toLowerCase()] || 'gray');
export const subjChip = (code) => `<span class="subj" style="--sc:${SUBJECTS[code]?.color || '#888'}">${esc(subjName(code))}</span>`;
export const empty = (title, text = '', action = '') => `<div class="empty"><div class="empty-art">${icon('sparkle', 28)}</div><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${action}</div>`;
export const btn = (label, act, { kind = 'secondary', ic = '', attrs = '', size = '' } = {}) => `<button type="button" class="btn btn-${kind} ${size}" data-act="${act}" ${attrs}>${ic ? icon(ic, 16) : ''}<span>${esc(label)}</span></button>`;
export function fmtRel(t) {
  if (!t) return '';
  const d = (Date.now() - t) / 1000;
  if (d < 45) return 'just now';
  if (d < 3600) return `${Math.round(d / 60)} min ago`;
  if (d < 86400) return `${Math.round(d / 3600)} h ago`;
  if (d < 86400 * 7) return `${Math.round(d / 86400)} d ago`;
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export const fmtStamp = (t) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// ------------------------------------------------------------------ action registry
export const actions = {};
export const on = (ns, handlers) => { actions[ns] = { ...(actions[ns] || {}), ...handlers }; };

// ------------------------------------------------------------------ toasts
let live;
export function announce(msg) { live ||= document.getElementById('sr-live'); if (live) { live.textContent = ''; setTimeout(() => (live.textContent = msg), 30); } }
export function toast(msg, { tone = 'ok', undo = null, duration = 4200 } = {}) {
  const host = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast toast-${tone}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `${icon(tone === 'error' ? 'alert' : tone === 'warn' ? 'info' : 'tick', 18)}<span>${esc(msg)}</span>${undo ? '<button type="button" class="toast-undo">Undo</button>' : ''}<button type="button" class="toast-x" aria-label="Dismiss">${icon('x', 14)}</button>`;
  host.appendChild(el);
  announce(msg);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  el.querySelector('.toast-x').onclick = close;
  if (undo) el.querySelector('.toast-undo').onclick = () => { undo(); close(); };
  setTimeout(close, undo ? duration + 2500 : duration);
}

// ------------------------------------------------------------------ modals
const stack = [];
export function modal({ title, body = '', size = 'md', actions: acts = [], onMount, onClose, subtitle = '', cls = '' }) {
  const host = document.getElementById('modals');
  const wrap = document.createElement('div');
  wrap.className = `modal-wrap ${cls}`;
  wrap.innerHTML = `<div class="modal-backdrop"></div><div class="modal modal-${size}" role="dialog" aria-modal="true" aria-labelledby="mt-${stack.length}">
    <header class="modal-head"><div><h2 id="mt-${stack.length}">${esc(title)}</h2>${subtitle ? `<p class="modal-sub">${subtitle}</p>` : ''}</div><button type="button" class="icon-btn modal-x" aria-label="Close">${icon('x')}</button></header>
    <div class="modal-body">${body}</div>
    ${acts.length ? `<footer class="modal-foot">${acts.map((a, i) => `<button type="button" class="btn btn-${a.kind || 'secondary'}" data-mi="${i}" ${a.attrs || ''}>${a.icon ? icon(a.icon, 16) : ''}<span>${esc(a.label)}</span></button>`).join('')}</footer>` : ''}
  </div>`;
  host.appendChild(wrap);
  const prevFocus = document.activeElement;
  let closed = false;
  const close = (v) => {
    if (closed) return; closed = true;
    wrap.classList.add('out');
    setTimeout(() => wrap.remove(), 200);
    stack.splice(stack.indexOf(close), 1);
    document.removeEventListener('keydown', key, true);
    onClose?.(v);
    prevFocus?.focus?.();
  };
  const key = (e) => {
    if (stack[stack.length - 1] !== close) return;
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') {
      const f = [...wrap.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  };
  document.addEventListener('keydown', key, true);
  stack.push(close);
  wrap.querySelector('.modal-x').onclick = () => close();
  wrap.querySelector('.modal-backdrop').onclick = () => close();
  wrap.querySelectorAll('[data-mi]').forEach((b) => { b.onclick = async () => { const a = acts[Number(b.dataset.mi)]; if (a.onClick) { const r = await a.onClick(close, wrap); if (r !== false && a.closes !== false) close(r); } else close(); }; });
  onMount?.(wrap, close);
  setTimeout(() => (wrap.querySelector('[autofocus]') || wrap.querySelector('input,select,textarea') || wrap.querySelector('.modal-x'))?.focus(), 40);
  return close;
}
export const confirm = (text, { title = 'Please confirm', okLabel = 'Confirm', danger = false, detail = '' } = {}) => new Promise((resolve) => {
  modal({ title, size: 'sm', body: `<p class="lead">${esc(text)}</p>${detail}`, onClose: (v) => resolve(v === true), actions: [{ label: 'Cancel' }, { label: okLabel, kind: danger ? 'danger' : 'primary', onClick: () => true }] });
});
export function drawer({ title, body, subtitle = '', onMount, width = 560 }) {
  const host = document.getElementById('modals');
  const wrap = document.createElement('div');
  wrap.className = 'drawer-wrap';
  wrap.innerHTML = `<div class="modal-backdrop"></div><aside class="drawer" style="--dw:${width}px" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="modal-head"><div><h2>${esc(title)}</h2>${subtitle ? `<p class="modal-sub">${subtitle}</p>` : ''}</div><button type="button" class="icon-btn modal-x" aria-label="Close">${icon('x')}</button></header><div class="drawer-body">${body}</div></aside>`;
  host.appendChild(wrap);
  const close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 240); document.removeEventListener('keydown', key, true); stack.splice(stack.indexOf(close), 1); };
  const key = (e) => { if (e.key === 'Escape' && stack[stack.length - 1] === close) { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', key, true);
  stack.push(close);
  wrap.querySelector('.modal-x').onclick = close;
  wrap.querySelector('.modal-backdrop').onclick = close;
  const setBody = (html) => { wrap.querySelector('.drawer-body').innerHTML = html; };
  onMount?.(wrap, close, setBody);
  setTimeout(() => wrap.querySelector('.modal-x')?.focus(), 40);
  return { close, setBody, el: wrap };
}
export const closeAllOverlays = () => { while (stack.length) stack[stack.length - 1](); };

// ------------------------------------------------------------------ forms
export const optUsers = (filter = () => true) => V.all('users').filter(filter).sort((a, b) => a.name.localeCompare(b.name)).map((u) => ({ value: u.id, label: `${u.salutation ? u.salutation + ' ' : ''}${u.name} · ${u.title || ROLES[u.role]?.label}` }));
export const optSections = () => V.all('sections').map((s) => ({ value: s.id, label: s.name }));
export const optSubjects = () => Object.entries(SUBJECTS).map(([k, v]) => ({ value: k, label: v.name }));
export const optStudents = (sec) => V.all('students').filter((s) => !sec || s.section === sec).sort((a, b) => a.section.localeCompare(b.section) || a.roll - b.roll).map((s) => ({ value: s.id, label: `${s.name} · ${s.section} · Roll ${s.roll}` }));
const normOpts = (o) => (typeof o === 'function' ? o() : o || []).map((x) => (typeof x === 'object' ? x : { value: x, label: x }));

export function fieldHTML(f, value) {
  const id = `f_${f.key}`;
  const req = f.required ? 'required' : '';
  const v = value ?? f.default ?? '';
  const help = f.help ? `<small class="help">${esc(f.help)}</small>` : '';
  const label = `<label for="${id}">${esc(f.label)}${f.required ? ' <span class="req" aria-hidden="true">*</span>' : ''}</label>`;
  let input;
  switch (f.type) {
    case 'textarea': input = `<textarea id="${id}" name="${f.key}" rows="${f.rows || 4}" ${req} placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>`; break;
    case 'select': input = `<select id="${id}" name="${f.key}" ${req}>${f.required ? '' : '<option value="">-</option>'}${normOpts(f.options).map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`; break;
    case 'multi': {
      const sel = new Set(Array.isArray(v) ? v : []);
      const opts = normOpts(f.options);
      input = `<div class="multi" id="${id}" data-multi="${f.key}">${opts.length > 8 ? `<input type="search" class="multi-filter" placeholder="Filter ${esc(f.label.toLowerCase())}…" aria-label="Filter">` : ''}<div class="multi-list">${opts.map((o) => `<label class="multi-opt"><input type="checkbox" value="${esc(o.value)}" ${sel.has(o.value) ? 'checked' : ''}><span>${esc(o.label)}</span></label>`).join('')}</div></div>`;
      break;
    }
    case 'toggle': input = `<label class="switch"><input type="checkbox" id="${id}" name="${f.key}" ${v ? 'checked' : ''}><span class="switch-ui"></span><span class="switch-label">${esc(f.text || '')}</span></label>`; break;
    case 'file': input = `<input type="file" id="${id}" name="${f.key}" ${f.accept ? `accept="${f.accept}"` : ''}>${v?.name ? `<small class="help">Current: ${esc(v.name)}</small>` : ''}`; break;
    default: input = `<input id="${id}" name="${f.key}" type="${f.type || 'text'}" value="${esc(v)}" ${req} ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${f.step ? `step="${f.step}"` : ''} placeholder="${esc(f.placeholder || '')}" ${f.type === 'email' ? 'autocomplete="email"' : ''}>`;
  }
  return `<div class="field ${f.wide ? 'wide' : ''} field-${f.type || 'text'}">${f.type === 'toggle' ? '' : label}${input}${help}</div>`;
}
const fileToDataUrl = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
export async function readFields(root, fields, prev = {}) {
  const out = {};
  for (const f of fields) {
    if (f.type === 'multi') out[f.key] = [...root.querySelectorAll(`[data-multi="${f.key}"] input[type=checkbox]:checked`)].map((c) => c.value);
    else if (f.type === 'toggle') out[f.key] = root.querySelector(`[name="${f.key}"]`).checked;
    else if (f.type === 'file') {
      const file = root.querySelector(`[name="${f.key}"]`).files[0];
      if (file) {
        if (file.size > (f.maxBytes || 2.5e6)) throw new Error(`${file.name} is larger than ${Math.round((f.maxBytes || 2.5e6) / 1e6)} MB. Please attach a smaller file.`);
        out[f.key] = { name: file.name, type: file.type, size: file.size, dataUrl: await fileToDataUrl(file) };
      } else out[f.key] = prev[f.key] || null;
    } else if (f.type === 'number') { const raw = root.querySelector(`[name="${f.key}"]`).value; out[f.key] = raw === '' ? null : Number(raw); }
    else out[f.key] = root.querySelector(`[name="${f.key}"]`).value.trim();
    if (f.required && (out[f.key] == null || out[f.key] === '' || (Array.isArray(out[f.key]) && !out[f.key].length))) throw Object.assign(new Error(`Please fill in “${f.label}”.`), { field: f.key });
  }
  return out;
}
export function wireMulti(root) {
  root.querySelectorAll('.multi-filter').forEach((inp) => {
    inp.oninput = () => { const q = inp.value.toLowerCase(); inp.parentElement.querySelectorAll('.multi-opt').forEach((o) => { o.style.display = o.textContent.toLowerCase().includes(q) ? '' : 'none'; }); };
  });
}
/** Generic form in a modal. onSubmit(values) may return false to keep the modal open. */
export function formModal({ title, subtitle = '', fields, values = {}, submitLabel = 'Save', intro = '', onSubmit, size = 'md', extraActions = [] }) {
  const body = `${intro ? `<p class="form-intro">${intro}</p>` : ''}<form class="form-grid" novalidate>${fields.map((f) => fieldHTML(f, values[f.key])).join('')}</form><p class="form-error" role="alert" hidden></p>`;
  return modal({
    title, subtitle, size, body,
    onMount: (el) => { wireMulti(el); el.querySelector('form').onsubmit = (e) => { e.preventDefault(); el.querySelector('[data-mi="' + (extraActions.length + 1) + '"]')?.click(); }; },
    actions: [...extraActions, { label: 'Cancel' }, {
      label: submitLabel, kind: 'primary', onClick: async (close, el) => {
        const err = el.querySelector('.form-error');
        try {
          const vals = await readFields(el, fields, values);
          const r = await onSubmit(vals, el);
          return r === false ? false : true;
        } catch (e) {
          err.hidden = false; err.textContent = e.message;
          if (e.field) el.querySelector(`[name="${e.field}"], [data-multi="${e.field}"]`)?.focus?.();
          return false;
        }
      },
    }],
  });
}

// ------------------------------------------------------------------ tables & downloads
export function table({ cols, rows, rowAttr = () => '', emptyHTML = '', cls = '' }) {
  if (!rows.length) return emptyHTML || empty('Nothing here yet');
  return `<div class="table-wrap ${cls}"><table class="tbl"><thead><tr>${cols.map((c) => `<th ${c.w ? `style="width:${c.w}"` : ''} class="${c.cls || ''}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr ${rowAttr(r, i)}>${cols.map((c) => `<td class="${c.cls || ''}" data-label="${esc(c.label)}">${c.html ? c.html(r, i) : esc(c.get ? c.get(r) : r[c.key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export function download(name, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
export function toCSV(head, rows) {
  const cell = (v) => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
  return '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}
export const downloadCSV = (name, head, rows) => download(name.endsWith('.csv') ? name : name + '.csv', toCSV(head, rows), 'text/csv;charset=utf-8');
export const dateLabel = (s) => fmtDate(s, 'day');
