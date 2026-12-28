/* 3D model page: click an object -> its record; choose a record -> the camera flies to it.
   The whole vessel is drawn light; the area in focus is replaced by its detailed drawing (load), down to single valves and instruments.
   One panel (list -> area -> item), one colour bar, one timeline. Contents and item records: contents.js, walking: inside.js, figures: stats.js.
   The scene stays alive between visits. */
import { engine } from './engine.js';
import { vessel, DIM, MT } from './fpso.js';
import { field, BED } from './field.js';
import { theme, lin, tinted } from './theme.js';
import { bind, GRP } from './bind.js';
import { menu as films, run as film } from './motion.js';
import { clamp, dot } from './math.js';
import { contents, onContents, partKey, record } from './contents.js';
import { enter, leave, walked, tour, arrive, plan, spotIn, again } from './inside.js';
import { STAT, SHARE, statTone, statList, statArea, onStat, statHead } from './stats.js';
import { brief, here } from './brief.js';
import { HOLD, LIM, cause, chip, grid, held, onPhase, phases, why, word } from './cause.js';
import { command } from './command.js';
import { DAYS, growing } from './ahead.js';
import { readyBlock } from './ready.js';
import { printing } from './book.js';
import { KEY, SHOW, bySec, expo, expose, frame, heads, hide, hint, hit, look, onExpo, onInput, recover, shown as view1, spot as into, tagOf, tally, turnTo, weight } from './expo.js';
import { yard, QUAY } from './yard.js';
import { findings, crown, harbour, sea, hintOf, keyOf, onSite, share, siteFoot, siteTab, spotted, stamp, stand, tagOf as siteTag, turn as model, way } from './site.js';
import { kit, open as tool, panel as toolPanel, onTool, struck, counts } from './tools.js';
import { rule, on as ruling, undo, probe, tap, dbl, onRule, over } from './measure.js';
import { mark as spotOn, sharpen, show as showPart, onQuantity } from './quantity.js';
import { pale, show as showClash, clashTag, under, tip as clashTip } from './conflict.js';
import { play as read, menu, key, stop, picked, taken, quietly, speaking, ready, here1, reviewing } from './say.js';

export const A = ADH, F = A.fmt, esc = A.util.esc, C = HUB.calc, R = C.rag;
export const ic = (n, c) => A.icon(n, c ? { cls: c } : undefined), $ = (s, e) => e.querySelector(s), $$ = (s, e) => Array.from(e.querySelectorAll(s));
export const pc = (v, d) => (v == null || !isFinite(v) ? '–' : F.num(v * 100, d == null ? 1 : d) + '%'), pp = (v) => (v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + F.num(Math.abs(v), 1) + ' pp'), dy = (v) => (v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + F.num(Math.abs(v), 0) + ' d');
Object.assign(A.icons.paths, { 'm3-rule': 'M3 16.5L16.5 3 21 7.5 7.5 21zM7 12.5l2 2M10 9.5l1.4 1.4M13 6.5l2 2', 'm3-take': 'M17.5 7V4.5H6.5l6 7.5-6 7.5h11V17', 'm3-clash': 'M4 4h10.5v10.5H4zM9.5 9.5H20V20H9.5z', 'm3-film': 'M4 5.5h16v13H4zM10 9l5 3-5 3z', 'm3-pause': 'M8.5 5.5v13M15.5 5.5v13', 'm3-tools': 'M14.6 6.4a4 4 0 0 0-5 5.1L4 17l3 3 5.5-5.6a4 4 0 0 0 5.1-5l-2.7 2.6-2.4-.5-.5-2.4z', 'm3-walk': 'M14.2 4.4a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0zM12.3 8.2l-2 5.3 3.2 2.6V21M12.3 8.2l2.4 3 3.3.8M12.3 8.2L8.6 9.6 7.4 13M10.3 13.5l-.9 3.4L6.6 21', 'm3-early': 'M20 12H5M10.5 6L4.5 12l6 6M20 5v14', 'm3-spot': 'M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M18.5 12a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM12 11.9v.2', 'm3-focus': 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM20 20l-4.6-4.6M11 8.5v5M8.5 11h5', 'm3-tag': 'M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5zM8 8h.01', 'm3-play': 'M8 5l11 7-11 7z', 'm3-stop': 'M8.5 5v14M15.5 5v14', 'm3-prev': 'M18 5.5L9 12l9 6.5zM6 5.5v13', 'm3-next': 'M6 5.5l9 6.5-9 6.5zM18 5.5v13', 'm3-cut': 'M12 3v18M12 3L4 7.5v9L12 21M14.6 4.5l1.7.9M18.6 6.7l1.4.8v1.6M20 12v1.8M20 16.5l-1.4.8M16.3 18.6l-1.7.9', 'm3-cam': 'M4 8h3.2L9 5h6l1.8 3H20v11H4zM15.2 13a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0z', 'm3-panel': 'M4 5h16v14H4zM15 5v14', 'm3-sec': 'M12 2.5v19M9 6H4v12h5M15 6h5v12h-5', 'm3-in': 'M13 4h6v16h-6M4 12h10M10.5 8.5L14 12l-3.5 3.5', 'm3-hide': 'M4 4l16 16M10.4 5.6a9 9 0 0 1 1.6-.1c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.7 3.4M6.6 7.4A16 16 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.4 4.1-1M9.9 9.9a3 3 0 0 0 4.2 4.2', 'm3-flip': 'M8 4L4 8l4 4M4 8h16M16 12l4 4-4 4M20 16H4' });
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, small = () => !(K && K.std) && innerWidth < 760;
const PH = { E: 'Engineering', P: 'Procurement', C: 'Construction', D: 'Drilling', I: 'Installation', H: 'Hook-up', K: 'Commissioning' };
/** colour modes: key, label, title of the colour key, classes */
const RAG3 = (a, b, c) => [['sv-0', a], ['sv-1', b], ['sv-3', c]];
const LATE = (...a) => a.map((s, i) => ['sv-' + i, s]), step = (v, L) => { const i = L.findIndex((x) => v <= x); return 'sv-' + (i < 0 ? 4 : i); };
/** colour of a surface for a status word; the text tones (ok, warn, crit) are too dark to tell three surfaces apart */
export const FILL = { ok: 'sv-0', warn: 'sv-1', crit: 'sv-3', neutral: 'neutral' };
const MODE = {
  model: ['Model', 'Design model', [['hull', 'Hull', 'anti'], ['str', 'Structure', 'steel'], ['eq', 'Equipment', 'mach'], ['pip', 'Piping', 'gas'], ['ei', 'Electrical & instruments', 'dark'], ['saf', 'Fire and safety', 'red'], ['acc', 'Quarters, cranes', 'white']]],
  built: ['Construction', 'Construction work', [['done', 'Built'], ['late', 'Behind plan, not built'], ['todo', 'To come']]],
  prog: ['Progress', 'Progress by area and discipline', SHARE],
  spi: ['SPI', 'SPI by area and discipline', RAG3('≥ 0.95', '0.90–0.95', '< 0.90')],
  delay: ['Delay', 'Days behind the baseline, by area', LATE(...LIM)],
  cause: ['Cause', 'Held by', HOLD],
  float: ['Float', 'Lowest float of open work, by area and discipline', LATE('> 10 d', '0–10 d', '−1 to −30 d', '−31 to −90 d', '< −90 d')],
  weight: ['Weight', 'Predicted weight against the limit, by module', RAG3('≤ 95%', '95–97%', '> 97%').concat([['cs-0', 'No weight report']])],
  disc: ['Discipline', 'Type of work', [['chart-pv', 'Hull & structure'], ['cat-2', 'Piping'], ['cat-3', 'Equipment'], ['cat-8', 'Electrical & instruments'], ['cat-4', 'Subsea & marine']]],
};
const LOOK = ['Full render', 'Shaded with edges', 'Hidden line'];
const VIEW = { iso: ['Overall', -1.08, 0.33], side: ['Profile', -Math.PI / 2, 0.03], top: ['Deck plan', -Math.PI / 2, 1.5], bow: ['Bow and turret', -0.5, 0.38], aft: ['Living quarters', -2.2, 0.36], field: ['Subsea field', -1.05, 0.3], shore: ['Onshore', -1.15, 0.42] }, YARD = { iso: ['', -1.27, 0.5], side: ['', -Math.PI / 2, 0.36] };          // YARD: the same views when the yard lies behind the vessel
const LAY = { hull: ['Hull', /^(blk)$/], str: ['Structure', /^str$/], eq: ['Equipment', /^eq$/], pip: ['Piping', /^pip$/], ei: ['Electrical & instruments', /^ei$/], saf: ['Fire and safety', /^saf$/], acc: ['Living quarters, cranes, deck', /^(lq|out|crn)$/], sub: ['Mooring, risers, subsea', /^(moor|rsr|flow|umb|sps|well|pipe)$/], gear: ['Scaffolding, trailers, people', /^gear$/] };
export const SUBK = LAY.sub[1]; const layer = (o) => (o.yd && /[sptwrh]/.test(o.yd) ? 'gear' : Object.keys(LAY).find((k) => LAY[k][1].test(o.k))), SHK = /^F[89]0/, WHERE = { vessel: 'FPSO', field: 'Subsea field', shore: 'Onshore' };
export const PS = { 'Not awarded': 'Not awarded', PO_AWARD: 'Awarded', VDR_APPROVED: 'Vendor data approved', MAT_RECEIVED: 'Material received', FABRICATION: 'Fabrication', FAT: 'Factory test', SHIPPED: 'Shipped', DELIVERED: 'Delivered' };
/** what the page shows. u = area, o = drawn object, tag = item of the register, bk = hull block; lvl = level that is cut free, sec = section, off = hidden groups and objects, one = only the chosen object, free = what stands in front of the chosen object is cut away, open = open groups, st = open statistic, x = the exposure (expo.js); site = the model shows the site condition (site.js): sr = open row of the status, fd = open kind of finding, fs = level of the findings in the list; w = panel of a tool (take, clash; tools.js), c = its filter; hit = place of the last click, pn = the part of the chosen object that is meant, tk = its quantity */
export const S = { mode: 'model', lay: new Set(Object.keys(LAY)), cut: false, lift: false, lab: true, place: 'vessel', T: null, plan: false, u: '', o: null, iso: false, tab: 'prog', q: '', f: 'all', view: 'iso', bk: '', pick: '', sort: '', tag: '', lvl: -1, sec: null, off: new Set(), one: false, free: false, open: new Set(['eq']), side: 'areas', st: '', x: null, site: false, sr: '', fs: 0, fd: '', w: '', c: null, hit: null, pn: null, tk: null, me: true };
export let K = null;

/* ---------------- numbers behind one object ---------------- */
export const groupOf = (o) => ({ str: 0, blk: 0, civ: 0, eq: 1, crn: 1, saf: 1, pip: 2, ei: 3 })[o.k];
export const workOf = (o) => { const u = K.B.unit(o.u), g = groupOf(o); return u ? (g != null && u.g[g].b ? u.g[g] : u) : null; };
/** 1 = the block is erected on day T */
export const stands = (b, T, plan) => { const B = K.B, d = plan ? b.blEr : b.erected ? (b.fcEr && B.N(b.fcEr) <= B.D0 ? b.fcEr : b.blEr) : T <= B.D0 ? '' : b.fcEr; return T === B.D0 && !plan ? (b.erected ? 1 : 0) : d && B.N(d) <= T ? 1 : 0; };
/** drawn share of an object on day T */
export function fill(o, T, plan) {
  const B = K.B; if (!o.u) return 1;
  if (o.block && B.block[o.block]) return stands(B.block[o.block], T, plan); const house = o.k === 'lq' || (o.k === 'str' && o.u === K.un.lq), zb = house && B.zone[o.u]; if (zb) return zb.reduce((s, b) => s + stands(b, T, plan), 0) / zb.length;
  const t = o.tag && B.inst[o.tag]; if (t && T === B.D0 && !plan) return t.pct; if (t && (t.fcF || t.blF)) return T === B.D0 && t.plan != null ? t.plan : sea(t, T, plan);
  const own = o.tag && B.tag[o.tag] && B.tag[o.tag].filter((a) => /^[CIH]$/.test(a.ph)); if (own && own.length) return B.part(own, T, plan);
  const g = house ? undefined : groupOf(o), key = [o.u, g, T, plan].join(), m = K.memo; let p = m && m.get(key); if (p === undefined) { p = B.built(o.u, g, T, plan); if (m) m.set(key, p); } if (p == null) return B.U[o.u] && B.U[o.u].n ? 0 : 1;
  return o.sn ? clamp((p - o.sq) / o.sn, 0, 1) : p;
}
const RAMP = ['m3-s1', 'm3-s2', 'm3-s3', 'm3-s4', 'm3-s5'];
/** colour class of a progress record or a weight in the current mode */
function cls(x, w) {
  const m = S.mode; if (m === 'weight') return w && w.ratio != null ? FILL[R.wgt(w.ratio)] : 'cs-0'; if (!x) return 'neutral';
  if (m === 'prog') return RAMP[clamp(Math.floor(x.act * 5), 0, 4)]; if (m === 'spi') return FILL[R.idx(x.spi)] || 'neutral'; if (m === 'delay') return x.delay == null ? 'neutral' : step(x.delay, [0, 14, 30, 60]); return x.tf == null ? 'sv-0' : step(-x.tf, [-10.01, 0, 30, 90]);
}
/** figure that goes with the colours: heading, then text, order (worst first) and status of a record. Other modes: gap to the plan */
const days = (v, a, b) => [v == null ? '–' : dy(v).replace(' d', ''), 0, v == null ? '' : v * a > 30 ? 'crit' : v * a > 0 ? 'warn' : 'ok'], FIG = {
  spi: ['SPI', (x) => [x.spi == null ? '–' : F.num(x.spi, 2), x.spi ?? 9, R.idx(x.spi)]], delay: ['Delay, d', (x) => Object.assign(days(x.delay, 1), { 1: -(x.delay || 0) })], float: ['Float, d', (x) => Object.assign(days(x.tf, -1), { 1: x.tf ?? 999 })],
  cause: ['Held by', (x, w, k) => { const q = why(k); return q.h ? [chip(q.h.k, q.h.n), -(q.d || 0), ''] : ['–', 9, '']; }], weight: ['Of limit', (x, w) => (w && w.ratio != null ? [pc(w.ratio, 0), -w.ratio, R.wgt(w.ratio)] : ['–', 9, ''])], gap: ['vs plan, pp', (x) => [gap(x), x.vr, R.prog(x.act, x.plan)]],
}, head = () => FIG[S.mode] || (STAT[S.mode] ? statHead(S.mode) : FIG.gap), fig = (m, g) => { const x = K.B.k(m); return x ? (g || head())[1](x, K.B.wgt[m.k], m.k) : ['', 99, '']; };
/** the contract that is chosen has work in this area; what others build stays grey */
const ours = (u) => K.B.scope === 'ALL' || !!K.B.k(K.B.unit(u));
function tone(o) {                                       // token of the colour in the current mode, '' = natural material
  const B = K.B, m = S.mode; if (S.x) return ((o.u && look(o)) || {}).c || ''; const f = S.fd && spotted(o); if (f != null && S.fd) return o.u ? f || 'cs-0' : ''; if (m === 'model' || !o.u) return ''; if (m === 'built' || m === 'next') return ours(o.u) ? 'bt' : 'cs-0'; if (m === 'cause') return cause(o); if (STAT[m]) return statTone(m, o);
  if (m === 'disc') return SUBK.test(o.k) ? 'cat-4' : { pip: 'cat-2', eq: 'cat-3', crn: 'cat-3', ei: 'cat-8', saf: 'cat-3' }[o.k] || 'chart-pv';
  return cls(m === 'weight' ? null : B.k(m === 'delay' ? B.unit(o.u) : workOf(o)), B.wgt[o.u]);
}

/* ---------------- scene state ---------------- */
const skin = () => (K.std ? $('.m3-lb', K.root) : K.root);
/** colours of the page for the scene; while another page is open they stay, and are read again when this one comes back */
function colours() { if (!K.root.isConnected) return; const o = {}; for (const t of RAMP.concat(['accent', 'cl-a', 'cl-b', 'ok', 'warn', 'crit', 'neutral', 'chart-pv', 'cat-2', 'cat-3', 'cat-4', 'cat-8', 'dv-0', 'dv-p2', 'dv-p3', 'dv-p4', 'bt', 'sv-0', 'sv-1', 'sv-2', 'sv-3', 'sv-4', 'cs-e', 'cs-p', 'cs-c', 'cs-i', 'cs-k', 'cs-0', 'nx', 'nx-h'])) { const d = document.createElement('i'); d.style.cssText = 'transition:none!important;color:var(--' + t + ')'; skin().appendChild(d); const m = getComputedStyle(d).color.match(/[\d.]+/g).map(Number); d.remove(); if (t === 'nx') K.nx = [null, m.slice(0, 3).map((v) => v / 255)]; else if (t === 'nx-h') K.nx[0] = m.slice(0, 3).map((v) => v / 255); o[t] = tinted(lin('#' + m.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')), K.E.th); } K.col = o; }
function dark() { if (K && K.std) return false; const t = document.documentElement.getAttribute('data-theme'); return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; }
/** state of one object for the picture: built share, colour, visibility */
/** the sentence that is read is about a discipline or about some items: 1 = this object belongs to it, -1 = it does not, 0 = no matter */
const said = (o) => (!S.cue || !o.u || (S.u && !inUnit(o.u, S.u)) ? 0 : (S.cue.t ? S.cue.t.has(o.tag) : groupOf(o) === S.cue.g) ? 1 : -1);
function coat(o, T) {
  const { E, B } = K, w = S.site ? stand(o) : o.yd ? NONE : S.real ? grown(o, T) : null; o.gone = !w ? 0 : w.a < 0.01 ? 1 : w.lay || o.yd === 'c' ? 2 : 0; if (o.gone === 1) return E.set(o.id, { alpha: 0, fill: 0, ghost: 0, plan: 0 });          // gone: 1 = not there, 2 = apart from its area
  const model = S.mode === 'model' && !S.fd, nx = growing(), heat = (S.mode !== 'built' && !nx) || !!S.fd, far = SHK.test(o.u) || (o.k === 'pipe' && o.kp === K.lastKp), lay = layer(o); let a = w ? w.a : 1;
  if (lay && !S.lay.has(lay)) a = 0; if ((far || o.k === 'bed') && S.place === 'vessel') a = 0; if (S.place === 'vessel' && SUBK.test(o.k) && !(S.u && inUnit(o.u, S.u))) a = Math.min(a, 0.3); if (S.cut && o.cut) a = 0; if (S.iso && S.u && o.u && !inUnit(o.u, S.u)) a = Math.min(a, 0.07); if (S.iso && S.u && !o.u) a = Math.min(a, o.k === 'bed' ? 1 : 0.2);
  if (S.u && o.u === S.u) { if (S.off.size && (S.off.has(partKey(o)) || S.off.has(o.tag || o.n))) a = 0; if (S.one && S.o && o !== S.o) a = Math.min(a, 0.08); }
  if (said(o) < 0) a = Math.min(a, 0.2); if (S.w) a = Math.min(a, pale(o)); if (S.x && o.u) a = Math.min(a, weight(o, look(o)));
  const t = (S.w && o.dy) || tone(o), c = t && K.col[t], n = K.yd && S.u && model && o.u && !inUnit(o.u, S.u) && K.col['cs-0'], not = t === 'cs-0' && !heat, f = w ? w.f : model || not ? 1 : fill(o, T, S.plan), p = not ? 0 : nx && o.u ? fill(o, T + DAYS, S.plan) : heat || S.plan || !o.u ? 0 : fill(o, T, true); if (S.pick && o.u && (model ? lay !== S.pick : heat || S.pick === 'cs-0' || t === 'cs-0' ? t !== S.pick : /^(late|nx)$/.test(S.pick) ? p < f + 0.005 : S.pick === 'todo' && f > 0.996)) a = Math.min(a, 0.12); const up = !w && S.lift && K.mod[o.u] && B.lifted(o.u, T, S.plan) === false ? 30 + 7 * ((K.mod[o.u].bay || 0) % 2) : 0;
  E.set(o.id, { fill: heat && S.T == null && !w ? 1 : f, plan: p, alpha: a, tint: c ? [c[0], c[1], c[2], 1] : n ? [n[0], n[1], n[2], 0.55] : [0, 0, 0, 0], pale: heat ? 1 : 0, off: w ? w.off : [0, 0, up], ghost: w ? w.g || (!heat && /^(late|nx|todo)$/.test(S.pick) ? 0.68 : 0) : S.pick === 'done' ? 0 : 0.68 });
}
/** the model as it is assembled by the schedule, in its real materials: pipes, steel and cables grow, an item is there as a whole */
const grown = (o, T) => { if (!o.u) return { a: 1, f: 1, off: [0, 0, 0] }; const f = fill(o, T, S.plan), eq = o.k === 'eq' || o.it; return (eq ? f < 0.5 : f <= 0) ? NONE : { a: 1, f: eq ? 1 : f, off: [0, 0, 0] }; };
const NONE = { a: 0 }, LIT = [-190, -90, -20, 232, 170, 148];
/** light follows what stands there: the yard beside the vessel, and an area in full detail where it stands now */
function aim() {
  const e = K.E, d = K.F && K.F.d, yd = S.site && !K.in && S.place === 'vessel' && harbour(), at = d && stead(K.F); if (yd === !!K.yd && (!d || String(at) === String(d.at || null))) return;
  K.yd = yd; if (d) d.at = at; e.light(yd ? LIT : null);
}
const stead = (f) => { const w = S.site && way(f.u); return w ? f.d.span.map((v, i) => v + w[i % 3]) : null; };
/** colour of the hatched parts to come: behind plan, or the work of the next four weeks */
function hatch() { const t = K.E.th, d = t.own || (t.own = [t.late, t.late2]); [t.late, t.late2] = growing() ? K.nx : d; }
export function paint(now, L) { hatch(); if (!L) aim(); const T = S.T == null ? K.B.D0 : S.T; K.memo = new Map(); for (const o of L || K.V.O) coat(o, T); if (!L && K.F) for (const o of K.F.O) coat(o, T); K.memo = null; if (!L) K.E.commit(now); }
export const inUnit = (u, k) => u === k || (k.length === 3 && u.slice(0, 3) === k);
/** highlight: the area as long as it is far away or drawn light, close up only the chosen object, or what is spoken of */
export function mark() { if (K.std || K.act) { for (const o of K.V.O.concat(K.F ? K.F.O : [])) K.E.set(o.id, { hl: 0 }); return K.E.commit(); } const { E, V, F } = K, ids = S.x && S.x.at && S.x.at.ids, light = (K.far = !beside()) || !(F && F.u === S.u), cue = S.cue && (S.u || S.cue.t); for (const L of [V.O, F ? F.O : []]) for (const o of L) E.set(o.id, { hl: o === S.o || (ids && ids.has(o.block)) ? S.x ? 3 : K.pq && o === S.o ? 0 : 2 : (cue ? said(o) > 0 : light && S.u && !S.x && inUnit(o.u, S.u)) ? 1 : 0 }); E.commit(); }
export function boxOf(k, one) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], add = (all) => { for (const o of one ? [one] : K.V.O) if (one || (inUnit(o.u, k) && !(o.k === 'crn' && k.length > 3) && !(all ? o.yd : o.gone))) { const q = (one && o.core) || o.box; if (!q || q[0] > q[3]) continue; const p = moved(o, q); for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p[i]); b[i + 3] = Math.max(b[i + 3], p[i + 3]); } } }; add(); if (b[0] > b[3]) add(true); if (!one && /^F10/.test(k)) b[0] = Math.max(b[0], DIM.A0 - 6); return b[0] > b[3] ? null : b; }
/** free margins of the scene for the name tags; on a phone also for the sheet with the details */
/** on a phone a tool that works in the scene needs its whole height: the sheet goes down */
export function clear() { const r = K.root; if (!small() || r.getAttribute('data-panel') === 'off') return; r.setAttribute('data-panel', 'off'); K.E.go(Object.assign({}, K.E.cam, { pad: pads() }), 0); state(); }
export function pads() { if (K.std && K.pd) return K.pd; const h = K.cv.clientHeight, p = K.root.getAttribute('data-panel') !== 'off', y = strip(), q = K.yd && !S.u ? 1 : 0; return small() ? [0, q ? 92 : 30, 54, p ? Math.max(0, K.root.clientHeight * 0.56 - $('.m3-tl', K.root).offsetHeight) : Math.max(60, y + 12)] : [14, q ? Math.min(112, h * 0.17) : Math.min(64, h * 0.1), 14, Math.min(84, h * 0.12) + y]; }
/** too little height for seven tools with their names: only the icons stay, then two beside each other */
export function low() { const h = $('.m3-scene', K.root).clientHeight - strip() - 114, r = K.root; if (small() || h >= 262) r.removeAttribute('data-low'); else r.setAttribute('data-low', h >= 198 ? 1 : 2); }
const strip = () => { const e = !K.std && $('.m3-say', K.root); return e ? e.offsetHeight : 0; };
function place(p) {
  if (S.place !== p) { S.place = p; paint(); }
}
/** box of an object where it stands or hangs now; outline of the vessel: one box per object, with what waits beside it */
export const moved = (o, b = o.box) => { const s = K.E.get(o.id); return b.map((v, i) => v + s[8 + (i % 3)]); }; const ship = () => K.V.O.filter((o) => o.u && o.gone !== 1 && !(S.site && o.k === 'out') && !SUBK.test(o.k) && spot(o.u) === 'vessel' && (o.box || [1, 0, 0, 0])[0] < 1e8).map((o) => moved(o));
export function fly(b, o, ms) { if (!b) return; if (K.in) leave(true); const e = K.E, keep = e.pad; e.pad = pads(); e.mine = false; const c = e.fitTo(b, o); c.pad = e.pad; e.pad = keep; e.go(c, calm() ? 0 : ms == null ? e.span(c) : ms); }
export function view(k, ms) {
  S.view = k; if (k === 'field' || k === 'shore') place(k); else place('vessel'); const v = (K.yd && YARD[k]) || VIEW[k], b = k === 'field' ? [-235, -290, BED, 380, 290, 30] : k === 'shore' ? boxOf('F80') && merge(boxOf('F80'), boxOf('F90')) || [-380, 380, 0, -100, 560, 50] : k === 'bow' ? [88, -31, DIM.KZ, 186, 31, 90] : k === 'aft' ? [-182, -31, DIM.KZ, -96, 31, 58] : k === 'top' ? (K.yd ? [QUAY.x0 - 52, -31, 0, QUAY.x1, QUAY.y1, 30] : [-180, -31, 0, 186, 31, 30]) : ship();
  fly(b, { yaw: v[1], pitch: v[2], margin: 1.05 }, ms); state();
}
/** first view of a contract scope: where most of its budget is */
export const front = () => { const f = Object.values(K.B.F).sort((a, b) => b.b - a.b)[0]; return !f || /^F[0123]/.test(f.k) ? 'iso' : /^F[89]/.test(f.k) ? 'shore' : 'field'; };
const merge = (a, b) => (!a ? b : !b ? a : [0, 1, 2].map((i) => Math.min(a[i], b[i])).concat([3, 4, 5].map((i) => Math.max(a[i], b[i]))));
/** does a deck crane stand in front of a box, seen from a direction */
const crane = (b, w) => K.V.O.some((o) => { if (!o.at) return false; const c = Math.cos(w), s = Math.sin(w), x = o.at[0] - (b[0] + b[3]) / 2, y = o.at[1] - (b[1] + b[4]) / 2; return x * c + y * s > 0 && Math.abs(x * s - y * c) < (Math.abs(s) * (b[3] - b[0]) + Math.abs(c) * (b[4] - b[1])) * 0.42 + 2; });
/** camera direction that shows an area from outside the vessel */
export function flyTo(k, one, ms) {
  if (K.in && one && one.u === K.in.u) return tour(one);
  let b = boxOf(k, one); if (!b) b = boxOf(k); if (!b) return; const f = k.slice(0, 3), sub = (b[5] < 0 && !/^F[12]0/.test(k) && k !== K.un.trt) || k === 'F30' || /^F[4567]0/.test(k) || (one && SUBK.test(one.k)) || (/^F30/.test(k) && K.un.moor === k && K.un.trt !== k), sh = SHK.test(k); place(sh ? 'shore' : sub ? 'field' : 'vessel'); if (one && one.gone === 1) one = null; b = boxOf(k, one) || boxOf(k); const y = (b[1] + b[4]) / 2;          // the place may have changed what stands where
  if (sh) return fly(b, { yaw: -1.15, pitch: 0.42, margin: 1.15 }, ms); if (sub) return fly(b, { yaw: /^F60/.test(k) ? -1.3 : -1.05, pitch: /^F60/.test(k) ? 0.04 : 0.34, margin: 1.12, min: one ? 90 : 0 }, ms);
  const yd = K.yd && y > 34; if (yd && one && one.yd === 'c') { K.dir = [1, 1]; return fly(b, { yaw: 0.62, pitch: 0.62, margin: 1.5, min: 34 }, ms); }
  if (yd) { const s = y > 90 ? 1 : -1, w = s * (y > 140 ? 1.2 : 1.02); K.dir = [Math.cos(w), s]; return fly(b, { yaw: w, pitch: one ? 0.66 : s < 0 ? 0.62 : 0.46, margin: one ? 1.5 : 1.2, min: one ? 30 : 0 }, ms); }          // on the quay: the row beside the vessel is seen over the deck, the other one from the land
  const side = y > 4 ? 1 : -1, all = k.length === 3 || Math.abs(y) <= 4, w = side * (one ? 0.95 : all ? 1.08 : [1.08, 0.72, 1.45, 1.9].find((v) => !crane(b, v * side)) || 1.08); K.dir = [Math.cos(w), side]; fly(b, { yaw: w, pitch: one ? 0.5 : all ? 0.5 : 0.46, margin: (one ? 1.5 : all ? 1.12 : 1.22) * (small() && !all ? 0.86 : 1), min: one ? (one.it ? 15 : K.can.has(k) ? 24 : 34) : 0 }, ms);
}

/** a module on the quay stands lower than on the drawing */
const sunk = () => { const w = S.site && S.u && way(S.u); return w ? w[2] : 0; };
/** look into the level that is cut free, from above */
export function peek() {
  const D = K.F && K.F.V.decks, b = boxOf(S.u); if (K.in || !b) return; if (S.lvl < 0 || !D) return flyTo(S.u); const n = D[S.lvl + 1], z = sunk(); b[2] = Math.max(b[2], D[S.lvl][0] - 1 + z); if (n) b[5] = n[0] + z;
  fly(b, { yaw: ((b[1] + b[4]) / 2 > 4 ? 1 : -1) * 1.08, pitch: 0.78, margin: 1.1 });
}

/* ---------------- an area in full detail ---------------- */
/** the object for a number of the picture */
const at = (id) => K.V.O[id] || (K.F && K.F.O[id - K.V.O.length]);
/** the same object in the drawing that is shown now */
const twin = (o) => { if (o.yd) return o; const L = K.F && K.F.u === o.u ? K.F.O : K.V.O; return L.includes(o) ? o : L.find((x) => x.u === o.u && (o.tag ? x.tag === o.tag : o.block ? x.block === o.block : x.k === o.k && x.n === o.n)) || (o.tag || o.block || K.F ? null : L.find((x) => x.u === o.u && x.k === o.k)) || null; };
const drawn = (tag) => (K.F && K.F.O.find((o) => o.tag === tag)) || K.V.O.find((o) => o.tag === tag) || null;
/** o.core = main body of tall equipment, without the stack or exhaust that rises from it: up to the highest metre that still has half of the footprint of its base */
function trunk(O, d) {
  const T = new Map(); O.forEach((o) => { if (o.k === 'eq' && o.box && o.box[0] < 1e8 && o.box[5] - o.box[2] > 9) T.set(o.i, { o, z: [] }); }); if (!T.size) return;
  for (let v = 0; v < d.nv; v++) { const t = T.get(d.o[v * 2]); if (!t) continue; const x = d.p[v * 3], y = d.p[v * 3 + 1], i = Math.floor(d.p[v * 3 + 2] - t.o.box[2]), q = t.z[i] || (t.z[i] = [x, y, x, y]); if (x < q[0]) q[0] = x; if (y < q[1]) q[1] = y; if (x > q[2]) q[2] = x; if (y > q[3]) q[3] = y; }
  T.forEach(({ o, z }) => { let m = 0, top = 0; const A = (q) => (q[2] - q[0]) * (q[3] - q[1]); z.slice(0, 3).forEach((q) => { m = Math.max(m, A(q)); }); z.forEach((q, i) => { if (A(q) > m / 2) top = i + 1; }); if (top < o.box[5] - o.box[2] - 3) o.core = o.box.slice(0, 5).concat(o.box[2] + top); });
}
/** the tables of the vessel as a thread gets them (dense.js), with the items of every area that can be drawn. q = 1: sheets with their thickness */
const tables = (k, q) => { const list = {}; for (const u of k.can) list[u] = k.B.items(u); return Object.assign({}, k.B.spec, { q, list }); }, plain = (o) => JSON.parse(JSON.stringify(o));
/** the thread that draws single areas, so that the page and the camera go on meanwhile. It stays as long as the model. ask(u) = what it drew, or null when it does not answer; then areas are drawn here */
function hand(k) {
  return HUB.loadModule('plant').then((m) => new Promise((ok) => {
    const url = URL.createObjectURL(new Blob([m.code], { type: 'text/javascript' })), w = new Worker(url), wait = new Map(); let tm = 0, off = false;
    const stop = () => { if (off) return; off = true; clearTimeout(tm); w.terminate(); URL.revokeObjectURL(url); k.hand = Promise.resolve(null); for (const f of wait.values()) f(null); wait.clear(); ok(null); }, watch = (ms) => { clearTimeout(tm); tm = setTimeout(() => { tm = setTimeout(stop, 700); }, ms); };          // two steps, because the device may just have been asleep
    const ask = (u) => (off ? Promise.resolve(null) : new Promise((f) => { wait.set(u, f); w.postMessage({ area: u }); watch(5000); }));
    w.onerror = (e) => { e.preventDefault(); stop(); }; w.onmessage = ({ data: r }) => { clearTimeout(tm); if (!r) { ok({ ask, stop }); return; } const f = wait.get(r.u); wait.delete(r.u); if (wait.size) watch(5000); if (f) f(r); };
    watch(1800); w.postMessage(plain({ sp: tables(k, 1) }));
  })).catch(() => null);
}
/** area u in full detail, ready for the engine. The last areas stay ready */
function draw(k, u) {
  const c = k.mesh.get(u); if (c) { k.mesh.delete(u); k.mesh.set(u, c); return Promise.resolve(c); } if (k.job.has(u)) return k.job.get(u);
  const p = k.hand.then((h) => h && h.ask(u)).then((r) => {
    k.job.delete(u); if (K !== k) return null; if (!r) { const V = vessel(Object.assign({}, k.B.spec, { only: u, q: 1, note: 1 })); r = { O: V.O, Q: V.M.Q, decks: V.decks, d: V.M.sort().done() }; }
    const { O, d } = r, n0 = k.V.O.length, cnt = {}; order(O); O.forEach((o) => { o.id = n0 + o.i; o.box = d.box[o.i]; if (o.it) (cnt[partKey(o)] = cnt[partKey(o)] || []).push(o); }); Object.values(cnt).forEach((L) => L.forEach((o, i) => { o.sq = i / L.length; o.sn = 1 / L.length; }));
    trunk(O, d); d.shut = shut(O); d.hide = k.V.O.filter((o) => o.u === u && o.k !== 'crn' && !o.yd).map((o) => o.i); d.n0 = n0; d.span = O.reduce((b, o) => (o.u === u && o.box && o.box[0] < 1e8 ? merge(b, o.box) : b), null); if (/^F10/.test(u)) d.span[0] = Math.max(d.span[0], DIM.A0 - 6);
    const F = { u, d, O, V: { decks: r.decks, M: { Q: r.Q } } }; k.mesh.set(u, F); for (const x of k.mesh.keys()) { if (k.mesh.size <= (k.lo ? 2 : 5)) break; if (x !== k.want && x !== u && !(k.F && k.F.u === x)) k.mesh.delete(x); } return F;
  }); k.job.set(u, p); return p;
}
/** the pointer rests on an area: its drawing is made now, so that it is there at the click */
export function ahead(u) { if (K && !K.lo && !K.std && K.ah !== u) { K.ah = u; clearTimeout(K.at); if (u && K.can.has(u) && !K.mesh.has(u)) K.at = setTimeout(() => { if (K && K.ah === u && !K.job.size && !K.pl) draw(K, u); }, 110); } }
/** show an area in full detail. '' = light drawing only */
export function load(u) {
  if ((K.want || '') === u) return; const k = K, note = $('.m3-note', K.root); k.want = u; clearTimeout(k.ld); note.hidden = true; if (!u) { k.E.detail(null, () => shown(null)); return; }
  const put = (F) => { if (!F || K !== k || k.want !== u) return; clearTimeout(k.ld); note.hidden = true; F.d.at = stead(F); k.E.detail(F.d, () => shown(F)); };
  if (k.mesh.has(u)) draw(k, u), put(k.mesh.get(u)); else { k.ld = setTimeout(() => { note.hidden = !!k.std; }, 500); draw(k, u).then(put); }
}
/** the picture has changed to the detailed drawing of an area, or back */
function shown(F) {
  if (!K) return; const was = K.F; K.F = F; if (F) paint(false, F.O); if (S.u) { if (S.tag) S.o = drawn(S.tag); else if (S.o) { S.o = twin(S.o); sharpen(F); if (S.o) S.open.add(partKey(S.o)); } } if (S.lvl >= 0 && !(F && F.u === S.u)) S.lvl = -1;
  mark(); slice(); if (K.std) return; if (S.u && (F || was)) { info(); labels(); } showPart(); showClash(); arrive(F); if (K.go && F && F.u === K.go.u) { const g = K.go; K.go = null; g.f(); }
}
/** areas that have a detailed drawing */
const drawable = (B) => { const n = B.spec.unit, z = B.spec.zones.cargo.map((q) => q.u); return new Set(B.mods.map((m) => m.u).concat(z, n.aft, n.fwd, n.tur, n.lq, n.trt).filter(Boolean)); };
/** close enough, or on the way there, to see the detail of an area, or to see the area without its outline; the scene of a phone is small, so the camera stands further away */
const close = (m) => (K.E.goal() || K.E.cam).dist < m * (small() ? 1.9 : 1);
/** so close that the outline of the whole area only disturbs; the area somebody speaks about keeps it longer */
const beside = () => close(speaking() ? 120 : 200);
/** which area deserves the detail when the camera rests: the chosen one, the one around the eye, else the one that fills the middle of a close view */
function focus() {
  if (!K || K.pl || K.act) return; const { E, cv } = K; let u = K.want || ''; if (K.far === beside()) mark(); if (K.go) u = K.go.u; else if (K.in) u = walked() || u; else if (K.can.has(S.u)) u = close(300) || S.tab === 'items' || S.lvl >= 0 ? S.u : '';
  else if (S.place !== 'vessel' || S.u || E.cam.dist > 260) u = ''; else {
    const n = {}, W = cv.clientWidth, H = cv.clientHeight; for (const [x, y] of [[0, 0], [-0.2, 0], [0.2, 0], [0, -0.2], [0, 0.2], [0, 0]]) { const h = E.pick(W * (0.5 + x), H * (0.5 + y)), o = h && at(h.id); if (o && K.can.has(o.u) && h.d < 130) n[o.u] = (n[o.u] || 0) + 1; }
    const L = Object.keys(n).sort((a, b) => n[b] - n[a]); if (L.length && !n[u]) u = L[0]; else if (!L.length && E.cam.dist > 190) u = '';
  }
  load(u);
}
const order = (O) => { const cnt = {}; O.forEach((o) => { if (o.sn || o.block || !o.u || o.it || /^(str|pip|ei|saf|lq|out|crn)$/.test(o.k)) return; (cnt[o.u + o.k] = cnt[o.u + o.k] || []).push(o); }); Object.values(cnt).forEach((L) => L.forEach((o, i) => { o.sq = i / L.length; o.sn = 1 / L.length; })); };          // sequence for objects of one kind inside an area: first item first
const shut = (O) => Uint8Array.from(O, (o) => (o.open || /^(blk|bed|out)$/.test(o.k) ? 0 : 1));                         // sheets are seen from both sides

/* ---------------- section ---------------- */
/** range a section can move in: the chosen area, else the vessel */
export const reach = () => (S.u && !SHK.test(S.u) && boxOf(S.u)) || [-180, -31, DIM.KZ, 186, 31, 118];
export function slice() {
  const e = K.E, b = [-1e4, -1e4, -1e4, 1e4, 1e4, 1e4], F = K.F, q = reach(); let on = false; if (S.lvl >= 0 && F && F.u === S.u) { const d = F.V.decks, z = d[S.lvl + 1]; if (z) { b[5] = z[0] - (d.gap || 1.2) + sunk(); on = true; } }
  if (S.tab === 'items' && !K.in && !S.sec && !S.free && /^F10-/.test(S.u) && S.u !== K.un.lq && F && F.u === S.u) { const y = S.u === K.un.tur ? 0 : 14; if (K.E.eye[1] > 0) b[4] = y; else b[1] = -y; on = true; }
  const o = S.free && !K.in && S.o; if (o && !o.gone && o.box && o.box[0] < 1e8 && K.dir) { const c = moved(o, o.core || o.box); b[5] = c[5] + 1.2; for (const i of [0, 1]) if (K.dir[i] > 0) b[i + 3] = c[i + 3] + 1.6; else b[i] = c[i] - 1.6; on = true; }
  if (S.sec) { const { ax, v: x, flip } = S.sec; if (flip) b[ax] = Math.max(b[ax], x); else b[ax + 3] = Math.min(b[ax + 3], x); on = true; }
  e.area3 = q.map((v, i) => v + (i < 3 ? -4 : 4)); const s = on ? b.join() : ''; if (s === K.cs) return; K.cs = s; K.cb = on ? b : null; e.clipT = K.cb; e.draw(); if (K.lb) callouts();
}
const AX = ['Length', 'Width', 'Height'];
function sect() {
  const p = $('.m3-sec', K.root), s = S.sec, q = reach(), a = s ? s.ax : -1;
  if (!p.firstChild) p.innerHTML = '<div class="ui-seg" role="group" aria-label="Cut across">' + AX.map((n, i) => '<button type="button" data-ax="' + i + '">' + n + '</button>').join('') + '</div><input type="range" min="0" max="1000" aria-label="Place of the section"><div class="m3-sec__f"><output></output><button type="button" class="ui-btn ui-btn--sm" data-sf>' + ic('m3-flip', 'sm') + 'Other side</button><button type="button" class="ui-btn ui-btn--sm" data-sc>Clear</button></div>';
  $$('[data-ax]', p).forEach((b, i) => b.setAttribute('aria-pressed', a === i)); $$('[data-sf],[data-sc],input', p).forEach((b) => { b.disabled = !s; }); $('input', p).value = s ? Math.round(((s.v - q[a]) / (q[a + 3] - q[a])) * 1000) : 500; $('output', p).textContent = s ? secAt(a, s.v) : 'Choose a direction';
}
const secAt = (a, v) => (a === 2 ? F.num(v - DIM.KZ, 1) + ' m above keel' : F.num(Math.abs(v), 1) + (a ? ' m to ' + (v < 0 ? 'starboard' : 'port') : ' m ' + (v < 0 ? 'aft' : 'forward') + ' of midships'));
function onSect(e) {
  const d = e.target.dataset, b = e.target.closest('button'), D = b ? b.dataset : d; if (e.type === 'input') { const q = reach(), a = S.sec.ax; S.sec.v = q[a] + (q[a + 3] - q[a]) * (e.target.value / 1000); $('.m3-sec output', K.root).textContent = secAt(a, S.sec.v); slice(); return; } if (!b) return;
  if (D.ax != null) S.free = false, S.sec = { ax: +D.ax, v: (reach()[+D.ax] + reach()[+D.ax + 3]) / 2, flip: +D.ax === 1 ? K.E.eye[1] > 0 ? false : true : +D.ax === 0 && K.E.eye[0] < 0 }; else if (D.sf != null) S.sec.flip = !S.sec.flip; else if (D.sc != null) S.sec = null; sect(); slice(); state(); if (S.tab === 'items' && S.u) info();
}

/* ---------------- selection ---------------- */
export const url = () => { const q = S.x || S.w || !S.u ? '' : S.tag ? '?tag=' + encodeURIComponent(S.tag) : S.bk ? '?block=' + encodeURIComponent(S.bk) : S.o && GRP[groupOf(S.o)] && !/^(blk|eq|saf)$/.test(S.o.k) ? '?part=' + GRP[groupOf(S.o)][0] : ''; history.replaceState(null, '', '#/model' + (S.x ? '?show=' + view1() : (S.u ? '/' + encodeURIComponent(S.u) + q : '') + (S.w ? '?show=' + (S.w === 'clash' ? 'clashes' : 'quantities') : S.site ? (q ? '&' : '?') + 'show=site' : ''))); };
/** choose an area and in it an object, an item of the register or a hull block. how: 'data' = from a list or a link (the camera flies there), '3d' = clicked in the scene */
export function select(k, o, how, bk, tag) {
  if (S.x && !S.x.go) { if (k) hide({}); if (S.x) S.x.at = null; } if (S.w) { S.w = ''; S.c = null; showClash(); } S.pn = null; if (how !== '3d') S.hit = null; const was = S.u, had = S.one || S.off.size || S.x; K.go = null; S.u = k || ''; S.tag = tag || (o && o.tag) || ''; S.o = (o && twin(o)) || (S.tag && drawn(S.tag)) || o || null; S.bk = bk || (o && o.block) || ''; if (!k) S.iso = false; if (S.u !== was) { S.lvl = -1; S.off.clear(); S.st = ''; if (S.fd && k && !findings(k).some((f) => f.ty === S.fd)) S.fd = ''; const s = S.sec, q = s && reach(); if (s && (s.v < q[s.ax] + 0.5 || s.v > q[s.ax + 3] - 0.5)) S.sec = null; } S.one = false; S.free = how === 'data' && !S.bk && !!(S.tag || (o && !/^(blk|str)$/.test(o.k))) && !(S.o && S.o.gone);
  if (S.bk || S.tag || (o && K.can.has(k) && !S.site)) S.tab = 'items'; else if (S.site && (o || (how === 'data' && S.u !== was && S.tab !== 'stat'))) S.tab = 'site'; else if (o) S.tab = o.k === 'eq' || SUBK.test(o.k) ? 'items' : 'prog'; else if (how === 'data' && S.u !== was && S.tab !== 'stat') S.tab = 'prog'; if (S.o || S.tag) S.open.add(S.o ? partKey(S.o) : record(S.tag).c);
  mark(); if (S.iso || had || S.cue || S.mode === 'cause' || (S.site && S.u !== was)) paint(); url(); info(); if (k && K.root.getAttribute('data-panel') === 'off' && !(small() && (K.in || speaking() || how === 'play'))) { K.root.setAttribute('data-panel', 'on'); curve(); } state(); legend(); labels();
  if (k && how === 'data') { flyTo(k, S.o); if (S.tag && !(S.o && S.o.it) && K.can.has(k) && !(K.F && K.F.u === k)) K.go = { u: k, f: () => { if (S.o) flyTo(k, S.o); } }; } else if (k && small() && !K.in) { const e = K.E, b = boxOf(k, S.o && (S.o.k === 'eq' || S.o.it) ? S.o : null); e.go(Object.assign({}, e.cam, b && { t: [0, 1, 2].map((i) => (b[i] + b[i + 3]) / 2) }, { pad: pads() }), calm() ? 0 : 420); }   // phone: bring it above the sheet
  slice(); if (k && K.can.has(k) && (close(300) || S.tab === 'items')) load(k); picked(how);
}
const objOf = (k, q) => { if (q.block) return blockOf(q.block); const L = K.V.O.filter((o) => inUnit(o.u, k)); if (q.tag) return L.find((o) => o.tag === q.tag); const g = GRP.findIndex((x) => x[0] === q.part); return g >= 0 ? L.find((o) => groupOf(o) === g && o.k !== 'blk') : null; };
/** the drawn hull block: on the vessel, or in the storage of the yard */
export const blockOf = (id) => K.V.O.find((o) => o.block === id) || (S.site && K.V.O.find((o) => o.yb === id)) || null;
/** resolve a code of any kind (area, facility, module, block, tag) to an area of the model */
export function resolve(B, code) {
  const c = String(code || ''), d = B.d; if (B.U[c] || B.F[c]) return { u: c }; if (d.blk && d.blk[c]) return { u: d.blk[c].area_code, block: c }; if (d.tag && d.tag[c]) return { u: d.tag[c].area_code, tag: c };
  const m = B.mods.find((x) => x.no === c || x.u.slice(4) === c); return m ? { u: m.u } : null;
}

/* ---------------- panel ---------------- */
/** share as a bar: ink = done, colour = gap to the plan, tick = plan. rag '' = no gap colour */
export const bar = (a, p, rag) => { const v = (x) => clamp(x || 0, 0, 1).toFixed(3); return '<i class="m3-pb" aria-hidden="true"' + (rag ? ' data-rag="' + rag + '"' : '') + ' style="--a:' + v(a) + ';--p:' + v(p == null ? a : p) + '"' + (p == null ? ' data-np' : '') + '></i>'; };
export const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + '…' : s);
export const code = (k) => (k.length > 3 ? k.slice(4) : k);
const gap = (x) => (x ? (x.vr < -0.05 ? '−' : x.vr > 0.05 ? '+' : '') + F.num(Math.abs(x.vr), 1) : '');
export function row(m, k, name, attr, on, g) { const x = K.B.k(m), r = x && R.prog(x.act, x.plan), [s, , c] = fig(m, g || FIG.gap); return '<button type="button" class="m3-row" ' + attr + (on ? ' aria-current="true"' : '') + '><span class="m3-row__c">' + esc(k) + '</span><span class="m3-row__n">' + esc(name) + '</span><span class="m3-row__v">' + (x ? pc(x.act, 0) : '–') + '</span><span class="m3-row__d" data-rag="' + c + '">' + s + '</span>' + bar(x && x.act, x && x.plan, r) + '</button>'; }
export function info() { const p = $('.m3-panel', K.root); if (S.x || S.u) p.dataset.k = ''; if (S.x) expo(p); else if (S.w) toolPanel(p); else if (S.u) detail(p); else list(p); if (!K.std) showPart(); }
function list(p) {
  const B = K.B, x = B.k(B.all), fa = Object.keys(B.F).concat(Object.keys(B.U).map((u) => u.slice(0, 3))).filter((v, i, L) => v !== 'F00' && L.indexOf(v) === i && (B.F[v] || !x)).sort(), q = S.q.trim().toLowerCase();
  const pass = (u) => { const k = B.k(u); if (q && !(u.k + ' ' + u.name + ' ' + B.fname(u.f)).toLowerCase().includes(q)) return false; return S.f === 'all' || (S.f === 'late' ? k && R.prog(k.act, k.plan) === 'crit' : k && k.crit > 0); };
  const flat = S.sort && Object.values(B.U).filter((u) => !/-A00$/.test(u.k) && K.has[u.k] && B.k(u) && pass(u)).sort((a, b) => fig(a)[1] - fig(b)[1]), h = head();
  const body = flat ? flat.map((u) => row(u, code(u.k), u.name, 'data-u="' + esc(u.k) + '"', 0, h)).join('') : fa.map((f) => { const L = Object.values(B.U).filter((u) => u.f === f && !/-A00$/.test(u.k) && K.has[u.k] && pass(u)).sort((a, b) => (a.k < b.k ? -1 : 1)); if (!L.length) return ''; return '<div class="m3-grp"><button type="button" class="m3-grp__h" data-u="' + f + '"><b>' + esc(B.fname(f)) + '</b><span>' + (B.F[f] ? pc(B.k(B.F[f]).act, 0) : 'No data') + '</span><span>' + (B.F[f] ? fig(B.F[f])[0] : '') + '</span></button>' + L.map((u) => row(u, code(u.k), u.name, 'data-u="' + esc(u.k) + '"', 0, h)).join('') + '</div>'; }).join('');
  const seen = new Set(), hit = (s) => String(s || '').toLowerCase().includes(q), rank = (s) => (String(s).toLowerCase().endsWith(q) ? 0 : 1), tags = q.length > 1 ? (B.d.tagL || []).filter((t) => (hit(t.tag_no) || hit(t.tag_desc)) && (B.U[t.area_code] || B.mods.some((m) => m.no === t.module_no)) && K.has[record(t.tag_no).u] && !seen.has(t.tag_no) && seen.add(t.tag_no)).map((t) => ({ a: 'data-i="' + esc(t.tag_no) + '"', c: t.tag_no, n: record(t.tag_no).n })).concat(K.V.O.filter((o) => o.block && hit(o.block)).map((o) => ({ a: 'data-o="' + o.id + '"', c: o.block, n: o.n }))).sort((a, b) => rank(a.c) - rank(b.c)).slice(0, 14) : [];
  const old = $('.m3-list', p); let top = old ? old.scrollTop : 0;
  if (S.side === 'site' && !S.site) S.side = 'areas'; const kind = S.side + S.site; if (p.dataset.k !== kind) {
    p.dataset.k = kind; top = 0;
    p.innerHTML = '<div class="m3-hd"><div class="m3-sum"></div>' + '<div class="m3-tabr">' + tabbar((S.site ? [['site', 'Site']] : []).concat([['areas', 'Areas'], ['stat', 'Statistics']]), S.side) + hearBtn() + '</div></div>' + (S.side !== 'areas' ? '<div class="m3-list" role="tabpanel"></div>' + (S.side === 'site' ? siteFoot() : '') : '<div class="m3-top"><label class="m3-find"><span class="sr-only">Search area, tag or block</span>' + ic('search', 'sm') + '<input type="search" class="ui-input" placeholder="Search area, tag or block" autocomplete="off" spellcheck="false"></label><div class="ui-seg m3-flt" role="group" aria-label="Filter the list">' + [['all', 'All'], ['late', 'Behind plan'], ['crit', 'Critical']].map((f) => '<button type="button" data-f="' + f[0] + '">' + f[1] + '</button>').join('') + '</div></div><div class="m3-cols"><span>Area</span><span>Actual</span><button type="button" data-s></button></div><div class="m3-list" role="tabpanel"></div>'); if (S.side === 'areas') {
    $('input', p).value = S.q; $('input', p).oninput = (e) => { S.q = e.target.value; list(p); }; $$('[data-f]', p).forEach((b) => { b.onclick = () => { S.f = b.dataset.f; list(p); }; }); $('[data-s]', p).onclick = () => { S.sort = S.sort ? '' : 'gap'; list(p); $('.m3-list', p).scrollTop = 0; }; }
  }
  sum(p, x); if (S.side !== 'areas') { const b = $('.m3-list', p); b.innerHTML = S.side === 'site' ? siteTab('') : statList(); b.scrollTop = top; return; }
  $$('[data-f]', p).forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === S.f)); const hb = $('[data-s]', p); hb.setAttribute('aria-pressed', !!S.sort); hb.textContent = h[0]; hb.setAttribute('aria-label', h[0] + ', sort by it');
  $('.m3-list', p).innerHTML = (tags.length ? '<div class="m3-grp"><p class="m3-grp__t">Items</p>' + tags.map((o) => '<button type="button" class="m3-row m3-row--t" ' + o.a + '><span class="m3-row__c">' + esc(o.c) + '</span><span class="m3-row__n">' + esc(o.n) + '</span></button>').join('') + '</div>' : '') + (body || (tags.length ? '' : '<p class="m3-none">Nothing matches. Change the search or the filter.</p>')); $('.m3-list', p).scrollTop = top;
}
export const hearBtn = () => '<button type="button" class="ui-iconbtn" data-a="say" aria-label="' + (speaking() ? 'Stop' : 'Listen to the status') + '" data-tip="' + (speaking() ? 'Stop' : 'Listen to the status') + '">' + ic(speaking() ? 'halt' : 'speaker') + '</button>';
const TAB = { areas: 'sx-grid', stat: 'sx-curve', prog: 'm3-prog', items: 'm3-model', kids: 'sx-grid', sch: 'sx-clock', site: 'm3-built', wgt: 'm3-weight' }, tabbar = (L, on) => '<div class="ui-seg m3-tabs"' + (L.length > 5 ? ' data-n' : '') + ' role="tablist">' + L.map((t) => '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="' + (on === t[0]) + '" aria-pressed="' + (on === t[0]) + '">' + (TAB[t[0]] && (L.length < 4 || on === t[0]) ? ic(TAB[t[0]]) : '') + t[1] + '</button>').join('') + '</div>';
const sum = (p, x) => { $('.m3-sum', p).innerHTML = x ? '<div class="m3-big"><b>' + pc(x.act) + '</b><span>plan ' + pc(x.plan) + ' · ' + pp(x.vr) + '</span>' + C.chip(R.idx(x.spi), 'SPI ' + F.num(x.spi, 2)) + '</div>' + bar(x.act, x.plan, R.prog(x.act, x.plan)) : '<p>No progress data in this contract scope.</p>'; };
export const kv = (L) => '<dl class="m3-kv">' + L.filter(Boolean).map((r) => '<div><dt>' + esc(r[0]) + '</dt><dd' + (r[2] ? ' data-rag="' + r[2] + '"' : '') + '>' + esc(r[1]) + '</dd></div>').join('') + '</dl>';
/** delivery and installation state of a tag */
export function tagState(o) {
  const B = K.B, t = o.tag && B.d.tag && B.d.tag[o.tag], p = t && B.po[t.po_no], i = o.tag && B.inst[o.tag], on = fill(o, B.D0, false);
  if (i) return { rag: i.done ? 'ok' : i.pct > 0 ? 'warn' : 'neutral', t: i.done ? 'Installed' : pc(i.pct, 0) + ' · ' + (i.last === 'Not started' ? 'not started' : i.last), i };
  if (p && !p.delivered) return { rag: p.slip == null ? 'neutral' : R.delay(p.slip), t: 'Due ' + F.date(p.delFc || p.delBl) + (p.slip > 0 ? ' · ' + dy(p.slip) : ''), p }; if (on >= 0.999 && (o.tag || o.sn) && !o.it) return { rag: 'ok', t: 'Installed', p }; if (p) return { rag: 'ok', t: 'Delivered', p }; if (o.it) return { rag: 'neutral', t: 'No purchase order' }; return { rag: on > 0 ? 'warn' : 'neutral', t: on > 0 ? pc(on, 0) + ' installed' : 'Not installed' };
}
function detail(p) {
  const B = K.B, k = S.u, m = B.unit(k) || { k, name: k, g: [], ph: {}, c: [], a: [] }, x = B.k(m), fac = k.length === 3, w = B.wgt[k], l = B.lift[k], can = K.can.has(k), O = K.V.O.filter((o) => inUnit(o.u, k)), ids = fac ? [] : (B.d.blkL || []).filter((b) => b.area_code === k && (!B.full || B.block[b.block_no])).map((b) => b.block_no), eq = O.filter((o) => o.k === 'eq'), sub = O.filter((o) => SUBK.test(o.k)), items = ids.length ? ids : eq.length ? eq : sub, kids = fac ? Object.values(B.U).filter((u) => u.f === k && !/-A00$/.test(u.k) && K.has[u.k]).sort((a, b) => (a.k < b.k ? -1 : 1)) : [];
  const tabs = [S.site ? ['site', 'Site'] : null, ['prog', 'Progress'], kids.length > 1 ? ['kids', 'Areas'] : can || items.length ? ['items', 'Contents'] : null, ['sch', 'Schedule'], ['stat', S.site && (w || l) ? 'Stats' : 'Statistics'], w || l ? ['wgt', 'Weight'] : null].filter(Boolean); if (!tabs.some((t) => t[0] === S.tab)) S.tab = tabs[0][0];
  const old = $('.m3-nav', p) && p.dataset.u === k + S.tab ? $('.m3-list', p).scrollTop : 0; p.dataset.u = k + S.tab; p.innerHTML = '<div class="m3-hd"><div class="m3-nav"><button type="button" class="ui-btn ui-btn--sm ui-btn--ghost" data-a="back">' + ic('chevron-left', 'sm') + 'All areas</button>' + hearBtn() + '<button type="button" class="ui-iconbtn" data-a="zoom" aria-label="Zoom to this area" data-tip="Zoom to this area">' + ic('m3-focus') + '</button><button type="button" class="ui-iconbtn" data-a="iso" aria-pressed="' + S.iso + '" aria-label="Show only this area" data-tip="Show only this area">' + ic('eye') + '</button>' + (can ? '<button type="button" class="ui-btn ui-btn--sm m3-go-in" data-a="in">' + ic('m3-in', 'sm') + (K.in ? 'Leave' : 'Go inside') + '</button>' : '') + '</div>' +
    '<p class="m3-code">' + esc(k) + (fac ? '' : ' · ' + esc(B.fname(k.slice(0, 3)))) + '</p><h2>' + esc(m.name) + '</h2>' + (x ? '<div class="m3-big"><b>' + pc(x.act) + '</b><span>plan ' + pc(x.plan) + ' · ' + pp(x.vr) + '</span>' + C.chip(R.prog(x.act, x.plan)) + '</div>' + bar(x.act, x.plan, R.prog(x.act, x.plan)) : '<p class="m3-none">No activities in this contract scope.</p>') +
    tabbar(tabs, S.tab) + '</div><div class="m3-list" role="tabpanel"></div>' + (S.tab === 'site' ? siteFoot() : '<div class="m3-ft"><button type="button" class="ui-btn ui-btn--sm ui-btn--primary" data-a="more">' + ic('documents', 'sm') + 'Work packages</button><button type="button" class="ui-btn ui-btn--sm" data-a="var">' + ic('scurve', 'sm') + 'S-curve</button></div>');
  const b = $('.m3-list', p); let h = '';
  if (S.tab === 'site') h = siteTab(k); else if (S.tab === 'prog' && x) {
    const pg = S.o ? groupOf(S.o) : null; h = kv([['SPI', x.spi == null ? '–' : F.num(x.spi, 2), R.idx(x.spi)], ['Delay', dy(x.delay), R.delay(x.delay)], ['Lowest float', x.tf == null ? '–' : F.num(x.tf, 0) + ' d', x.tf == null ? '' : R.tf(x.tf)]]) + '<p class="m3-grp__t">By discipline</p>' + GRP.map((g, i) => (m.g[i] && m.g[i].b ? row(m.g[i], '', g[1], 'data-g="' + i + '"', pg === i) : '')).join('') + '<p class="m3-grp__t">By phase</p>' + Object.keys(PH).filter((f) => m.ph[f]).map((f) => row(m.ph[f], '', PH[f], 'disabled')).join('');
  } else if (S.tab === 'kids') h = kids.map((u) => row(u, code(u.k), u.name, 'data-u="' + esc(u.k) + '"')).join('');
  else if (S.tab === 'stat') h = statArea(k);
  else if (S.tab === 'items') {
    if (ids.length) {
      const n = ids.filter((i) => (B.block[i] || {}).erected).length, c = B.block[S.bk]; h = kv([['Blocks erected', B.full ? n + ' of ' + ids.length : 'Loading…'], ['Steel', B.full ? F.num(ids.reduce((s, i) => s + ((B.block[i] || {}).t || 0), 0), 0) + ' t' : 'Loading…']]) + '<div class="m3-cells" role="group" aria-label="Hull blocks">' + ids.map((i) => { const q = B.block[i] || {}; return '<button type="button" data-bk="' + esc(i) + '" data-st="' + (q.erected ? 'ok' : q.stage ? 'mid' : 'no') + '"' + (S.bk === i ? ' aria-current="true"' : '') + ' aria-label="' + esc(i + ', ' + (q.stageName || 'not started')) + '" data-tip="' + esc(i + ' · ' + (q.stageName || 'Not started')) + '">' + esc(i.replace(/^.*?B0*(?=\d)/, '')) + '</button>'; }).join('') + '</div><p class="m3-key"><i data-st="ok"></i>Erected<i data-st="mid"></i>In progress<i data-st="no"></i>Not started</p>' +
        (c ? '<p class="m3-grp__t">' + esc(c.block) + '</p>' + kv([['Type', c.type || '–'], ['Stage', c.stageName || 'Not started'], ['Weight', F.num(c.t, 1) + ' t'], [c.erected ? 'Erected' : 'Erection forecast', c.fcEr ? F.date(c.fcEr) : '–'], ['Baseline erection', c.blEr ? F.date(c.blEr) : '–']]) : '');
    }
    if (can) h += contents(k); else if (!ids.length) { h = items.slice(0, 40).map((o) => { const s = tagState(o); return '<button type="button" class="m3-row m3-row--e" data-o="' + o.id + '"' + (S.o === o ? ' aria-current="true"' : '') + '><span class="m3-row__n">' + esc(o.n) + '</span><span class="m3-row__c">' + esc(o.tag || '') + '</span><span class="ui-rag" data-rag="' + s.rag + '">' + esc(s.t) + '</span></button>' + (S.o === o && (s.p || s.i) ? kv(s.p ? [['Purchase order', s.p.po], ['Stage', PS[s.p.stage] || s.p.stage], ['Delivery', F.date(s.p.delFc || s.p.delBl) + (s.p.slip ? ' (' + dy(s.p.slip) + ')' : '')], ['Float to need date', s.p.float == null ? '–' : F.num(s.p.float, 0) + ' d']] : [['Baseline finish', s.i.blF ? F.date(s.i.blF) : '–'], ['Forecast finish', s.i.fcF ? F.date(s.i.fcF) : '–'], ['Last step', s.i.last]]) : ''); }).join(''); }
  } else if (S.tab === 'sch' && x) {
    const L = m.a && m.a.length ? m.a : B.acts.filter((a) => fac && (B.d.act[a.id] || {}).facility_code === k), late = L.filter((a) => !a.done).map((a) => ({ a, d: a.ef && a.f0 ? a.ef - a.f0 : 0 })).sort((p, q) => (q.a.crit - p.a.crit) || q.d - p.d).slice(0, 7);
    h = kv([['Baseline finish', x.bl ? F.date(x.bl) : '–'], ['Forecast finish', x.fc ? F.date(x.fc) : '–', R.delay(x.delay)], ['Open activities', F.int(x.open)], ['Critical', F.int(x.crit), x.crit ? 'crit' : 'ok']]) + phases(k) + (late.length ? '<p class="m3-grp__t">Drivers</p>' + late.map((r) => '<button type="button" class="m3-row m3-row--e" data-act="' + esc(r.a.id) + '"><span class="m3-row__n">' + esc(r.a.n) + '</span><span class="m3-row__c">' + esc(r.a.id) + '</span><span class="ui-rag" data-rag="' + (r.a.crit ? 'crit' : R.delay(r.d)) + '">' + dy(r.d) + (r.a.tf == null ? '' : ' · float ' + F.num(r.a.tf, 0)) + '</span></button>').join('') : '');
  } else if (S.tab === 'wgt') h = (w ? '<p class="m3-grp__t">Weight</p>' + kv([['Predicted', F.num(w.pred, 0) + ' t'], ['Not to exceed', F.num(w.nte, 0) + ' t'], ['Used', pc(w.ratio), R.wgt(w.ratio)], ['Margin', F.num(w.margin, 0) + ' t'], w.growth != null ? ['Growth since last report', pc(w.growth)] : null]) + bar(w.ratio, 0.95, '') : '') + (l ? '<p class="m3-grp__t">Lift-in</p>' + kv([['Status', l.act ? 'On board' : 'In the yard', l.act ? 'ok' : ''], ['Baseline', l.bl ? F.date(l.bl) : '–'], [l.act ? 'Lifted' : 'Planned', F.date(l.act || l.plan || l.bl)], ['Slip', dy(l.act ? C.days(l.act, l.bl) : l.slip), R.delay(l.act ? C.days(l.act, l.bl) : l.slip)], ['Lift weight', l.w ? F.num(l.w, 0) + ' t' : '–'], ['Crane utilisation', l.util ? pc(l.util, 0) : '–']]) + readyBlock(k) : '');
  b.innerHTML = h || '<p class="m3-none">No data for this view.</p>'; b.scrollTop = old; const c = $('[aria-current]', b); const cu = S.tag + S.bk + (S.o ? S.o.n : ''); if (c && K.cur !== cu && (c.offsetTop > old + b.clientHeight - 120 || c.offsetTop < old)) b.scrollTop = c.offsetTop - 60; K.cur = cu;
}
function onPanel(e) {
  const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset, B = K.B; if (d.an) return film(d); if (onPhase(d)) { info(); const n = $('[data-pz=' + d.pz + ']', K.root); if (n) n.focus({ preventScroll: true }); return; } if (S.x && onExpo(d, save)) return; if (S.w && !S.x && onTool(d)) return; if (onQuantity(d) || onSite(d) || onContents(d) || onStat(d)) return;
  if (d.u) select(d.u, null, 'data'); else if (d.bk) select(S.u, blockOf(d.bk), 'data', d.bk); else if (d.o != null) { const o = at(+d.o); select(o.u, o, 'data'); } else if (d.g != null) { const o = K.V.O.find((v) => inUnit(v.u, S.u) && groupOf(v) === +d.g && v.k !== 'saf'); S.o = S.o && groupOf(S.o) === +d.g ? null : o ? twin(o) : null; S.tag = ''; mark(); url(); info(); labels(); picked('data'); } else if (d.t) { if (S.u) S.tab = d.t; else S.side = d.t; info(); if (d.t === 'items' && K.can.has(S.u)) load(S.u); slice(); } else if (d.act) B.X.drill('act', d.act);
  else if (d.a === 'say') here1(); else if (d.a === 'back') { select(''); view('iso'); } else if (d.a === 'zoom') flyTo(S.u, S.o && (S.o.k === 'eq' || S.o.it) ? S.o : null); else if (d.a === 'in') { if (K.in) leave(); else enter(S.u); } else if (d.a === 'iso') { S.iso = !S.iso; paint(); info(); } else if (d.a === 'more') { const f = S.u.slice(0, 3); if (S.tag && B.d.tag[S.tag]) B.X.drill('tag', S.tag); else if (S.u.length === 3) B.X.drill('facility', f); else B.X.drill('area', f + '|' + S.u); } else if (d.a === 'var') HUB.go('progress', S.u.length === 3 ? { fac: S.u } : { area: S.u });
}

/* ---------------- bars around the scene ---------------- */
/** a paint of the model as a page colour */
export const dye = (m) => 'rgb(' + [0, 1, 2].map((i) => Math.round(255 * Math.pow(clamp(K.E.th.pal[MT[m] * 3 + i], 0, 1), 0.4545))).join() + ')';
/** colour key with figures; a click shows only that class */
export function legend() {
  const { B, V } = K, M = S.x ? KEY() : S.fd ? keyOf() : MODE[S.mode] || STAT[S.mode].key, T = S.T == null ? B.D0 : S.T, n = {}, own = {}; let where = '';
  if (S.x) { M[2].forEach((l) => { n[l[0]] = 0; }); tally(n); } else if (S.fd) Object.assign(n, M[3]); else if (S.mode === 'built' || S.mode === 'next') {
    const Q = []; for (const u of S.u ? [B.unit(S.u)] : Object.keys(K.has).filter((k) => k.length > 3 && spot(k) === S.place).map((k) => B.U[k])) if (u) Q.push(u);
    const L = B.site(Q), a = B.part(L, T, S.plan), nx = S.mode === 'next', p = nx ? B.part(L, T + DAYS, S.plan) : S.plan ? a : B.part(L, T, true); where = ' · ' + (S.u ? (B.unit(S.u) || {}).name || S.u : WHERE[S.place]); if (a != null) Object.assign(n, { done: pc(a, 0), [nx ? 'nx' : 'late']: pc(Math.max(0, p - a), nx ? 1 : 0), todo: pc(1 - Math.max(a, p), 0) });
  } else if (S.mode === 'model') { for (const l of M[2]) own[l[0]] = dye(l[2]); } else if (S.mode === 'cause' && S.u.length > 3) { where = 'Held by, each discipline of ' + ((B.unit(S.u) || {}).name || S.u); for (const l of M[2]) n[l[0]] = 0; const G = grid(S.u); G.forEach((r) => { n['cs-' + r.h]++; }); n['cs-0'] = ((B.unit(S.u) || {}).g || []).filter((g, i) => g.b && !G.some((r) => r.g === i)).length; } else if (S.mode === 'cause') { for (const l of M[2]) n[l[0]] = 0; for (const k of Object.keys(K.has)) if (k.length > 3 && spot(k) === S.place && B.k(B.U[k])) n[held(k)]++; } else if (S.mode !== 'disc') { const G = {}; for (const o of V.O) if (o.u && o.u.length > 3 && spot(o.u) === S.place) { const t = tone(o), k = /^(weight|delay)$/.test(S.mode) || (STAT[S.mode] && !STAT[S.mode].g) ? o.u : o.u + groupOf(o); if (!G[k]) { G[k] = 1; n[t] = (n[t] || 0) + 1; } } for (const l of M[2]) n[l[0]] = n[l[0]] || 0; }
  const keys = !S.x && !S.fd && (S.mode === 'built' || S.mode === 'next') && V.O.some((o) => o.u && o.u.length > 3 && spot(o.u) === S.place && !ours(o.u)) ? M[2].concat([['cs-0', 'Other contracts']]) : M[2];
  $('.m3-leg', K.root).innerHTML = (S.mode === 'model' && !S.fd ? '' : '<span class="m3-leg__t">' + esc(/^Held/.test(where) ? where : M[1] + where) + '</span>') + keys.map((l) => '<button type="button" data-k="' + l[0] + '" aria-pressed="' + (S.pick === l[0]) + '"' + (matchMedia('(hover:none)').matches ? '' : ' data-tip="Show only this"') + '><i data-k="' + l[0] + '" style="--c:' + (own[l[0]] || 'var(--' + l[0] + ')') + '"></i>' + l[1] + (n[l[0]] == null ? '' : ' <b>' + n[l[0]] + '</b>') + '</button>').join('');
}
/** the model takes the colours of another figure */
export function tint(m, pick) { const x = !!S.x && m !== 'expo'; if (x) S.x = null; S.mode = m; S.real = false; S.pick = pick || ''; S.st = S.fd = ''; if (m === 'model' && !S.site && (S.T != null || S.plan)) clock(null, false, true); paint(); legend(); if (x || S.x) { labels(); url(); info(); } else { values(); callouts(); if (!S.u || S.tab === 'stat') info(); } state(); }
/** the date strip goes to a day, on the forecast or on the baseline */
export function clock(T, plan, quiet) { play(false); S.plan = plan; time(T, quiet); }
const INSIDE = 'Stand on a deck and walk';
export function state() { if (K.std) return; const r = K.root; $('[data-l=gear]', r).parentNode.hidden = !S.site; $$('[data-m]', r).forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === S.mode)); $$('[data-v]', r).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S.view && !S.u)); $$('[data-lk]', r).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.lk === (K.E.look ?? 2))); $$('[data-l]', r).forEach((b) => { b.checked = S.lay.has(b.dataset.l); }); for (const [k, v] of Object.entries({ cut: S.cut, sec: !!S.sec, rule: ruling(), take: S.w === 'take', clash: S.w === 'clash', anim: !!K.act || !!K.pl || !!K.E.run })) $('[data-x=' + k + ']', r).setAttribute('aria-pressed', v); { const n = counts(); for (const k in n) $('[data-x=' + k + ']', r).dataset.n = n[k]; } for (const k of ['lift', 'lab']) $('[data-x=' + k + ']', r).checked = S[k]; { const c = $('[data-x=card]', r), v = K.E.card || 'on'; c.checked = v === 'on'; c.disabled = v === 'none'; } $('[data-x=say]', r).toggleAttribute('data-on', speaking()); $$('[data-a=say]', r).forEach((b) => { if ((b.getAttribute('aria-label') === 'Stop') !== speaking()) b.outerHTML = hearBtn(); }); $$('[data-site]', r).forEach((b) => { b.setAttribute('aria-pressed', (b.dataset.site === '1') === S.site); }); $('.m3-two i', r).textContent = stamp(); $('[data-x=lift]', r).disabled = S.site; $('[data-x=expo]', r).setAttribute('aria-pressed', !!S.x); $('[data-x=in]', r).setAttribute('aria-pressed', !!K.in); const w = $('[data-x=in] span', r); w.textContent = K.in ? 'Leave' : 'Walk'; w.parentNode.setAttribute('aria-label', w.textContent); if (w.parentNode.dataset.tip) w.parentNode.dataset.tip = K.in ? 'Back outside' : INSIDE; $('[data-x=panel]', r).setAttribute('aria-pressed', r.getAttribute('data-panel') !== 'off'); const s = $$('[data-pl]', r); s.forEach((b) => b.setAttribute('aria-pressed', (b.dataset.pl === '1') === S.plan)); }
function time(v, quiet) {
  const B = K.B, r = $('.m3-tl input', K.root), at = v == null || (v === B.D0 && !S.plan); S.T = at ? null : v; $('.m3-two i', K.root).textContent = stamp(); if (!at) S.fd = ''; if (at) S.real = false; if (!at && S.mode === 'model' && !S.site && !S.real) { S.mode = 'built'; S.pick = ''; state(); callouts(); if (!S.u) info(); } const T = v == null ? B.D0 : v; r.value = T; const a = B.at(T, S.plan), p = S.plan ? null : B.at(T, true), o = $('.m3-tl output', K.root);
  o.innerHTML = '<b>' + F.date(B.iso(T)) + '</b><b>' + pc(a) + '</b><span>' + (T === B.D0 && !S.plan ? 'Data date' : S.plan ? 'Baseline' : T > B.D0 ? 'Forecast' : 'Actual') + '</span><span>' + (p == null ? '' : 'plan ' + pc(p)) + '</span>'; r.setAttribute('aria-valuetext', F.date(B.iso(T)) + ', ' + pc(a, 0)); $('[data-x=now]', K.root).disabled = at && !S.plan; if (!quiet) { paint(); if (S.site) sited(); else values(); legend(); }
}
/** the site condition of another day: modules and deliveries have other places, the status is the one of that day */
function sited() {
  const g = [K.yd, ...Object.keys(K.mod).map((u) => !!way(u))].join(); if (g !== K.sg) { K.sg = g; labels(); } else values(); if (!K.si) K.si = setTimeout(() => { K.si = 0; if (K && S.site && !S.x) info(); }, K.pl ? 300 : 50);
}
/** plays the schedule; q = part of it: span [first, last day], step days a picture, end is called when it is over or stopped */
export function play(on, q) { const b = $('[data-x=play]', K.root), old = K.run; clearInterval(K.pl); K.pl = 0; K.run = null; if (old && old.end) old.end(); if (on) { const [a, z] = q ? q.span : K.B.span, n = q ? q.step : 7; let T = q || S.T == null || S.T >= z - 7 ? a : S.T; K.run = q || null; K.pl = setInterval(() => { if (!K || !K.root.isConnected) return play(false); T += n; time(Math.min(T, z)); if (T >= z) play(false); }, calm() ? 400 : 85); } b.innerHTML = ic(on ? 'm3-stop' : 'm3-play') + '<span class="sr-only">' + (on ? 'Stop' : 'Play the schedule') + '</span>'; b.setAttribute('aria-pressed', !!on); }
/** schedule strip: plan, actual and forecast over a calendar; the gap to the plan is red */
export function curve() {
  const B = K.B, c = B.curve, h = $('.m3-tl__c', K.root), W = h.clientWidth; if (!W) return; const [a, z] = B.span, H = h.clientHeight || 68, g = 6, b = H - 19, x = (d) => g + ((d - a) / (z - a)) * (W - 2 * g), y = (v) => b - v * (b - 8), at = c.weeks.map(B.N), xy = (d, v) => x(d).toFixed(1) + ',' + y(v).toFixed(1), ln = (L, end) => L.map((v, i) => (v == null || (end && at[i] > end) ? null : [at[i], v / (B.all.b || 1)])).filter(Boolean), P = ln(c.cumPv), E = ln(c.cumEv), Q = [], pts = (L) => L.map((p) => xy(...p)).join(' ');
  for (let d = B.D0; d < z + 7; d += 7) Q.push([Math.min(d, z), B.at(Math.min(d, z))]); const Pn = ln(c.cumPv, B.D0); let s = '', d = new Date(a * 864e5), last = -99, kx = 0; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  for (; d / 864e5 < z; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) { const m = d.getUTCMonth(), X = x(d / 864e5).toFixed(1), q = m % 3 === 0; if (!m && !kx) kx = +X < 90 ? +X + 10 : g; s += '<path d="M' + X + ' ' + (m ? b : 8) + 'V' + (b + (q ? 5 : 3)) + '"' + (m ? '' : ' class="y"') + '/>'; if (q && (m === 0 || (W / (z - a)) * 91 > 44) && X - last > 30 && X < W - 14) { s += '<text x="' + X + '" y="' + (H - 2) + '"' + (m ? '' : ' class="y"') + '>' + (m ? ['Apr', 'Jul', 'Oct'][m / 3 - 1] : d.getUTCFullYear()) + '</text>'; last = +X; } }
  h.innerHTML = '<svg width="' + W + '" height="' + H + '" aria-hidden="true"><path d="M' + g + ' ' + b + 'H' + (W - g) + '"/>' + s + (W > 520 ? [['a', 'Actual'], ['f', 'Forecast'], ['p', 'Plan']].map(([k, n], i) => '<polyline class="' + k + '" points="' + kx + ',' + (10 + i * 14) + ' ' + (kx + 18) + ',' + (10 + i * 14) + '"/><text class="k" x="' + (kx + 25) + '" y="' + (14 + i * 14) + '">' + n + '</text>').join('') : '') + '<polygon points="' + pts(Pn) + ' ' + pts(E.slice().reverse()) + '"/><polyline class="p" points="' + pts(P) + '"/><polyline class="f" points="' + pts(Q) + '"/><polyline class="a" points="' + pts(E) + '"/><path class="d" d="M' + x(B.D0).toFixed(1) + ' 0V' + b + '"/><text class="d" x="' + (x(B.D0) + 11).toFixed(1) + '" y="10">Data date</text></svg>';
}
/** where an area is drawn */
export const where = (u) => spot(u); const spot = (u) => (SHK.test(u) ? 'shore' : /^F[4567]0/.test(u) || (u === K.un.moor && u !== K.un.trt) ? 'field' : 'vessel');
/** name tags with a leader line, as on a drawing: code or name, progress and a small bar. Modules stand on a line above the vessel, hull zones below it, the field has them beside the object */
export function labels() {
  const { V, B } = K, w = $('.m3-lb', K.root), L = {}, skip = /^F[01]0$/;
  for (const o of V.O) if (o.u && !skip.test(o.u) && o.k !== 'crn') L[o.u] = 1;
  if (!K.hb) {                                             // half breadth of the hull in each zone; top of each area: a high point of the drawing close to its middle
    const D = K.D, c = {}, m = {}; K.hb = {}; K.an = {}; K.cx = {}; for (const u in L) { const b = V.O.reduce((b, o) => (o.u === u && !o.yd && o.k !== 'crn' && o.box[0] < 1e8 ? merge(b, o.box) : b), null); if (b) { c[u] = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, Math.hypot(b[3] - b[0], b[4] - b[1]) / 5]; m[u] = -1e9; } }
    for (let v = 0; v < D.nv; v++) { const o = V.O[D.o[v * 2]], u = o && o.u, x = D.p[v * 3], y = D.p[v * 3 + 1], z = D.p[v * 3 + 2]; if (!c[u] || o.yd) continue; if (o.k === 'blk') { const w = K.cx[u] = K.cx[u] || [x, x]; w[0] = Math.min(w[0], x); w[1] = Math.max(w[1], x); if (z > 0 && z < 13) K.hb[u] = Math.max(K.hb[u] || 0, Math.abs(y)); } const r = Math.hypot(x - c[u][0], y - c[u][1]), s = /^(moor|rsr|flow|umb)$/.test(o.k) ? -Math.abs(r - c[u][2]) - 0.4 * y : z - 0.7 * r; if (s > m[u]) { m[u] = s; K.an[u] = [x, y, z]; } }
  }
  K.lb = Object.keys(L).map((u) => { const b = boxOf(u); if (!b) return null; const m = B.unit(u), hull = /^F10/.test(u) && u !== K.un.lq, fl = u === (K.fl || {}).u, vs = /^F[12]0/.test(u); const f = S.site ? 0 : Math.max(0, ...V.O.filter((o) => o.u === u && !o.yd).map((o) => K.E.get(o.id)[10])), q = K.an[u], w = S.site && way(u), cr = S.site && !hull && spot(u) === 'vessel' && (!fl || w) && crown(u); return { u, b, hull, own: (fl && !w && !small()) || spot(u) !== 'vessel', p: cr ? cr : fl ? (small() ? [b[3] - 28, 0, b[5] - 64] : [b[3] - 14, 0, b[5] - 32]) : [q[0], q[1], q[2] + f], t: vs ? code(u) : K.codes && spot(u) !== 'vessel' ? u : cut(((m && m.name) || u).replace(K.std && spot(u) === 'vessel' ? / & .*$/ : /$^/, ''), 26), n: vs && m ? m.name : '', at: spot(u) }; }).filter(Boolean);
  const by = S.x && bySec(); if (by) K.lb = (by === 'add' ? K.lb : []).concat(heads(boxOf, K.an).map((l) => { const hull = l.u === 'F10', q = K.an[l.at]; if (hull) { K.hb.F10 = Math.max(...Object.values(K.hb)); K.cx.F10 = [l.b[0], l.b[3]]; } return Object.assign(l, { hull, own: spot(l.at) !== 'vessel', p: S.site && way(l.at) ? crown(l.at) || q : q, n: '', at: spot(l.at) }); }));
  const one = S.o && (S.o.tag || S.o.it || S.o.k === 'eq') && S.o.box && S.o.box[0] < 1e8 && !SUBK.test(S.o.k) && S.o.gone !== 1 && S.o; if (one) { const b = moved(one, one.core || one.box); K.lb.push({ u: S.u, item: one, b, own: true, p: [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], t: one.tag || one.n, n: '', at: spot(S.u) }); }
  w.innerHTML = '<svg aria-hidden="true"><path/><path class="d"/><path class="s"/><path class="x"/></svg>' + K.lb.map((l) => '<div data-u="' + esc(l.u) + '"><b>' + esc(l.t) + '</b><span></span>' + bar(0, 0) + '</div>').join(''); K.lb.forEach((l, i) => { l.el = w.children[i + 1]; }); values(); callouts();
}
/** figures of the name tags on the chosen day */
export function values() {
  const B = K.B, T = S.T == null ? B.D0 : S.T;
  for (const l of K.lb || []) { l.d = null; const xt = S.x ? tagOf(l.u, l.item) : S.w === 'clash' && !l.item ? clashTag(l.u) : S.site && !l.item && (S.fd || S.mode === 'model') ? siteTag(l.u) : null; l.no = S.x ? !xt : S.w === 'clash' ? !l.item && !xt : !!S.fd && !l.item && !xt; if (xt) { const [, s, i] = l.el.children; l.v = l.q = null; l.c = xt.c; l.d = xt.d; l.rag = ''; s.textContent = xt.t; i.hidden = false; i.style.cssText = '--a:1;--p:1;--k:var(--' + xt.c + ')'; continue; } if (l.no) continue; if (l.item) { const w = !l.item.tag && B.k(workOf(l.item)), s = w ? { rag: '', t: GRP[groupOf(l.item)][1] + ' ' + pc(w.act, 0) } : tagState(l.item); l.v = l.q = null; l.c = ''; l.rag = s.rag; l.el.children[1].textContent = s.t; l.el.children[2].hidden = true; continue; } const m = B.unit(l.u), x = B.k(m), now = S.T == null && !S.plan, on = m && m.a && m.a.length, ow = S.site && /^(model|built)$/.test(S.mode), a = ow ? m && share([m], T, S.plan) : now ? x && x.act : on ? B.part(m.a, T, S.plan) : null, p = ow ? m && share([m], T, true) : now ? x && x.plan : on ? B.part(m.a, T, true) : null, [, s, i] = l.el.children; const sm = STAT[S.mode], g = (FIG[S.mode] || sm) && m; l.v = a; l.q = p; l.rag = a == null ? '' : R.prog(a, p); l.c = g ? (sm ? statTone(S.mode, { u: l.u }) : S.mode === 'cause' ? held(l.u) : cls(x, B.wgt[l.u])) : ''; s.textContent = g ? (S.mode === 'cause' ? (m.n ? word(l.u) : '–') : /–/.test(fig(m)[0]) ? '–' : fig(m)[0] + (/delay|float/.test(S.mode) ? ' d' : '')) : a == null ? '' : pc(a, 0); i.hidden = !g && a == null; i.dataset.rag = l.rag; i.style.cssText = g ? '--a:1;--p:1;--k:var(--' + l.c + ')' : '--a:' + clamp(a || 0, 0, 1).toFixed(3) + ';--p:' + clamp(p || 0, 0, 1).toFixed(3); }
}
/** what a tag has to say: days, findings or changes; else how far its area is behind plan */
const rank = (l) => (l.d != null ? l.d : (l.q || 0) - (l.v || 0));
/** tags on one line: keep the order, keep the distance, stay as close to the object as possible */
function spread(L, lo, hi) {
  const g = 7; L.sort((a, b) => a.x - b.x); while (L.length && L.reduce((s, l) => s + l.w + g, 0) > hi - lo) { const i = L.reduce((m, l, i) => (l.sel ? m : m < 0 || rank(l) < rank(L[m]) ? i : m), -1); if (i < 0) break; L.splice(i, 1); }      // no room: the areas closest to their plan go first
  let D = 0; const C = []; L.forEach((l, i) => { D += i ? (L[i - 1].w + l.w) / 2 + g : 0; l.D = D; let c = { s: l.x - D, n: 1 }; while (C.length && C[C.length - 1].s / C[C.length - 1].n > c.s / c.n) { const q = C.pop(); c = { s: q.s + c.s, n: q.n + c.n }; } C.push(c); });
  let k = 0; C.forEach((c) => { for (let i = 0; i < c.n; i++, k++) L[k].X = c.s / c.n + L[k].D; }); for (let i = L.length - 1, r = hi; i >= 0; i--) { L[i].X = Math.min(L[i].X, r - L[i].w / 2); r = L[i].X - L[i].w / 2 - g; } for (let i = 0, r = lo; i < L.length; i++) { L[i].X = Math.max(L[i].X, r + L[i].w / 2); r = L[i].X + L[i].w / 2 + g; } return L;
}
/** a leader runs from (X, e) to x: the height at x with which it passes below (k = 1) or above (k = -1) the tags in between */
const past = (L, X, e, x, m, k) => { const s = Math.sign(x - X), N = Math.abs(x - X); let M = k * m; for (const q of L) for (const c of [-0.5, 0.5]) { const n = (q.X + c * q.w - X) * s; if (n > 1 && n < N) M = Math.max(M, k * e + ((k > 0 ? q.Y + q.h : -q.Y) + 2 - k * e) * (N / n)); } return k * M; };
/** does the line from p to q run through the rectangle u = [x, y, width, height]? */
const thru = (p, q, u) => { let a = 0, b = 1; for (const i of [0, 1]) { const d = q[i] - p[i], s = u[i] + 3 - p[i], e = u[i] + u[i + 2] - 3 - p[i]; if (d) { a = Math.max(a, Math.min(s / d, e / d)); b = Math.min(b, Math.max(s / d, e / d)); } else if (s > 0 || e < 0) return false; } return a < b; };
const runs = (l, u) => l.ln.some((p, i) => i && thru(l.ln[i - 1], p, u));               // the leader of a tag
const B0 = () => K.B.mods.map((m) => m.u).filter((u) => way(u));                       // the modules on the quay
export function callouts() {
  if (!K || !K.lb || !K.E.vp || K.in) return; if (K.act) return; const { E, root } = K, W = K.cv.clientWidth, H = K.cv.clientHeight, pd = E.pad, far = K.std || small() ? 6 : 84, bot = H - (small() ? pd[3] : 8 + strip()), hi = W - (K.std ? 6 : small() ? 62 : 104), up = [], dn = [], own = [], used = [], sd = E.eye[1] < 0 ? -1 : 1, p0 = E.screen([-170, 0, 20]), p1 = E.screen([170, 0, 20]), dx = p1[0] - p0[0], sl = !K.std && Math.abs(dx) > 80 && p0[2] > 0 && p1[2] > 0 ? clamp((p1[1] - p0[1]) / dx, -0.32, 0.32) : 0, plan = E.cam.pitch > 1.1; clearTimeout(K.lt); root.removeAttribute('data-move');
  const cb = K.cb, left = (b) => !cb || [0, 1, 2].every((i) => Math.min(b[i + 3], cb[i + 3]) - Math.max(b[i], cb[i]) > 0.12 * (b[i + 3] - b[i])), on = (p) => (cb ? p.map((v, i) => clamp(v, cb[i], cb[i + 3])) : p);
  const it = K.lb.length && K.lb[K.lb.length - 1].item, yd = S.site && S.place === 'vessel', cl = yd && S.u && !K.far && way(S.u);
  for (const l of K.lb) {
    l.sel = l.item ? true : l.u === S.u && !it; l.r = l.via = null; if (it && l.u === S.u && !l.item) continue; const wy = yd && way(l.u); if (cl && !wy && !l.sel) continue; const c = l.hull ? (K.cx[l.u][0] + K.cx[l.u][1]) / 2 : (l.b[0] + l.b[3]) / 2, s = E.screen(on(l.hull ? [c, sd * K.hb[l.u], 5] : l.p)); if (l.no || !S.lab || (S.iso && S.u && !inUnit(l.u, S.u)) || !left(l.b) || !(s[2] > 0) || !(l.at === S.place || l.sel) || (S.mode === 'weight' && l.c === 'neutral' && !l.sel) || s[0] < 6 || s[0] > W - 6 || s[1] < 6 || s[1] > bot || (l.hull && plan && !S.cut)) continue;
    [l.x, l.y] = s; if (plan && wy && !l.item) l.x += wy[1] < 60 ? -7 : 7; if (l.el.toggleAttribute('data-sel', l.sel) !== l.was) { l.was = l.sel; l.el.firstChild.textContent = l.sel && l.n ? l.t + ' ' + l.n : l.t; } l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; if (l.own) own.push(l); else if (l.hull || (plan && (yd ? !wy : l.y > p0[1] + sl * (l.x - p0[0])))) { l.e = l.hull && !plan ? E.screen([c, sd * K.hb[l.u] * 0.9, DIM.KZ])[1] : Math.max(E.screen([c, 34, 14])[1], E.screen([c, -34, 14])[1]); dn.push(l); } else { l.e = !plan ? l.y : wy ? E.screen([c, QUAY.y1, QUAY.z])[1] : Math.min(E.screen([c, 34, 14])[1], E.screen([c, -34, 14])[1]); up.push(l); }
  }
  const sky = yd && !plan && !cl && up.length ? B0().map((u) => E.screen(crown(u) || [0, 0, 0])).map((s) => s[1] - sl * s[0]) : [], h = Math.max(0, ...K.lb.map((l) => l.h || 0)), a2 = Math.max(...dn.map((l) => l.e - sl * l.x)) + 18; let a1 = Math.min(...up.map((l) => l.e - sl * l.x), ...sky) - 22;
  const two = !K.std && $('.m3-two', root), tw = two ? two.offsetWidth + 22 : 0, room = (L) => L.reduce((s, l) => s + l.w + 7, tw) < hi, lo = tw && a1 + sl * tw - h < 50 && room(up) ? tw : 6; if (tw) used.push([8, 6, tw - 8, 40]);          // the switch above the scene keeps its place
  const fb = K.fl && S.place === 'vessel' && !(S.site && way(K.fl.u)) && boxOf(K.fl.u), f0 = fb && E.screen([fb[0], 0, fb[2]]), f1 = fb && E.screen([fb[3], 0, fb[5]]), flare = (y) => f0[0] + ((f1[0] - f0[0]) * (f0[1] - y)) / (f0[1] - f1[1]), tight = fb && (K.std || small()), y0 = tight ? Math.max(8, a1 - h / 2 + sl * f1[0]) : 0, rt = !K.std && !small() && a1 + sl * hi - h > 104 ? W - far : hi, end = tight && f1[1] < y0 && y0 < f0[1] ? Math.min(hi, flare(y0) - 16) : rt;          // in the report and on a phone the tags end before the flare
  // many tags over few places, as above the yard: two rows, and the leaders of the upper row run between the tags of the lower one
  let top = []; const all = up.slice(), wide = up.reduce((s, l) => s + l.w + 7, 0); if (!plan && !cl && up.length > 5 && (yd ? wide > 1.2 * (Math.max(...up.map((l) => l.x)) - Math.min(...up.map((l) => l.x)) + 60) : K.std && K.two && wide > end - lo)) { const L = up.splice(0).sort((a, b) => a.x - b.x); top = L.filter((l, i) => i % 2); up.push(...L.filter((l, i) => !(i % 2))); }
  const put = (l, e) => { l.Y = Math.max(l.X - l.w / 2 < tw - 8 ? 53 : 8, Math.min(a1 + sl * l.X - l.h - e, H - 60)); l.k = 1; if (l.Y + l.h + 4 > l.y && !l.sel) l.X = null; }, rows = (from) => { spread(up, from, end).forEach((l) => put(l, 0)); spread(top, tw && a1 + sl * tw - h * 2 < 62 && room(top) ? tw : 6, end).forEach((l) => put(l, h + 12)); }; rows(lo);
  if (top.some((l) => l.X != null && l.Y - (a1 + sl * l.X - l.h - h - 12) > 8)) { up.splice(0, up.length, ...all); top = []; rows(lo); }          // the upper row was pushed down onto the lower one
  const most = all.length ? all.reduce((m, l) => (rank(l) > rank(m) ? l : m)) : null; if (most && tw && lo < tw && (!(most.X != null && up.concat(top).includes(most)) || (small() && up.some((l) => l.X != null && l.Y - (a1 + sl * l.X - l.h) > 8)))) { up.splice(0, up.length, ...all); top = []; rows(tw); }          // no place below the switch for the tag that says most, or on a phone for all: the row begins beside it
  const row = up.filter((l) => l.X != null), dip = Math.max(0, ...row.map((l) => past(row.filter((q) => q !== l), l.X, l.Y + l.h, l.x, l.y - 2, 1) - l.y + 2)); if (dip > 0 && dip < 32) { a1 -= dip; row.forEach((l) => put(l, 0)); top.forEach((l) => l.X != null && put(l, h + 12)); }          // an object close below the row: the row goes up until its leader passes the tag beside it
  top.forEach((l) => { const L = up.filter((q) => q.X != null), a = L.filter((q) => q.x <= l.x).pop(), b = L.find((q) => q.x > l.x); l.via = a && b ? (a.X + a.w / 2 + b.X - b.w / 2) / 2 : a ? a.X + a.w / 2 + 6 : b ? b.X - b.w / 2 - 6 : l.X; });
  spread(dn, 6, small() ? hi : W - far).forEach((l) => { l.Y = Math.min(bot - l.h - 4, a2 + sl * l.X); l.k = -1; if (l.Y - 4 < l.y && !l.sel) l.X = null; });
  root.toggleAttribute('data-near', S.place !== 'vessel' || cl || a1 + sl * p0[0] < -40 || a1 + sl * p1[0] < -40);                 // close up the tags stand on the picture: then they need a ground
  const show = up.concat(top, dn).filter((l) => l.X != null); show.forEach((l) => used.push([l.X - l.w / 2, l.Y, l.w, l.h]));
  const lead = (l) => {                      // the leader leaves its tag so steeply that it passes below the tags beside it
    l.r = [l.X - l.w / 2, l.Y, l.w, l.h]; const e = l.own ? clamp(l.y, l.Y, l.Y + l.h) : l.k > 0 ? l.Y + l.h : l.Y, t = sl * (l.x - l.X), by = (k, X, y, x, m) => past(show.filter((q) => q !== l && q.k === l.k), X, y, x, m, k), m = l.k > 0 ? Math.min(by(1, l.X, e, l.x, e + Math.max(13, t + 8)), l.y - 2) : Math.max(by(-1, l.X, e, l.x, e + Math.min(-13, t - 8)), l.y + 2); l.ln = l.own ? [[l.x, l.y], [clamp(l.x, l.r[0], l.r[0] + l.w), e]] : [[l.x, l.y], [l.x, m], [l.X, e]]; if (l.via != null) { const v = a1 + sl * l.via; l.ln = [[l.x, l.y], [l.x, Math.min(past(up, l.via, v, l.x, v + Math.max(13, sl * (l.x - l.via) + 8), 1), l.y - 2)], [l.via, v], [l.via, past(up, l.X, e, l.via, v - h - 3, -1)], [l.X, e]]; }
  }; show.forEach(lead);
  // beside single objects: the free place that is close and hides least of the vessel
  const hide = !own.length || S.place !== 'field' ? [] : [-170, -120, -70, -20, 30, 80, 130].map((x) => { const P = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => E.screen([x + (i & 1) * 50, i & 2 ? 31 : -31, i & 4 ? 62 : DIM.KZ])), X = P.map((p) => p[0]), Y = P.map((p) => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)]; }), over = (a, b, g) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) + g) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) + g);
  const tower = (r) => { if (!fb || f0[1] - f1[1] < 20) return 0; const a = Math.max(r[1], f1[1]), b = Math.min(r[1] + r[3], f0[1]), x = [flare(a), flare(b)]; return a < b && Math.max(...x) > r[0] - 14 && Math.min(...x) < r[0] + r[2] + 14 ? 90 : 0; };          // a tag does not cover the flare
  const fq = fb && own.find((l) => l.u === K.fl.u && !l.item), fp = fq && [[fq.x, fq.y], ...[0.75, 0.85, 0.6, 0.45, 0.93].map((t) => [f0[0] + (f1[0] - f0[0]) * t, f0[1] + (f1[1] - f0[1]) * t])].find((p) => !used.some((u) => p[0] > u[0] - 6 && p[0] < u[0] + u[2] + 6 && p[1] > u[1] - 6 && p[1] < u[1] + u[3] + 6)); if (fp) [fq.x, fq.y] = fp;          // the leader of the flare starts at a point of the tower that no tag covers
  const cuts = (l, r) => { const p = [l.x, l.y], q = [clamp(l.x, r[0], r[0] + r[2]), clamp(l.y, r[1], r[1] + r[3])]; return used.filter((u) => thru(p, q, u)).length + show.filter((o) => runs(o, r)).length; };          // tags under the leader, leaders under the tag
  own.sort((a, b) => b.sel - a.sel || a.y - b.y).forEach((l) => {
    let best = 1e9; for (const d of [26, 48, 76, 110, 150]) for (let i = 0; i < 12; i++) { const t = (i * Math.PI) / 6, X = l.x + Math.cos(t) * (d + l.w / 2), Y = l.y - Math.sin(t) * (d + l.h / 2) - l.h / 2, r = [X - l.w / 2, Y, l.w, l.h]; if (r[0] < 6 || r[0] + l.w > hi || Y < 6 || Y + l.h > bot || used.some((u) => over(r, u, 7))) continue; const c = d + 14 * (1 - Math.sin(t)) + tower(r) + 80 * cuts(l, r) + hide.reduce((s, h) => s + over(r, h, 0), 0) / 40 + own.reduce((s, o) => s + (o !== l && o.x > r[0] - 6 && o.x < r[0] + l.w + 6 && o.y > Y - 6 && o.y < Y + l.h + 6 ? 60 : 0), 0); if (c < best) { best = c; l.X = X; l.Y = Y; } }
    if (best < 1e9) { used.push([l.X - l.w / 2, l.Y, l.w, l.h]); show.push(l); lead(l); }
  });
  for (const l of show) for (const q of show) if (q !== l && l.r && q.r && (runs(l, q.r) || over(l.r, q.r, -1) > 0)) (q.sel || (!l.sel && rank(l) <= rank(q)) ? l : q).r = null;          // what still crosses in a low scene: the tag with less to say goes
  const f = (v) => v.toFixed(1), d = ['', '', '']; for (const l of show) {
    if (!l.r) continue; const q = 'M' + l.ln.map((p) => f(p[0]) + ' ' + f(p[1])).join('L'); d[l.sel ? 2 : 0] += q; d[1] += 'M' + f(l.x) + ' ' + f(l.y) + 'h.01'; l.el.style.transform = 'translate(' + Math.round(l.r[0]) + 'px,' + Math.round(l.r[1]) + 'px)'; }
  K.sq = S.x && frame((p) => E.screen(p), W, bot); d.push((K.sq || []).map((c) => 'M' + c.map(f).join(' ')).join('')); for (const l of K.lb) l.el.toggleAttribute('data-on', !!l.r); $$('.m3-lb path', root).forEach((e, i) => e.setAttribute('d', d[i]));
  if (K.sq && S.x.sq !== S.x.at && !calm()) { const e = $('.m3-lb .x', root); if (e.animate) e.animate([{ opacity: 0, transform: 'scale(1.35)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' }); } if (S.x) S.x.sq = K.sq && S.x.at;
}
/** the camera has moved: tags leave at once and come back where they belong when it stands still */
function follow(E) {
  if (!K || !K.cv.clientWidth) return; const s = [E.vp.map((v) => v.toFixed(5)), K.cv.clientWidth, K.cv.clientHeight].join(); if (s === K.ls) return; const first = !K.ls; K.ls = s; cube(); over(); if (first) return callouts(); K.root.setAttribute('data-move', ''); clearTimeout(K.lt); K.lt = setTimeout(callouts, E.still ? 20 : 90); if (K.in) walked(true);
}
/** direction cube: shows how the vessel lies, a click turns to that side */
const FACE = { Bow: [[1, 0, 0], 0], Stern: [[-1, 0, 0], Math.PI], Port: [[0, 1, 0], Math.PI / 2], Stbd: [[0, -1, 0], -Math.PI / 2], Top: [[0, 0, 1]], Keel: [[0, 0, -1]] };
function cube() {
  const { yaw: w, pitch: q } = K.E.cam, cy = Math.cos(w), sy = Math.sin(w), cp = Math.cos(q), sp = Math.sin(q), f = [cy * cp, sy * cp, sp], r = [-sy, cy, 0], u = [-cy * sp, -sy * sp, cp], P = (v) => [dot(v, r) * 21, -dot(v, u) * 21], k = (Math.round(w / (Math.PI / 2)) * Math.PI) / 2; let s = '';
  for (const [name, [n]] of Object.entries(FACE)) { const v = dot(n, f); if (v < 0.03) continue; const b = n[2] ? [-Math.cos(k) * n[2], -Math.sin(k) * n[2], 0] : [0, 0, 1], a = [b[1] * n[2] - b[2] * n[1], b[2] * n[0] - b[0] * n[2], b[0] * n[1] - b[1] * n[0]], A = P(a), B = P(b), C = P(n), c = (i, j) => (C[0] + i * A[0] + j * B[0]).toFixed(1) + ',' + (C[1] + i * A[1] + j * B[1]).toFixed(1), m = (e) => (e / 21).toFixed(3); s += '<polygon data-c="' + name + '" points="' + [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)].join(' ') + '"/>' + (v < 0.3 ? '' : '<text transform="matrix(' + [m(A[0]), m(A[1]), m(-B[0]), m(-B[1]), C[0].toFixed(1), C[1].toFixed(1)].join() + ')" y="4">' + name + '</text>'); }
  $('.m3-cube', K.root).innerHTML = s;
}
function turn(name) {
  const [, w] = FACE[name], e = K.E, o = w == null ? { yaw: (Math.round(e.cam.yaw / (Math.PI / 2)) * Math.PI) / 2, pitch: name === 'Top' ? 1.5 : -0.35 } : { yaw: w, pitch: 0.05 };
  if (S.place === 'vessel' && !S.u) { S.view = ''; state(); fly(ship(), Object.assign({ margin: 1.05 }, o)); } else { const c = Object.assign({}, e.cam, o); e.go(c, calm() ? 0 : e.span(c)); }
}
/** the name tag under a point: tags let the pointer through, so turning and zooming work on top of them */
const tagAt = (p, m) => S.lab && p && K.lb && !K.root.hasAttribute('data-move') && K.lb.find((l) => l.r && p[0] > l.r[0] - m && p[0] < l.r[0] + l.r[2] + m && p[1] > l.r[1] - m && p[1] < l.r[1] + l.r[3] + m);
function hover(h, p) {
  if (ruling()) return probe(h, p);
  const t = $('.m3-tip', K.root), c = p && S.w === 'clash' && !S.x && !K.E.busy() && under(p); if (c) { K.cv.toggleAttribute('data-hit', true); if (K.ho !== c || t.hidden) { K.ho = c; t.innerHTML = clashTip(c); t.hidden = false; } t.style.transform = 'translate(' + Math.min(p[0] + 16, K.cv.clientWidth - 250) + 'px,' + (p[1] + 18) + 'px)'; return; } const l = tagAt(p, 1), o = !l && h && at(h.id), B = K.B; K.cv.toggleAttribute('data-hit', !!(l || (o && o.u))); if (!p || !(l || (o && o.u)) || K.E.busy()) { t.hidden = true; return; } const id = l ? l.u + l.t : o.id;
  if (K.ho !== id || t.hidden) {
    K.ho = id; const u = B.unit(l ? l.u : o.u), x = B.k(l ? u : workOf(o)), it = l ? l.item : o.tag ? o : null, s = S.x ? hint(l, o) : S.site ? hintOf(l, o) : it && it.tag ? tagState(it).t : '', nm = it && it.tag ? record(it.tag).n : o && o.n; t.innerHTML = '<b>' + esc(l && !it ? (u ? u.name : l.u) : (it && it.tag) || o.block || o.yb || o.n) + '</b>' + (l && !it ? '' : '<span>' + esc((it || (o && o.block) ? nm + ' · ' : '') + (u ? u.name : S.u)) + '</span>') + (s ? '<span>' + esc(s) + '</span>' : x ? '<span>' + pc(x.act) + ' · plan ' + pc(x.plan) + ' · ' + pp(x.vr) + '</span>' : ''); t.hidden = false;
  }
  ahead(l ? l.u : o.u); t.style.transform = 'translate(' + Math.min(p[0] + 16, K.cv.clientWidth - 250) + 'px,' + (p[1] + 18) + 'px)';
}

/* ---------------- picture for print and reports ---------------- */
/** the scene with its name tags; key = with a title and the colour key below it */
function snap(key) {
  const { E, B, root, cv } = K; E.now(); callouts();                                                               // the scene in its final quality
  const pic = E.sheet(), z = pic.width / cv.clientWidth, w = cv.clientWidth, h = cv.clientHeight - (small() ? E.pad[3] : 0), st = (e) => getComputedStyle(e), v = (n) => st(skin()).getPropertyValue('--' + n).trim(), fam = st(root).fontFamily, c = document.createElement('canvas'), g = c.getContext('2d'), leg = key ? Array.from($('.m3-leg', root).children) : [], at = []; let lx = 16, ly = 0;
  for (const e of leg) { const i = $('i', e); g.font = (i ? '400' : '600') + ' 12px ' + fam; const n = g.measureText(e.textContent).width + (i ? 18 : 0); if (lx > 16 && lx + n > w - 16) { lx = 16; ly += 20; } at.push([lx, ly]); lx += n + 16; }
  const m = S.u && B.unit(S.u), k = B.k(m || B.all), o = $('.m3-tl output', root).children, now = S.T == null && !S.plan, date = o[0].textContent + (now ? '' : ' · ' + o[2].textContent + ' ' + o[1].textContent), done = k && now ? pc(k.act) + ' complete, plan ' + pc(k.plan) : '', big = '600 15px ' + fam, wide = (f, s) => { g.font = f; return g.measureText(s).width; };
  let name = (S.site ? 'Site condition, ' : '') + (m ? m.name + ' · ' + S.u : S.site ? 'FPSO and yard' : 'FPSO and field') + (S.tag ? ' · ' + S.tag : ''); const room = w - 56 - wide('400 13px ' + fam, date), two = done && wide(big, name + ' – ' + done) > room ? 20 : 0; if (!two && done) name += ' – ' + done; while (name.length > 8 && wide(big, name) > room) name = name.slice(0, -2).trimEnd() + '…';
  const F0 = key ? 74 + ly + two : 0;
  c.width = Math.round(w * z); c.height = Math.round((h + F0) * z); g.scale(z, z); g.drawImage(E.sheet(), 0, 0, w * z, h * z, 0, 0, w, h); g.textBaseline = 'middle';
  const text = (s, x, y, col, f) => { g.font = f + ' ' + fam; g.fillStyle = col; g.fillText(s, x, y); return x + g.measureText(s).width; }, box = (x, y, a, b, col) => { g.fillStyle = col; g.fillRect(x, y, a, b); }, ink = v('text'), soft = v('text-2');
  if (S.lab && !ruling()) for (const l of K.lb) if (l.r) {
    const [x, y, a, b] = l.r; g.globalAlpha = l.sel ? 1 : 0.55; g.strokeStyle = ink; g.lineWidth = 1; g.beginPath(); l.ln.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); g.globalAlpha = 1; g.fillStyle = ink; g.beginPath(); g.arc(l.x, l.y, 2.5, 0, 7); g.fill();
    box(x, y, a, b, l.sel ? ink : v('m3-sheet')); const [n, q] = l.el.children; text(n.textContent, x + 4, y + 10, l.sel ? v('surface') : ink, '600 12px'); if (l.v == null && !l.c && !l.item) continue; text(q.textContent, x + 4, y + 25, l.sel ? v('surface') : ink, '400 12px'); if (l.item) continue; const m = 42, e = y + b - 7; if (l.c) { box(x + 4, e, m, 3, v(l.c)); continue; } box(x + 4, e, m, 3, v('m3-rest')); box(x + 4, e, m * clamp(Math.max(l.v, l.q || 0), 0, 1), 3, v({ ok: 'neutral', warn: 'warn', crit: 'crit' }[l.rag] || 'neutral')); box(x + 4, e, m * clamp(l.v, 0, 1), 3, l.sel ? v('surface') : v('chart-actual'));
  }
  over(g); if (K.sq) { g.strokeStyle = v('crit'); g.lineWidth = 2.5; for (const c of K.sq) { g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(c[2], c[3]); g.lineTo(c[4], c[5]); g.stroke(); } }
  if (key) {
    box(0, h, w, F0, v('surface')); box(0, h, w, 1, v('border'));
    text(name, 16, h + 24, ink, '600 15px'); if (two) text(done, 16, h + 45, soft, '400 13px'); g.textAlign = 'right'; text(date, w - 16, h + 24, soft, '400 13px'); g.textAlign = 'left';
    leg.forEach((e, j) => { let x = at[j][0]; const i = $('i', e), y = h + 44 + two + at[j][1]; if (i) { const s = st(i); g.strokeStyle = s.borderTopColor; g.lineWidth = 1; const hx = { late: ['sv-3', 'sv-h'], nx: ['nx', 'nx-h'] }[i.dataset.k]; if (hx) { box(x, y, 12, 12, v(hx[0])); g.save(); g.beginPath(); g.rect(x, y, 12, 12); g.clip(); g.strokeStyle = v(hx[1]); g.lineWidth = 2; g.beginPath(); for (let q = -12; q < 24; q += 5) { g.moveTo(x + q, y + 12); g.lineTo(x + q + 12, y); } g.stroke(); g.restore(); } else box(x, y, 12, 12, s.backgroundColor); g.strokeRect(x + 0.5, y + 0.5, 11, 11); x += 18; } text(e.textContent, x, y + 6.5, i ? soft : ink, (i ? '400' : '600') + ' 12px'); });
  }
  return c;
}
/** background of a picture on paper */
const PRINT = { id: 2, bg: [1, 1, 1], bg2: [1, 1, 1], paper: [1, 1, 1], haze: 0, spot: 0, vig: 0 };
/** state of the page for a picture on paper: everything is drawn and nothing is chosen */
const BARE = () => ({ mode: 'model', lay: new Set(Object.keys(LAY)), cut: false, lift: false, lab: true, plan: false, T: null, u: '', o: null, tag: '', bk: '', iso: false, pick: '', lvl: -1, sec: null, off: new Set(), one: false, free: false, site: false, fd: '', tab: 'prog', cue: null, x: null, w: '', c: null });
/** prepares the scene for pictures on paper: light colours, tags as in the report; meanwhile the screen shows the last picture. Gives the function that puts everything back */
function dress() {
  const eye = spotIn(); if (eye) leave(true); const { E, cv, root } = K, was = Object.assign({}, S), cam = Object.assign({}, E.goal() || E.cam), pad = E.pad.slice(), css = cv.style.cssText, cover = document.createElement('canvas'), n = $('.m3-lb', root), rest = E.cb.rest, calmly = E.still, near = root.hasAttribute('data-near');
  const pic = E.sheet(); cover.width = pic.width; cover.height = pic.height; cover.getContext('2d').drawImage(pic, 0, 0); cover.className = 'm3-cover'; pic.after(cover); K.std = true; E.still = true; E.quick(true); E.cb.rest = null; n.classList.add('ui-paper'); n.style.cssText = '--m3-sheet:var(--surface);opacity:0'; E.th = Object.assign(theme(false), PRINT); colours(); showPart(); showClash(); E.beside('rule', null);
  return () => {
    K.std = false; K.pd = K.two = K.codes = null; E.quick(false); E.still = calmly; E.cb.rest = rest; n.classList.remove('ui-paper'); n.style.cssText = ''; root.toggleAttribute('data-near', near); E.dpr = 0; cv.style.cssText = css; const p = S.place; Object.assign(S, was); if (S.place !== p) paint(true); E.pad = pad;
    E.th = theme(dark()); colours(); slice(); mark(); paint(true); showPart(); showClash(); over(); E.go(cam, 0); labels(); state(); legend(); const m = E.frames, t0 = Date.now(), t = setInterval(() => { if (E.frames > m || Date.now() - t0 > 4000) { clearInterval(t); cover.remove(); } }, 60); if (eye && root.isConnected) again(eye);
  };
}
/** sets the scene for one picture: w × h in the units of the page, z pixels for each, s = what differs from the bare page, v = view, pad = free margins, two = tags in two rows where one is too short, codes = numbers in place of names on the tags */
function pose(q) {
  const { E, cv } = K; E.dpr = q.z; K.pd = q.pad || null; K.two = q.two; K.codes = q.codes; cv.style.cssText = 'width:' + q.w + 'px;height:' + q.h + 'px'; Object.assign(S, BARE(), q.s); paint(true); slice();
  if (S.u) { flyTo(S.u, null, 0); if (q.snug) snug(q.snug); } else { const v = q.v || front(); view(v, 0); if (v === 'iso' && !K.yd) fly(ship(), { yaw: -1.02, pitch: 0.27, margin: 1.02 }, 0); }
  mark(); paint(true); slice(); labels();
}
/** the whole vessel from its usual side, the same from every window, device and theme: w × h in the units of the page, z pixels for each. x = view of the exposure that colours it. Everything on the screen is as before afterwards */
/** the chosen area as large as the free space allows, m = margin, from the side it is seen from now */
function snug(m) { const c = K.E.cam, mine = (o) => o && o.u === S.u && o.gone !== 1 && o.yd !== 'c', b = S.site && stood(mine), L = b ? [b] : K.V.O.filter((o) => mine(o) && o.box && o.box[0] < 1e8).map((o) => moved(o)); const sub = spot(S.u) === 'field', line = /^F70/.test(S.u) && sub; if (L.length) fly(L, { yaw: line ? -2.4 : c.yaw, pitch: line ? 0.62 : c.pitch, margin: m, min: S.site && sub ? 70 : 20 }, 0); }
/** box of the parts that stand there: the points of the drawing whose turn in the order of assembly has come */
function stood(mine) {
  const { D, V, E } = K, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; let last = -1, lim = -1, s = null;
  for (let v = 0; v < D.nv; v++) { const i = D.o[v * 2]; if (i !== last) { last = i; s = mine(V.O[i]) ? E.get(i) : null; lim = !s || s[5] < 0.5 || s[4] <= 0 ? -1 : s[4] >= 0.9999 ? 65535 : 65535 * s[4]; } if (D.o[v * 2 + 1] > lim) continue; for (let a = 0; a < 3; a++) { const q = D.p[v * 3 + a] + s[8 + a]; if (q < b[a]) b[a] = q; if (q > b[a + 3]) b[a + 3] = q; } }
  return b[0] < 1e8 && b;
}
export function still(w, h, z, x) { const back = dress(); try { pose({ w, h, z, s: { x } }); return snap(); } finally { back(); } }
/** several pictures, one after the other, L = list as for pose, with u = area that is drawn in full detail. each(canvas, shot, i) is awaited in between; false ends it. The helpers draw, so the page stays alive.
    halt() true ends it at once, without waiting for the picture that is in work. The page must stay open; in a tab in the background it waits */
export async function shots(L, each, halt) {
  stop(); play(false); const k = K, { E } = K, back = dress(), nap = (ms) => new Promise((f) => setTimeout(f, ms)), here = () => { if (K !== k || !k.root.isConnected) throw new Error('The page was left.'); };
  const until = async (f, ms) => { let t = Date.now(); while (!f() && !(halt && halt()) && Date.now() - t < ms) { if (document.hidden) { while (document.hidden) await nap(300); t = Date.now(); } await nap(12); here(); } return f(); };
  try {
    for (let i = 0; i < L.length; i++) {
      const q = L[i]; pose(q); load(q.u || ''); await until(() => ((K.F || {}).u || '') === (q.u || ''), 15000); slice(); mark(); paint(true); await until(() => E.done(), 9000); here(); if ((halt && halt()) || (await each(snap(), q, i)) === false) break;
    }
  } finally { if (K === k) back(); }
}
function save() {
  snap(true).toBlob((b) => { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = 'ADH_3D_' + (S.u || 'FPSO') + '_' + K.B.iso(S.T == null ? K.B.D0 : S.T) + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); A.toast('Picture saved', { tone: 'ok' }); }, 'image/png');
}
/** on paper a still picture with its name tags takes the place of the live scene */
addEventListener('beforeprint', () => { if (!K || !K.root.isConnected || $('.m3-img', K.root)) return; const c = snap(); c.className = 'm3-img'; K.root.prepend(c); });
addEventListener('afterprint', () => { if (K) $$('.m3-img', K.root).forEach((c) => c.remove()); });

/* ---------------- start ---------------- */
function shell() {
  const r = document.createElement('section'); r.className = 'm3'; r.setAttribute('aria-label', '3D model'); r.setAttribute('data-panel', small() ? 'off' : 'on');
  const tp = !matchMedia('(hover:none)').matches, b = (x, icon, tip, name) => '<button type="button" class="ui-iconbtn' + (name ? ' m3-t' : '') + '" data-x="' + x + '" aria-label="' + (name || tip) + '"' + (tp ? ' data-tip="' + tip + '"' : '') + '>' + ic(icon) + (name ? '<span>' + name + '</span>' : '') + '</button>';
  r.innerHTML = '<div class="m3-bar"><div class="m3-mode" role="group" aria-label="What the colours show"><span aria-hidden="true">Show</span>' + Object.keys(MODE).map((k) => '<button type="button" data-m="' + k + '">' + ic('m3-' + k) + MODE[k][0] + '</button>').join('') + '</div>' +
    '<div class="m3-side" role="group" aria-label="View">' + b('expo', 'm3-spot', 'What is late and what helps', 'Exposure') + '<i class="m3-sep"></i><div class="ui-dd">' + b('say', 'speaker', 'The status in spoken words', 'Briefing') + '<div class="ui-pop m3-pop m3-talk" hidden role="dialog" aria-label="Briefing"></div></div><div class="ui-dd">' + b('views', 'm3-cam', 'Standard views', 'View') + '<div class="ui-pop m3-pop" hidden role="dialog" aria-label="Views">' + Object.keys(VIEW).map((k) => '<button type="button" data-v="' + k + '">' + VIEW[k][0] + '</button>').join('') + '<p class="m3-pop__t">Render style</p>' + LOOK.map((n, i) => '<button type="button" data-lk="' + (2 - i) + '">' + n + '</button>').join('') + '<hr><label class="hub-check"><input type="checkbox" data-x="card"> Draw with the graphics card</label><button type="button" data-x="save">Save picture</button></div></div><div class="ui-dd">' + b('layers', 'materials', 'Choose what is drawn', 'Layers') + '<div class="ui-pop m3-pop" hidden role="dialog" aria-label="Layers">' + Object.keys(LAY).map((k) => '<label class="hub-check"><input type="checkbox" data-l="' + k + '"> ' + LAY[k][0] + '</label>').join('') + '<hr><label class="hub-check"><input type="checkbox" data-x="lift"> Raise modules not lifted in yet</label><label class="hub-check"><input type="checkbox" data-x="lab"> Name tags</label></div></div>' + b('kit', 'm3-tools', 'Tools') + '<i class="m3-sep"></i>' + b('home', 'home', 'Whole vessel') + b('panel', 'm3-panel', 'Panel') + '</div></div>' +
    '<div class="m3-scene"><canvas tabindex="0" role="application" aria-label="3D model of the FPSO. Drag to turn, scroll to zoom, select an object to see its record."></canvas><div class="ui-seg m3-two" role="group" aria-label="Model"><button type="button" data-site="0">Design</button><button type="button" data-site="1">Site <i></i></button></div><div class="m3-lb" aria-hidden="true"></div><svg class="m3-ov" aria-hidden="true"></svg><svg class="m3-cube" viewBox="-44 -44 88 88" aria-hidden="true"></svg><div class="m3-tip" hidden></div><p class="m3-note" role="status" hidden>Drawing details</p><div class="m3-in"></div>' + kit(tp) + '<div class="m3-mt" role="region" aria-label="Measure" hidden></div></div><div class="m3-leg"></div>' +
    '<aside class="m3-panel" aria-label="Areas and details"></aside>' +
    '<div class="m3-tl">' + b('play', 'm3-play', 'Play the schedule') + '<output></output><div class="m3-tl__c"></div><input type="range" step="1" aria-label="Date"><div class="ui-seg m3-pl" role="group" aria-label="Schedule"><button type="button" data-pl="0">Forecast</button><button type="button" data-pl="1">Baseline</button></div>' + b('now', 'calendar', 'Back to the data date') + '</div>';
  return r;
}
function wire() {
  const { root: r, E, B } = K; for (const [n, f] of [['click', onPanel], ['input', onInput], ['change', onInput]]) $('.m3-panel', r).addEventListener(n, f); $('.m3-panel', r).addEventListener('pointerover', (e) => { const b = e.target.closest('[data-u]'); ahead(b ? b.dataset.u : ''); }); $$('[data-m]', r).forEach((b) => { b.onclick = () => { if (S.x) stop(); else taken(); tint(b.dataset.m); }; }); $$('[data-site]', r).forEach((b) => { b.onclick = () => { stop(); model(b.dataset.site === '1'); }; }); $$('[data-v]', r).forEach((b) => { b.onclick = () => { if (S.u) select(''); view(b.dataset.v); K.pop.views.close(); }; }); $$('[data-l]', r).forEach((b) => { b.onchange = () => { if (b.checked) S.lay.add(b.dataset.l); else S.lay.delete(b.dataset.l); paint(); }; });
  $$('[data-lk]', r).forEach((b) => { b.onclick = () => { E.look = +b.dataset.lk; paint(); state(); K.pop.views.close(); }; });
  $('canvas', r).addEventListener('pointerdown', () => r.removeAttribute('data-kit'));
  const X = { rule: () => { if (S.w) tool(S.w); if (S.x) hide(); clear(); rule(!ruling()); }, take: () => tool('take'), clash: () => tool('clash'), kit: () => { r.toggleAttribute('data-kit'); }, expo: () => { rule(false); expose(true); }, home: () => { select(''); S.iso = false; view('iso'); }, cut: () => { S.cut = !S.cut; paint(); }, in: () => { if (K.in) leave(); else enter(S.u && K.can.has(S.u) ? S.u : (K.F || {}).u || nearest()); }, lift: () => { S.lift = !S.lift; paint(); if (S.place !== 'vessel') view('iso'); else if (!S.u) fly(ship(), { margin: 1.05 }); labels(); }, lab: () => { S.lab = !S.lab; callouts(); }, panel: () => { r.setAttribute('data-panel', r.getAttribute('data-panel') === 'off' ? 'on' : 'off'); curve(); E.go(Object.assign({}, E.cam, { pad: pads() }), calm() || !small() ? 0 : 380); }, save: () => { K.pop.views.close(); save(); }, card: () => E.useCard($('[data-x=card]', r).checked), play: () => play(!K.pl), now: () => clock(null, false) };
  $$('[data-x]', r).forEach((b) => { const f = X[b.dataset.x]; if (f) b[b.type === 'checkbox' ? 'onchange' : 'onclick'] = () => { f(); if (b.closest('.m3-kit')) r.removeAttribute('data-kit'); state(); }; }); for (const k of ['say', 'views', 'layers', 'sec', 'anim']) { const b = $('[data-x=' + k + ']', r), p = b.nextElementSibling; K.pop[k] = A.popover(b, p, { onOpen: () => { A.tip.hide(); if (k === 'sec' || k === 'anim') clear(); if (k === 'say') menu(p); else if (k === 'anim') films(p); } }); }
  $('.m3-mt', r).addEventListener('click', onRule); $('.m3-anim', r).addEventListener('click', (e) => { const b = e.target.closest('[data-an]'); if (b) film(b.dataset); });
  const sc = $('.m3-sec', r); sc.addEventListener('click', onSect); sc.addEventListener('input', onSect); $('[data-x=sec]', r).addEventListener('click', sect); sect();
  $$('[data-pl]', r).forEach((b) => { b.onclick = () => { S.plan = b.dataset.pl === '1'; time(S.T == null ? B.D0 : S.T); state(); }; }); const t = $('.m3-tl input', r); t.min = B.span[0]; t.max = B.span[1]; t.oninput = () => { play(false); const v = +t.value; time(Math.abs(v - B.D0) < (B.span[1] - B.span[0]) / 160 ? B.D0 : v); };
  E.cb.click = (h, p, e) => { if (ruling()) return tap(h, p, e); const l = tagAt(p, e && e.pointerType === 'touch' ? 6 : 1); if (S.w === 'clash' && !S.x) return struck(h && at(h.id), l, p); if (S.x) return hit(l || (h && at(h.id)), !!l); if (l) { if (!l.item) select(l.u, null, 'data'); return; } const o = h && at(h.id), pick = () => { S.hit = spotOn(h, o, p); select(o.u, o, '3d', o.yb); }; clearTimeout(K.wt); if (!o || !o.u) { if (S.u && !K.in) select(''); return; } if (K.in) K.wt = setTimeout(() => { if (K && K.in) pick(); }, 260); else pick(); }; E.cb.dbl = (h, p) => { clearTimeout(K.wt); if (ruling()) return dbl(); if (K.in) return tour(null, h, p);          /* two clicks walk there, one click chooses */ if (S.x || S.w === 'clash' || tagAt(p, 1)) return; const o = h && at(h.id); if (o && o.u) { S.hit = spotOn(h, o, p); select(o.u, o, '3d', o.yb); flyTo(o.u, o.k === 'eq' || o.it || o.yb ? o : null); } }; E.cb.hover = hover; E.cb.card = () => { if (K && K.E === E) state(); }; E.cb.down = () => { $('.m3-tip', r).hidden = true; }; E.cb.frame = follow; E.cb.rest = focus; E.cb.key = (e) => { if (key(e)) e.stopPropagation(); else if (e.key === 'Escape') { e.stopPropagation(); if (!undo()) leave(); } };
  $('.m3-leg', r).onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; S.pick = S.pick === b.dataset.k ? '' : b.dataset.k; paint(); legend(); if (S.x) info(); }; $('.m3-cube', r).onclick = (e) => { if (e.target.dataset.c) turn(e.target.dataset.c); };
  r.addEventListener('keydown', K.key = (e) => { if (e.defaultPrevented) return; if (key(e)) return e.stopPropagation(); if (e.key !== 'Escape') return; if (undo()) return e.stopPropagation(); if (K.in) leave(); else if (S.x) { if (S.x.at) into(null); else hide(); } else if (S.w) { if (S.c && S.c.at) struck(); else tool(S.w); } else if (S.tag || S.o || S.bk) select(S.u, null, ''); else if (S.u) select(''); else return; e.stopPropagation(); });
}
/** module that is closest to the middle of the picture */
const nearest = () => { const t = K.E.cam.t; let u = '', m = 1e9; for (const k of K.can) { const b = K.mod[k] && K.mod[k].k !== 'flare' && boxOf(k); if (!b) continue; const d = Math.hypot((b[0] + b[3]) / 2 - t[0], (b[1] + b[4]) / 2 - t[1]); if (d < m) { m = d; u = k; } } return u; };
/** the page fills the window below the top bar */
function size(r) { const h = Math.max(420, Math.round(innerHeight - $('#main', document).getBoundingClientRect().top - scrollY)); r.style.setProperty('--m3-h', h + 'px'); r.toggleAttribute('data-low', small() && h < 636); r.toggleAttribute('data-short', small() && h < 702); }          // low: the tool column of a phone has no room for all its tools; short: none below the column for the bar of the walk
function fit() { if (K && K.root.isConnected) { size(K.root); K.sz = sized(K.cv); curve(); K.E.pad = pads(); if (K.in) plan(); K.E.draw(); } }
const sized = (cv) => cv.clientWidth + ' ' + cv.clientHeight;
/** the scene has another size: the window, the menu, or the question panel beside the page. A view of the whole is fitted again; one that was turned by hand, or that shows one thing, stays */
function resized() { if (!K || !K.root.isConnected || K.std) return; const k = K, E = k.E, again = () => { if (K !== k) return; if (E.goal()) { k.rs = setTimeout(again, 150); return; } if (!S.u && S.view && !E.mine && !(S.x && S.x.at)) view(S.view, 0); }; fit(); clearTimeout(k.rs); k.rs = setTimeout(again, 180); }
const themed = () => { if (!K || K.std) return; K.E.th = theme(dark()); colours(); paint(true); };

/** remembers for some days that the graphics card of this device failed (a crash of the page counts too), so that the next visit starts without it. mem() asks, mem('') forgets */
const mem = (v) => {
  try { const k = 'adh:model-card', L = localStorage; if (v === undefined) { const q = JSON.parse(L.getItem(k) || 'null'); return q && Date.now() < q.t ? q.w : ''; } if (!v) L.removeItem(k); else L.setItem(k, JSON.stringify({ w: v, t: Date.now() + { try: 1, slow: 1, late: 1, off: 999 }[v] * 864e5 || Date.now() + 7 * 864e5 })); } catch (_) { /* no memory in this frame */ }
  return '';
};
async function build(main, ctx) {
  const root = shell(), wait = document.createElement('div'); wait.className = 'm3-wait'; wait.innerHTML = '<div class="ui-spin" aria-hidden="true"></div><p>Building the model…</p>'; root.appendChild(wait); main.replaceChildren(root); size(root);
  const B = await bind(ctx.scope); if (ctx.isCurrent()) await new Promise((f) => setTimeout(f, 30)); if (!ctx.isCurrent()) return null;           // let the page show the note first
  const lo = small() || (navigator.hardwareConcurrency || 8) < 4, V = vessel(Object.assign({ q: lo ? 0 : 1 }, B.spec)); field(V, B.fieldSpec);
  order(V.O); const n1 = V.O.length; yard(V);
  const D = V.M.done(); D.n1 = n1; const cv = $('canvas', root), E = engine(cv, Object.assign({ mem }, lo ? { px: 1.1e6, smooth: 6, shade: 28, near: 16, sun: 1024, help: 3, gpx: 2.4e6, gsun: 1536, gsky: 512 } : {})); D.shut = shut(V.O); V.O.forEach((o) => { o.id = o.i; o.box = D.box[o.i]; o.gone = o.yd ? 1 : 0; });
  K = { root, cv, E, V, D, B, scope: ctx.scope, tok: tok(), un: B.spec.unit, pop: {}, mod: {}, has: {}, lb: null, lo, F: null, want: '', mesh: new Map(), job: new Map(), can: drawable(B), in: null, cs: '' }; B.mods.forEach((x) => { K.mod[x.u] = x; }); V.O.forEach((o) => { if (o.u) K.has[o.u] = 1; }); K.fl = B.mods.find((x) => x.k === 'flare'); K.lastKp = Math.max(...V.O.filter((o) => o.k === 'pipe' && o.kp != null).map((o) => o.kp), 0);
  (HUB.out || (HUB.out = {})).model = K; K.hand = hand(K);
  E.still = calm(); E.th = theme(dark()); colours(); E.load(D, V.O.length); wire(); const k = K, ro = window.ResizeObserver && new ResizeObserver(() => { if (K !== k || !root.isConnected) return ro.disconnect(); low(); if (cv.clientWidth && k.sz && sized(cv) !== k.sz && !k.rz) k.rz = setTimeout(() => { k.rz = 0; if (K === k) resized(); }, 40); }); if (ro) ro.observe(cv); k.sz = sized(cv); setTimeout(denser, 500, k);
  return wait;
}
/** the plant of every area for the picture of the whole vessel (dense.js). It is drawn in a thread of its own while the light drawing is on the screen; without threads the light drawing stays */
async function denser(k) {
  const live = () => K === k && k.root.isConnected, { B, D, E } = k; let w = null, url = '', tm = 0; const end = () => { clearTimeout(tm); if (w) w.terminate(); if (url) URL.revokeObjectURL(url); w = null; }, wait = (ms) => { clearTimeout(tm); tm = setTimeout(() => { tm = setTimeout(() => { end(); E.more = false; }, 1500); }, ms); };          // no sign of life, or no drawing after a minute: the light one stays. Two steps, because the device may just have been asleep
  try {
    const m = await HUB.loadModule('plant'); if (!live()) return; url = URL.createObjectURL(new Blob([m.code], { type: 'text/javascript' })); w = new Worker(url); 
    w.onerror = (e) => { e.preventDefault(); end(); E.more = false; }; w.onmessage = ({ data: d }) => { if (!d) { wait(60000); return; } end(); if (K !== k || d.count !== k.V.O.length) { E.more = false; return; } d.n1 = D.n1; d.shut = D.shut; E.upgrade(d); }; E.more = true; wait(4000); w.postMessage(plain({ sp: tables(k, k.lo ? 0 : 1), fs: B.fieldSpec, top: k.lo ? 0 : 2 }));
  } catch (_) { end(); E.more = false; }
}
document.addEventListener('adh:theme', () => setTimeout(themed, 0)); addEventListener('resize', resized);
/** the print button of the hub asks here what to print, on every other page it prints the page */
document.addEventListener('click', (e) => { if (!K || !K.root.isConnected || !(e.target.closest && e.target.closest('#hubPrint'))) return; e.preventDefault(); e.stopImmediatePropagation(); printing(S.u); }, true);

/** the project data of all contracts without the drawing, for questions on any page: gives a function that runs f with it */
const tok = () => (HUB.session || {}).token; let every = null;
export async function withAll(sc = 'ALL') {
  let k = K && K.scope === sc && K.tok === tok() && K.B.full ? K : null; if (!k) {
    if (!every || every.tok !== tok() || every.sc !== sc) { const e = every = { tok: tok(), sc, p: bind(sc).then(async (B) => { await B.more(); return { B, V: { O: [] }, root: document.createElement('div'), has: Object.fromEntries(Object.keys(B.U).concat(Object.keys(B.F)).map((u) => [u, 1])) }; }) }; e.p.catch(() => { if (every === e) every = null; }); } k = await every.p;
  }
  return (f) => { const was = K; K = k; try { return f(); } finally { K = was; } };
}

document.addEventListener('keydown', (e) => { if (K && K.key && K.root.isConnected && e.target === document.body) K.key(e); });          // the panel was drawn again and nothing on the page has the focus
let todo = null;                                            // a command that waits for the page to open
HUB.register('model', {
  brief,
  /** the tables of the model, read before somebody opens it; most of the other pages share them */
  prepare: (sc) => withAll(sc),
  /** something to do on the model, said or typed; from another page the model is opened first */
  meeting: reviewing,
  run(c) { if (K && K.root.isConnected) return command(c); todo = { c, t: Date.now() }; location.hash = '#/model'; return null; },
  /** shows a place and reads its status; false when this contract has no work there */
  tell(k, tag) { const v = { chg: 'week', rec: 'recover' }[k]; if (v) { if (!K || !K.root.isConnected) return false; command({ do: v }); return true; } if (k === 'x') { if (!K || !K.root.isConnected) return false; if (S.x) here1(); else expose(true); return true; } const m = K && K.root.isConnected && K.B.unit(k); if (!m || !K.B.k(m)) return false; quietly(() => select(k, objOf(k, { tag }), 'data', '', tag && K.B.d.tag[tag] ? tag : '')); read([here()], true); return true; },
  resolve: (c) => K && resolve(K.B, c),
  async render(main, ctx) {
    stop(); const q = ctx.q || {}, vw = VIEW[q.view] ? q.view : '', meet = q.show === 'review', xp = SHOW[meet ? 'decisions' : q.show], had = S.x; if (S.x && !xp) { S.mode = S.x.was.mode; S.x = null; } if (MODE[q.mode]) { S.mode = q.mode; S.pick = S.fd = ''; } const real = q.show === 'site';            // ?mode= colour, ?view= camera
    const k = decodeURIComponent(HUB.route().path.split('/')[1] || ''), old = K && K.scope === ctx.scope && K.tok === tok() && K.root.querySelector('canvas'); let wait = null;
    if (old) { main.replaceChildren(K.root); fit(); themed(); } else { if (K) { K.E.end(); K.hand.then((h) => h && h.stop()); K = null; } S.u = ''; S.o = null; S.T = null; S.plan = false; S.iso = false; S.tag = S.bk = S.st = S.pick = ''; S.lvl = -1; S.sec = null; S.one = false; S.off.clear(); S.x = null; S.fd = S.sr = ''; S.site = real; S.side = real ? 'site' : S.side === 'site' ? 'areas' : S.side; if (!MODE[S.mode]) S.mode = 'model'; wait = await build(main, ctx); if (!wait) return; fit(); }
    if (old && real) model(true, !!k);
    if (!old) S.view = vw || front(); state(); time(S.T, true); K.ls = ''; const r = k && resolve(K.B, k), first = !old;
    if (first) { for (const o of K.V.O) K.E.set(o.i, { fill: o.u ? 0 : 1, alpha: o.yd ? 0 : 1 }); K.E.commit(true); paint(calm()); view(r ? 'iso' : S.view, 0); if (!calm()) { const c = Object.assign({}, K.E.cam); K.E.cam = Object.assign({}, c, { yaw: c.yaw - 0.5, pitch: c.pitch + 0.16, dist: c.dist * 1.5 }); K.E.go(c, 950); } }
    labels(); if (r) { const tag = q.tag || r.tag; quietly(() => { select(r.u, objOf(r.u, Object.assign({}, r, q)), 'data', r.block || q.block, tag && K.B.d.tag[tag] ? tag : ''); if (q.inside) enter(r.u); }); } else { if ((S.u || S.w) && !k) select(''); if (old && vw) view(vw); info(); legend(); }
    if (xp && !S.x) { const u = navigator.userActivation, t = HUB.talk; expose(xp === 'late' && !had && !(u && !u.hasBeenActive) && !(t && t.cur), xp); } else if (xp) turnTo(xp); const pn = { clashes: 'clash', quantities: 'take' }[q.show]; if (pn && S.w !== pn) tool(pn);          // a link shows it at once; the round needs a click before, and silence
    if (wait) { wait.classList.add('is-out'); setTimeout(() => wait.remove(), 400); const B = K.B; (K.tables = B.more()).then(() => { if (!K || K.B !== B) return; const yd = K.yd; paint(); if (S.site && K.yd !== yd && !K.E.mine && !S.x) { if (S.u) flyTo(S.u, S.o); else if (S.place === 'vessel') view(S.view); } labels(); info(); legend(); if (K.news) K.news(); ready(); }); }
    if (meet && !reviewing() && !(navigator.userActivation && !navigator.userActivation.hasBeenActive)) todo = { c: { do: 'review' }, t: Date.now() };          // a link into the meeting: without a click before, the list of decisions with its button is shown
    if (todo) { const c = todo; todo = null; if (Date.now() - c.t < 3e4) command(c.c); }
  },
});
