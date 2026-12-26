/* Late, and because of what. The delay of a place is split into the phases of the work, each read from what can be looked up in the tables:
   open activities whose forecast finish is after their baseline finish, documents not issued for construction, orders not delivered, hull blocks not erected, modules not lifted in.
   Figure of a phase: the delay of its open late item that finishes last. A phase without open work shows how late it finished.
   What holds a place: engineering or procurement as long as one of them has open late work (the one that finishes later), after that the first late phase of the work on site.
   All of it comes from forecast and baseline dates; it says nothing about who is responsible under a contract. */
import { K, S, F, R, $$, esc, dy, groupOf } from './page.js';
import { record } from './contents.js';
import { GRP } from './bind.js';

/** the phases in the order of the work: name, short name for name tags, codes in the activity table */
export const PHASE = { e: ['Engineering', 'Eng.', /^E$/], p: ['Procurement', 'Proc.', /^P$/], c: ['Construction', 'Constr.', /^[CD]$/], i: ['Installation', 'Install.', /^[IH]$/], k: ['Commissioning', 'Comm.', /^K$/] };
export const HOLD = Object.keys(PHASE).map((k) => ['cs-' + k, PHASE[k][0]]).concat([['cs-0', 'Not late']]);
/** how late: 0 on time, then up to 14, 30, 60 days, and more */
export const LIM = ['On time', '1–14 d', '15–30 d', '31–60 d', '> 60 d'], sev = (d) => 'sv-' + (!(d > 0) ? 0 : d <= 14 ? 1 : d <= 30 ? 2 : d <= 60 ? 3 : 4);

/** index of a discipline in GRP, from its code */
const group = (c) => (c ? GRP.findIndex((g) => g[2].test(c)) : null);
/** what is late besides the activities, by area; once per data set */
function base(B) {
  if (B.why && B.why.full === B.full) return B.why;
  const N = B.N, W = (B.why = { full: B.full, u: new Map(), e: {}, p: {}, c: {}, i: {}, k: {} }), at = {};
  const put = (p, u, w, id, n, fc, bl, x) => { if (u && fc && bl && fc > bl) (W[p][u] || (W[p][u] = [])).push(Object.assign({ w, id, n, fc, bl, d: fc - bl, tf: null }, x)); }, on = (po, u) => { if (po && u) (at[po] || (at[po] = new Set())).add(u); };
  for (const r of B.docs || []) if (!r.ifcDone) put('e', (B.d.act[r.act] || {}).area_code || r.f, 'doc', r.doc, r.title, N(r.ifcFc), N(r.ifcBl), { g: group(r.disc) });
  if (B.full) { (B.d.tagL || []).forEach((t) => on(t.po_no, record(t.tag_no).u)); (B.d.actL || []).forEach((a) => on(a.po_no, a.area_code)); }
  for (const p of Object.values(B.po)) if (!p.delivered) for (const u of at[p.po] || [(B.d.wp[p.wp] || {}).facility_code]) {
    const fc = N(p.delFc || p.delBl), bl = N(p.delBl), x = { tf: p.float, p, g: group(p.disc) }; if (fc > bl) put('p', u, 'po', p.po, p.title || p.po, fc, bl, x);
    else if (p.float < 0) put('p', u, 'po', p.po, p.title || p.po, fc, fc + p.float, Object.assign({ need: 1 }, x));          // on its dates, but after the date it is needed
  }
  for (const b of Object.values(B.block)) if (!b.erected) put('c', b.zone, 'blk', b.block, 'Block ' + b.block + ', ' + (b.stageName ? 'last step ' + b.stageName : 'not started'), N(b.fcEr), N(b.blEr), { g: 0 });
  for (const u in B.lift) if (!B.lift[u].act) put('i', u, 'lift', u, 'Lift-in of the module', N(B.lift[u].plan), N(B.lift[u].bl)); return W;
}
/** the phases of an area or a section. L = one record per phase: k key, n name, num and open activities, I = what is late in it (last finish first), x = the first of them, d days, closed = no open work;
    h = the phase that holds the place, null when its forecast finish is not after the baseline */
export function why(k) {
  const B = K.B, W = base(B); let q = W.u.get(k); if (q) return q; const m = B.unit(k), A = (m && m.a) || [], z = m && B.k(m), sec = k.length === 3, L = [];
  const more = (p) => (sec ? [...new Map([].concat(...Object.keys(W[p]).filter((u) => u.slice(0, 3) === k).map((u) => W[p][u])).map((r) => [r.id, r])).values()] : W[p][k] || []);
  for (const p in PHASE) {
    const own = A.filter((a) => PHASE[p][2].test(a.ph)), open = own.filter((a) => !a.done), I = open.filter((a) => a.ef && a.f0 && a.ef > a.f0).map((a) => ({ w: 'act', id: a.id, n: a.n, fc: a.ef, bl: a.f0, d: a.ef - a.f0, tf: a.tf, g: a.g })).concat(more(p)).sort((a, b) => b.fc - a.fc || b.d - a.d || (a.id < b.id ? -1 : 1)); if (!own.length && !I.length) continue;
    const x = I[0] || null, end = (f) => Math.max(0, ...own.map((a) => a[f] || 0)), closed = !x && !open.length, fc = x ? x.fc : end('ef'), bl = x ? x.bl : end('f0'), tf = open.filter((a) => a.tf != null).map((a) => a.tf);
    L.push({ k: p, n: p === 'c' && own.length && own.every((a) => a.ph === 'D') ? 'Drilling' : PHASE[p][0], num: own.length, open: open.length, I, x, closed, d: fc && bl ? (x || closed ? fc - bl : Math.min(0, fc - bl)) : 0, fc, bl, tf: tf.length ? Math.min(...tf) : null });
  }
  const late = L.filter((r) => r.x), h = late.filter((r) => /[ep]/.test(r.k)).sort((a, b) => b.fc - a.fc)[0] || late[0] || null; q = { k, L, h: z && z.delay > 0 ? h : null, d: (z && z.delay) || 0 }; W.u.set(k, q); return q;
}
/** the late open work of a place by discipline. A row for each discipline with late work: g its index in GRP, n items, c by phase {n items, x the one that finishes last, d its days, fc}, h the phase that holds it (the same rule as for the place), d the days of that phase */
export function grid(k) {
  const q = why(k); if (q.G) return q.G; const G = GRP.map((_, g) => ({ g, n: 0, c: {}, h: '', d: 0 }));
  for (const r of q.L) for (const x of r.I) if (x.g != null && G[x.g]) { const c = G[x.g].c; G[x.g].n++; if (c[r.k]) c[r.k].n++; else c[r.k] = { n: 1, x, d: x.d, fc: x.fc }; }
  for (const r of G) { const P = Object.keys(PHASE).filter((p) => r.c[p]); r.h = P.filter((p) => /[ep]/.test(p)).sort((a, b) => r.c[b].fc - r.c[a].fc)[0] || P[0] || ''; r.d = r.h ? r.c[r.h].d : 0; } return (q.G = G.filter((r) => r.n));
}
/** the phase that holds a place, as a colour and as a word */
export const held = (k) => { const h = why(k).h; return h ? 'cs-' + h.k : 'cs-0'; }, word = (k, long) => { const h = why(k).h; return h ? (long ? h.n : PHASE[h.k][1]) : 'Not late'; };
/** what holds one item with work of its own in the tables: its late order, then its late open activities by the same rule; '' = nothing of it is late, null = no work of its own */
function alone(t) {
  const B = K.B, p = B.po[(B.d.tag[t] || {}).po_no]; if (p && !p.delivered && (p.slip > 0 || p.float < 0)) return 'p'; const A = B.inst[t] ? [] : B.tag[t] || []; if (!A.length) return null;
  const L = A.filter((a) => !a.done && a.ef && a.f0 && a.ef > a.f0).map((a) => [Object.keys(PHASE).find((k) => PHASE[k][2].test(a.ph)), a.ef]), e = L.filter((x) => /[ep]/.test(x[0])).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] : Object.keys(PHASE).find((k) => L.some((x) => x[0] === k)) || '';
}
/** discipline an object belongs to when it comes to delay: its group; living quarters, control building and outfitting by the discipline they are drawn with; 4 = other */
export const trade = (o) => groupOf(o) ?? (o.k === 'lq' ? (o.d === 'SAF' ? 1 : 0) : ({ STR: 0, MEC: 1, PIP: 2 })[o.d] ?? 4);
/** colour of an object: its area; in the chosen area its discipline, and an item with work of its own counts for itself */
export function cause(o) {
  const B = K.B, m = o.tag && B.d.tag && B.d.tag[o.tag] ? alone(o.tag) : null; if (m === 'p') return 'cs-p';
  if (S.u && S.u.length > 3) { if (o.u !== S.u) return K.std ? 'cs-0' : held(o.u); if (m != null) return 'cs-' + (m || '0'); const g = trade(o), r = grid(o.u).find((x) => x.g === g); return r ? 'cs-' + r.h : 'cs-0'; }
  const u = held(o.u); if (u !== 'cs-0') return u;
  const b = o.block && B.block[o.block]; return b && !b.erected && b.fcEr > b.blEr ? 'cs-c' : u;
}

/* ---------------- on the page ---------------- */
/** square in the colour of a phase, with its letter */
export const chip = (k, name) => '<i class="m3-cs" data-k="' + k + '" style="--c:var(--cs-' + k + ',var(--neutral))"' + (name ? ' role="img" aria-label="' + esc(name) + '"' : ' aria-hidden="true"') + '>' + (k === '0' ? '' : k.toUpperCase()) + '</i>';
const day = (v) => (v ? F.date(K.B.iso(v)) : '–');
/** what a phase says about itself, in one line */
export const line = (r) => (r.x ? F.int(r.I.length) + ' late, last finish ' + day(r.fc) : r.closed ? 'Finished ' + day(r.fc) : r.open ? F.int(r.open) + ' open, on time' : 'No open work');
/** one late item in words: what it is, its dates, its float */
export const dates = (x) => [x.w === 'doc' ? 'Document ' + x.id : x.w === 'po' ? 'Order ' + x.id : x.w === 'act' ? x.id : '', (x.w === 'po' ? 'delivery ' : 'forecast ') + day(x.fc), (x.need ? 'needed ' : 'baseline ') + day(x.bl), x.tf != null && 'float ' + F.num(x.tf, 0) + ' d'].filter(Boolean).join(', ');
/** the late items of a phase, the one that finishes last first; an activity opens its record */
const list = (r, n) => '<div class="m3-phl">' + r.I.slice(0, n).map((x) => { const t = '<b>' + esc(x.n) + '</b><span>' + dy(x.d) + '</span><small>' + esc(dates(x)) + '</small>'; return x.w === 'act' ? '<button type="button" data-act="' + esc(x.id) + '">' + t + '</button>' : '<div>' + t + '</div>'; }).join('') + (r.I.length > n ? '<p>' + F.int(r.I.length - n) + ' more, with an earlier finish.</p>' : '') + '</div>';
/** delay by phase: a row for each phase, the one that holds the place is marked; the open row lists what is late in it */
export function phases(k, small) {
  const q = why(k), mx = Math.max(1, ...q.L.map((r) => r.d)), open = S.pz == null ? (q.h ? q.h.k : '') : S.pz; if (!q.L.length) return '';
  return '<div class="m3-phs"' + (small ? ' data-s' : '') + '><p class="m3-grp__t">Delay by phase</p>' + q.L.map((r) => {
    const on = open === r.k && !!r.x; return '<button type="button" class="m3-phr" data-pz="' + r.k + '"' + (r.x ? ' aria-expanded="' + on + '"' : ' disabled') + '>' + chip(r.k) + '<b>' + r.n + (r === q.h ? '<small>holds it</small>' : '') + '</b><span data-rag="' + (r.x ? R.delay(r.d) : '') + '">' + (r.d > 0 ? dy(r.d) : r.closed || r.open ? 'On time' : '–') + '</span><em>' + line(r) + '</em><i class="m3-pb" aria-hidden="true" data-np style="--a:' + Math.max(0, r.d / mx).toFixed(3) + ';--p:0;--k:var(--' + (r.closed ? 'neutral' : sev(r.d)) + ')"></i></button>' + (on ? list(r, small ? 3 : 6) : '');
  }).join('') + '<p class="m3-phs__n">From forecast and baseline dates. It does not say who is responsible under the contract.</p></div>';
}
/** a click on a phase opens or closes its list */
export function onPhase(d) { if (d.pz == null) return false; const b = $$('[data-pz]', K.root).find((e) => e.dataset.pz === d.pz); S.pz = b && b.getAttribute('aria-expanded') === 'true' ? '' : d.pz; return true; }
