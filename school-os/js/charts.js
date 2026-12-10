// Small SVG chart kit. Palette validated with the dataviz checker (all-pairs, 3 slots):
// #6F5AB8 lavender, #2A9D8F teal, #D98A1F amber (amber < 3:1 on white, so every chart
// carries visible value labels and a data-table view). Hover tooltips use [data-tip].
import { esc } from './ui.js';

export const SERIES = ['#6F5AB8', '#2A9D8F', '#D98A1F'];
const GRID = '#ECE8F2', AXIS = '#8A84A0';
const fmt = (v, d = 0) => (v == null || Number.isNaN(v) ? '-' : Number(v).toFixed(d));
const niceMax = (m) => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)); const n = m / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
// Round tick values (e.g. 70, 80, 90, 100), 3 to 6 of them, always including both ends.
const niceTicks = (lo, hi) => {
  const span = hi - lo || 1;
  const step = [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => span / s <= 5) || span / 4;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(4));
  if (out[0] !== lo) out.unshift(lo);
  if (out.at(-1) !== hi) out.push(hi);
  return out.filter((v, i, a) => i === 0 || v - a[i - 1] >= step * 0.45);
};
const dataTable = (head, rows) => `<details class="chart-table"><summary>Show data table</summary><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

/** Single- or multi-series line chart with a hover crosshair per x position. */
export function lineChart({ series, labels, min = 0, max = null, suffix = '', height = 200, decimals = 0, title = '' }) {
  const W = 640, H = height, L = 40, R = 64, T = 14, B = 26;
  const all = series.flatMap((s) => s.values.filter((v) => v != null));
  const hi = max ?? niceMax(Math.max(...all, 1));
  const lo = min;
  const x = (i) => L + (labels.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (labels.length - 1));
  const y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks = niceTicks(lo, hi);
  let svg = ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="${GRID}" stroke-width="1"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" class="ax">${fmt(t, Number.isInteger(t) ? 0 : 1)}${suffix}</text>`).join('');
  const step = Math.ceil(labels.length / 8);
  svg += labels.map((l, i) => (i % step === 0 || i === labels.length - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="ax">${esc(l)}</text>` : '')).join('');
  series.forEach((s, si) => {
    const c = s.color || SERIES[si];
    const pts = s.values.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
    if (series.length === 1 && pts.length > 1) svg += `<path d="M${pts[0][0]},${y(lo)} ${pts.map((p) => `L${p[0]},${p[1]}`).join(' ')} L${pts[pts.length - 1][0]},${y(lo)} Z" fill="${c}" opacity=".1"/>`;
    svg += `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const last = pts[pts.length - 1];
    if (last) svg += `<circle cx="${last[0]}" cy="${last[1]}" r="4.5" fill="${c}" stroke="#fff" stroke-width="2"/><text x="${last[0] + 9}" y="${last[1] + 4}" class="lbl">${fmt(s.values[s.values.length - 1], decimals)}${suffix}${series.length > 1 ? ' ' + esc(s.name) : ''}</text>`;
  });
  // hover bands
  svg += labels.map((l, i) => {
    const tip = `${l}: ` + series.map((s) => `${series.length > 1 ? s.name + ' ' : ''}${fmt(s.values[i], decimals)}${suffix}`).join(' · ');
    const bw = (W - L - R) / Math.max(1, labels.length - 1);
    return `<g class="band" data-tip="${esc(tip)}"><rect x="${x(i) - bw / 2}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent"/><line class="xhair" x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" stroke="${AXIS}" stroke-width="1"/>${series.map((s, si) => (s.values[i] == null ? '' : `<circle class="xhair" cx="${x(i)}" cy="${y(s.values[i])}" r="4.5" fill="${s.color || SERIES[si]}" stroke="#fff" stroke-width="2"/>`)).join('')}</g>`;
  }).join('');
  const legend = series.length > 1 ? `<div class="legend">${series.map((s, i) => `<span><i style="background:${s.color || SERIES[i]}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  return `<figure class="chart" aria-label="${esc(title)}">${legend}<svg viewBox="0 0 ${W} ${H}" role="img" preserveAspectRatio="xMidYMid meet"><title>${esc(title)}</title>${svg}</svg>${dataTable(['', ...series.map((s) => s.name || 'Value')], labels.map((l, i) => [l, ...series.map((s) => fmt(s.values[i], decimals) + suffix)]))}</figure>`;
}

/** Horizontal bars (magnitude by category). */
export function barChart({ items, max = null, suffix = '', decimals = 0, color = SERIES[0], title = '', target = null, targetLabel = '' }) {
  const hi = max ?? niceMax(Math.max(...items.map((i) => i.value), 1));
  const rows = items.map((it) => {
    const pct = Math.max(0, Math.min(100, (it.value / hi) * 100));
    return `<div class="hbar" data-tip="${esc(`${it.label}: ${fmt(it.value, decimals)}${suffix}${it.note ? ' · ' + it.note : ''}`)}"><span class="hbar-l">${esc(it.label)}</span><span class="hbar-track">${target != null ? `<i class="hbar-target" style="left:${(target / hi) * 100}%"></i>` : ''}<span class="hbar-fill" style="width:${pct}%;background:${it.color || color}"></span></span><span class="hbar-v">${fmt(it.value, decimals)}${suffix}</span></div>`;
  }).join('');
  return `<figure class="chart" aria-label="${esc(title)}">${target != null ? `<div class="legend"><span><i class="tgt"></i>${esc(targetLabel || 'Target')}</span></div>` : ''}<div class="hbars">${rows}</div>${dataTable(['', 'Value'], items.map((i) => [i.label, fmt(i.value, decimals) + suffix]))}</figure>`;
}

/** Vertical columns, e.g. a marks distribution. */
export function columnChart({ items, suffix = '', color = SERIES[0], title = '', height = 180 }) {
  const W = 640, H = height, L = 30, R = 10, T = 18, B = 28;
  const hi = niceMax(Math.max(...items.map((i) => i.value), 1));
  const band = (W - L - R) / items.length, bw = Math.min(24 * 1.6, band * 0.62);
  const y = (v) => T + (1 - v / hi) * (H - T - B);
  let svg = [0, 0.5, 1].map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t * hi)}" y2="${y(t * hi)}" stroke="${GRID}"/><text x="${L - 6}" y="${y(t * hi) + 4}" text-anchor="end" class="ax">${fmt(t * hi)}</text>`).join('');
  items.forEach((it, i) => {
    const cx = L + band * i + band / 2, top = y(it.value), h = Math.max(0, y(0) - top), r = Math.min(4, h);
    const d = h > 0 ? `M${cx - bw / 2},${y(0)} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${y(0)} Z` : '';
    svg += `<g data-tip="${esc(`${it.label}: ${it.value}${suffix}`)}" class="col"><rect x="${cx - band / 2}" y="${T}" width="${band}" height="${H - T - B}" fill="transparent"/>${d ? `<path d="${d}" fill="${it.color || color}"/>` : ''}<text x="${cx}" y="${top - 5}" text-anchor="middle" class="lbl">${it.value || ''}</text><text x="${cx}" y="${H - 9}" text-anchor="middle" class="ax">${esc(it.label)}</text></g>`;
  });
  return `<figure class="chart" aria-label="${esc(title)}"><svg viewBox="0 0 ${W} ${H}" role="img"><title>${esc(title)}</title>${svg}</svg>${dataTable(['Band', 'Count'], items.map((i) => [i.label, String(i.value)]))}</figure>`;
}

/** One 100% bar split into labelled parts (status breakdowns). */
export function splitBar(parts, { title = '' } = {}) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  return `<figure class="chart" aria-label="${esc(title)}"><div class="split">${parts.filter((p) => p.value).map((p) => `<span class="split-seg" style="flex:${p.value};background:${p.color}" data-tip="${esc(`${p.label}: ${p.value} (${Math.round((p.value / total) * 100)}%)`)}"></span>`).join('')}</div><div class="legend">${parts.map((p) => `<span><i style="background:${p.color}"></i>${esc(p.label)} <b>${p.value}</b></span>`).join('')}</div></figure>`;
}

export function progress(pct, { tone = 'lav', label = '' } = {}) {
  const v = Math.max(0, Math.min(100, pct || 0));
  return `<div class="progress progress-${tone}" role="progressbar" aria-valuenow="${Math.round(v)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(label)}"><span style="width:${v}%"></span></div>`;
}

// Global hover tooltip for any [data-tip] element.
let tipEl;
export function initTooltips() {
  tipEl = document.createElement('div');
  tipEl.className = 'tip';
  tipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(tipEl);
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest?.('[data-tip]');
    if (!t) { tipEl.classList.remove('show'); return; }
    tipEl.textContent = t.getAttribute('data-tip');
    tipEl.classList.add('show');
  });
  document.addEventListener('pointermove', (e) => {
    if (!tipEl.classList.contains('show')) return;
    const x = Math.min(window.innerWidth - tipEl.offsetWidth - 8, e.clientX + 14);
    const y = e.clientY - tipEl.offsetHeight - 12 < 4 ? e.clientY + 18 : e.clientY - tipEl.offsetHeight - 12;
    tipEl.style.transform = `translate(${x}px, ${y}px)`;
  });
  document.addEventListener('pointerout', (e) => { if (!e.relatedTarget?.closest?.('[data-tip]')) tipEl.classList.remove('show'); });
}
