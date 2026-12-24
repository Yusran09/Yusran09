/* The status of the project, a section, an area or one item in plain sentences, English or Indonesian. Every figure is the one of the panel, the
   statistics or the Executive Summary; what is not in the tables gives no sentence.
   A sentence has two forms: c for the screen, exact and in the words of a report, and s for the voice, the way a colleague would say it. */
import { S, K, F, C, R, groupOf, inUnit, withAll, info } from './page.js';
import { record } from './contents.js';
import { total, rowsOf, punchOf } from './stats.js';
import { tell, brief as xbrief } from './expo.js';

let l = 'en', busy = false, W = null, alt = false;                                            // language of the text that is being written; busy: a table is still loading; alt: every second place of a round is worded in another way
let tx, T, num, pct, pts, days, tons, date, money, list, cap, said, tagged, gap, against, plus, full, two, shift, three, stand, trend;
export { tx, T, num, pct, pts, days, date, money, plus, two, shift, tagged, alt, list, cap };
/** numbers, dates and the way they are said come with the question panel, so that both speak alike */
export const words = async () => { const m = await HUB.loadModule('ask'); if (!W) { W = m.words; ({ tx, T, num, pct, pts, days, tons, date, money, list, cap, said, tagged, gap, against, plus, full, two, shift, three, stand, trend } = W); } return m; };
const GN = { en: ['structure', 'equipment', 'piping', 'electrical and instrument work', 'other work'], id: ['struktur', 'peralatan', 'perpipaan', 'listrik dan instrumen', 'pekerjaan lain'] };
const STEP = { 'Not awarded': ['not awarded', 'belum diberikan'], PO_AWARD: ['awarded', 'sudah diberikan'], VDR_APPROVED: ['vendor data approved', 'data vendor disetujui'], MAT_RECEIVED: ['material received', 'material diterima'], FABRICATION: ['fabrication', 'fabrikasi'], FAT: ['factory test', 'uji pabrik'], SHIPPED: ['shipped', 'dalam pengiriman'], DELIVERED: ['delivered', 'terkirim'] };

/* ---------------- lists of places ---------------- */
/** areas of the model with work in this scope, one section or all */
export const areas = (f) => Object.values(K.B.U).filter((u) => K.has[u.k] && !/-A00$/.test(u.k) && K.B.k(u) && (!f || u.f === f)).sort((a, b) => (a.k < b.k ? -1 : 1));
export const sections = () => Object.keys(K.B.F).filter((f) => areas(f).length).sort();
/** a name the way one says it: without the sizes behind it, a list with "and" */
export const nm = (u) => (u.k.length === 3 ? u.name.replace(/\s+(\d+\s?in|±|≈|incl\.)(\s|\d).*$/, '').replace(/,\s*([^,]+)$/, T(' and $1', ' dan $1')) : u.name);
/** the subject "work on …"; some disciplines already have that word in their name */
const job = (n) => (!n ? T('Work on the project', 'Pekerjaan proyek') : T(/^(other|electrical and instrument) work /.test(n.c), /^pekerjaan /.test(n.c)) ? cap(n) : T(tx`Work on ${n}`, tx`Pekerjaan ${n}`));
/** earned value that is missing against the plan */
const lack = (m) => Math.min(m.p, m.b) - m.e, part = (m) => (lack(m) / K.B.all.b) * 100;
/** the areas that hold the project back most: largest share of the gap first; without a gap the largest delay */
export const worst = () => { const L = areas(), B = K.B, a = L.filter((u) => B.k(u).vr < -0.05).sort((p, q) => lack(q) - lack(p)).slice(0, 5); return a.length ? a : L.filter((u) => B.k(u).delay > 0).sort((p, q) => B.k(q).delay - B.k(p).delay).slice(0, 5); };

/* ---------------- figures of the Executive Summary (loaded when first asked for) ---------------- */
export const exec = () => { const B = K.B; if (!B.ex) { B.ex = {}; const f = (e) => { B.ex = { e, on: 1 }; if (K && K.B === B) { if (S.x) info(); if (K.news) K.news(); } }; Promise.resolve().then(() => HUB.exec.compute(B.scope)).then(f, () => f(null)); } if (!B.ex.on) busy = true; return B.ex.e; };
const tot = (m, k) => { if (!rowsOf(m, k)) { busy = true; return null; } return total(m, k); };

/* ---------------- sentences ---------------- */
/** the text of a stop. q = {k area, section or '' = project; tag, bk block, g discipline; kind: late, end; x stop of the exposure}; returns {L sentences, wait: a table is still loading}
    sentence: id, c, s, f figure of the strip {n name, v value, t note, r status, w its word when it is not one of the usual three, a done, p plan}, q what the model shows {m colours, g discipline, t items} */
export function text(q, lang, long) {
  l = lang; W.setLang(lang); busy = false; alt = (q.i || 0) % 2 === 0 && q.i > 0; const B = K.B, L = [], add = (id, x, f, c) => { if (x) L.push({ id, c: x.c ?? x, s: said(x.s ?? x), f, q: c || {} }); }, m = q.k ? B.unit(q.k) : B.all, x = B.k(m);
  if (q.x) { if (!B.full) busy = true; if (tell(add, q)) busy = true; } else if (q.kind === 'end') end(add, q); else if (!x) add('no', T(tx`There is no work for ${m ? m.name : q.k} in this contract scope.`, tx`Tidak ada pekerjaan untuk ${m ? m.name : q.k} dalam lingkup kontrak ini.`));
  else if (q.tag) item(add, q, m, x, long); else if (q.bk) block(add, q, m, x, long); else if (q.g != null && B.k(m.g[q.g])) group(add, q, m, x, long); else if (!q.k) project(add, q, x, long); else unit(add, q, m, x, long);
  return { L, wait: busy };
}
/** heading of a stop for the strip and the copied text */
export const title = (q) => { const B = K.B, u = q.k && B.unit(q.k), n = u ? u.name : B.scope === 'ALL' ? T('Whole project', 'Seluruh proyek') : (B.d.con[B.scope] || {}).contract_name || B.scope; return q.v ? [W.date(B.dd, 1), T(...{ chg: ['Changes', 'Perubahan'], rec: ['Recovery simulation', 'Simulasi recovery'], act: ['Decisions', 'Keputusan'] }[q.v])] : q.x && q.x !== 'at' ? [W.date(B.dd, 1), T('Exposure', 'Eksposur')] : q.tag ? [q.tag, record(q.tag).n] : q.bk ? [q.bk, T('Hull block', 'Blok lambung')] : [q.k ? q.k + (q.k.length > 3 ? ' · ' + B.fname(q.k.slice(0, 3)) : '') : (HUB.data.meta || {}).project || '', (q.g != null ? GN[l][q.g][0].toUpperCase() + GN[l][q.g].slice(1) + ', ' : '') + n]; };

function progress(add, n, x, c) {
  const f = { n: T('Progress', 'Progres'), v: pct(x.act).c, t: T('plan ', 'rencana ') + pct(x.plan).c, r: R.prog(x.act, x.plan), a: x.act, p: x.plan }, q = Object.assign({ m: 'prog' }, c);
  if (full(x.act)) return add('act', n ? T(tx`${cap(n)} is complete.`, tx`${cap(n)} sudah selesai.`) : T(tx`All work is complete.`, tx`Semua pekerjaan sudah selesai.`), f, q);
  if (x.act < 0.0005) return add('act', x.plan < 0.0005 ? T(tx`${job(n)} has not started yet, as planned.`, tx`${job(n)} belum dimulai, sesuai rencana.`) : T(tx`${job(n)} has not started. The plan is ${pct(x.plan)}.`, tx`${job(n)} belum dimulai. Rencana ${pct(x.plan)}.`), f, q);
  const same = pct(x.act).c === pct(x.plan).c ? 0 : x.vr;                          // no gap where both figures read the same
  add('act', two(T(tx`${n ? tx`Progress of ${n}` : 'Overall progress'} is ${pct(x.act)}, against a plan of ${pct(x.plan)}. That is ${gap(same)}.`, tx`${n ? tx`Progres ${n}` : 'Progres keseluruhan'} mencapai ${pct(x.act)}, rencana ${pct(x.plan)}. ${cap(tx`${gap(same)}`)}.`), stand(n ? cap(n) : T('Overall progress', 'Progres keseluruhan'), x.act, x.plan, same, alt)), f, q);
}
function finish(add, x, c) {
  if (full(x.act) || !x.fc) return; const s = x.spi == null ? '' : num(x.spi, 2);
  add('fc', two(T(tx`${s ? tx`SPI is ${s}. ` : ''}The forecast finish is ${date(x.fc)}${against(x.delay)}.`, tx`${s ? tx`SPI ${s}. ` : ''}Perkiraan selesai ${date(x.fc)}${against(x.delay)}.`), alt ? T(tx`The finish moves to ${date(x.fc)}${shift(x.delay)}.${s ? tx` The SPI is ${s}.` : ''}`, tx`Selesainya jadi ${date(x.fc)}${shift(x.delay)}.${s ? tx` SPI-nya ${s}.` : ''}`) : T(tx`${s ? tx`The SPI is ${s}. ` : ''}It's now expected to finish on ${date(x.fc)}${shift(x.delay)}.`, tx`${s ? tx`SPI-nya ${s}. ` : ''}Perkiraan selesainya sekarang ${date(x.fc)}${shift(x.delay)}.`)), { n: T('Forecast finish', 'Perkiraan selesai'), v: date(x.fc, 1), t: [plus(x.delay), s && 'SPI ' + s.c].filter(Boolean).join(' · '), r: R.delay(x.delay) }, Object.assign({ m: 'delay' }, c));
}
function critical(add, x, c) {
  if (!x.open) return; const o = num(x.open), n = num(x.crit), f = x.tf == null ? '' : T(tx` The lowest float is ${num(x.tf)} ${Math.abs(x.tf) === 1 ? 'day' : 'days'}.`, tx` Float terendah ${num(x.tf)} hari.`);
  add('crit', two(x.open === 1 ? T(tx`The only open activity is ${x.crit ? '' : 'not '}critical.${f}`, tx`Satu-satunya aktivitas yang belum selesai ${x.crit ? 'berstatus' : 'tidak'} kritis.${f}`) : x.crit === x.open ? T(tx`All ${o} open activities are critical.${f}`, tx`Semua ${o} aktivitas yang belum selesai berstatus kritis.${f}`) : x.crit ? T(tx`${n} of ${o} open activities ${x.crit === 1 ? 'is' : 'are'} critical.${f}`, tx`${n} dari ${o} aktivitas yang belum selesai berstatus kritis.${f}`) : T(tx`None of the ${o} open activities is critical.${f}`, tx`Tidak ada yang kritis dari ${o} aktivitas yang belum selesai.${f}`), x.open > 1 && x.crit && x.crit < x.open ? T(tx`Of the ${o} activities still open, ${n} ${x.crit === 1 ? 'is' : 'are'} critical.${f}`, tx`Dari ${o} aktivitas yang belum selesai, ${n} sudah kritis.${x.tf == null ? '' : tx` Float paling rendahnya ${num(x.tf)} hari.`}`) : 0),
    { n: T('Critical activities', 'Aktivitas kritis'), v: n.c + T(' of ', ' dari ') + o.c, t: x.tf == null ? '' : 'float ' + num(x.tf).c + T(' d', ' hari'), r: x.crit ? 'crit' : 'ok' }, Object.assign({ m: 'float' }, c));
}
/** the discipline with the largest gap; very small ones do not count */
function weakest(add, m) {
  const B = K.B, G = m.g.map((g, i) => ({ i, x: B.k(g), b: g.b })).filter((g) => g.x && g.b >= m.b * 0.05).sort((a, b) => a.x.vr - b.x.vr), w = G[0]; if (G.length < 2 || w.x.vr > -0.05) return; const n = GN[l][w.i];
  const r = (v) => Math.round(v * 100), [a, p] = three(w.x.act, w.x.plan, r(w.x.plan) - r(w.x.act)); add('disc', two(T(tx`The discipline furthest behind is ${n}, at ${pct(w.x.act)} against a plan of ${pct(w.x.plan)}.`, tx`Disiplin yang paling tertinggal adalah ${n}, ${pct(w.x.act)} terhadap rencana ${pct(w.x.plan)}.`), alt ? T(tx`The discipline to watch is ${n}, at ${a} percent instead of ${p}.`, tx`Disiplin yang perlu dikejar, ${n}. Baru ${a} persen dari rencana ${p}.`) : T(tx`By discipline, the biggest gap is in ${n}. That's at ${a} percent, and it should be at ${p}.`, tx`Kalau per disiplin, paling ketinggalan di ${n}. Baru ${a} persen, harusnya sudah ${p}.`)), { n: n[0].toUpperCase() + n.slice(1), v: pct(w.x.act).c, t: T('plan ', 'rencana ') + pct(w.x.plan).c, r: R.prog(w.x.act, w.x.plan), a: w.x.act, p: w.x.plan }, { m: 'prog', g: w.i });
}
/** the first of the drivers in the panel: critical, then the longest delay */
export const main = (m) => { const a = m.a.filter((v) => !v.done && v.ef && v.f0).sort((p, q) => q.crit - p.crit || q.ef - q.f0 - (p.ef - p.f0))[0]; return a && a.ef > a.f0 ? a : null; };
export function driver(add, m, said) {
  const B = K.B, a = main(m), d = a ? a.ef - a.f0 : 0; if (!a) return;
  const u = B.d.act[a.id] || {}, own = [(B.d.area[u.area_code] || {}).area_name, (B.U[u.area_code] || {}).name].filter(Boolean), n = m.k.length > 3 ? own.reduce((s, w) => s.replace(w, ''), a.n).replace(/\s+/g, ' ').replace(/–\s*–/, '–').trim() : a.n;
  add('drv', two(T(tx`The main driver is “${n}”. It is forecast to finish on ${date(B.iso(a.ef))}, ${days(d)} late.`, tx`Pemicu utamanya adalah “${n}”. Perkiraan selesai ${date(B.iso(a.ef))}, terlambat ${days(d)}.`), alt ? T(tx`What holds it back is “${n}”.`, tx`Yang bikin telat, “${n}”.`) : T(tx`The main reason is “${n}”${d === said ? '' : tx`, ${days(d)} late`}.`, tx`Penyebab utamanya “${n}”${d === said ? '' : tx`, telat ${days(d)}`}.`)), { n: T('Main driver', 'Pemicu utama'), v: plus(d), t: a.id, r: a.crit ? 'crit' : R.delay(d) }, { m: 'float', g: a.g });
}
/** work now and in the next four weeks */
function ahead(add, m) {
  const D = K.B.D0, O = m.a.filter((a) => !a.done), a = O.filter((v) => v.as != null && v.as <= D).length, b = O.filter((v) => v.ef > D && v.ef <= D + 28).length; if (!O.length) return;
  add('next', two(T(tx`${a ? num(a) : 'No'} ${a === 1 ? 'activity is' : 'activities are'} in progress, and ${b ? num(b) : 'none'} ${b === 1 || !b ? 'is' : 'are'} due to finish in the next 4 weeks.`, tx`${a ? tx`${num(a)} aktivitas sedang berjalan` : 'Belum ada aktivitas yang berjalan'}, dan ${b ? num(b) : 'tidak ada yang'} dijadwalkan selesai dalam 4 minggu ke depan.`), a && b ? T(tx`${num(a)} ${a === 1 ? 'activity is' : 'activities are'} running right now, and ${num(b)} should finish in the next 4 weeks.`, tx`Sekarang ada ${num(a)} aktivitas yang jalan, dan ${num(b)} dijadwalkan selesai dalam 4 minggu ke depan.`) : 0), { n: T('Next 4 weeks', '4 minggu ke depan'), v: num(b).c + T(' to finish', ' selesai'), t: num(a).c + T(' in progress', ' berjalan'), r: '' }, { m: 'built' });
}
function supply(add, k) {
  const t = tot('po', k), n = t && t.n; if (!n) return; const late = new Set(rowsOf('po', k).filter((r) => !r.done && r.fl < 0).map((r) => r.id)), I = new Set((K.B.d.tagL || []).filter((r) => late.has(r.po_no)).map((r) => r.tag_no));
  add('po', t.d === n ? (n === 1 ? T(tx`Its purchase order is delivered.`, tx`Purchase order sudah terkirim.`) : T(tx`All ${num(n)} purchase orders are delivered.`, tx`Semua ${num(n)} purchase order sudah terkirim.`)) : two(T(tx`${num(t.d)} of ${num(n)} purchase orders are delivered, and ${t.late ? num(t.late) : 'none'} ${t.late > 1 ? 'are' : 'is'} forecast after the need date.`, tx`${num(t.d)} dari ${num(n)} purchase order sudah terkirim, dan ${t.late ? num(t.late) : 'tidak ada yang'} diperkirakan tiba setelah tanggal kebutuhan.`), T(tx`Of ${num(n)} orders, ${num(t.d)} ${t.d === 1 ? 'is' : 'are'} in, and ${t.late ? num(t.late) : 'none'} will come after the date we need ${t.late === 1 ? 'it' : 'them'}.`, tx`Dari ${num(n)} order, ${num(t.d)} sudah datang, dan ${t.late ? num(t.late) : 'tidak ada yang'} bakal datang lewat dari tanggal butuhnya.`)),
    { n: T('Orders delivered', 'Order terkirim'), v: num(t.d).c + T(' of ', ' dari ') + num(n).c, t: num(t.late).c + T(' late', ' terlambat'), r: t.late ? 'crit' : 'ok', a: t.d / n }, I.size ? { m: 'po', t: I } : { m: 'po', g: 1 });
}
/** hull blocks and modules: erected, lifted in, weight */
function build(add, m) {
  const B = K.B, k = m.k, Q = (B.d.blkL || []).filter((b) => inUnit(b.area_code || '', k)), M = Object.keys(B.lift).filter((u) => inUnit(u, k)); if (!B.full) { if (Q.length || B.mods.some((u) => inUnit(u.u, k))) busy = true; return; }
  if (Q.length) { const e = Q.filter((b) => (B.block[b.block_no] || {}).erected).length, n = Q.length; add('blk', e === n ? T(tx`All ${num(n)} hull blocks are erected.`, tx`Semua ${num(n)} blok lambung sudah terpasang.`) : T(tx`${num(e)} of ${num(n)} hull blocks are erected.`, tx`${num(e)} dari ${num(n)} blok lambung sudah terpasang.`), { n: T('Blocks erected', 'Blok terpasang'), v: num(e).c + T(' of ', ' dari ') + num(n).c, r: '', a: e / n }, { m: 'built', g: 0 }); }
  if (M.length > 1) {
    const on = M.filter((u) => B.lift[u].act).length, N = M.filter((u) => !B.lift[u].act && (B.lift[u].plan || B.lift[u].bl)).sort((a, b) => ((B.lift[a].plan || B.lift[a].bl) < (B.lift[b].plan || B.lift[b].bl) ? -1 : 1))[0], v = N && B.lift[N], d = v && (v.plan || v.bl);
    add('lift', two(T(tx`${num(on)} of ${num(M.length)} modules are lifted in.${v ? tx` Next is ${B.unit(N).name}, planned for ${date(d)}${against(v.slip)}.` : ''}`, tx`${num(on)} dari ${num(M.length)} modul sudah diangkat.${v ? tx` Berikutnya ${B.unit(N).name}, direncanakan ${date(d)}${against(v.slip)}.` : ''}`), T(tx`${num(on)} of ${num(M.length)} modules are up.${v ? tx` ${B.unit(N).name} is next, on ${date(d)}${shift(v.slip)}.` : ''}`, tx`Dari ${num(M.length)} modul, ${num(on)} sudah diangkat.${v ? tx` Berikutnya ${B.unit(N).name}, ${date(d)}${shift(v.slip)}.` : ''}`)), { n: T('Modules lifted in', 'Modul terangkat'), v: num(on).c + T(' of ', ' dari ') + num(M.length).c, r: '', a: on / M.length }, { m: 'built' });
  } else if (M.length) { const v = B.lift[M[0]], d = v.act || v.plan || v.bl, s = v.act ? C.days(v.act, v.bl) : v.slip; if (d) add('lift', v.act ? T(tx`The module was lifted in on ${date(d)}${against(s)}.`, tx`Modul sudah diangkat pada ${date(d)}${against(s)}.`) : T(tx`Lift-in is planned for ${date(d)}${against(s)}.`, tx`Pengangkatan modul direncanakan ${date(d)}${against(s)}.`), { n: T('Lift-in', 'Pengangkatan'), v: date(d, 1), t: plus(s), r: R.delay(s) }, { m: 'built' }); }
  const W = Object.keys(B.wgt).filter((u) => inUnit(u, k) && B.wgt[u].nte), sum = (f) => W.reduce((s, u) => s + (B.wgt[u][f] || 0), 0), r = W.length && sum('pred') / sum('nte');
  if (r) add('wgt', T(tx`The predicted weight is ${tons(sum('pred'))}, ${pct(r)} of the limit.`, tx`Perkiraan berat ${tons(sum('pred'))}, ${pct(r)} dari batas.`), { n: T('Predicted weight', 'Perkiraan berat'), v: num(sum('pred')).c + ' t', t: pct(r).c + T(' of limit', ' dari batas'), r: R.wgt(r) }, { m: 'weight' });
}
function closing(add, k) {
  const i = tot('itr', k), q = tot('pun', k), p = K.B.pun ? q : null, a = i && i.aS ? i.aD / i.aS : null; if (a == null && !p) return; const u = p && (p.n ? T(tx`${num(p.n)} punch ${p.n === 1 ? 'item is' : 'items are'} open${p.A ? tx`, ${num(p.A)} of them category A` : ''}.`, tx`${num(p.n)} punch item masih terbuka${p.A ? tx`, ${num(p.A)} di antaranya kategori A` : ''}.`) : T(tx`No punch items are open.`, tx`Tidak ada punch item yang terbuka.`));
  add('itr', tx`${a == null ? '' : T(tx`${num(i.aD)} of ${num(i.aS)} ITR A are complete${i.aP ? tx`, ${pct(i.aD / i.aP)} of the plan to date` : ''}.`, tx`${num(i.aD)} dari ${num(i.aS)} ITR A sudah selesai${i.aP ? tx`, ${pct(i.aD / i.aP)} dari rencana sampai saat ini` : ''}.`)}${a != null && u ? ' ' : ''}${u || ''}`, p ? { n: T('Open punch items', 'Punch item terbuka'), v: num(p.n).c, t: a == null ? '' : 'ITR A ' + pct(a, 0).c, r: p.A ? 'crit' : p.n ? 'warn' : 'ok' } : { n: 'ITR A', v: pct(a, 0).c, r: '', a }, { m: p ? 'pun' : 'itr' });
}
/** the places with the largest gap of a list */
function behind(add, L) {
  const B = K.B, Q = L.map((u) => ({ u, x: B.k(u) })).filter((r) => r.x.vr < -0.05).sort((a, b) => a.x.vr - b.x.vr).slice(0, 3); if (!Q.length || L.length < 2) return;
  add('low', two(T(tx`Furthest behind plan: ${list(Q.map((r) => tx`${pts(r.x.vr)} in ${nm(r.u)}`))}.`, tx`Paling tertinggal dari rencana: ${list(Q.map((r) => tx`${pts(r.x.vr)} di ${nm(r.u)}`))}.`), T(tx`Furthest behind ${Q.length > 1 ? 'are' : 'is'} ${list(Q.map((r) => tx`${nm(r.u)}, by ${pts(r.x.vr)}`))}.`, tx`Yang paling ketinggalan ${list(Q.map((r) => tx`${nm(r.u)} ${pts(r.x.vr)}`))}.`)), { n: T('Largest gap', 'Selisih terbesar'), v: num(Q[0].x.vr, 1).c + ' pp', t: Q[0].u.k, r: R.prog(Q[0].x.act, Q[0].x.plan) }, { m: 'prog' });
}

/** SPI against a week ago, and the date of the milestone that counts */
function standing(add, x, e) {
  const h = e && e.progress, c = e && e.completion;
  if (x.spi != null) { const w = h && h.spi_prev, d = h && h.actual_prev != null ? (h.actual - h.actual_prev) * 100 : null; add('spi', two(T(tx`SPI is ${num(x.spi, 2)}${w ? tx`, against ${num(w, 2)} a week ago` : ''}.${d > 0.05 ? tx` Progress grew by ${pts(d)} in that week.` : ''}`, tx`SPI ${num(x.spi, 2)}${w ? tx`, minggu lalu ${num(w, 2)}` : ''}.${d > 0.05 ? tx` Progres naik ${pts(d)} dalam seminggu.` : ''}`), trend(x.spi, w, d)), { n: 'SPI', v: num(x.spi, 2).c, t: w ? num(w, 2).c + T(' a week ago', ' minggu lalu') : '', r: R.idx(x.spi) }, { m: 'spi' }); }
  if (c && c.fc) { const w = String(c.name || '').replace(/\s*\(.*$/, ''); add('ms', c.done ? T(tx`${w} was reached on ${date(c.fc)}${against(c.slip)}.`, tx`${w} tercapai pada ${date(c.fc)}${against(c.slip)}.`) : two(T(tx`${w} is forecast for ${date(c.fc)}${against(c.slip)}.`, tx`${w} diperkirakan ${date(c.fc)}${against(c.slip)}.`), T(tx`${w} is now expected on ${date(c.fc)}${shift(c.slip)}.`, tx`${w} sekarang diperkirakan ${date(c.fc)}${shift(c.slip)}.`)), { n: w, v: date(c.fc, 1), t: plus(c.slip), r: R.delay(c.slip) }, { m: 'delay' }); }
}
function budget(add, e) {
  const v = e && e.costOK && e.evm, M = HUB.data.meta || {};
  if (v && v.cpi != null) add('cost', two(T(tx`At the cost cut-off, ${date(M.cost_cutoff)}, CPI is ${num(v.cpi, 2)}. The estimate at completion is ${money(v.eac)}, ${money(v.vac)} ${v.vac < 0 ? 'above' : 'below'} the budget.`, tx`Per cut-off biaya ${date(M.cost_cutoff)}, CPI ${num(v.cpi, 2)}. Estimasi biaya akhir ${money(v.eac)}, ${money(v.vac)} di ${v.vac < 0 ? 'atas' : 'bawah'} anggaran.`), T(tx`On cost, the CPI is ${num(v.cpi, 2)} at the cut-off of ${date(M.cost_cutoff)}. We'd end up at ${money(v.eac)}, ${money(Math.abs(v.vac))} ${v.vac < 0 ? 'over' : 'under'} budget.`, tx`Dari sisi biaya, CPI-nya ${num(v.cpi, 2)} per ${date(M.cost_cutoff)}. Perkiraan biaya akhirnya ${money(v.eac)}, ${money(Math.abs(v.vac))} di ${v.vac < 0 ? 'atas' : 'bawah'} anggaran.`)), { n: 'CPI', v: num(v.cpi, 2).c, t: 'EAC ' + money(v.eac).c, r: R.idx(v.cpi) }, { m: 'model' });
}
/** first step of the weekly review */
export function position(add) { const x = K.B.k(K.B.all), e = exec(); progress(add, '', x); standing(add, x, e); budget(add, e); }

function project(add, q, x, long) {
  const B = K.B, M = HUB.data.meta || {}, n = B.scope === 'ALL' ? M.project || 'Project' : (B.d.con[B.scope] || {}).contract_name || B.scope; add('name', two(T(tx`${n}, status at ${date(B.dd)}.`, tx`${n}, status per ${date(B.dd)}.`), T(tx`Okay, here's where ${n} stands on ${date(B.dd)}.`, tx`Oke, ini kondisi ${n} per ${date(B.dd)}.`)), { n: T('Data date', 'Tanggal data'), v: date(B.dd, 1), r: '' }, { m: 'prog' }); progress(add, '', x);
  if (q.kind === 'late') { const W = worst(), g = part(B.all), s = W.reduce((v, u) => v + part(u), 0), k = num(W.length); add('late', g > 0.05 && s > 0.05 ? two(T(tx`${k} ${W.length === 1 ? 'area makes' : 'areas make'} up ${num(Math.min(s, g), 1)} of these ${pts(g)}. The largest share comes first.`, tx`${k} area menyumbang ${num(Math.min(s, g), 1)} dari ${pts(g)} itu. Kita mulai dari yang terbesar.`), T(tx`${num(Math.min(s, g), 1)} of those ${num(g, 1)} points come from just ${k} ${W.length === 1 ? 'area' : 'areas'}. Let's start with the biggest one.`, tx`Dari ${num(g, 1)} poin itu, ${num(Math.min(s, g), 1)} datang dari ${k} area saja. Kita mulai dari yang paling besar.`)) : T(tx`${k} ${W.length === 1 ? 'area needs' : 'areas need'} attention. The largest comes first.`, tx`${k} area perlu perhatian. Kita mulai dari yang terbesar.`), { n: T('Areas', 'Area'), v: k.c, r: '' }, { m: 'prog' }); return; }
  const e = exec(), z = e && e.critical, y = e && e.trir; standing(add, x, e);
  behind(add, sections().length > 1 ? sections().map((f) => B.F[f]) : areas()); if (!long) return;
  if (z && z.incomplete) { const a = num(z.crit), o = num(z.incomplete); add('crit', two(T(tx`${a} of ${o} open activities are critical. ${num(z.near)} more are near critical.`, tx`${a} dari ${o} aktivitas yang belum selesai berstatus kritis, dan ${num(z.near)} lagi mendekati kritis.`), T(tx`Of the ${o} activities still open, ${a} are critical, and ${num(z.near)} more are close to it.`, tx`Dari ${o} aktivitas yang belum selesai, ${a} sudah kritis, dan ${num(z.near)} lagi hampir kritis.`)), { n: T('Critical activities', 'Aktivitas kritis'), v: a.c + T(' of ', ' dari ') + o.c, t: pct(z.crit_pct, 0).c, r: R.crit(z.crit_pct) }, { m: 'float' }); }
  budget(add, e);
  if (y && y.rate != null) add('hse', T(tx`On safety, the TRIR of the last 12 months is ${num(y.rate, 2)}, with ${num(y.cases)} recordable ${y.cases === 1 ? 'case' : 'cases'} in ${num(y.mh / 1e6, 1)} million hours.`, tx`Untuk keselamatan, TRIR 12 bulan terakhir ${num(y.rate, 2)}, dengan ${num(y.cases)} kasus dalam ${num(y.mh / 1e6, 1)} juta jam kerja.`), { n: 'TRIR', v: num(y.rate, 2).c, t: num(y.cases).c + T(' cases', ' kasus'), r: R.trir(y.rate) }, { m: 'model' });
  closing(add, '');
}
function unit(add, q, m, x, long) {
  const B = K.B, sec = m.k.length === 3; progress(add, nm(m), x); if (q.kind === 'share' && part(m) > 0.05) add('part', two(T(tx`This area makes up ${num(part(m), 1)} of the ${pts(part(B.all))} the project is behind.`, tx`Area ini menyumbang ${num(part(m), 1)} dari ${pts(part(B.all))} ketertinggalan proyek.`), q.i > 1 ? T(tx`This area accounts for ${num(part(m), 1)} of the ${num(part(B.all), 1)} points.`, tx`Area ini menyumbang ${num(part(m), 1)} poin.`) : T(tx`Out of the ${num(part(B.all), 1)} points the project is behind, ${num(part(m), 1)} come from here.`, tx`Dari ${num(part(B.all), 1)} poin ketertinggalan proyek, ${num(part(m), 1)} datang dari sini.`)), { n: T('Share of the gap', 'Porsi selisih'), v: pct(lack(m) / lack(B.all), 0).c, r: '', a: lack(m) / lack(B.all) }, { m: 'prog' });
  finish(add, x); if (sec) behind(add, areas(m.k)); weakest(add, m); if (!long) return;
  critical(add, x); if (!full(x.act)) { driver(add, m, x.delay); ahead(add, m); } build(add, m); supply(add, m.k); closing(add, m.k); if (!sec) return;
  const e = exec(), f = e && (e.facilities || []).find((r) => r.facility === m.k); if (f && f.cpi != null) add('cost', two(T(tx`At the cost cut-off, ${date(HUB.data.meta.cost_cutoff)}, CPI is ${num(f.cpi, 2)}.`, tx`Per cut-off biaya ${date(HUB.data.meta.cost_cutoff)}, CPI ${num(f.cpi, 2)}.`), T(tx`On cost, the CPI is ${num(f.cpi, 2)} at the cut-off of ${date(HUB.data.meta.cost_cutoff)}.`, tx`Dari sisi biaya, CPI-nya ${num(f.cpi, 2)} per ${date(HUB.data.meta.cost_cutoff)}.`)), { n: 'CPI', v: num(f.cpi, 2).c, r: R.idx(f.cpi) }, { m: 'model' });
}
function group(add, q, m, x, long) { const g = K.B.k(m.g[q.g]), n = GN[l][q.g], c = { g: q.g }; progress(add, T(tx`${n} in ${m.name}`, tx`${n} di ${m.name}`), g, c); finish(add, g, c); if (long) critical(add, g, c); about(add, m, x); }
const about = (add, m, x) => add('all', T(tx`${m.name} as a whole is at ${pct(x.act)}, ${gap(x.vr)}.`, tx`${m.name} secara keseluruhan ${pct(x.act)}, ${gap(x.vr)}.`), { n: T('Area', 'Area'), v: pct(x.act).c, t: T('plan ', 'rencana ') + pct(x.plan).c, r: R.prog(x.act, x.plan), a: x.act, p: x.plan });
/** purchase order of an item: delivered, or where it stands and when it comes */
export function order(add, p) {
  const s = STEP[p.stage] || [p.stage, p.stage], d = (p.delivered && ((p.S || {}).DELIVERED || {}).ac) || p.delFc || p.delBl, o = p.slip > 0, z = p.float < 0, n = o || z ? T(tx`, ${o ? tx`${days(p.slip)} late` : ''}${o && z ? ' and ' : ''}${z ? tx`${days(p.float)} after the need date` : ''}`, tx`, ${o ? tx`terlambat ${days(p.slip)}` : ''}${o && z ? ' dan ' : ''}${z ? tx`${days(p.float)} melewati tanggal kebutuhan` : ''}`) : '';
  add('po', p.delivered ? T(tx`Its purchase order was delivered${d ? tx` on ${date(d)}` : ''}${o ? tx`, ${days(p.slip)} late` : ''}.`, tx`Purchase order sudah terkirim${d ? tx` pada ${date(d)}` : ''}${o ? tx`, terlambat ${days(p.slip)}` : ''}.`) : two(T(tx`The status of its purchase order is “${s[0]}”.${d ? tx` Delivery is forecast for ${date(d)}${n}.` : ''}`, tx`Status purchase order: “${s[1]}”.${d ? tx` Perkiraan pengiriman ${date(d)}${n}.` : ''}`), T(tx`The order status is “${s[0]}”.${d ? tx` It should arrive on ${date(d)}${n}.` : ''}`, tx`Ordernya sekarang ${s[1]}.${d ? tx` Perkiraan sampainya ${date(d)}${n}.` : ''}`)), { n: p.delivered ? T('Delivered', 'Terkirim') : T('Delivery', 'Pengiriman'), v: d ? date(d, 1) : '–', t: p.slip ? plus(p.slip) : p.po, r: p.delivered ? 'ok' : z ? 'crit' : R.delay(p.slip) });
}
/** one item of the register: what it is, its order, its installation, what is still open */
function item(add, q, m, x, long) {
  const B = K.B, r = record(q.tag), t = r.t, y = B.d.sys[t.system_code] || {}, p = B.po[t.po_no], i = B.inst[q.tag], own = (B.tag[q.tag] || []).filter((a) => /^[CIH]$/.test(a.ph)), w = C.n(t.dry_weight_t);
  const own1 = y.system_name && y.system_name !== m.name; add('id', two(T(tx`${r.n}, tag ${tagged(q.tag, r.u)}, stands in ${m.name}.${own1 ? tx` It belongs to the system ${y.system_name}.` : ''}`, tx`${r.n}, tag ${tagged(q.tag, r.u)}, berada di ${m.name}.${own1 ? tx` Termasuk sistem ${y.system_name}.` : ''}`), T(tx`This is ${r.n}, tag ${tagged(q.tag, r.u)}, in ${m.name}.${own1 ? tx` It's part of ${y.system_name}.` : ''}`, tx`Ini ${r.n}, tag ${tagged(q.tag, r.u)}, di ${m.name}.${own1 ? tx` Bagian dari sistem ${y.system_name}.` : ''}`)), { n: w ? T('Dry weight', 'Berat kering') : T('Area', 'Area'), v: w ? num(w, 1).c + ' t' : m.k, r: '' });
  if (!B.full) busy = true; else if (p) order(add, p);
  else if (!t.po_no) add('po', T(tx`No purchase order is recorded for it.`, tx`Tidak ada purchase order yang tercatat.`), { n: T('Purchase order', 'Purchase order'), v: '–', r: '' });
  const a = i ? i.pct : own.length ? B.part(own, B.D0) : null, bl = i ? i.blF : own.length ? B.iso(Math.max(...own.map((v) => v.f0 || 0))) : '', fc = i ? i.fcF : own.length ? B.iso(Math.max(...own.map((v) => v.ef || v.f0 || 0))) : '', d = bl && fc ? C.days(fc, bl) : null;
  if (a != null) add('ins', full(a) ? T(tx`It is installed.`, tx`Item ini sudah terpasang.`) : T(tx`${a > 0.0005 ? tx`Installation is at ${pct(a, 0)}${i && i.last ? tx`, the last step is “${i.last}”` : ''}.` : 'Installation has not started.'}${fc ? tx` The forecast finish is ${date(fc)}${against(d)}.` : ''}`, tx`${a > 0.0005 ? tx`Instalasi ${pct(a, 0)}${i && i.last ? tx`, langkah terakhir “${i.last}”` : ''}.` : 'Instalasi belum dimulai.'}${fc ? tx` Perkiraan selesai ${date(fc)}${against(d)}.` : ''}`), { n: T('Installed', 'Terpasang'), v: pct(a, 0).c, t: full(a) ? '' : plus(d), r: full(a) ? 'ok' : R.delay(d), a });
  if (long) { if (!rowsOf('pun', '')) busy = true; const n = punchOf(q.tag), e = C.n(t.itr_a_req), b = C.n(t.itr_b_req); if (n != null || e) add('itr', T(tx`${n == null ? '' : tx`${n ? num(n) : 'No'} punch ${n === 1 ? 'item is' : 'items are'} open on it.`}${n != null && e ? ' ' : ''}${e ? tx`It needs ${num(e)} ITR A${b ? tx` and ${num(b)} ITR B` : ''}.` : ''}`, tx`${n == null ? '' : n ? tx`${num(n)} punch item masih terbuka.` : 'Tidak ada punch item yang terbuka.'}${n != null && e ? ' ' : ''}${e ? tx`Item ini memerlukan ${num(e)} ITR A${b ? tx` dan ${num(b)} ITR B` : ''}.` : ''}`), { n: T('Open punch items', 'Punch item terbuka'), v: n == null ? '–' : num(n).c, r: n ? 'warn' : n == null ? '' : 'ok' }); }
  const g = groupOf({ k: { vlv: 'pip', ins: 'ei', eq: 'eq' }[r.c] }), c = B.k(m.g[g]); if (c && !full(c.act)) add('grp', T(tx`${GN.en[g][0].toUpperCase() + GN.en[g].slice(1)} in this area is at ${pct(c.act)}, against a plan of ${pct(c.plan)}.`, tx`${GN.id[g][0].toUpperCase() + GN.id[g].slice(1)} di area ini ${pct(c.act)}, rencana ${pct(c.plan)}.`), { n: GN[l][g][0].toUpperCase() + GN[l][g].slice(1), v: pct(c.act).c, t: T('plan ', 'rencana ') + pct(c.plan).c, r: R.prog(c.act, c.plan), a: c.act, p: c.plan }); else about(add, m, x);
}
function block(add, q, m, x) {
  const B = K.B, b = B.block[q.bk]; if (!B.full) busy = true;
  add('id', T(tx`Hull block ${tagged(q.bk, m.k)}${b && b.type ? ', ' + b.type.toLowerCase() : ''}${b && b.t ? tx`, ${tons(b.t)}` : ''}, belongs to ${m.name}.`, tx`Blok lambung ${tagged(q.bk, m.k)}${b && b.type ? ', ' + b.type.toLowerCase() : ''}${b && b.t ? tx`, ${tons(b.t)}` : ''}, bagian dari ${m.name}.`), { n: T('Weight', 'Berat'), v: b && b.t ? num(b.t, 1).c + ' t' : '–', r: '' });
  if (b) { const d = b.fcEr && b.blEr ? C.days(b.fcEr, b.blEr) : null; add('er', b.erected ? T(tx`It was erected on ${date(b.fcEr || b.blEr)}${against(d)}.`, tx`Sudah terpasang pada ${date(b.fcEr || b.blEr)}${against(d)}.`) : T(tx`${b.stageName ? tx`Its last step is “${b.stageName}”.` : 'Fabrication has not started.'}${b.fcEr ? tx` Erection is forecast for ${date(b.fcEr)}${against(d)}.` : ''}`, tx`${b.stageName ? tx`Langkah terakhir “${b.stageName}”.` : 'Fabrikasi belum dimulai.'}${b.fcEr ? tx` Perkiraan erection ${date(b.fcEr)}${against(d)}.` : ''}`), { n: b.erected ? T('Erected', 'Terpasang') : T('Erection', 'Erection'), v: b.fcEr ? date(b.fcEr, 1) : '–', t: plus(d), r: b.erected ? 'ok' : R.delay(d) }); } about(add, m, x);
}
/** last stop of a round: what was shown and how the other areas stand */
function end(add, q) {
  const B = K.B, n = { ok: 0, warn: 0, crit: 0 }, O = areas(q.f).filter((u) => !(q.done || []).includes(u.k)); O.forEach((u) => { const x = B.k(u); n[R.prog(x.act, x.plan)] = (n[R.prog(x.act, x.plan)] || 0) + 1; }); const more = q.done && O.length, W = T([['ok', 'on track'], ['warn', 'at risk'], ['crit', 'critical']], [['ok', 'sesuai rencana'], ['warn', 'berisiko'], ['crit', 'kritis']]).filter((w) => n[w[0]]);
  const rest = more === 1 ? T(tx` The other area is ${W[0][1]}.`, tx` Area lainnya ${W[0][1]}.`) : more ? T(tx` Of the other ${num(O.length)} areas, ${list(W.map((w, i) => tx`${num(n[w[0]])} ${i ? '' : n[w[0]] === 1 ? 'is ' : 'are '}${w[1]}`))}.`, tx` Dari ${num(O.length)} area lainnya, ${list(W.map((w) => tx`${num(n[w[0]])} ${w[1]}`))}.`) : '';
  add('end', two(T(tx`That was the status at ${date(B.dd)}.${rest}`, tx`Itulah status per ${date(B.dd)}.${rest}`), T(tx`So that's where we stand on ${date(B.dd)}.${rest}`, tx`Jadi itu kondisinya per ${date(B.dd)}.${rest}`)), more ? { n: T('Other areas', 'Area lainnya'), v: num(O.length).c, t: W.map((w) => n[w[0]] + ' ' + w[1]).join(' · '), r: '' } : { n: T('Data date', 'Tanggal data'), v: date(B.dd, 1), r: '' }, { m: 'prog' });
}
/** the whole text of a stop, when all its tables are read */
export async function whole(q, lang, long, as = (f) => f()) { let t; for (let i = 0; i < 100; i++) { t = as(() => text(q, lang, long)); if (!t.wait) break; await new Promise((f) => setTimeout(f, 100)); } return t.L; }
/** for the question panel, on every page and with all contracts: sentences, heading and the parts of the place */
export async function brief(q, lang, scope) {
  await words(); if (q === 'x') { const as = await withAll(scope), s = []; for (const x of ['all', 'end']) s.push(...await whole({ k: '', x, own: 1 }, lang, false, as)); return as(() => Object.assign(xbrief(), { s })); } const as = await withAll(), L = await whole(q, lang, true, as);
  return as(() => {
    const B = K.B, u = B.unit(q.k), n = title(q), P = q.tag || q.bk || !u ? [] : q.k.length === 3 ? areas(q.k).map((v) => ({ k: v.k, n: v.name, x: B.k(v) })).sort((a, b) => a.x.vr - b.x.vr) : u.g.map((g, i) => ({ k: '', n: GN[l][i][0].toUpperCase() + GN[l][i].slice(1), x: g && g.b ? B.k(g) : null })).filter((r) => r.x);
    return { L, t: n[1] + (q.k ? ' (' + (q.tag || q.bk || q.k) + ')' : ''), B: P.map((r) => ({ k: r.k, n: r.n, act: r.x.act, plan: r.x.plan })) };
  });
}
/** the stop for what is chosen now */
export const here = () => (S.tag ? { k: S.u, tag: S.tag } : S.bk ? { k: S.u, bk: S.bk } : S.o && S.u && groupOf(S.o) != null && !/^(blk|eq|crn|saf)$/.test(S.o.k) ? { k: S.u, g: groupOf(S.o) } : { k: S.u });
