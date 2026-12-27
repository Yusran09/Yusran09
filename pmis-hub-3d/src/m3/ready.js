/* Before a lift-in: what will be built, delivered and weighed on the day of the lift, by the current schedule.
   What is not built by then goes on board as carry-over and is finished there, at the cost of offshore or quayside hook-up hours. */
import { S, K, F, esc, pc, kv } from './page.js';
import { item } from './site.js';
import { rowsOf } from './stats.js';
import { playable } from './motion.js';

/** figures of the lift that is still to come; null = there is none */
export function readiness(u) {
  const B = K.B, l = B.lift[u], U = B.U[u]; if (!l || l.act || !U || !(l.plan || l.bl)) return null; const D = B.N(l.plan || l.bl), yard = U.a.filter((a) => a.ph === 'C'), hours = (a) => +(B.d.act[a.id] || {}).budget_mh || 0, P = rowsOf('pun', u);
  const eq = K.V.O.filter((o) => o.u === u && o.k === 'eq' && o.tag && !o.yd && B.d.tag[o.tag]).map((o) => ({ tag: o.tag, n: o.n, s: item(o.tag, D, false) }));
  return { l, D, d: D - B.D0, built: yard.length ? B.part(yard, D, false) : null, over: yard.reduce((s, a) => s + hours(a) * (1 - (B.part([a], D, false) || 0)), 0), eq, no: eq.filter((q) => q.s.s === 'no'), open: eq.filter((q) => q.s.s === 'lay' || q.s.s === 'in'), A: P && P.filter((p) => p.cat === 'A').length };
}
export function readyBlock(u) {
  const r = readiness(u); if (!r) return playable(u) ? '<p class="m3-lg"><button type="button" class="m3-link" data-an="lift" data-v="' + esc(u) + '">Play the lift</button></p>' : ''; const B = K.B, n = r.eq.length, late = r.no.map((q) => q.tag.replace(u + '-', '')).slice(0, 4).join(', ') + (r.no.length > 4 ? ' and ' + (r.no.length - 4) + ' more' : '');
  const L = [r.built != null && ['Yard work done by then', pc(r.built), r.built >= 0.95 ? 'ok' : r.built >= 0.85 ? 'warn' : 'crit'], r.over > 0 && ['Goes on board as carry-over', F.num(r.over, 0) + ' mh', r.built >= 0.95 ? 'ok' : r.built >= 0.85 ? 'warn' : 'crit'], n && ['Items not delivered by then', r.no.length ? r.no.length + ' of ' + n : 'None', r.no.length ? 'crit' : 'ok'], n && r.open.length && ['Items not fully installed', r.open.length + ' of ' + n, 'warn'], r.A != null && ['Open punch items A', F.int(r.A), r.A ? 'crit' : 'ok']].filter(Boolean);
  return '<p class="m3-grp__t m3-grp__t--go">Ready for the lift-in on ' + F.date(B.iso(r.D)) + (r.d > 0 ? ', in ' + F.int(r.d) + ' d' : '') + '?' + (playable(u) ? '<button type="button" class="m3-link" data-an="lift" data-v="' + esc(u) + '">Play the lift</button>' : '') + '</p>' + kv(L) + (late ? '<p class="m3-st__n">Not delivered by then: ' + esc(late) + '.</p>' : '');
}
