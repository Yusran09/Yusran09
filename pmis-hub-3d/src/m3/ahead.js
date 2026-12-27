/* The work on site of the next four weeks, by the current schedule: what share of an area is built in that time, which activities start and finish,
   hull blocks and modules that fall into it. For the area that is open in full detail the parts of these weeks are taken off the model,
   in the same order of assembly in which the construction sequence shows them. */
import { S, K, F, esc, pc, code, groupOf } from './page.js';
import { part } from './takeoff.js';
import { norm } from './quantity.js';

export const DAYS = 28;
const n0 = (v) => F.num(v, 0), many = (n, a, b) => n0(n) + ' ' + (n === 1 ? a : b || a + 's'), day = (d) => F.date(K.B.iso(d)), sumOf = (L, f) => L.reduce((s, r) => s + f(r), 0), disc = (c) => (K.B.d.disc[c] || {}).disc_name || c || 'Other';
/** the model shows these weeks: built, built in the next four weeks, later */
export const growing = () => S.mode === 'next' && !S.fd && !S.x;

/** a row for each activity on site, each module to lift and each hull block to erect */
export async function load(B) {
  while (!B.full && K && K.B === B) await new Promise((f) => setTimeout(f, 60)); const a = B.D0, z = a + DAYS, out = [], due = (d) => d != null && d > a && d <= z, own = (u) => B.U[u] && B.k(B.U[u]);
  for (const u of Object.values(B.U)) for (const c of B.site([u])) { const q0 = B.part([c], a), q1 = B.part([c], z); out.push({ u: u.k, disc: c.dc, id: c.id, n: c.n, w: c.w || 1, q0, q1, on: q1 > q0 + 1e-6, st: !c.as && due(c.es), fi: !c.done && due(c.ef), es: c.es, ef: c.ef, crit: c.crit && !c.done }); }
  for (const [u, l] of Object.entries(B.lift)) if (!l.act && own(u) && due(B.N(l.plan))) out.push({ u, w: 0, lift: B.N(l.plan), t: l.w });
  for (const b of Object.values(B.block)) if (!b.erected && own(b.zone) && due(B.N(b.fcEr))) out.push({ u: b.zone, w: 0, blk: b.block, d: B.N(b.fcEr) }); return out;
}
export function total(L) { const W = L.filter((r) => r.w), w = sumOf(W, (r) => r.w) || 1, X = W.filter((r) => r.on), of = (k) => L.filter((r) => r[k]).length; return { n: X.length, st: of('st'), fi: of('fi'), crit: X.filter((r) => r.crit).length, a: sumOf(W, (r) => r.w * r.q0) / w, p: sumOf(W, (r) => r.w * r.q1) / w, lift: of('lift'), blk: of('blk') }; }
export function see(t) { const L = [t.st && n0(t.st) + ' start', t.fi && n0(t.fi) + ' finish', t.crit && n0(t.crit) + ' critical', t.lift && many(t.lift, 'lift-in'), t.blk && many(t.blk, 'hull block')].filter(Boolean); return { v: '+' + F.num((t.p - t.a) * 100, 1) + ' pp', s: t.n || L.length ? [many(t.n, 'activity', 'activities')].concat(L).join(', ') : 'No work on site in these weeks', a: t.a, p: t.p, c: t.n || L.length ? 'nx' : 'cs-0', r: '', b: 'nx', o: t.a - t.p }; }
/** one area: its activities, critical ones first; several areas: the disciplines */
export function split(L) {
  const one = new Set(L.map((r) => r.u)).size === 1, X = L.filter((r) => r.on), b = L.filter((r) => r.blk).sort((p, q) => p.d - q.d), H = L.filter((r) => r.lift).sort((p, q) => p.lift - q.lift).map((r) => ({ n: 'Lift-in ' + code(r.u) + ' ' + ((K.B.U[r.u] || {}).name || ''), v: day(r.lift), s: r.t ? n0(r.t) + ' t' : '' }));
  if (b.length) H.push({ n: 'Hull blocks to erect', v: n0(b.length), s: b.slice(0, 6).map((r) => r.blk + ' ' + day(r.d)).join(', ') + (b.length > 6 ? ' and ' + (b.length - 6) + ' more' : '') });
  if (!one) { const m = new Map(); L.filter((r) => r.w).forEach((r) => { if (!m.has(r.disc)) m.set(r.disc, []); m.get(r.disc).push(r); }); return H.concat([...m].map(([d, Q]) => { const t = total(Q), v = see(t); return { n: disc(d), v: v.v, s: v.s, a: t.a, p: t.p, b: 'nx', k: t.n, w: sumOf(Q, (r) => r.w * (r.q1 - r.q0)) }; }).filter((r) => r.k).sort((p, q) => q.w - p.w)); }
  const M = X.sort((p, q) => (q.crit ? 1 : 0) - (p.crit ? 1 : 0) || (p.fi ? p.ef : 1e9) - (q.fi ? q.ef : 1e9) || (p.es || 0) - (q.es || 0)); return H.concat(M.slice(0, 12).map((r) => ({ n: r.n, v: r.fi ? 'Finish ' + day(r.ef) : r.st ? 'Start ' + day(r.es) : '+' + F.num((r.q1 - r.q0) * 100, 0) + ' pp', a: r.q0, p: r.q1, b: 'nx', r: r.crit ? 'crit' : '', s: r.id + ', ' + disc(r.disc).toLowerCase() + (r.crit ? ', critical' : '') })), M.length > 12 ? [{ n: 'And ' + many(M.length - 12, 'more activity', 'more activities'), v: '' }] : []);
}
/** parts of the open area that are built in these weeks */
export function parts(u) {
  const f = K.F; if (!u || u.length < 4 || !f || f.u !== u) return ''; const B = K.B, Q = f.V.M.Q, R = {}, T = { L: 0, di: 0, weld: 0, t: 0, c: 0, v: 0, d: 0 }, of = (g) => R[g] || (R[g] = [B.built(u, g, B.D0), B.built(u, g, B.D0 + DAYS)]);
  for (const q of Q) { const o = f.O[q.o]; if (!o || o.k === 'eq' || !o.u) continue; const [a, b] = of(groupOf(o)); if (a == null || !(q.at > a && q.at <= b)) continue; if (q.t === 'vlv') { T.v++; continue; } if (!/^(pipe|sec|tube|tray|deck)$/.test(q.t) || o.n === 'Pipe supports') continue; const r = part(q, Q); if (r.k === 'line') { T.L += r.L; T.di += r.di; T.weld += r.weld; } else if (r.k === 'bar') T.t += r.t; else if (r.k === 'deck') T.d += r.m2; else T.c += r.L; }
  const h = norm(), L = [T.L >= 1 && n0(T.L) + ' m of pipe', T.weld && n0(T.weld) + ' welds, ' + n0(T.di) + ' dia-in' + (h ? ' (' + n0(T.di * h) + ' mh at the norm)' : ''), T.t >= 0.1 && F.num(T.t, 1) + ' t of steel', T.d >= 1 && n0(T.d) + ' m² of deck', T.c >= 1 && n0(T.c) + ' m of cable ladder', T.v && many(T.v, 'valve')].filter(Boolean); return L.length ? '<p class="m3-st__m">' + esc(L.join(', ')) + '. <span>Taken off the model on the screen, in the order of assembly.</span></p>' : '';
}
