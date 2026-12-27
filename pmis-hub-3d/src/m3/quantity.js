/* Quantity of what is clicked, and the take-off list.
   Sizes, lengths, weights and welds are taken off the model on the screen (takeoff.js); scope and installed quantity of the area come from the project tables. The two are never mixed:
   each block says where it comes from. */
import { S, K, F, C, esc, ic, pc, info, groupOf, code } from './page.js';
import { at, part, partsOf, sum, inch, shape } from './takeoff.js';
import { GRP } from './bind.js';
import { DIM } from './fpso.js';
import { block } from './contents.js';
import { rowsOf } from './stats.js';
import { add } from './math.js';
import { survey, stateOf } from './conflict.js';

const n0 = (v) => F.num(v, 0), n1 = (v) => F.num(v, v < 10 ? 2 : v < 100 ? 1 : 0), m = (v) => n1(v) + ' m', m2 = (v) => n1(v) + ' m²', t = (v) => (v < 0.1 ? n0(v * 1000) + ' kg' : F.num(v, v < 10 ? 2 : 1) + ' t');
const ONE = { pipe: 'Line', sec: 'Member', tube: 'Member', tray: 'Run', deck: 'Field', rail: 'Rail', stair: 'Stair', ladder: 'Ladder' }, MANY = { pipe: 'lines', sec: 'members', tube: 'members', tray: 'runs', deck: 'deck fields', rail: 'rails', stair: 'stairs', ladder: 'ladders' };
/** hours for one inch of weld from the norms of the project; null while they are loading, 0 = the project has none */
export function norm() {
  const B = K.B; if (B.nrm !== undefined) return B.nrm; B.nrm = null; B.X.opt('dim_norm').then((L) => { const r = (L || []).find((q) => /dia/i.test(q.uom || '') && /^PIP/.test(q.disc_code || '')); B.nrm = (r && C.n(r.unit_rate_mh_per_uom)) || 0; }, () => { B.nrm = 0; }).then(() => { if (K && K.B === B && (S.w || S.tab === 'items')) info(); }); return null;
}

/* ---------------- the part that was clicked ---------------- */
/** place of a click in the drawing, before the object was moved for the picture. light = the area was not open in full detail yet */
export const mark = (h, o, p) => { if (!h || !o) return null; const s = K.E.get(o.id), q = K.E.place(p[0], p[1], h).p; return { u: o.u, p: [q[0] - s[8], q[1] - s[9], q[2] - s[10]], light: !(K.F && K.F.O.includes(o)) }; };
/** the drawing of the area is there now: the object that stands where the click went */
export function sharpen(F) {
  const h = S.hit; if (!h || !h.light || !F || F.u !== h.u || S.tag) return; h.light = false; const g = S.o ? groupOf(S.o) : null, r = at(F.V.M.Q, h.p, (i) => { const o = F.O[i]; return !!o && !o.it && o.k !== 'eq' && (g == null || groupOf(o) === g || o.k === 'saf'); }, 0.6); if (r) S.o = F.O[r[0].o];
}
/** the part of the chosen object that is meant: the one that was clicked, or the one that was stepped to */
function chosen() {
  const F = K.F, o = S.o; if (!F || !o || F.u !== S.u || !F.O.includes(o)) return null; const Q = F.V.M.Q, P = partsOf(Q, o.i); if (!P.length) return null;
  if (S.pn && P.includes(S.pn)) return { q: S.pn, P, Q }; const r = S.hit && S.hit.u === F.u && at(Q, S.hit.p, (i) => i === o.i); S.pn = r ? r[0] : P.length === 1 ? P[0] : null; return { q: S.pn, P, Q };
}
/** the chosen part stands out in the scene */
export function show() {
  const c = !K.std && !S.w && S.tab === 'items' && chosen(), q = c && c.q && !(S.o.tag && S.o.k === 'eq') ? c.q : null, s = q && K.E.get(S.o.id), id = q ? S.o.id + ':' + c.P.indexOf(q) + ':' + s.slice(8, 11).join() + K.E.th.id : ''; if (K.pq === id) return; K.pq = id; if (S.o && !K.std) { K.E.set(S.o.id, { hl: q ? 0 : S.x ? 3 : 2 }); K.E.commit(); } if (!q) return K.E.beside('part', null); const a = K.col.accent; K.E.beside('part', [[shape(q), { tint: [a[0], a[1], a[2], 1], off: [s[8], s[9], s[10]], hl: 2 }]]);
}

/* ---------------- block in the record of an item ---------------- */
const rowsFor = (r) => (r.k === 'line' ? [['Size', inch(r.n) + ', ' + F.num(r.od, 1) + ' × ' + F.num(r.w, 1) + ' mm'], ['Length', m(r.L)], ['Bends', n0(r.bend)], ['Flanged joints', r.fl ? n0(r.fl) : ''], ['Valves', r.vl ? n0(r.vl) : ''], ['Supports', r.sup ? n0(r.sup) : ''], ['Weight', t(r.t)], [r.ins ? 'Insulation' : 'Coating', m2(r.m2)], ['Welds', n0(r.weld) + ', ' + n0(r.di) + ' dia-in'], ['Hours at the norm', hours(r.di)]]
  : r.k === 'bar' ? [['Section', r.s + ' mm'], ['Length', m(r.L)], ['Weight', t(r.t)], ['Coating', m2(r.m2)]] : r.k === 'tray' ? [['Width', n0(r.w) + ' mm'], ['Length', m(r.L)]] : r.k === 'deck' ? [['Kind', r.plate ? 'Plated deck' : 'Grating'], ['Size', m(r.lx) + ' × ' + m(r.ly)], ['Area', m2(r.m2)]] : r.k === 'rail' ? [['Length', m(r.L)]] : [['Rise', m(r.h)], ['Length', m(r.L)]]);
const hours = (di) => { const h = norm(); return h && di ? n0(di * h) + ' mh, ' + F.num(h, 1) + ' per dia-in' : ''; };
/** totals of an object with several parts */
function whole(T, w) {
  const L = [], by = Object.entries(T.by).sort((a, b) => b[1].o - a[1].o || b[1].L - a[1].L), k = Object.keys(T.k); if (k.includes('line') || k.includes('bar') || k.includes('tray')) L.push(['Length', m(T.L - ['rail', 'stair', 'ladder'].reduce((s, x) => s + ((T.k[x] || {}).L || 0), 0))]); if (T.t) L.push(['Weight', t(T.t)]); if (T.k.deck) L.push(['Deck area', m2(T.k.deck.m2)]); if (T.k.rail) L.push(['Handrail', m(T.k.rail.L)]); if (T.k.stair) L.push(['Stairs', n0(T.k.stair.n) + ', rise ' + m(T.k.stair.h)]); if (T.k.ladder) L.push(['Ladders', n0(T.k.ladder.n) + ', ' + m(T.k.ladder.h)]); if (T.di) L.push(['Welds', n0(T.weld) + ', ' + n0(T.di) + ' dia-in'], ['Hours at the norm', hours(T.di)]);
  return (w ? block(w, L) : block('', L)) + (by.length > 1 ? '<table class="m3-tb"><thead><tr><th>Size</th><th>No.</th><th>Length</th><th>Weight</th></tr></thead><tbody>' + by.slice(0, 9).map(([s, b]) => '<tr><td>' + esc(s) + '</td><td>' + n0(b.n) + '</td><td>' + m(b.L) + '</td><td>' + (b.t ? t(b.t) : '–') + '</td></tr>').join('') + '</tbody></table>' : '');
}
/** what the project tables say about the trade in this area */
export function scope(u, g) {
  const L = rowsOf('qty', u); if (!L) return '<p class="m3-card__n">Reading the quantities of the project…</p>'; const G = {}; L.filter((r) => g == null || r.g === g).forEach((r) => { const q = G[r.disc + '|' + r.uom] || (G[r.disc + '|' + r.uom] = { d: r.disc, u: r.uom, q: 0, i: 0, z: 0, w: 0 }); q.q += r.q; q.i += r.i; q.z += r.i4; q.w += r.w; });
  const R = Object.values(G).sort((a, b) => b.w - a.w).slice(0, 4); return R.length ? '<div><h3>Project quantity, ' + esc(g == null ? 'this area' : GRP[g][1].toLowerCase() + ' in this area') + '</h3><dl>' + R.map((q) => '<dt>' + esc((K.B.d.disc[q.d] || {}).disc_name || q.d) + '</dt><dd>' + n0(q.i) + ' of ' + n0(q.q) + ' ' + esc(q.u) + ' installed, ' + pc(q.i / q.q, 0) + (q.i > q.z ? '. ' + n0((q.i - q.z) / 4) + ' ' + esc(q.u) + ' a week' : '') + '</dd>').join('') + '</dl></div>' : '';
}
/** quantities of the chosen item for its record */
export function quantity(o, u) {
  const A = K.F; if (!o || !K.can.has(u)) return ''; if (!A || A.u !== u || !A.O.includes(o)) return '<p class="m3-card__n">Taking off the quantities…</p>'; const Q = A.V.M.Q, g = groupOf(o); let h = '', tk = null;
  if (o.k === 'eq') {
    const b = o.core || o.box, fl = Q.filter((q) => q.o === o.i && q.t === 'flg').length, d = b[0] < 1e8 && [b[3] - b[0], b[4] - b[1], b[5] - b[2]], w = o.tag && C.n((K.B.d.tag[o.tag] || {}).dry_weight_t); if (d) h = block('Quantity', [['Size', F.num(d[0], 1) + ' × ' + F.num(d[1], 1) + ' × ' + F.num(d[2], 1) + ' m'], ['Footprint', m2(d[0] * d[1])], ['Base', F.num(b[2] - DIM.KZ, 1) + ' m above keel'], ['Connections', fl ? n0(fl) : ''], ['Dry weight', w ? F.num(w, 1) + ' t, from the register' : '']]); tk = d && { s: F.num(d[0], 1) + ' × ' + F.num(d[1], 1) + ' × ' + F.num(d[2], 1) + ' m', n: 1, t: w || 0 };
  } else if (o.it) {
    const v = Q.find((q) => q.o === o.i && q.t === 'vlv'), c = v && inch(sizeOf(v.r)); h = block('Quantity', [['Size', c], ['Elevation', o.box && o.box[0] < 1e8 ? F.num((o.box[2] + o.box[5]) / 2 - DIM.KZ, 1) + ' m above keel' : ''], ['Quantity', '1 item']]); tk = { s: c || '', n: 1 };
  } else {
    const c = chosen(), T = c && sum(Q, o.i); if (!c) return scope(u, g); const q = c.q, r = q && part(q, Q), same = q && c.P.filter((x) => ONE[x.t] === ONE[q.t]), k = MANY[(q || c.P[0]).t];
    if (r) { h = '<div class="m3-stp"><h3>' + ONE[q.t] + ' ' + (same.indexOf(q) + 1) + ' of ' + same.length + '</h3>' + (same.length > 1 ? '<button type="button" class="ui-iconbtn" data-qs="-1" aria-label="Previous">' + ic('chevron-left', 'sm') + '</button><button type="button" class="ui-iconbtn" data-qs="1" aria-label="Next">' + ic('chevron-right', 'sm') + '</button>' : '') + '</div>' + block('', rowsFor(r)); tk = { no: ONE[q.t] + ' ' + (same.indexOf(q) + 1), s: r.k === 'line' ? inch(r.n) : r.k === 'bar' ? r.s : r.k === 'tray' ? n0(r.w) + ' mm' : r.k === 'deck' ? (r.plate ? 'Plate' : 'Grating') : '', n: 1, L: r.L, t: r.t, m2: r.m2, di: r.di }; }
    if (T.n > 1 || !r) h += whole(T, r ? 'All ' + (new Set(c.P.map((x) => MANY[x.t])).size > 1 ? T.n + ' parts' : T.n + ' ' + k) : 'Quantity'); if (!r) tk = { s: '', n: T.n, L: T.L, t: T.t, m2: T.m2, di: T.di };
  }
  S.tk = tk && Object.assign({ u, o: o.tag || o.n, d: o.tag ? o.n : '' }, tk); const had = tk && list().some((x) => key(x) === key(S.tk));
  return (h ? '<div class="m3-qy">' + h + '<p class="m3-card__n">Taken off the model on the screen.</p>' + (tk ? '<button type="button" class="ui-btn ui-btn--sm" data-qa' + (had ? ' disabled' : '') + '>' + ic(had ? 'check' : 'plus', 'sm') + (had ? 'In the take-off list' : 'Add to the take-off list') + '</button>' : '') + '</div>' : '') + scope(u, g);
}
const sizeOf = (r) => { let b = 0.5; for (const n of [0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 30, 36]) if (Math.abs(n * 25.4 - r * 2000) < Math.abs(b * 25.4 - r * 2000)) b = n; return b; };

/* ---------------- take-off list ---------------- */
const list = () => K.tk || (K.tk = []), key = (x) => [x.u, x.o, x.no || '', x.s].join('|'), total = (L) => L.reduce((a, x) => { for (const f of ['n', 'L', 't', 'm2', 'di']) a[f] += x[f] || 0; return a; }, { n: 0, L: 0, t: 0, m2: 0, di: 0 });
export const counted = () => list().length;
const what = (r) => [['Length', r.L && m(r.L)], ['Weight', r.t && t(r.t)], ['Surface', r.m2 && m2(r.m2)], ['Welds', r.di && n0(r.di) + ' dia-in']].filter((x) => x[1]);
/** the panel of the tool: the list on top, then the quantities of the area, or of all areas */
export function panel(u) {
  const L = list(), V = survey(), R = V.r, B = K.B, T = total(L); let h = '';
  if (L.length) h += '<p class="m3-grp__t m3-grp__t--go">Your list<button type="button" class="m3-link" data-qx="xls">Excel</button><button type="button" class="m3-link m3-link--n" data-qx="clear">Clear</button></p>' + L.map((x, i) => '<div class="m3-tk"><span>' + esc(x.o) + (x.no ? ', ' + x.no.toLowerCase() : '') + '</span><button type="button" class="ui-iconbtn" data-qd="' + i + '" aria-label="Remove ' + esc(x.o) + '">' + ic('x', 'sm') + '</button><small>' + esc([code(x.u), x.s].filter(Boolean).join(' · ')) + '</small><small>' + what(x).map((q) => q[1]).join(' · ') + '</small></div>').join('') + '<div class="m3-tk m3-tk--s"><span>' + n0(L.length) + (L.length > 1 ? ' entries' : ' entry') + '</span><small>' + what(T).map((q) => q[1]).join(' · ') + '</small></div>';
  else h += '<p class="m3-st__n">Click a pipe, a beam, a cable ladder or a piece of equipment: its record shows size, length, weight and welds, and takes it into a list here.</p>';
  const wait = V.on ? '<p class="m3-st__n" role="status">' + stateOf() + '</p>' : ''; if (u && u.length > 3 && K.can.has(u)) {
    const r = R[u] && R[u].t; h += '<p class="m3-grp__t m3-grp__t--go">' + esc((B.unit(u) || {}).name || u) + (r && K.F && K.F.u === u ? '<button type="button" class="m3-link" data-qx="area">Excel, part by part</button>' : '') + '</p>'; if (!r) return h + wait; const hr = norm(), Z = [['Piping', n0(r.pip.n) + ' lines', [m(r.pip.L), t(r.pip.t), n0(r.pip.di) + ' dia-in', hr ? n0(r.pip.di * hr) + ' mh at the norm' : ''], 2], ['Structural steel', n0(r.str.n) + ' members', [t(r.str.t), m2(r.str.m2) + ' of coating'], 0], ['Decks', '', [m2(r.deck)], 0], ['Handrails', '', [m(r.rail)], 0], ['Cable ladders', n0(r.tray.n) + ' runs', [m(r.tray.L)], 3], ['Valves', '', [n0(r.vlv)], 2], ['Pipe supports', '', [n0(r.sup)], 2], ['Equipment', '', [n0(r.eq) + ' tagged items'], 1]].filter((z) => !/^0( |$)|^0\.00 /.test(z[2][0]));
    h += Z.map(([a, b, c]) => '<div class="m3-tk"><span>' + a + '</span><b>' + c[0] + '</b><small>' + [b].concat(c.slice(1)).filter(Boolean).join(' · ') + '</small></div>').join('') + '<p class="m3-st__n">Taken off the model on the screen, pipe of standard wall. Welds: two at a bend and at a flanged joint, one every 12 m.</p><div class="m3-card">' + scope(u, null) + '</div>'; return h;
  }
  const U = Object.keys(R).filter((k) => R[k].t.pip.n + R[k].t.str.n > 0).sort(), s = { t: 0, p: 0, d: 0, c: 0 }; U.forEach((k) => { const r = R[k].t; s.t += r.str.t; s.p += r.pip.L; s.d += r.pip.di; s.c += r.tray.L; });
  h += '<p class="m3-grp__t m3-grp__t--go">By area' + (V.on || !U.length ? '' : '<button type="button" class="m3-link" data-qx="all">Excel</button>') + '</p>' + wait + (U.length ? '<table class="m3-tb m3-tb--g"><thead><tr><th>Area</th><th>Steel, t</th><th>Pipe, m</th><th>dia-in</th><th>Cable ladder, m</th></tr></thead><tbody>' + U.map((k) => { const r = R[k].t; const z = (v) => '<td>' + (v >= 0.5 ? n0(v) : '–') + '</td>'; return '<tr><td><button type="button" class="m3-link" data-u="' + esc(k) + '" data-keep>' + esc(code(k)) + '</button></td>' + z(r.str.t) + z(r.pip.L) + z(r.pip.di) + z(r.tray.L) + '</tr>'; }).join('') + '</tbody><tfoot><tr><th>Total</th><td>' + n0(s.t) + '</td><td>' + n0(s.p) + '</td><td>' + n0(s.d) + '</td><td>' + n0(s.c) + '</td></tr></tfoot></table><p class="m3-st__n">Taken off the model on the screen. Scope and installed quantities of the project are in the statistics of an area.</p>' : ''); return h;
}
/** clicks in the record and in the panel */
export function onQuantity(d) {
  if (d.qs) { const c = chosen(); if (!c) return true; const q = c.q, L = c.P.filter((x) => ONE[x.t] === ONE[(q || c.P[0]).t]), i = q ? L.indexOf(q) : -1; S.pn = L[(i + +d.qs + L.length) % L.length]; info(); look(S.pn); return true; }
  if (d.qa != null) { if (S.tk) { list().push(S.tk); info(); } return true; }
  if (d.qd != null) { list().splice(+d.qd, 1); info(); return true; }
  if (d.qx === 'clear') { K.tk = []; info(); return true; } if (d.qx === 'area') { material(); return true; } if (d.qx) { sheet(d.qx === 'all'); return true; } return false;
}
/** the camera goes along with the part, direction and distance stay */
function look(q) { const p = q.p || [q.a, q.b], c = [0, 1, 2].map((i) => (Math.min(...p.map((v) => v[i])) + Math.max(...p.map((v) => v[i]))) / 2), s = K.E.get(S.o.id), e = K.E; if (K.in) return; e.go(Object.assign({}, e.goal() || e.cam, { t: add(c, [s[8], s[9], s[10]]) }), e.still ? 0 : 420); }
/** material take-off of the open area: every line, member and cable ladder with its size, the tagged items with their dry weight */
function material() {
  const F = K.F, B = K.B, u = F.u, Q = F.V.M.Q, hr = norm() || 0, r1 = (v) => Math.round(v * 100) / 100, P = [], T = [], C1 = [], E = [], c = (l, k, ty, w) => ({ l, k, t: ty, w });
  for (const o of F.O) {
    if (o.yd || !o.u) continue; if (o.k === 'eq') { if (o.tag) E.push({ o: o.tag, n: o.n, t: C.n((B.d.tag[o.tag] || {}).dry_weight_t) || '' }); continue; } if (o.n === 'Pipe supports') continue; const no = {};
    for (const q of partsOf(Q, o.i)) { const r = part(q, Q), k = r.k, i = (no[k] = (no[k] || 0) + 1); if (k === 'line') P.push({ o: o.n, i, s: inch(r.n), od: r.od, w: r.w, L: r1(r.L), b: r.bend, f: r.fl, v: r.vl, p: r.sup, t: r1(r.t), h: r.ins ? 'Insulated' : 'Coated', m: r1(r.m2), x: r.weld, d: r.di, y: Math.round(r.di * hr) }); else if (k === 'bar') T.push({ o: o.n, i, s: r.s, L: r1(r.L), t: r1(r.t), m: r1(r.m2) }); else if (k === 'tray') C1.push({ o: o.n, i, s: r.w, L: r1(r.L) }); }
  }
  const name = u + ' ' + ((B.unit(u) || {}).name || ''), S1 = [['Piping', 'Lines', P, [c('System', 'o', '', 32), c('Line', 'i', 'int', 8), c('Size', 's', '', 10), c('Outside diameter, mm', 'od', 'num', 13), c('Wall, mm', 'w', 'num', 10), c('Length, m', 'L', 'num', 11), c('Bends', 'b', 'int', 9), c('Flanged joints', 'f', 'int', 10), c('Valves', 'v', 'int', 9), c('Supports', 'p', 'int', 10), c('Weight, t', 't', 'num', 11), c('Surface', 'h', '', 12), c('Surface, m²', 'm', 'num', 12), c('Welds', 'x', 'int', 9), c('Welds, dia-in', 'd', 'int', 12), c('Hours at the norm', 'y', 'int', 12)]], ['Steel', 'Members', T, [c('Structure', 'o', '', 32), c('Member', 'i', 'int', 10), c('Section, mm', 's', '', 18), c('Length, m', 'L', 'num', 11), c('Weight, t', 't', 'num', 11), c('Coating, m²', 'm', 'num', 12)]], ['Cable ladders', 'Runs', C1, [c('System', 'o', '', 32), c('Run', 'i', 'int', 8), c('Width, mm', 's', 'int', 11), c('Length, m', 'L', 'num', 11)]], ['Tagged items', 'Items', E, [c('Tag', 'o', '', 22), c('Name', 'n', '', 40), c('Dry weight, t', 't', 'num', 13)]]].filter((s) => s[2].length);
  B.X.book('ADH_Take-off_' + u + '_' + B.dd, S1.map(([n, w, rows, cols]) => ({ name: n, title: name + ', ' + n.toLowerCase(), rows, cols })), 'Taken off the 3D model of the hub, pipe of standard wall');
}
function sheet(all) {
  const B = K.B, c = (l, k, ty, w) => ({ l, k, t: ty, w }), hr = norm() || 0, note = 'Taken off the 3D model of the hub'; if (!all) return B.X.book('ADH_Take-off_' + B.dd, [{ name: 'Take-off', title: 'Take-off list', rows: list(), cols: [c('Area', 'u', '', 12), c('Item', 'o', '', 30), c('Description', 'd', '', 34), c('Part', (x) => x.no || '', '', 14), c('Size', 's', '', 20), c('Quantity', 'n', 'int', 10), c('Length, m', (x) => x.L || '', 'num', 12), c('Weight, t', (x) => x.t || '', 'num', 12), c('Surface, m²', (x) => x.m2 || '', 'num', 12), c('Welds, dia-in', (x) => x.di || '', 'int', 14), c('Hours at the norm', (x) => (x.di ? x.di * hr : ''), 'int', 16)] }], note);
  const R = survey().r; B.X.book('ADH_Take-off_areas_' + B.dd, [{ name: 'Areas', title: 'Quantities of the model by area', rows: Object.keys(R).sort().map((u) => Object.assign({ u, n: (B.unit(u) || {}).name || '' }, R[u].t)), cols: [c('Area', 'u', '', 12), c('Name', 'n', '', 36), c('Steel, t', (r) => r.str.t, 'num', 12), c('Members', (r) => r.str.n, 'int', 11), c('Coating, m²', (r) => r.str.m2, 'int', 13), c('Pipe, m', (r) => r.pip.L, 'int', 12), c('Lines', (r) => r.pip.n, 'int', 10), c('Pipe, t', (r) => r.pip.t, 'num', 11), c('Welds, dia-in', (r) => r.pip.di, 'int', 14), c('Cable ladder, m', (r) => r.tray.L, 'int', 15), c('Deck, m²', (r) => r.deck, 'int', 12), c('Handrail, m', (r) => r.rail, 'int', 13), c('Valves', 'vlv', 'int', 10), c('Pipe supports', 'sup', 'int', 14)] }], note);
}
