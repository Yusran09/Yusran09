/* One area, counted and tested: its quantities (takeoff.js) and its clashes (clash.js), with a name for each side of a clash.
   The code has no connection to the page; dense.js runs it in a thread for all areas, conflict.js without threads one area after the other. */
import { vessel } from './fpso.js';
import { clash } from './clash.js';
import { survey, partsOf, bore, inch, bar } from './takeoff.js';

/** the note of a part as words: name of its object, tag, size, number among the parts of the object, place in the order of assembly */
function side(O, Q, [i, j]) {
  const o = O[i], q = Q[j], P = q ? partsOf(Q, i).filter((x) => x.t === q.t) : []; return { n: o.n, tag: o.tag || '', s: !q ? '' : q.t === 'pipe' ? inch(bore(q.r)[0]) : q.t === 'sec' || q.t === 'tube' ? bar(q).s : q.t === 'tray' ? Math.round(q.w * 1000) + ' mm' : '', i: P.indexOf(q) + 1, of: P.length, di: q && q.t === 'pipe' ? bore(q.r)[0] : 0, w: q ? q.at : 0 };
}
/** sp = tables of the vessel (bind.js) with the items as a function, u = area. Drawn as on the page, on a phone too, so that numbers of objects and notes are the same everywhere */
export function count(sp, u) {
  const V = vessel(Object.assign({}, sp, { only: u, q: 1, note: 1 })), d = V.M.done(), { O } = V, { Q } = V.M;
  return { u, t: survey(O, Q), c: clash(O, Q, d).sort((a, b) => a.d - b.d).map((r, i) => Object.assign(r, { u, no: i + 1, A: side(O, Q, r.a), B: side(O, Q, r.b) })) };
}
