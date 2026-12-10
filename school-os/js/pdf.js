// Minimal dependency-free PDF writer: A4 pages, Helvetica, coloured rectangles,
// lines, wrapped text, auto-paginating tables and an embedded JPEG logo.
const HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const HELVB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const MAP = { '–': '\x96', '—': '\x97', '‘': '\x91', '’': '\x92', '“': '\x93', '”': '\x94', '•': '\x95', '…': '\x85', '₹': 'Rs.', '→': '->', '←': '<-', '·': '\xB7', '✓': 'v', '×': '\xD7', '€': '\x80', '°': '\xB0', 'é': '\xE9', 'è': '\xE8', '£': '\xA3' };
function clean(s) {
  return String(s ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, (c) => MAP[c] ?? (c.charCodeAt(0) > 0x0900 && c.charCodeAt(0) < 0x0980 ? '' : '?')).replace(/\?{2,}/g, '…').replace(/\s+/g, ' ');
}
const width = (s, size, bold) => { let w = 0; for (const ch of s) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? (bold ? HELVB : HELV)[c - 32] : 556; } return (w * size) / 1000; };
const hex = (h) => { const n = parseInt(h.replace('#', ''), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((x) => x.toFixed(3)).join(' '); };
const pdfStr = (s) => '(' + s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')';

export class PDF {
  constructor({ landscape = false, title = 'Report', school = '', subtitle = '', logo = null } = {}) {
    this.W = landscape ? 842 : 595; this.H = landscape ? 595 : 842;
    this.M = 40; this.pages = []; this.title = title; this.school = school; this.subtitle = subtitle; this.logo = logo;
    this.newPage();
  }
  newPage() {
    this.ops = []; this.pages.push(this.ops); this.y = this.H - this.M;
    this.rect(0, this.H - 6, this.W, 6, '#B9A9E8');
    if (this.logo) this.ops.push(`q ${this.logo.w} 0 0 ${this.logo.h} ${this.M} ${this.H - 30 - this.logo.h + 6} cm /Im1 Do Q`);
    const lx = this.logo ? this.M + this.logo.w + 10 : this.M;
    this.text(this.school.toUpperCase(), lx, this.H - 30, 8, { bold: true, color: '#6E6888' });
    this.text('School OS by TEL Education', this.W - this.M - width('School OS by TEL Education', 8), this.H - 30, 8, { color: '#6E6888' });
    this.y = this.H - 58;
    if (this.pages.length === 1) {
      this.text(this.title, this.M, this.y, 18, { bold: true, color: '#2A2540' }); this.y -= 18;
      if (this.subtitle) { this.text(this.subtitle, this.M, this.y, 10, { color: '#6E6888' }); this.y -= 8; }
      this.y -= 10;
      this.line(this.M, this.y, this.W - this.M, this.y, '#E8E3EF'); this.y -= 18;
    }
  }
  text(s, x, y, size = 10, { bold = false, color = '#2A2540' } = {}) {
    this.ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${hex(color)} rg ${x.toFixed(2)} ${y.toFixed(2)} Td ${pdfStr(clean(s))} Tj ET`);
  }
  rect(x, y, w, h, fill) { this.ops.push(`${hex(fill)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`); }
  line(x1, y1, x2, y2, color = '#E8E3EF', w = 0.8) { this.ops.push(`${hex(color)} RG ${w} w ${x1} ${y1} m ${x2} ${y2} l S`); }
  ensure(h) { if (this.y - h < this.M + 20) this.newPage(); }
  wrap(s, maxW, size, bold) {
    const words = clean(s).split(' '); const lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (width(t, size, bold) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  heading(s) { this.ensure(34); this.y -= 6; this.text(s, this.M, this.y, 12.5, { bold: true }); this.y -= 16; }
  para(s, { size = 10, color = '#2A2540' } = {}) {
    for (const l of this.wrap(s, this.W - 2 * this.M, size)) { this.ensure(size + 4); this.text(l, this.M, this.y, size, { color }); this.y -= size + 4; }
    this.y -= 4;
  }
  kpis(items) {
    const n = items.length, gap = 10, w = (this.W - 2 * this.M - gap * (n - 1)) / n;
    this.ensure(58);
    items.forEach((it, i) => {
      const x = this.M + i * (w + gap);
      this.rect(x, this.y - 46, w, 50, it.bg || '#F3EFFB');
      this.text(it.label, x + 10, this.y - 10, 8, { color: '#6E6888', bold: true });
      this.text(String(it.value), x + 10, this.y - 34, 17, { bold: true });
    });
    this.y -= 64;
  }
  table(head, rows, { widths = null, size = 8.5, zebra = true } = {}) {
    const total = this.W - 2 * this.M;
    const ws = widths ? widths.map((w) => w * total) : head.map(() => total / head.length);
    const pad = 4, lh = size + 3;
    const drawHead = () => {
      this.ensure(lh + 10);
      this.rect(this.M, this.y - lh - 2, total, lh + 6, '#ECE6F8');
      let x = this.M;
      head.forEach((h, i) => { this.text(this.wrap(h, ws[i] - pad * 2, size, true)[0], x + pad, this.y - lh + 3, size, { bold: true, color: '#3B3456' }); x += ws[i]; });
      this.y -= lh + 8;
    };
    drawHead();
    rows.forEach((r, ri) => {
      const cells = r.map((c, i) => this.wrap(c ?? '', ws[i] - pad * 2, size, false).slice(0, 6));
      const h = Math.max(...cells.map((c) => c.length)) * lh + 4;
      if (this.y - h < this.M + 20) { this.newPage(); drawHead(); }
      if (zebra && ri % 2) this.rect(this.M, this.y - h + lh - 2, total, h, '#FBF8F1');
      let x = this.M;
      cells.forEach((lines, i) => { lines.forEach((l, li) => this.text(l, x + pad, this.y - li * lh, size)); x += ws[i]; });
      this.y -= h;
      this.line(this.M, this.y + lh - 3, this.M + total, this.y + lh - 3, '#EFEAF4', 0.5);
    });
    this.y -= 12;
  }
  bars(items, { max = 100, suffix = '%', color = '#8B76CF' } = {}) {
    const labelW = 120, total = this.W - 2 * this.M - labelW - 50;
    for (const it of items) {
      this.ensure(18);
      this.text(it.label, this.M, this.y - 9, 9);
      this.rect(this.M + labelW, this.y - 12, total, 10, '#F1EDF8');
      this.rect(this.M + labelW, this.y - 12, Math.max(1, (total * Math.min(it.value, max)) / max), 10, it.color || color);
      this.text(`${Math.round(it.value)}${suffix}`, this.M + labelW + total + 8, this.y - 10, 9, { bold: true });
      this.y -= 17;
    }
    this.y -= 6;
  }
  signature(labels) {
    this.ensure(70); this.y -= 34;
    const w = (this.W - 2 * this.M) / labels.length;
    labels.forEach((l, i) => { const x = this.M + i * w; this.line(x, this.y, x + w - 30, this.y, '#B3AAC6'); this.text(l, x, this.y - 12, 8.5, { color: '#6E6888' }); });
    this.y -= 24;
  }
  output() {
    const objs = [];
    const add = (s) => { objs.push(s); return objs.length; };
    const F1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const F2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    let IM = null;
    if (this.logo) IM = add(`<< /Type /XObject /Subtype /Image /Width ${this.logo.pw} /Height ${this.logo.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${this.logo.data.length} >>\nstream\n${this.logo.data}\nendstream`);
    const pagesId = objs.length + 1 + this.pages.length * 2;
    const kids = [];
    const total = this.pages.length;
    this.pages.forEach((ops, i) => {
      const foot = `BT /F1 7.5 Tf 0.43 0.41 0.53 rg ${this.M} 22 Td ${pdfStr(clean(`Generated ${new Date().toLocaleString('en-GB')} · Contains fictional demo data where applicable`))} Tj ET BT /F1 7.5 Tf 0.43 0.41 0.53 rg ${this.W - this.M - 40} 22 Td ${pdfStr(`Page ${i + 1} of ${total}`)} Tj ET`;
      const content = ops.join('\n') + '\n' + foot;
      const cid = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 ${F1} 0 R /F2 ${F2} 0 R >>${IM ? ` /XObject << /Im1 ${IM} 0 R >>` : ''} >> /Contents ${cid} 0 R >>`));
    });
    add(`<< /Type /Pages /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`);
    const info = add(`<< /Title ${pdfStr(clean(this.title))} /Producer (School OS by TEL Education) /CreationDate (D:${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}) >>`);
    const catalog = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const offsets = [];
    objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`;
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return new Blob([bytes], { type: 'application/pdf' });
  }
}

// Logo for PDFs: a JPEG rendered from the transparent logo on a white background.
let logoCache = null;
export async function pdfLogo(src) {
  if (logoCache) return logoCache;
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
    const bin = atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]);
    const h = 26;
    logoCache = { data: bin, pw: c.width, ph: c.height, h, w: (c.width / c.height) * h };
  } catch { logoCache = null; }
  return logoCache;
}
/** Forget the cached PDF logo (after the school uploads a new one). */
export const resetPdfLogo = () => { logoCache = null; };
