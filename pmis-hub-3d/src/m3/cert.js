/* Systems on the model: mechanical completion (MCC), ready for commissioning (RFC) and ready for start-up (RFSU) against the baseline.
   Certificates are kept per system; a system covers the areas of its tags. */
import { K, F } from './page.js';
import { record } from './contents.js';

const TYPE = ['MCC', 'RFC', 'RFSU'], N = (s) => K.B.N(s), n0 = (v) => F.num(v, 0), dy = (d) => (d > 0 ? '+' : d < 0 ? '−' : '') + n0(Math.abs(d)) + ' d';
const step = (d) => 'sv-' + (d <= 0 ? 0 : d <= 14 ? 1 : d <= 30 ? 2 : d <= 60 ? 3 : 4), tone = (d) => (d > 30 ? 'crit' : d > 0 ? 'warn' : 'ok');
/** one row for each area of a system */
export function load(B, c, k) {
  const at = {}; (B.d.tagL || []).forEach((t) => { if (t.system_code) (at[t.system_code] = at[t.system_code] || new Set()).add(record(t.tag_no, k).u); });
  return [].concat(...c.rows.map((r) => { const C = {}; c.certs.filter((q) => q.sys === r.sys && TYPE.includes(q.type)).forEach((q) => { C[q.type] = { s: !!q.signed, d: q.signed ? q.ac : q.fc || q.bl, bl: q.bl, late: q.bl && (q.signed ? q.ac : q.fc) ? N(q.signed ? q.ac : q.fc) - N(q.bl) : 0 }; }); if (!Object.keys(C).length) return []; const z = C.RFSU || C.RFC || C.MCC, nx = TYPE.find((t) => C[t] && !C[t].s); return [...(at[r.sys] || [r.f])].map((u) => ({ u, id: r.sys, n: r.name, one: /^true$/i.test(r.crit) || r.crit === true, C, d: z.late, nx, a: r.pA })); }));
}
const uniq = (L) => [...new Map(L.map((r) => [r.id, r])).values()];
export function total(L) { const Q = uniq(L), S = Q.flatMap((r) => Object.values(r.C)); return { n: Q.length, d: Math.max(...Q.map((r) => r.d)), s: S.filter((c) => c.s).length, all: S.length, late: Q.filter((r) => r.d > 0).length, one: Q.filter((r) => r.one).length }; }
export const see = (t) => ({ v: dy(t.d), s: n0(t.s) + ' of ' + n0(t.all) + ' certificates signed, ' + (t.n > 1 ? n0(t.late) + ' of ' + n0(t.n) + ' systems forecast late' : 'start-up ' + (t.d > 0 ? 'forecast late' : 'on time')), a: t.s / t.all, c: step(t.d), r: tone(t.d), o: -t.d });
/** systems, the ones first gas waits for on top */
export const split = (L) => uniq(L).sort((a, b) => (b.one ? 1 : 0) - (a.one ? 1 : 0) || b.d - a.d).map((r) => ({ n: r.n, v: dy(r.d), r: tone(r.d), top: r.one ? 'First gas needs these' : 'Other systems', s: r.id + ' · ' + TYPE.filter((t) => r.C[t]).map((t) => t + ' ' + (r.C[t].s ? 'signed ' : '') + F.date(r.C[t].d)).join(', ') + (r.a ? ', ' + n0(r.a) + ' punch A open' : '') }));
