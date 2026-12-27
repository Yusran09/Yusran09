/* The whole vessel with its plant in it: what the drawing of an opened area (area.js) shows down to the size of a hand stands in every area at the same time.
   The result has the object numbers of the light drawing (fpso.js), so states, colours and clicks go on as they are when it takes its place.
   It is made in a thread of its own, after the first picture is on the screen: page.js starts it, engine.js puts it in (E.upgrade). */
import { vessel } from './fpso.js';
import { field } from './field.js';
import { yard } from './yard.js';
import { count } from './survey.js';
import { split } from './split.js';

/** which object of the light drawing stands for a part of the detailed one: the same item, else the part with the same name, else the one of its kind */
const KIN = { str: ['str', 'out'], pip: ['pip', 'str'], ei: ['ei', 'str'], saf: ['pip', 'ei', 'str'], eq: ['eq', 'str'], moor: ['str'], lq: ['lq'] };
const match = (o, L) => (o.tag && L.find((x) => x.tag === o.tag)) || L.find((x) => x.k === o.k && x.n === o.n) || (KIN[o.k] || [o.k]).map((k) => L.find((x) => x.k === k)).find(Boolean) || L.find((x) => x.k !== 'crn');

/** sp, fs = tables for the vessel and the field (bind.js) with the items of each area as lists; top = largest size class that is taken over (see geom.js) */
export function dense(sp, fs, top = 1) {
  const S = Object.assign({}, sp, { items: (u) => sp.list[u] || [] }), V = vessel(S); field(V, fs); yard(V); const A = V.M.done(), O = V.O, by = {}; O.forEach((o) => { if (o.u && !o.yd) (by[o.u] = by[o.u] || []).push(o); });
  const parts = [], gone = new Uint8Array(O.length);
  for (const u of sp.modules.map((m) => m.u).concat(sp.unit.trt || [])) {
    const L = (by[u] || []).filter((o) => o.k !== 'crn'); if (!L.length) continue; const v = vessel(Object.assign({}, S, { only: u, q: 0, mid: 1 })), d = v.M.done(), to = v.O.map((o) => (match(o, L) || L[0]).i), T = d.ni / 3, n = v.O.length * 8, key = new Uint32Array(T), at = new Uint32Array(n + 1), seq = new Uint32Array(T);
    for (const o of L) gone[o.i] = 1; for (let t = 0; t < T; t++) { const w = d.ix[t * 3]; key[t] = d.o[w * 2] * 8 + (d.c[w * 4 + 3] & 7); at[key[t] + 1]++; } for (let i = 0; i < n; i++) at[i + 1] += at[i]; for (let t = 0; t < T; t++) seq[at[key[t]]++] = t; let m = 0; for (let t = 0; t < T; t++) if ((key[seq[t]] & 7) <= top) seq[m++] = seq[t];
    v.O.forEach((o) => { if (o.open) for (let w = 0; w < d.nv; w++) if (d.o[w * 2] === o.i) d.c[w * 4 + 3] |= 16; }); parts.push({ d, to, seq: seq.subarray(0, m) });
  }
  /* one mesh out of all: what stays of the light drawing, then the areas; corners in the order of their use */
  let nv = A.nv, ni = 0, nl = 0; for (let i = 0; i < A.ni; i += 3) if (!gone[A.o[A.ix[i] * 2]]) ni += 3; for (let e = 0; e < A.nl; e += 2) if (!gone[A.lo[e * 2]]) nl += 2; for (const q of parts) { nv += q.d.nv; ni += q.seq.length * 3; for (let e = 0; e < q.d.nl; e += 2) if (q.d.lc[e * 4 + 2]) nl += 2; }
  const p = new Float32Array(nv * 3), N = new Int8Array(nv * 4), c = new Uint8Array(nv * 4), o = new Uint16Array(nv * 2), ix = new Uint32Array(ni), lp = new Float32Array(nl * 3), lo = new Uint16Array(nl * 2), lc = new Uint8Array(nl * 4); let k = 0, j = 0, g = 0;
  const put = (d, seq, to) => {
    const map = new Int32Array(d.nv).fill(-1), T = seq ? seq.length : d.ni / 3; for (let s = 0; s < T; s++) { const t = (seq ? seq[s] : s) * 3; if (!to && gone[d.o[d.ix[t] * 2]]) continue; for (let e = 0; e < 3; e++) { const v = d.ix[t + e]; let w = map[v]; if (w < 0) { w = map[v] = k++; for (let i = 0; i < 3; i++) p[w * 3 + i] = d.p[v * 3 + i]; for (let i = 0; i < 4; i++) { N[w * 4 + i] = d.n[v * 4 + i]; c[w * 4 + i] = d.c[v * 4 + i]; } o[w * 2] = to ? to[d.o[v * 2]] : d.o[v * 2]; o[w * 2 + 1] = d.o[v * 2 + 1]; } ix[j++] = w; } }
    for (let e = 0; e < d.nl; e += 2) { if (to ? !d.lc[e * 4 + 2] : gone[d.lo[e * 2]]) continue; for (const v of [e, e + 1]) { for (let i = 0; i < 3; i++) lp[g * 3 + i] = d.lp[v * 3 + i]; for (let i = 0; i < 4; i++) lc[g * 4 + i] = d.lc[v * 4 + i]; lo[g * 2] = to ? to[d.lo[v * 2]] : d.lo[v * 2]; lo[g * 2 + 1] = d.lo[v * 2 + 1]; g++; } }
  };
  put(A); for (const q of parts) { put(q.d, q.seq, q.to); q.d = q.seq = null; }
  return { p: p.slice(0, k * 3), n: N.slice(0, k * 4), c: c.slice(0, k * 4), o: o.slice(0, k * 2), ix, lp, lo, lc, nv: k, ni: j, nl: g, count: O.length };
}

/** one area in full detail (page.js: load): sp = table of the vessel with the items as a function. d = its mesh in chunks, O = its objects, Q = its parts with their sizes, decks = its levels */
export function detail(sp, u) { const V = vessel(Object.assign({}, sp, { only: u, q: 1, note: 1 })), d = V.M.sort().done(), W = {}; for (const k of BUF) W[k] = d[k].slice(); return { u, O: V.O, Q: V.M.Q, decks: V.decks, d: split(Object.assign(W, { box: d.box, nv: d.nv, ni: d.ni, nl: d.nl })) }; }
const BUF = ['p', 'n', 'c', 'o', 'ix', 'lp', 'lo', 'lc'], ALL = BUF.concat('o0', 'o1');

/** as a thread. { sp, fs, top }: gives the mesh of the whole vessel; { sp, test }: the quantities and clashes of the areas in the list, one after the other; { sp }: only keeps the tables; { area }: gives this area in full detail. The first answer, 0, tells that the thread is alive */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let sp = null; const send = (r, d) => self.postMessage(r, ALL.map((k) => d[k].buffer));
  self.onmessage = ({ data: q }) => {
    if (q.area) { const r = detail(sp, q.area); send(r, r.d); return; } self.postMessage(0); sp = Object.assign({}, q.sp, { items: (u) => q.sp.list[u] || [] });
    if (q.test) for (const u of q.test) self.postMessage(count(sp, u)); else if (q.fs) { const d = split(dense(q.sp, q.fs, q.top)); send(d, d); }
  };
}
