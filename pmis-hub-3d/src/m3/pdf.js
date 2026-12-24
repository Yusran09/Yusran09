/* A small writer for PDF files: text, lines, boxes and JPEG pictures on pages of a fixed size, measured in points from the top left corner.
   The text uses Helvetica, a font that every PDF reader brings along, so it stays text: it can be searched, copied and read aloud, and the file stays small. */

/** widths of the characters 32 to 126 in thousandths of the size, regular and bold */
const LOW = ['278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584',
  '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'].map((s) => s.split(' ').map(Number));
/** signs beyond ASCII: code in the file, width regular and bold */
const HIGH = { '€': [128, 556, 556], '…': [133, 1000, 1000], '‘': [145, 222, 278], '’': [146, 222, 278], '“': [147, 333, 500], '”': [148, 333, 500], '•': [149, 350, 350], '–': [150, 556, 556], '—': [151, 1000, 1000], '™': [153, 1000, 1000], '°': [176, 400, 400], '±': [177, 584, 584], '²': [178, 333, 333], '³': [179, 333, 333], 'µ': [181, 556, 611], '·': [183, 278, 278], '½': [189, 834, 834], '×': [215, 584, 584], '÷': [247, 584, 584] };
const SWAP = { '−': '–', '‑': '-', '≤': '<=', '≥': '>=', '→': '–', '≈': '~', '✓': 'x', '\u00a0': ' ', '\u202f': ' ', '\u2009': ' ' };
/** text as the file needs it: codes and widths of its characters; a letter with an accent that the font has keeps it, others lose it */
function codes(s, bold) {
  const L = [], b = bold ? 1 : 0; for (let c of String(s == null ? '' : s)) { c = SWAP[c] || c; for (const d of c) { const n = d.codePointAt(0), h = HIGH[d]; if (n > 31 && n < 127) L.push([n, LOW[b][n - 32]]); else if (h) L.push([h[0], h[1 + b]]); else { const p = d.normalize('NFD')[0], q = p.codePointAt(0); if (q > 31 && q < 127) L.push([n >= 192 && n < 256 ? n : q, LOW[b][q - 32]]); } } } return L;
}
export const width = (s, size, bold) => codes(s, bold).reduce((w, c) => w + c[1], 0) * (size / 1000);
/** the text, shortened with three dots where it is wider than w */
export function fit(s, w, size, bold) { s = String(s == null ? '' : s); if (width(s, size, bold) <= w) return s; while (s.length > 1 && width(s + '…', size, bold) > w) s = s.slice(0, -1); return s.replace(/[\s,–-]+$/, '') + '…'; }
/** lines of a paragraph; n = at most so many, the last one shortened */
export function wrap(s, w, size, bold, n) {
  const L = []; let a = ''; for (const t of String(s == null ? '' : s).split(/\s+/).filter(Boolean)) { const b = a ? a + ' ' + t : t; if (!a || width(b, size, bold) <= w) a = b; else { L.push(a); a = t; } } if (a) L.push(a);
  if (n && L.length > n) return L.slice(0, n - 1).concat(fit(L.slice(n - 1).join(' '), w, size, bold)); return L.map((x) => fit(x, w, size, bold));
}
const f = (v) => String(+(+v).toFixed(2)), rgb = (c) => c.map((v) => f(v)).join(' ');

/** o = {title, w, h}; colours are [r, g, b] from 0 to 1 */
export function pdf(o) {
  const W = o.w || 595.28, H = o.h || 841.89, pages = [], pics = []; let C = null;
  const D = {
    W, H, page() { pages.push((C = [])); return D; },
    /** one line of text; y = its baseline; a = left, right or centre; w = shorten to this width */
    text(s, x, y, q) {
      q = q || {}; const z = q.size || 9, b = !!q.bold, t = q.w ? fit(s, q.w, z, b) : s, c = codes(t, b); if (!c.length) return x; const n = c.reduce((m, k) => m + k[1], 0) * (z / 1000), X = q.a === 'right' ? x - n : q.a === 'centre' ? x - n / 2 : x;
      C.push('BT /F' + (b ? 2 : 1) + ' ' + f(z) + ' Tf ' + rgb(q.c || [0, 0, 0]) + ' rg ' + f(X) + ' ' + f(H - y) + ' Td (' + c.map((k) => (k[0] > 126 ? '\\' + k[0].toString(8).padStart(3, '0') : /[()\\]/.test(String.fromCharCode(k[0])) ? '\\' + String.fromCharCode(k[0]) : String.fromCharCode(k[0]))).join('') + ') Tj ET'); return X + n;
    },
    /** a paragraph from the baseline of its first line; returns the baseline after it */
    para(s, x, y, w, q) { q = q || {}; const z = q.size || 9, l = q.line || z * 1.32; for (const t of wrap(s, w, z, q.bold, q.n)) { D.text(t, x, y, q); y += l; } return y; },
    line(x0, y0, x1, y1, c, w) { C.push(f(w || 0.5) + ' w ' + rgb(c) + ' RG ' + f(x0) + ' ' + f(H - y0) + ' m ' + f(x1) + ' ' + f(H - y1) + ' l S'); },
    /** a line through points; o = {c colour, w width, dash [on, off], fill colour of the area it encloses} */
    poly(P, o) { const d = P.map((p, i) => f(p[0]) + ' ' + f(H - p[1]) + (i ? ' l' : ' m')).join(' '); if (o.fill) C.push(rgb(o.fill) + ' rg ' + d + ' h f'); if (o.c) C.push('q 1 J 1 j ' + f(o.w || 1) + ' w ' + rgb(o.c) + ' RG ' + (o.dash ? '[' + o.dash.map(f).join(' ') + '] 0 d 0 J ' : '') + d + ' S Q'); },
    box(x, y, w, h, c, e) { if (w <= 0 || h <= 0) return; C.push((c ? rgb(c) + ' rg ' : '') + (e ? '0.5 w ' + rgb(e) + ' RG ' : '') + f(x) + ' ' + f(H - y - h) + ' ' + f(w) + ' ' + f(h) + ' re ' + (c && e ? 'B' : c ? 'f' : 'S')); },
    picture(p, x, y, w, h) { pics.push(p); C.push('q ' + f(w) + ' 0 0 ' + f(h) + ' ' + f(x) + ' ' + f(H - y - h) + ' cm /P' + pics.length + ' Do Q'); },
    /** the file */
    bytes() {
      const raw = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255), out = [raw('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')], at = []; let n = out[0].length; const add = (b) => { out.push(b); n += b.length; }, obj = (i, ...L) => { at[i] = n; add(raw(i + ' 0 obj\n')); L.forEach((b) => add(typeof b === 'string' ? raw(b) : b)); add(raw('\nendobj\n')); };
      const P0 = 6, S0 = P0 + pages.length, I0 = S0 + pages.length, all = I0 + pics.length, str = (s) => '(' + codes(s).map((k) => (k[0] === 150 ? '-' : k[0] > 126 ? '' : /[()\\]/.test(String.fromCharCode(k[0])) ? '\\' + String.fromCharCode(k[0]) : String.fromCharCode(k[0]))).join('') + ')', d = new Date(), two = (v) => String(v).padStart(2, '0');
      obj(1, '<< /Type /Catalog /Pages 2 0 R /Lang (en) /ViewerPreferences << /DisplayDocTitle true >> >>'); obj(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map((_, i) => P0 + i + ' 0 R').join(' ') + '] >>');
      obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      obj(5, '<< /Title ' + str(o.title || '') + ' /Creator (ADH PMIS Hub) /CreationDate (D:' + d.getUTCFullYear() + two(d.getUTCMonth() + 1) + two(d.getUTCDate()) + two(d.getUTCHours()) + two(d.getUTCMinutes()) + two(d.getUTCSeconds()) + 'Z) >>');
      pages.forEach((_, i) => obj(P0 + i, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(W) + ' ' + f(H) + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>' + (pics.length ? ' /XObject << ' + pics.map((_, k) => '/P' + (k + 1) + ' ' + (I0 + k) + ' 0 R').join(' ') + ' >>' : '') + ' >> /Contents ' + (S0 + i) + ' 0 R >>'));
      pages.forEach((c, i) => { const s = raw(c.join('\n')); obj(S0 + i, '<< /Length ' + s.length + ' >>\nstream\n', s, '\nendstream'); }); pics.forEach((p, i) => obj(I0 + i, '<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.data.length + ' >>\nstream\n', p.data, '\nendstream'));
      const x = n; add(raw('xref\n0 ' + all + '\n0000000000 65535 f \n' + at.slice(1).map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + all + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + x + '\n%%EOF\n')); const r = new Uint8Array(n); let k = 0; for (const b of out) { r.set(b, k); k += b.length; } return r;
    },
  };
  return D.page();
}
/** a canvas as a picture for the file */
export const jpeg = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? b.arrayBuffer().then((a) => ok({ w: c.width, h: c.height, data: new Uint8Array(a) }), no) : no(new Error('no picture'))), 'image/jpeg', q || 0.9));
