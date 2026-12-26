/* What can be said to the 3D model (the list DO in talk/match.js): lead through the weekly review, make the report, pull a place forward, show a view, the site or what holds the work, write a decision down.
   A command does what the buttons do, nothing more; the strip then reads the result. While a review runs it waits at its step. */
import { S, K, curve, select, tint } from './page.js';
import { expose, hide, kind, now, part, phase, recover, spot, turnTo } from './expo.js';
import { here } from './brief.js';
import { turn } from './site.js';
import { printing } from './book.js';
import { aside, play, quietly, reviewing, step, stop } from './say.js';
import { noted, review } from './review.js';
import { report } from './paper.js';
import * as rec from './recover.js';
import * as chg from './change.js';
import * as act from './todo.js';

const show = (v) => { if (!S.x) expose(false, v); else turnTo(v); }, read = () => { if (S.x) (reviewing() ? aside(now()[0]) : play(now(), true)); }, say = (t, tone) => window.ADH.toast(t, { tone });
const DO = {
  review, report, next: () => step(1), back: () => step(-1),
  week(c) { show('chg'); chg.back(c.n || 1); read(); },
  agreed() { show('act'); read(); },
  /** the dialog of the detailed report, with the areas that were asked for */
  book(c) { const k = (c.p && c.p.k) || ''; printing(k.length > 3 ? k : '', 'book', k && k.length < 4 ? (u) => u.k.startsWith(k) : c.ph ? (u) => u.h === c.ph : null); },
  /** the model as it stands on site, or the drawing again */
  async site(c) { const p = c.p || {}; if (S.x && !reviewing()) hide(); if (c.off && !reviewing()) stop(); turn(!c.off); if (p.k) quietly(() => select(p.k, p.tag ? K.V.O.find((o) => o.tag === p.tag) : null, 'data', '', p.tag || '')); if (c.off) return; await K.tables; if (K && S.site) reviewing() ? aside(here()) : play([here()], true); },
  /** what is late because of one phase, in the exposure; without a phase the colours of what holds each place */
  async cause(c) {
    const k = c.p && c.p.k; if (!c.ph) { if (S.x && !reviewing()) hide(); tint('cause'); if (k) quietly(() => select(k, null, 'data')); await K.tables; if (K && S.mode === 'cause' && !reviewing()) play([here()], true); return; }
    show('late'); await K.tables; if (!K || !S.x) return; phase(c.ph); kind('area'); const r = k && part(c.ph).area.find((x) => x.k === k); if (r) spot(r); read();
  },
  async clear() { show('rec'); await rec.load(); rec.reset(); read(); },
  /** a tag that waits for its order pulls the delivery, everything else its area; without a place it is about the one that is chosen */
  async recover(c) {
    const p = c.p || {}; let r = p.k ? { k: p.k } : S.x && S.x.at ? S.x.at : S.u ? { k: S.u } : null; if (p.tag) { await K.tables; r = { k: p.k, tag: p.tag, p: K.B.po[(K.B.d.tag[p.tag] || {}).po_no] }; }
    const s = await recover(r, c.days); if (!S.x) return; if (r && !s && (rec.sim() || {}).st === 'ok') { const u = K.B.unit(p.k || r.k); say(!u || !K.B.k(u) ? 'This contract has no work there.' : u.name + ' has no relation to the milestone in the schedule logic.', 'warn'); } read();
  },
  async note(c) {
    if (!reviewing()) show('act'); await act.load(); if (!K || !K.root.isConnected) return; if (!act.mayWrite()) return say('Your role can read the decisions, but not write them.', 'warn');
    const at = c.p && c.p.k ? c.p.k : S.x && S.x.at ? S.x.at.k : S.u, u = at && K.B.unit(at), q = { t: c.t, who: c.who, due: c.due, k: u ? at : '', n: u ? u.name : '' }; if (reviewing()) { if (!c.t) return noted(null); act.add(q); act.redraw(); noted(q); return say('Decision noted.', 'ok'); }
    if (K.root.getAttribute('data-panel') === 'off') { K.root.setAttribute('data-panel', 'on'); curve(); }
    act.write(q); if (c.t) say('Decision noted. Check the wording, the owner and the date.', 'ok');
  },
};
export const command = (c) => (DO[c.do] ? DO[c.do](c) : null);
