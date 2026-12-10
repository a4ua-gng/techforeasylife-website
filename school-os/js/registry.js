// Shared registry so feature modules and the app shell can talk without circular imports.
export const views = {};
export const register = (id, def) => { views[id] = def; return def; };
const states = {}, inits = {};
export const vs = (id, init = {}) => { if (!states[id]) { inits[id] = structuredClone(init); states[id] = { ...init }; } return states[id]; };
// Back to each screen's starting state (on role or workspace switch). Mutates in place: modules keep references.
export const resetViewState = () => { for (const [id, st] of Object.entries(states)) { for (const k of Object.keys(st)) delete st[k]; Object.assign(st, structuredClone(inits[id])); } };
export const live = new Set(); // functions re-run whenever data changes (open drawers etc.)
export const nav = {
  go(hash) { if (location.hash !== hash) location.hash = hash; else nav.refresh(); },
  refresh() {},
  current: 'dashboard',
};
export const strip = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
