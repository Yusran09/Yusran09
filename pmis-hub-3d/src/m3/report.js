/* Reads a clash report of Navisworks (Clash Detective, Write report, XML) on this device. Nothing is sent anywhere.
   A result belongs to an area of the project when its items or its grid name an item, a module or an area of the tables. */
import { K, F } from './page.js';
import { record } from './contents.js';

const LEN = { ft: 0.3048, feet: 0.3048, in: 0.0254, inches: 0.0254, mm: 0.001, millimeters: 0.001, cm: 0.01, centimeters: 0.01, m: 1, meters: 1 };
const GROUP = [[/pipe|piping|spool|line|valve|flange/i, 2], [/tray|cable|conduit|electr|instrument|jb|junction/i, 3], [/steel|struct|beam|column|deck|stair|handrail|brace/i, 0], [/equip|vessel|pump|compressor|exchanger|skid|package|motor/i, 1]];
/** the area that a text names: a tag, a module number or an area code */
function areaOf(s) {
  const B = K.B, U = s.toUpperCase(), P = U.split(/[^A-Z0-9-]+/).filter(Boolean); for (const w of P) if (B.d.tag[w]) return record(w).u; for (const w of P) if (B.U[w]) return w; for (const m of B.mods) if (m.no && P.some((w) => w === String(m.no).toUpperCase() || w === m.u.slice(4).toUpperCase())) return m.u; return '';
}
export function parse(text, name) {
  const D = new DOMParser().parseFromString(text, 'application/xml'); if (D.querySelector('parsererror')) throw new Error('This file is not a valid XML report.'); const R = Array.from(D.querySelectorAll('clashresult')); if (!R.length) throw new Error('No clash results in this file. Export the report from Clash Detective as XML.');
  const f = LEN[String((D.documentElement.getAttribute('units') || 'm')).toLowerCase()] || 1, L = R.map((e, i) => {
    const O = Array.from(e.querySelectorAll('clashobject')).slice(0, 2).map((o) => { const at = {}; o.querySelectorAll('smarttag,objectattribute').forEach((x) => { const q = (s) => ((x.querySelector(s) || {}).textContent || '').trim(); at[q('name')] = q('value'); }); const path = Array.from(o.querySelectorAll('pathlink > node')).map((x) => x.textContent.trim()).filter(Boolean), nm = at['Item Name'] || at.Name || path[path.length - 1] || at['Element ID'] || 'Item', ly = ((o.querySelector('layer') || {}).textContent || '').trim(); return { n: nm, ly, all: [nm, ly, path.join(' '), Object.values(at).join(' ')].join(' ') }; }), g = ((e.querySelector('gridlocation') || {}).textContent || '').trim(), q = e.querySelector('clashpoint > pos3f'), p = q ? ['x', 'y', 'z'].map((k) => parseFloat(q.getAttribute(k)) * f) : null, t = e.closest('clashtest'), of = (x) => { const h = x && GROUP.find(([re]) => re.test(x.all)); return h ? h[1] : null; };
    const A = O[0] || { n: 'Item 1', all: '' }, B = O[1] || { n: '', all: '' }, G = [of(A), of(B)], gv = G.includes(3) ? 3 : G.includes(2) ? 2 : G[0] != null ? G[0] : G[1]; return { nav: 1, id: e.getAttribute('name') || 'Clash ' + (i + 1), k: (t && t.getAttribute('name')) || 'Clash test', d: (parseFloat(e.getAttribute('distance')) || 0) * f, st: (e.getAttribute('status') || '').replace(/^./, (c) => c.toUpperCase()), p: p && p.every(isFinite) ? p : null, A, B, u: areaOf([g, A.all, B.all].join(' ')), g: gv, gl: g };
  }).filter((r) => !/^(resolved|approved)$/i.test(r.st)); const seen = {}; L.forEach((r) => { if (seen[r.id]) r.id = r.k + ' ' + r.id; seen[r.id] = 1; }); return { name, L };
}
/** asks for the file; done(result) or done(null, message) */
export function read(done) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.xml,text/xml,application/xml'; i.onchange = () => { const f = i.files[0]; if (!f) return; if (f.size > 8e7) return done(null, 'The report is larger than ' + F.num(80, 0) + ' MB. Export one test at a time.'); f.text().then((t) => done(parse(t, f.name))).catch((e) => done(null, String(e.message || 'The report could not be read.'))); }; i.click();
}
