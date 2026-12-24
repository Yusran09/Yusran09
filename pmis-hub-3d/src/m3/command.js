/* What can be said to the 3D model (the list DO in talk/match.js): lead through the weekly review, make the report, pull a place forward, show a view, write a decision down.
   A command does what the buttons do, nothing more; the strip then reads the result. While a review runs it waits at its step. */
import { S, K, curve } from './page.js';
import { expose, now, recover, turnTo } from './expo.js';
import { aside, play, reviewing, step } from './say.js';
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
