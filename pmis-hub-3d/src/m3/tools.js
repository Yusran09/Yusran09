/* The tools at the edge of the scene and the panel of the two that count: quantities (quantity.js) and clashes (conflict.js). */
import { S, K, A, F, $, $$, esc, ic, code, select, paint, labels, info, state, small, curve, flyTo, legend, url } from './page.js';
import * as qty from './quantity.js';
import * as cl from './conflict.js';
import { hide } from './expo.js';
import { rule, on as ruling } from './measure.js';
import { stop } from './say.js';

/** key, icon, name, what it does; 'pop' = opens a small window */
export const KIT = [['rule', 'm3-rule', 'Measure', 'Distance, chain, area and clearance'], ['in', 'm3-walk', 'Walk', 'Stand on a deck and walk'], ['sec', 'm3-sec', 'Section', 'Cut through the model', 'm3-sec'], ['cut', 'm3-cut', 'Open hull', 'Take the near side of the hull away'], ['take', 'm3-take', 'Quantity', 'Quantities of the model and of what is clicked'], ['clash', 'm3-clash', 'Clashes', 'Parts that run into each other, and the work they touch'], ['anim', 'm3-film', 'Animate', 'Construction sequence, lifts, a turn around the vessel', 'm3-anim']];
export const kit = (tip) => '<div class="m3-kit" role="group" aria-label="Tools">' + KIT.map(([k, i, n, t, pop]) => { const b = '<button type="button" data-x="' + k + '" aria-label="' + n + '"' + (tip ? ' title="' + t + '"' : '') + '>' + ic(i) + '<span>' + n + '</span></button>'; return pop ? '<div class="ui-dd">' + b + '<div class="ui-pop m3-pop ' + pop + '" hidden role="dialog" aria-label="' + n + '"></div></div>' : b; }).join('') + '</div>';
const NAME = { take: 'Quantities', clash: 'Clashes' };

/** opens the panel of a tool, or closes it */
export function open(w) {
  if (S.w === w) return close(); stop(); if (S.x) hide({}); if (ruling()) rule(false); S.w = w; S.c = null; const r = K.root; if (r.getAttribute('data-panel') === 'off') { r.setAttribute('data-panel', 'on'); curve(); } if (S.site && w === 'clash') S.o = null; after();
}
export function close() { if (!S.w) return; S.w = ''; S.c = null; cl.show(); after(); }
const after = () => { if (S.mode !== 'model' && S.w === 'clash') { S.mode = 'model'; S.pick = ''; legend(); } paint(); labels(); info(); state(); url(); };
export function panel(p) {
  const w = S.w, u = S.u && K.B.unit(S.u), old = p.dataset.u === w ? ($('.m3-list', p) || {}).scrollTop || 0 : 0, all = !(w === 'clash' && K.nv && !S.u); p.dataset.u = w; p.dataset.k = '';
  p.innerHTML = '<div class="m3-hd"><div class="m3-nav"><h2>' + NAME[w] + '</h2>' + (w === 'clash' ? '<button type="button" class="ui-btn ui-btn--sm" data-cx="xls">' + ic('download', 'sm') + 'Excel</button>' : '') + '<button type="button" class="ui-iconbtn" data-tw="off" aria-label="Close" data-tip="Close">' + ic('x') + '</button></div>' + (w === 'clash' ? '<div class="m3-sum">' + cl.sum() + '</div>' : '') + (all ? '<p class="m3-code">' + (u ? esc(S.u + ', ' + u.name) + ' <button type="button" class="m3-link" data-tw="all">All areas</button>' : 'All areas of the vessel. A click on an area shows that one only.') + '</p>' : '') + '</div><div class="m3-list" role="region" aria-label="' + NAME[w] + '"></div>';
  const b = $('.m3-list', p); b.innerHTML = w === 'clash' ? cl.panel() : qty.panel(S.u); b.scrollTop = old;
}
/** goes to an area without leaving the tool */
function to(k) { S.u = k; S.o = null; S.tag = S.bk = ''; if (S.c) S.c.at = null; cl.show(); after(); if (k) flyTo(k); }
export function onTool(d) {
  if (d.tw === 'off') close(); else if (d.tw === 'all') to(''); else if (d.u && S.w) to(d.u); else return S.w === 'clash' ? cl.onClash(d) : qty.onQuantity(d); return true;
}
/** a click into the scene while the clashes are open: on a mark, or on an area */
export function struck(o, l, p) { const id = p && cl.under(p); if (id) return cl.choose(id, true); if (S.c && S.c.at) { S.c.at = null; cl.show(); after(); return; } const u = l ? l.u : o && o.u; if (u && u !== S.u && K.can.has(u)) to(u); }
export const counts = () => { const n = qty.counted(), t = cl.total(); return { take: n || '', clash: t == null ? '' : t }; };
