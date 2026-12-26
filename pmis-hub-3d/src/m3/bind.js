/* Project data -> model. Uses the same progress engine as the Progress page, so every figure in the 3D page equals the tables.
   Areas, modules, blocks and tags are recognised by name, not by a fixed list of codes. */
import { clamp } from './math.js';
import { kindOf } from './fpso.js';

/** discipline groups that have their own geometry */
export const GRP = [['str', 'Structure', /^(STR|HUL|CIV|SCF|ARC)/], ['eq', 'Equipment', /^(MEC|PRO|HVAC|SAF|PKG)/], ['pip', 'Piping', /^PIP/], ['ei', 'Electrical & instruments', /^(ELE|INS|TEL)/], ['oth', 'Other', /./]];
const gi = (c) => GRP.findIndex((g) => g[2].test(c || ''));
const CON = /^[CIH]$/;

export async function bind(scope) {
  const C = HUB.calc, n = (v) => C.n(v) || 0, X = await HUB.loadModule('xlib'), PE = (await HUB.loadModule('progress')).engine;
  const [d, P, up] = await Promise.all([X.dims(), PE.data(), HUB.data.up().catch(() => ({ map: {} }))]);
  const dd = X.dd(), N = (s) => (s ? Math.round(Date.parse(C.d10(s) + 'T00:00:00Z') / 864e5) : null), D0 = N(dd), iso = (v) => new Date(v * 864e5).toISOString().slice(0, 10);
  const B = { X, PE, d, dd, D0, N, iso, scope, U: {}, F: {}, tag: {}, blk: {}, acts: [] };
  const sum = () => ({ b: 0, p: 0, e: 0, tf: null, ff: 0, bf: 0, crit: 0, open: 0, n: 0 });
  const mk = (k, name, f) => Object.assign(sum(), { k, name, f, ph: {}, dc: {}, g: GRP.map(sum), c: GRP.map(() => []), dr: [], a: [] });
  const areas = Object.values(d.area || {}).filter((a) => a.area_code).sort((a, b) => (a.area_code < b.area_code ? -1 : 1));
  const short = (s) => String(s || '').replace(/\s*\(.*$/, '').trim();
  B.fname = (f) => { const o = d.fac[f] || {}; return short(o.facility_name) || o.facility_short || f; };
  B.unit = (k) => B.F[k] || B.U[k] || (k === 'ALL' ? B.all : null);      // milestones can carry the code of the facility as their area
  const unit = (k, f) => B.U[k] || (B.U[k] = mk(k, short((d.area[k] || {}).area_name) || k, f));
  areas.forEach((a) => unit(a.area_code, a.facility_code)); B.all = mk('ALL', 'Whole project');
  const fold = (m, s) => { m.b += s.b; m.p += s.p; m.e += s.e; m.n += s.n; m.crit += s.crit; m.open += s.open; if (s.tf != null && (m.tf == null || s.tf < m.tf)) m.tf = s.tf; if (s.ff > m.ff) m.ff = s.ff; if (s.bf > m.bf) m.bf = s.bf; };

  PE.rows({ contract: scope === 'ALL' ? null : [scope] }).forEach((r) => {
    const w = d.wp[r.wp_id] || {}, g = gi(r.disc), s = sum(), u = unit(r.area || r.facility + '-A00', r.facility), f = B.F[r.facility] || (B.F[r.facility] = mk(r.facility, B.fname(r.facility), r.facility)); s.b = r.bac; s.p = r.pv; s.e = r.ev;
    r.acts.forEach((a) => {
      const v = up.map[a.activity_id] || {}, b = n(a.budget_usd), q = b ? clamp((P.earned.get(a.activity_id) || 0) / b, 0, 1) : 0, af = N(v.actual_finish), as = N(v.actual_start), ef = N(v.early_finish), es = N(v.early_start), bf = N(a.bl_finish), t = C.n(v.total_float_wd), done = !!(af && af <= D0) || q >= 0.9999;
      const o = { id: a.activity_id, n: a.activity_name, w: b, q, s0: N(a.bl_start), f0: bf, as: as || (q > 0 ? N(a.bl_start) : null), af, es: es || N(a.bl_start), ef: af || ef || bf, tf: t, crit: !done && (v.is_critical === true || /^true$/i.test(v.is_critical) || (t != null && t <= 0)), done, ph: a.phase_code, g, dc: a.disc_code, tag: a.tag_no, blk: a.block_no };
      s.n++; if (!done) { s.open++; if (t != null && (s.tf == null || t < s.tf)) s.tf = t; if (o.crit) s.crit++; } if ((o.ef || 0) > s.ff) s.ff = o.ef; if ((bf || 0) > s.bf) s.bf = bf;
      for (const m of [u, f]) { m.a.push(o); if (CON.test(o.ph)) m.c[g].push(o); else if (o.ph === 'D') m.dr.push(o); } if (o.tag) (B.tag[o.tag] || (B.tag[o.tag] = [])).push(o); if (o.blk) (B.blk[o.blk] || (B.blk[o.blk] = [])).push(o); B.acts.push(o);
    });
    for (const m of [u, f, B.all]) { fold(m, s); fold(m.g[g], s); fold(m.ph[w.phase_code] || (m.ph[w.phase_code] = sum()), s); fold(m.dc[r.disc] || (m.dc[r.disc] = sum()), s); }
  });
  B.k = (m) => (m && m.b ? { act: m.e / m.b, plan: Math.min(1, m.p / m.b), spi: m.p ? m.e / m.p : null, vr: (m.e / m.b - Math.min(1, m.p / m.b)) * 100, delay: m.ff && m.bf ? m.ff - m.bf : null, tf: m.open ? m.tf : null, fc: m.ff ? iso(m.ff) : '', bl: m.bf ? iso(m.bf) : '', crit: m.crit, open: m.open } : null);

  /** progress of a list of activities on day T, from the baseline or from actuals and the current forecast */
  const pt = (o, T, plan) => {
    if (plan) return o.s0 == null || o.f0 == null ? 0 : clamp((T - o.s0 + 1) / (o.f0 - o.s0 + 1), 0, 1);
    if (T >= D0) { if (o.done || T === D0) return o.done ? 1 : o.q; const s = o.as && o.as <= D0 ? D0 : Math.max(D0, o.es || D0); return o.ef == null ? o.q : clamp(o.q + (1 - o.q) * clamp((T - s) / Math.max(1, o.ef - s), 0, 1), 0, 1); }
    if (!o.as || o.as > T) return 0; if (o.af && o.af <= D0) return clamp((T - o.as + 1) / (o.af - o.as + 1), 0, 1); return o.q * clamp((T - o.as + 1) / Math.max(1, D0 - o.as + 1), 0, 1);
  };
  B.part = (L, T, plan) => { let a = 0, b = 0; for (const o of L) { const w = o.w || 1; a += w * pt(o, T, plan); b += w; } return b ? a / b : null; };
  /** the work on site of some areas: construction, installation and hook-up; for wells alone it is drilling and completion */
  B.site = (U) => { const L = [].concat(...U.map((u) => [].concat(...(u.c || [])))); return L.length ? L : [].concat(...U.map((u) => u.dr || [])); };
  /** construction progress of a group in an area; falls back to all construction work, then to all work */
  B.built = (k, g, T, plan) => { const u = B.unit(k); if (!u) return null; const own = g != null && u.c && u.c[g] && u.c[g].length ? u.c[g] : null; return B.part(own || B.site([u]), T, plan) ?? (u.a && u.a.length ? B.part(u.a, T, plan) : null); };
  const S = B.acts.reduce((m, o) => [Math.min(m[0], o.s0 || 1e9), Math.max(m[1], o.ef || 0, o.f0 || 0)], [1e9, 0]); B.span = S[1] ? S : [D0 - 700, D0 + 700];
  B.curve = PE.compute({ contract: scope === 'ALL' ? null : [scope] });

  /** sail-away of the vessel: until then it lies at the quay of the yard */
  { const m = (d.ms || []).find((v) => /sail.?away/i.test(v.milestone_name || '')), v = (m && up.map[m.activity_id]) || {}; B.sail = m && N(m.bl_date) ? { n: m.milestone_name, bl: N(m.bl_date), fc: N(v.actual_finish || v.early_finish || v.early_start) || N(m.bl_date) } : null; }

  /** progress of the whole scope on day T */
  B.at = (T, plan) => B.part(B.acts, T, plan);

  /* ---- which area is built where ---- */
  const of = (f) => areas.filter((a) => a.facility_code === f && !/-A00$/.test(a.area_code)), find = (L, re) => (L.find((a) => re.test(a.area_name || '')) || {}).area_code, blocks = (z) => { const L = (d.blkL || []).filter((b) => b.area_code === z).sort((a, b) => n(a.erection_seq) - n(b.erection_seq)); return L.length ? L.map((b) => ({ id: b.block_no, n: b.block_type })) : null; };
  const H = of('F10'), un = {}; un.tur = find(H, /turret/i); un.lq = find(H, /living|accom|quarter/i); un.aft = find(H, /\baft\b|stern|engine/i); un.fwd = find(H, /forward|\bfore|\bbow\b/i); un.deck = find(H, /main deck|upper deck|pipe rack/i) || 'F10';
  const cargo = H.filter((a) => /cargo|storage|tank/i.test(a.area_name || '')).map((a) => a.area_code), left = H.map((a) => a.area_code).filter((c) => !cargo.includes(c) && !Object.values(un).includes(c));
  const cg = cargo.length ? cargo : left.length ? left : [un.aft || un.fwd || 'F10']; un.aft = un.aft || cg[0]; un.fwd = un.fwd || un.tur || cg[cg.length - 1]; un.tur = un.tur || un.fwd; un.lq = un.lq || un.aft; un.crane = un.deck;
  const zones = { cargo: cg.map((u) => ({ u, blocks: blocks(u) })), aft: blocks(un.aft), fwd: un.fwd === un.tur ? null : blocks(un.fwd), tur: blocks(un.tur) };
  const T3 = of('F30'), T4 = of('F40'), T5 = of('F50'), T6 = of('F60'), T7 = of('F70'), T8 = of('F80'), T9 = of('F90'), c0 = (L, f) => (L[0] || {}).area_code || f;
  un.trt = find(T3, /turret|swivel/i) || c0(T3, 'F30'); un.moor = find(T3, /moor|chain|anchor|pile/i) || un.trt; un.surf = c0(T4, 'F40'); un.rsr = find(T4, /riser/i) || un.surf; un.flow = find(T4, /flow ?line|jumper/i) || un.surf; un.umb = find(T4, /umbil/i) || un.surf;
  un.sps = c0(T5, 'F50'); un.man = find(T5, /manifold|plet|template/i) || un.sps; const tr = T5.filter((a) => a.area_code !== un.man || T5.length < 2).map((a) => a.area_code); un.trees = tr.length ? tr : [un.sps]; un.wells = T6.length ? T6.map((a) => a.area_code) : ['F60']; un.pipe = c0(T7, 'F70');
  un.orf = c0(T8, 'F80'); un.orf2 = find(T8, /utilit|building|admin/i) || un.orf; un.lng = c0(T9, 'F90'); un.lngR = find(T9, /refrig|liquef|compress/i) || un.lng; un.lngT = find(T9, /tie|interconn|pipe|utilit/i) || un.lng; un.lngS = find(T9, /storage|tank|jetty/i) || un.lng; un.tie = [T8, T9].map((L) => L.map((a) => a.area_code).filter((k) => !Object.values(un).includes(k)));

  /* ---- topsides modules with their tagged equipment ---- */
  const isEq = /^(K|C|V|D|E|H|P|T|G|X|A|F|S|B|U|Z|TK|PK|KT|GT|GTG|CT|TX|TR|ME|HE|FL)$/, map = { D: 'V', TK: 'T', PK: 'X', GTG: 'G', GT: 'G', TX: 'T', TR: 'T', HE: 'E', ME: 'X', U: 'X', Z: 'X', A: 'X', FL: 'F', KT: 'K', CT: 'K', B: 'K' }, letter = (t) => (/(?:^|-)([A-Z]{1,3})-?\d{2,}[A-Z]?$/.exec(String(t.tag_no).toUpperCase()) || [])[1] || '';
  const eq = (a, mno) => (d.tagL || []).filter((t) => (t.area_code === a || (mno && t.module_no === mno && /^F20/.test(t.area_code || 'F20'))) && !/^(INS|TEL)$/.test(t.disc_code || '') && isEq.test(letter(t)) && !/valve|instrument|junction|cable/i.test(t.tag_type || String(t.tag_desc || '').replace(/instrument air/i, ''))).map((t) => { const l = letter(t); return { id: t.tag_no, n: t.tag_desc, l: map[l] || l, po: t.po_no, w: n(t.dry_weight_t), cr: t.criticality || 'Z' }; }).sort((a, b) => (a.cr + a.id < b.cr + b.id ? -1 : 1));
  const T2 = of('F20'), ml = (d.modL || []).filter((m) => /^F20/.test(m.area_code || m.facility_code || '')), src = ml.length ? ml.map((m) => ({ u: m.area_code, n: m.module_name || (d.area[m.area_code] || {}).area_name, no: m.module_no })) : T2.filter((a) => /-(M\d+|PR)$/.test(a.area_code)).map((a) => ({ u: a.area_code, n: a.area_name, no: a.area_code.slice(4) })); let fl = 0, ra = 0;
  B.mods = (src.length ? src : T2.map((a) => ({ u: a.area_code, n: a.area_name, no: a.area_code.slice(4) }))).map((m) => { let k = kindOf(m.n); if ((k[0] === 'flare' && fl++) || (k[0] === 'rack' && ra++)) k = ['oth', 0, 9]; return Object.assign(m, { k: k[0], r: k[2], tags: eq(m.u, m.no) }); }).sort((a, b) => (a.u < b.u ? -1 : 1));
  if (!B.mods.length) B.mods = [];
  /** valves and instruments of an area from the tag register, for the detailed drawing */
  B.items = (u) => { const m = B.mods.find((x) => x.u === u), T = B.spec.turret; return (d.tagL || []).filter((t) => t.tag_no !== T.body && t.tag_no !== T.swivel && (t.area_code === u || (m && m.no && t.module_no === m.no && /^F20/.test(t.area_code || 'F20'))) && (/valve|instrument/i.test(t.tag_type || '') || /^(INS|TEL)$/.test(t.disc_code || '') || !isEq.test(letter(t)))).map((t) => ({ id: t.tag_no, n: t.tag_desc, dc: t.disc_code })); };
  const tur = (re, no) => ((d.tagL || []).find((t) => t.area_code === un.trt && re.test(t.tag_desc || '') && !(no && no.test(t.tag_desc)) && !/valve|instrument/i.test(t.tag_type || '')) || {}).tag_no;
  B.spec = { modules: B.mods, unit: un, zones, items: B.items, turret: { body: tur(/turret/i, /swivel/i), swivel: tur(/swivel/i) } };
  const ty = (re) => { const L = (d.tagL || []).filter((t) => re.test(t.tag_type || '')).sort((a, b) => (a.tag_no < b.tag_no ? -1 : 1)).map((t) => ({ id: t.tag_no, n: t.tag_desc, u: t.area_code })); return L.length ? L : null; }, ln = (L, a) => (L ? Math.min(L.length, a) : 0);
  const leg = ty(/^ML$/), rs = ty(/^RSR$/), man = ty(/^MF$/), tree = ty(/^(XT|TREE)$/), wel = ty(/^WEL$/); B.fieldSpec = { legs: ln(leg, 16) || 12, leg, risers: ln(rs, 10) || 8, riser: rs, manifolds: ln(man, 3) || 3, man, trees: ln(tree || wel, 24) || 16, tree: tree || wel, well: tree && wel ? wel : null, umb: ty(/^UMB$/), flow: ty(/^FL$/), kp: T7.length > 1 ? T7.map((a) => ({ u: a.area_code, n: a.area_name })) : null };

  /* ---- execution data (yard, weight, purchase orders, installation), loaded after the first picture ---- */
  B.more = async () => {
    const run = (m, f) => HUB.loadModule(m).then(f).catch(() => null), k1 = scope === 'ALL' || scope === 'K1', [y, w, p, m, e] = await Promise.all([k1 ? run('yard', (o) => o.compute(scope, 4)) : null, k1 ? run('weight', (o) => o.compute()) : null, run('procurement', (o) => o.compute(scope)), run('marine', (o) => o.compute(scope)), run('engineering', (o) => o.compute(scope))]), by = (L, k) => { const o = {}; (L || []).forEach((r) => { o[r[k]] = r; }); return o; };
    const known = (L) => (L && L.some((b) => b.stage || b.fcEr) ? L : []);          // a register without a single status says nothing about the hull
    B.block = by(known(y && y.blocks), 'block'); B.po = by(p && p.list, 'po'); B.inst = by(m && m.rows, 'tag'); B.docs = (e && e.reg) || []; B.zone = {}; Object.values(B.block).forEach((b) => { (B.zone[b.zone] || (B.zone[b.zone] = [])).push(b); }); B.wgt = {}; B.lift = {}; ((w && w.rows) || []).forEach((r) => { if (r.area) B.wgt[r.area] = r; });
    const area = (no) => { const q = B.mods.find((x) => x.no === no || x.u === no || (no && x.u.slice(4) === no)); return q && q.u; }; ((y && y.lifts) || []).forEach((l) => { const a = area(l.mod); if (a) B.lift[a] = l; }); B.full = true; return B;
  };
  B.block = {}; B.zone = {}; B.po = {}; B.inst = {}; B.wgt = {}; B.lift = {}; B.docs = [];
  /** a module counts as lifted in on day T */
  B.lifted = (u, T, plan) => { const l = B.lift[u]; if (!l) return null; const v = plan ? l.bl : l.act || (T > D0 ? l.plan || l.bl : ''); return !!v && N(v) <= T; };
  return B;
}
