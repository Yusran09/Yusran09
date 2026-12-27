/* What is in an area: levels, groups and single items. The drawing shows where an item stands; every figure comes from the project tables:
   tag register, purchase orders, installation, activities and inspection records. */
import { S, K, F, C, R, esc, ic, pc, dy, fill, groupOf, workOf, tagState, paint, info, select, flyTo, peek, slice, dye, PS } from './page.js';
import { TYPE, typeOf } from './plant.js';
import { GRP } from './bind.js';
import { DIM } from './fpso.js';
import { punchOf } from './stats.js';
import { quantity } from './quantity.js';

/** groups of the list, in this order */
const PART = { lq: 'Accommodation', eq: 'Equipment', moor: 'Mooring equipment', vlv: 'Valves', ins: 'Instruments', pip: 'Piping', str: 'Structure', ei: 'Cables, lighting and detection', saf: 'Fire and safety' };
export const partKey = (o) => (o.it ? (o.k === 'pip' ? 'vlv' : 'ins') : o.k === 'out' ? 'str' : o.k);
const KIND = { vlv: { k: 'pip', it: 1 }, ins: { k: 'ei', it: 1 }, eq: { k: 'eq' } };

/** an item of the tag register: t = its row, c = group, u = area, n = name. Many registers give all valves and instruments the same description: then the type says more */
export function record(tag, k = K) {
  const B = k.B, m = k.rec || (k.rec = new Map()); let q = m.get(tag); if (q) return q;
  if (!k.same) { k.same = {}; (B.d.tagL || []).forEach((t) => { const d = t.tag_desc || ''; k.same[d] = (k.same[d] || 0) + 1; }); }
  const t = B.d.tag[tag] || { tag_no: tag }, y = String(t.tag_type || ''), c = /valve/i.test(y) ? 'vlv' : /instr/i.test(y) ? 'ins' : 'eq', mod = B.mods.find((x) => x.no === t.module_no), a = t.area_code, d = String(t.tag_desc || '').trim(), ty = c === 'eq' ? '' : TYPE[typeOf(tag)];
  q = { tag, t, c, u: k.has[a] ? a : mod ? mod.u : a, ty, n: ty && (!d || k.same[t.tag_desc] > 12) ? ty : d || ty || tag }; m.set(tag, q); return q;
}
const items = (u) => { const m = K.its || (K.its = new Map()); if (!m.has(u)) m.set(u, (K.B.d.tagL || []).filter((t) => record(t.tag_no).u === u).map((t) => record(t.tag_no))); return m.get(u); };

/** level an object stands on */
const level = (o, D) => { const z = o.lv != null ? DIM.ZB + o.lv : o.box ? o.box[2] + 0.6 : -99; let i = -1; D.forEach((d, j) => { if (z >= d[0] - 0.7) i = j; }); return i; };
const rows = (u) => {
  const D = K.F && K.F.u === u ? K.F : null, dr = {}, G = {}, add = (c, r) => (G[c] = G[c] || []).push(r); (D ? D.O : K.V.O).forEach((o) => { if (o.u === u && o.tag) dr[o.tag] = o; });
  items(u).forEach((q) => add(q.c, { key: q.tag, n: q.n, q, o: dr[q.tag] })); if (D) D.O.forEach((o) => { if (o.u === u && !(o.tag && K.B.d.tag[o.tag]) && !/^(blk|bed|crn)$/.test(o.k)) add(partKey(o), { key: o.tag || o.n, n: o.n, o }); }); return G;
};
const paintOf = (n) => (/^gas/i.test(n) ? 'gas' : /condensate|liquid/i.test(n) ? 'liq' : /relief|flare/i.test(n) ? 'gas' : /fire water|deluge/i.test(n) ? 'red' : /water|cooling/i.test(n) ? 'wat' : /air|nitrogen/i.test(n) ? 'alu' : '');

/* ---------------- list ---------------- */
export function contents(u) {
  const { B } = K, D = K.F && K.F.u === u ? K.F.V.decks : [], G = rows(u), on = S.lvl >= 0, hid = S.off.size, short = D.length > 5 && D.every((d, i) => i > D.length - 2 || /^Level \d/.test(d[1])), chip = (i, n, a) => '<button type="button" data-lv="' + i + '" aria-pressed="' + (S.lvl === i) + '"' + (a ? ' aria-label="' + a + '"' : '') + '>' + esc(n) + '</button>';
  let h = D.length > 1 ? '<div class="m3-lv" role="group" aria-label="Cut the area free down to a level">' + (short ? '<span>Level</span>' : '') + chip(-1, short ? 'All' : 'All levels') + D.map((d, i) => chip(i, short ? d[1].replace(/^Level /, '') : d[1], short ? d[1] : '')).join('') + '</div>' : '';
  if (hid || S.one) h += '<p class="m3-hid">' + (S.one ? 'Only ' + esc(S.tag || (S.o || {}).n || 'one item') + ' is shown' : hid + (hid > 1 ? ' entries are' : ' entry is') + ' hidden') + '<button type="button" class="ui-btn ui-btn--sm" data-sa>Show all</button></p>';
  for (const c in PART) {
    let L = G[c]; if (!L) continue; if (on) { L = L.filter((r) => !(r.q || /^(eq|lq|moor)$/.test(c)) || (r.o && level(r.o, D) === S.lvl)); if (!L.length) continue; }
    const open = S.open.has(c), off = S.off.has(c), x = c === 'lq' || c === 'moor' ? null : B.k(workOf(Object.assign({ u }, KIND[c] || { k: c })));
    h += '<div class="m3-part"' + (off ? ' data-off' : '') + '><button type="button" class="m3-part__h" data-pt="' + c + '" aria-expanded="' + open + '">' + ic('chevron-right', 'sm') + '<b>' + PART[c] + '</b><span>' + L.length + '</span>' + (x && /^(pip|str|ei|eq)$/.test(c) ? '<span>' + pc(x.act, 0) + ' done</span>' : '') + '</button><button type="button" class="ui-iconbtn" data-pe="' + c + '" aria-pressed="' + off + '" aria-label="Hide ' + PART[c].toLowerCase() + '" data-tip="' + (off ? 'Show' : 'Hide') + '">' + ic(off ? 'm3-hide' : 'eye', 'sm') + '</button></div>' + (open ? L.map((r) => line(r, u, c, D)).join('') : '');
  }
  return h || '<p class="m3-none">No items in the tag register for this area.</p>';
}
const ghost = (r, u) => r.o || Object.assign({ tag: r.key, u }, KIND[r.q.c]);              // an item of the register that is not drawn
function line(r, u, c, D) {
  const on = r.q ? S.tag === r.key : !!S.o && S.o === r.o, s = r.q || c === 'eq' ? tagState(ghost(r, u)) : null, p = c === 'pip' || c === 'saf' ? paintOf(r.n) : '';
  return '<button type="button" class="m3-row m3-row--e" data-i="' + esc(r.key) + '"' + (r.q ? '' : ' data-n="' + r.o.id + '"') + (on ? ' aria-current="true"' : '') + (S.off.has(r.key) ? ' data-off' : '') + '><span class="m3-row__n">' + (p ? '<i class="m3-dye" style="--c:' + dye(p) + '"></i>' : '') + esc(r.n) + '</span>' + (r.q ? '<span class="m3-row__c">' + esc(r.key) + '</span>' : '') + (s && (r.q || s.i || s.p) ? '<span class="ui-rag" data-rag="' + s.rag + '">' + esc(s.t) + '</span>' : '') + '</button>' + (on ? card(r, u, D, s) : '');
}

/* ---------------- record of one item ---------------- */
export const block = (t, L) => { L = L.filter((r) => r && r[1] != null && r[1] !== ''); return L.length ? '<div>' + (t && '<h3>' + t + '</h3>') + '<dl>' + L.map((r) => '<dt>' + r[0] + '</dt><dd' + (r[2] ? ' data-rag="' + r[2] + '"' : '') + '>' + esc(r[1]) + '</dd>').join('') + '</dl></div>' : ''; };
const day = (d, s) => (d ? F.date(d) + (s ? ' (' + dy(s) + ')' : '') : '');
function card(r, u, D, s) {
  const { B } = K, d = B.d, o = r.o, lv = o && D.length && (r.q || /^(eq|lq|moor)$/.test(partKey(o))) ? (D[level(o, D)] || [])[1] : '', b = (a, n, i) => '<button type="button" class="ui-btn ui-btn--sm" data-ia="' + a + '">' + ic(i, 'sm') + n + '</button>'; let h = '';
  if (r.q) {
    const t = r.q.t, p = B.po[t.po_no], i = B.inst[r.key], own = (B.tag[r.key] || []).filter((a) => /^[CIH]$/.test(a.ph)), sy = d.sys[t.system_code] || {}, w = C.n(t.dry_weight_t), a = C.n(t.itr_a_req), q = C.n(t.itr_b_req), n = punchOf(r.key), end = own.length ? Math.max(...own.map((x) => x.ef || x.f0 || 0)) : 0, bl = own.length ? Math.max(...own.map((x) => x.f0 || 0)) : 0;
    h = block('Item', [['Type', r.q.ty], ['Discipline', (d.disc[t.disc_code] || {}).disc_name || t.disc_code], ['System', t.system_code ? t.system_code + (sy.system_name ? ', ' + sy.system_name : '') : ''], ['Stands on', lv], ['Dry weight', w ? F.num(w, 1) + ' t' : ''], ['Criticality', t.criticality]]) +
      block('Supply', [['Purchase order', t.po_no], ['Order', p && p.title], ['Stage', p && (PS[p.stage] || p.stage)], ['Delivery', p && day(p.delFc || p.delBl, p.slip), p && !p.delivered && p.slip > 0 ? R.delay(p.slip) : ''], ['Float to need date', p && !p.delivered && p.float != null ? F.num(p.float, 0) + ' d' : '', p && p.float < 0 ? 'crit' : '']]) +
      block('Installation', i ? [['Installed', pc(i.pct, 0)], ['Last step', i.last], ['Baseline finish', day(i.blF)], ['Forecast finish', day(i.fcF)]] : own.length ? [['Work done', pc(B.part(own, B.D0), 0)], ['Plan', pc(B.part(own, B.D0, true), 0)], ['Baseline finish', bl ? day(B.iso(bl)) : ''], ['Forecast finish', end ? day(B.iso(end), end - bl) : '', bl && end > bl ? R.delay(end - bl) : '']] : []) +
      block('Completion', [['ITR A required', a ? F.int(a) : ''], ['ITR B required', q ? F.int(q) : ''], ['Open punch items', n == null ? '' : F.int(n), n ? 'warn' : '']]);
  } else { const x = B.k(workOf(o)), g = groupOf(o); h = block(g == null ? 'Area' : GRP[g][1] + ' in this area', [['Stands on', lv], x && ['Progress', pc(x.act)], x && ['Plan', pc(x.plan)], x && x.spi != null && ['SPI', F.num(x.spi, 2), R.idx(x.spi)], x && x.fc && ['Forecast finish', day(x.fc, x.delay), R.delay(x.delay)]]); }
  return '<div class="m3-card"><div class="m3-card__b">' + (o ? b('zoom', K.in ? 'Go there' : 'Zoom', 'm3-focus') + b('one', S.one ? 'Show all' : 'Show only', 'eye') + b('hide', 'Hide', 'm3-hide') : '<p>Not on the drawing.</p>') + '</div>' + (S.free && o && !K.in ? '<p class="m3-card__n">Parts in front are cut away. <button type="button" class="m3-link" data-ia="full">Show them</button></p>' : '') + (o ? quantity(o, u) : '') + h + (r.q ? '<button type="button" class="m3-link" data-ia="rec">Open the full record</button>' : '') + '</div>';
}

/* ---------------- clicks ---------------- */
export function onContents(d) {
  if (d.lv != null) { S.lvl = +d.lv; S.free = false; slice(); peek(); info(); return true; }
  if (d.pt) { if (!S.open.delete(d.pt)) S.open.add(d.pt); info(); return true; }
  if (d.pe) { if (!S.off.delete(d.pe)) S.off.add(d.pe); paint(); info(); return true; }
  if (d.sa != null) { S.off.clear(); S.one = false; paint(); info(); return true; }
  if (d.i != null) { const o = d.n != null ? K.F && K.F.O[+d.n - K.V.O.length] : null, r = o ? null : record(d.i); if (o ? S.o === o : S.tag === d.i) select(S.u, null, ''); else select(o ? o.u : r.u, o, 'data', '', o ? '' : d.i); return true; }
  if (d.ia === 'zoom' || d.ia === 'full') { S.free = d.ia === 'zoom' && !K.in && !(S.o && S.o.gone); if (S.free || K.in) flyTo(S.u, S.o); slice(); info(); return true; }
  if (d.ia === 'one') { S.one = !S.one; paint(); info(); return true; }
  if (d.ia === 'hide') { S.off.add(S.tag || S.o.n); S.one = false; paint(); info(); return true; }
  if (d.ia === 'rec') { K.B.X.drill('tag', S.tag); return true; }
  return false;
}
