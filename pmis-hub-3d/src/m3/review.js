/* The weekly review: a guided meeting on the model. It leads through the position, the last week, the largest exposures, the path to first gas, one way to recover, and the decisions.
   It speaks and then waits at every step, so there is time to talk; the model stays free to use in between. What is agreed is written down at the step it belongs to, and the last step makes the report. */
import { S, K, F, $, esc, ic, info, paint, labels, legend, small } from './page.js';
import { expose, late, turnTo } from './expo.js';
import { play, ready, stop, step } from './say.js';
import { T, words } from './brief.js';
import { report } from './paper.js';
import * as rec from './recover.js';
import * as chg from './change.js';
import * as act from './todo.js';

let R = null, busy = false;                                 // L steps, n decisions noted, form = the entry is open, D = what was typed by step and is not saved yet, mine = place that was pulled forward by the review itself
const wait = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

/** the steps that the data has something to say about. step = its name, idea = the proposal that belongs to it */
function agenda() {
  const Q = late(), c = chg.result(1), r = rec.result(), L = [], put = (step, q) => L.push(Object.assign({ step }, q)), at = (step, r, idea) => r && put(step, { k: r.k, tag: r.tag, x: 'at', r, idea });
  put(['Position', 'Posisi proyek'], { k: '', x: 'pos' });
  if (c) { put(['The last week', 'Seminggu terakhir'], { k: '', x: 'chg', v: 'chg', r: null }); const b = c.bad[0]; if (b) put(['Largest setback of the week', 'Penurunan terbesar minggu ini'], { k: b.k, x: 'chg', v: 'chg', r: b, idea: 'chg:' }); }
  const s = Q.sec[0], a = s && (Q.area.find((x) => x.k.slice(0, 3) === s.k) || s); at(['Largest delay', 'Keterlambatan terbesar'], a, 'sec:'); at(['Module lift-in', 'Pengangkatan modul'], Q.blk.find((x) => x.l), 'lift:'); at(['Most urgent order', 'Order paling mendesak'], act.urgent(), 'po:');
  if (r) { put(['What decides the date', 'Penentu tanggal'], { k: '', x: 'rec', v: 'rec', r: null, idea: 'plan:' }); if (r.rows.length || r.gains().length) put(['A way to recover', 'Opsi recovery'], { k: '', x: 'rec', v: 'rec', idea: ['sim:', 'rec:'], go: option }); }
  put(['Decisions', 'Keputusan'], { k: '', x: 'act', v: 'act', r: null }); return L;
}
/** the step of the recovery: what is simulated already, else the step that wins the most, two weeks earlier */
async function option() { turnTo('rec', true); const r = rec.result(), q = this; if (r.rows.length) { q.r = rec.rowOf(r.rows[0].k); return; } const k = r.gains()[0].k; R.mine = k; q.r = rec.rowOf(k); await rec.begin(q.r, null); }

/** starts the meeting; everything it needs is read first, so no step has to wait */
export async function review() {
  if (busy) return; busy = true; const A = window.ADH, t = A.toast('Preparing the weekly review…', { timeout: 0 });
  try {
    ready().then((m) => m.talk.unlock()); stop(); if (!S.x) expose(false, 'late'); chg.back(1); await wait(Promise.all([words(), ready(), K.tables, act.load(), rec.load(), chg.load()]), 25000); const s = chg.sim(); if (s && s.p) await wait(s.p, 8000);
    if (!K || !K.root.isConnected || !S.x) return; R = { n: 0, form: false, D: {}, mine: '' }; R.L = agenda(); play(R.L, true, { title: ['Weekly review', 'Rapat mingguan'], row, end });
  } finally { busy = false; t.close(); }
}
/** a decision was dictated while the review runs; null = without a text: the entry opens */
export function noted(q) { if (!R) return; const n = $('.m3-say__r', K.root); if (!n) return; if (q) { R.n++; R.form = false; } else R.form = true; row(n, R.at); step(0); if (!q) $('[name=t]', n).focus(); }
/** the review was closed: a simulation that it made by itself and that nobody came back to is taken away again */
function end(i) { const r = R; R = null; if (r && r.mine && i < r.L.length - 1) { const s = rec.sim(), p = s && s.pulls && s.pulls.find((x) => x.k === r.mine); if (p && p.d === 14) rec.pull(r.mine, 0); } }

/* ---------------- the row below the text: note a decision, next step ---------------- */
const idea = (q) => { const I = [].concat(q.idea || []); return I.length ? act.suggest().find((x) => I.some((i) => x.id.startsWith(i))) : null; };
/** what stands in the entry, before it is drawn again */
function draft(n) { const f = $('form', n), v = f && f.elements; if (f && R.form) R.D[R.at] = Object.assign({ was: f._p }, Object.fromEntries(['t', 'who', 'due'].map((k) => [k, v[k].value]))); }
function row(n, i) {
  const q = R.L[i], z = R.L[i + 1], own = act.mayWrite(), b = (w, c, h) => '<button type="' + (w === 'save' ? 'submit' : 'button') + '" class="ui-btn ui-btn--sm' + c + '" data-w="' + w + '">' + h + '</button>'; draft(n); if (R.at !== i) R.form = !!R.D[i]; R.at = i; n.className = 'm3-say__r';
  if (!R.form) {
    n.innerHTML = (own ? b('new', '', ic('plus', 'sm') + T('Note a decision', 'Catat keputusan')) : '') + '<span role="status">' + (R.n ? T(R.n === 1 ? '1 decision noted' : F.int(R.n) + ' decisions noted', F.int(R.n) + ' keputusan dicatat') : '') + '</span>' + (z ? b('next', ' ui-btn--primary', small() ? T('Next', 'Lanjut') + ic('chevron-right', 'sm') : '<span>' + T('Next: ', 'Lanjut: ') + esc(T(...z.step)) + '</span>' + ic('chevron-right', 'sm')) : b('pdf', ' ui-btn--primary', ic('reports', 'sm') + T('Report (PDF)', 'Laporan (PDF)')));
  } else {
    const p = idea(q), f = (k, l, a) => '<label data-f="' + k + '"><span>' + l + '</span><input class="ui-input" name="' + k + '" ' + a + '></label>'; n.innerHTML = '<form>' + f('t', T('Decision', 'Keputusan'), 'type="text" maxlength="500" required autocomplete="off" value="' + esc(p ? p.t : '') + '"') + f('who', T('Owner', 'Penanggung jawab'), 'type="text" maxlength="80" autocomplete="off" list="m3-own"') + f('due', T('Due', 'Tenggat'), 'type="date"') + b('save', ' ui-btn--primary', T('Save', 'Simpan')) + b('drop', '', T('Cancel', 'Batal')) + '</form>';
    const D = R.D[i], v0 = n.firstChild.elements; n.firstChild._p = p ? p.t : ''; if (D) ['t', 'who', 'due'].forEach((k) => { v0[k].value = D[k]; });
    n.firstChild.onsubmit = (e) => { e.preventDefault(); const v = e.target.elements, t = v.t.value.trim(); if (!t) return; const u = q.k && K.B.unit(q.k), same = p && p.t === t; act.add({ t, who: v.who.value.trim(), due: v.due.value, k: u ? q.k : p ? p.k : '', n: u ? u.name : p ? p.n : '', id: same ? p.id : '' }); R.n++; again(n, i, 'new'); act.redraw(); };
    n.firstChild.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); again(n, i, 'new'); } };
  }
  n.onclick = (e) => { const x = e.target.closest('[data-w]'), w = x && x.dataset.w; if (w === 'new') { R.form = true; row(n, i); step(0); const t = $('[name=t]', n); t.focus(); t.select(); } else if (w === 'drop') again(n, i, 'new'); else if (w === 'next') step(1); else if (w === 'pdf') report(); };
}
const again = (n, i, w) => { R.form = false; delete R.D[i]; row(n, i); step(0); const b = $('[data-w=' + w + ']', n); if (b) b.focus({ preventScroll: true }); };
