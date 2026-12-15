// Three small SVG charts for the principal's dashboard. Thin marks, recessive axes, a hover
// tooltip on every chart and a table view, so no reading depends on colour or on the mouse.
import { esc, inr, inrShort, fmtDate } from './util.js';

export const SERIES = ['#2448E0', '#F0502E', '#F2A600', '#7A5AF8']; // validated categorical order

function tipHost(root) {
  let t = root.querySelector('.viz-tip');
  if (!t) { t = document.createElement('div'); t.className = 'viz-tip'; t.setAttribute('role', 'status'); root.append(t); }
  return t;
}
function placeTip(root, tip, x, y, html) {
  tip.innerHTML = html; tip.classList.add('on');
  const r = root.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  let left = x + 14, top = y - h - 10;
  if (left + w > r.width - 4) left = x - w - 14;
  if (top < 4) top = y + 14;
  tip.style.transform = `translate(${Math.max(4, left)}px, ${top}px)`;
}
const hideTip = (root) => root.querySelector('.viz-tip')?.classList.remove('on');

// Running total of fees collected through the term, with the billed total and the due date marked.
export function collectionChart(root, series, { billed, due, title }) {
  const W = 640, H = 240, m = { l: 52, r: 16, t: 16, b: 28 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b, n = series.length;
  const max = Math.max(billed, series.at(-1)?.run || 0) * 1.06 || 1;
  const x = (i) => m.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw), y = (v) => m.t + ih - (v / max) * ih;
  const pts = series.map((p, i) => `${x(i).toFixed(1)},${y(p.run).toFixed(1)}`);
  const area = `M${x(0)},${y(0)} L${pts.join(' L')} L${x(n - 1)},${y(0)} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => k * billed);
  const months = series.map((p, i) => ({ p, i })).filter(({ p, i }) => p.d.endsWith('-01') || i === 0);
  const di = series.findIndex((p) => p.d === due);
  root.innerHTML = `<svg class="viz" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}: ${inrShort(series.at(-1)?.run || 0)} collected of ${inrShort(billed)} billed">
    ${ticks.map((v) => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${inrShort(v).replace('₹', '₹')}</text>`).join('')}
    ${months.map(({ p, i }) => `<text class="ax" x="${x(i)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : 'middle'}">${fmtDate(p.d)}</text>`).join('')}
    <line class="ref" x1="${m.l}" x2="${W - m.r}" y1="${y(billed)}" y2="${y(billed)}"/><text class="ref-l" x="${W - m.r}" y="${y(billed) - 6}" text-anchor="end">Billed ${inrShort(billed)}</text>
    ${di >= 0 ? `<line class="ref" x1="${x(di)}" x2="${x(di)}" y1="${m.t}" y2="${m.t + ih}"/><text class="ref-l" x="${x(di) + 5}" y="${m.t + 12}">Due ${fmtDate(due)}</text>` : ''}
    <path class="area" d="${area}" fill="${SERIES[0]}"/><polyline class="line" points="${pts.join(' ')}" stroke="${SERIES[0]}"/>
    <circle class="end-dot" cx="${x(n - 1)}" cy="${y(series.at(-1)?.run || 0)}" r="4.5" fill="${SERIES[0]}"/>
    <line class="cross" y1="${m.t}" y2="${m.t + ih}" x1="-10" x2="-10"/><circle class="hover-dot" r="5" cx="-10" cy="-10" fill="${SERIES[0]}"/>
    <rect class="hit" x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent"/></svg>`;
  const svg = root.querySelector('svg'), tip = tipHost(root), cross = svg.querySelector('.cross'), dot = svg.querySelector('.hover-dot');
  const show = (clientX) => {
    const r = svg.getBoundingClientRect(), sx = ((clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.round(((sx - m.l) / iw) * (n - 1)))), p = series[i];
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(p.run));
    placeTip(root, tip, (x(i) / W) * r.width, (y(p.run) / H) * r.height, `<b>${fmtDate(p.d, true)}</b><span>${inr(p.run)} collected so far</span><span>${p.got ? inr(p.got) + ' that day' : 'No payments that day'}</span>`);
  };
  svg.addEventListener('pointermove', (e) => show(e.clientX));
  svg.addEventListener('pointerleave', () => { hideTip(root); cross.setAttribute('x1', -10); cross.setAttribute('x2', -10); dot.setAttribute('cx', -10); });
}
export function collectionTable(series) {
  const rows = series.filter((p) => p.got).slice(-40);
  return `<table class="tbl compact"><thead><tr><th>Date</th><th class="num">Collected that day</th><th class="num">Total so far</th></tr></thead><tbody>${rows.map((p) => `<tr><td>${fmtDate(p.d, true)}</td><td class="num">${inr(p.got)}</td><td class="num">${inr(p.run)}</td></tr>`).join('')}</tbody></table>`;
}

// Share of each class's fees collected. The two lowest classes are labelled on the chart.
export function classChart(root, rows, { title }) {
  const W = 640, H = 220, m = { l: 40, r: 10, t: 14, b: 26 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b, n = rows.length, slot = iw / n, bw = Math.min(26, slot - 8);
  const y = (v) => m.t + ih - v * ih;
  const low = rows.slice().sort((a, b) => a.rate - b.rate).slice(0, 2).map((r) => r.id);
  root.innerHTML = `<svg class="viz" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
    ${[0, 0.5, 1].map((v) => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`).join('')}
    ${rows.map((r, i) => {
      const cx = m.l + slot * i + slot / 2, h = Math.max(0.5, r.rate * ih), top = m.t + ih - h, rad = Math.min(4, h / 2);
      return `<g class="bar-g" data-i="${i}"><rect class="hit" x="${cx - slot / 2}" y="${m.t}" width="${slot}" height="${ih + m.b}" fill="transparent"/>
        <path class="bar" d="M${cx - bw / 2},${m.t + ih} V${top + rad} Q${cx - bw / 2},${top} ${cx - bw / 2 + rad},${top} H${cx + bw / 2 - rad} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + rad} V${m.t + ih} Z" fill="${SERIES[0]}"/>
        ${low.includes(r.id) ? `<text class="val" x="${cx}" y="${top - 6}" text-anchor="middle">${Math.round(r.rate * 100)}%</text>` : ''}
        <text class="ax" x="${cx}" y="${H - 8}" text-anchor="middle">${esc(r.short)}</text></g>`;
    }).join('')}</svg>`;
  const svg = root.querySelector('svg'), tip = tipHost(root);
  svg.querySelectorAll('.bar-g').forEach((g) => {
    const r = rows[Number(g.dataset.i)];
    const on = () => { g.classList.add('hl'); const b = g.querySelector('.bar').getBoundingClientRect(), s = root.getBoundingClientRect(); placeTip(root, tip, b.left - s.left + b.width / 2, b.top - s.top, `<b>${esc(r.name)}</b><span>${Math.round(r.rate * 100)}% collected</span><span>${inr(r.collected)} of ${inr(r.billed)}</span><span>${r.unpaid} ${r.unpaid === 1 ? 'family' : 'families'} yet to pay</span>`); };
    g.addEventListener('pointerenter', on); g.addEventListener('pointerleave', () => { g.classList.remove('hl'); hideTip(root); });
  });
}
export const classTable = (rows) => `<table class="tbl compact"><thead><tr><th>Class</th><th class="num">Collected</th><th class="num">Billed</th><th class="num">Rate</th><th class="num">Yet to pay</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${inr(r.collected)}</td><td class="num">${inr(r.billed)}</td><td class="num">${Math.round(r.rate * 100)}%</td><td class="num">${r.unpaid}</td></tr>`).join('')}</tbody></table>`;

// How families paid: one 100% bar, four segments with surface gaps, every segment named below.
export function methodChart(root, rows) {
  const total = rows.reduce((s, r) => s + r.count, 0) || 1;
  root.innerHTML = `<div class="mix" role="img" aria-label="${rows.map((r) => `${r.label} ${Math.round((r.count / total) * 100)}%`).join(', ')}">${rows.map((r, i) => `<span class="seg" style="flex:${r.count || 0.0001};background:${SERIES[i]}" data-i="${i}"></span>`).join('')}</div>
  <ul class="mix-legend">${rows.map((r, i) => `<li><i style="background:${SERIES[i]}"></i><span>${esc(r.label)}</span><b>${Math.round((r.count / total) * 100)}%</b><small>${r.count} payments</small></li>`).join('')}</ul>`;
  const tip = tipHost(root);
  root.querySelectorAll('.seg').forEach((seg) => {
    const r = rows[Number(seg.dataset.i)];
    seg.addEventListener('pointerenter', () => { const b = seg.getBoundingClientRect(), s = root.getBoundingClientRect(); placeTip(root, tip, b.left - s.left + b.width / 2, b.top - s.top, `<b>${esc(r.label)}</b><span>${r.count} payments · ${inr(r.amount)}</span>`); });
    seg.addEventListener('pointerleave', () => hideTip(root));
  });
}
export const methodTable = (rows) => `<table class="tbl compact"><thead><tr><th>Method</th><th class="num">Payments</th><th class="num">Amount</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.label)}</td><td class="num">${r.count}</td><td class="num">${inr(r.amount)}</td></tr>`).join('')}</tbody></table>`;
