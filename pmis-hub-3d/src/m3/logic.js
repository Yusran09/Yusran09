/* Recovery simulation, the calculation: what happens to first gas when work of a place is finished earlier.
   The network, its dates and the forward pass are those of the Recovery plan page (HUB.p8.model, window.RCV), so both pages give the same dates; nothing is stored.
   One step of the simulation ("pull"): the open work of a place that leads to its hand-over is shortened evenly until the hand-over is the wanted number of days earlier,
   with at most half of the remaining duration taken away. Planned start dates later than the logic stay, unless one is released. No access to the page in this file. */
const CAP = 0.5, DAY = 864e5, num = (d) => Math.round(Date.parse(d + 'T00:00:00Z') / DAY), d10 = (v) => (v ? String(v).slice(0, 10) : '');
const short = (s) => String(s || '').replace(/\s*\([^)]*\)/g, '').trim();

/** o = { M, R, E, goal: milestone that counts, has(area): is the area a place of the model, name(area) }. null = no relations lead to a key milestone */
export function network({ M, R, E, goal, has, name }) {
  const b = M.cpm, IX = b.idx, N = b.ids.length, KM = E.KEY_MS || [], ok = (id) => id && IX[id] != null, A = (i) => M.A[b.ids[i]] || {}, base = M.run0, D0 = b.dd;
  /* what counts: the first gas the hub shows, when its logic is in the schedule, else the last key milestone that is still open */
  const tied = (id) => ok(id) && b.P[IX[id]].length && b.st[IX[id]] < 2, last = KM.map((k) => M.msAct[k[0]]).filter(tied).pop(), G = tied(M.msAct[goal]) ? M.msAct[goal] : last; if (!G) return null;
  const g = IX[G], ms = (id) => Object.values(M.ms).find((m) => M.msAct[m.milestone_id] === id) || {};
  const open = (i) => b.st[i] < 2, task = (i) => open(i) && b.typ[i] === 0;

  /* ---- places ---- */
  /** key of the place an activity belongs to: a purchase order, an area of the model, else its work package */
  const LIFT = (k) => { const m = /^F20-(M\d\d|PR)$/.exec(k), id = m && 'F20-STR-' + m[1] + '-1100'; return ok(id) && open(IX[id]) ? IX[id] : null; };
  const anc = new Map(), before = (i) => { let s = anc.get(i); if (!s) { s = new Set([i]); const q = [i]; while (q.length) for (const p of b.P[q.pop()]) if (!s.has(p[0]) && open(p[0])) { s.add(p[0]); q.push(p[0]); } anc.set(i, s); } return s; };
  const KEY = new Array(N), keyOf = (i) => { if (KEY[i]) return KEY[i]; const a = A(i); let k = a.phase_code === 'P' && a.po_no ? 'po:' + a.po_no : has(a.area_code) ? a.area_code : 'wp:' + a.wp_id; const l = LIFT(k); if (l != null && open(i) && !before(l).has(i) && before(i).has(l)) k += '+'; return (KEY[i] = k); };          // F20-M03 = work up to the lift-in, F20-M03+ = work of the module after it
  const G1 = new Map(); for (let i = 0; i < N; i++) if (b.typ[i] !== 3) { const k = keyOf(i); if (!G1.has(k)) G1.set(k, []); G1.get(k).push(i); }

  /* ---- passes ---- */
  const runs = new Map();
  /** forward pass with shortened durations (rd: activity number → workdays) and released start dates */
  function run(rd, free) { const o = {}; rd.forEach((v, i) => { o[b.ids[i]] = v; }); let c = b; if (free && free.size) { const h = b.hold.slice(); free.forEach((i) => { h[i] = 0; }); c = Object.assign({}, b, { hold: h }); } return R.cpmRun(c, { rd: o }); }
  /** days every activity can slip before it moves activity t; null = not connected */
  function slack(r, t, rd) {
    const LF = new Float64Array(N).fill(Infinity), rm = (i) => Math.max(1, (rd && rd.get(i)) || b.rd[i]); LF[t] = r.EFi[t];
    for (let k = N - 1; k >= 0; k--) {
      const s = b.order[k]; if (LF[s] === Infinity || b.st[s]) continue; const c = b.cal[s], fin = b.typ[s] === 2, LS = b.typ[s] ? LF[s] : c.add(LF[s], 1 - rm(s));          // work that goes on or has a fixed date no longer waits for what is before it
      for (const [p, ss] of b.P[s]) { const v = ss ? (b.typ[p] ? LS : b.cal[p].add(b.cal[p].onAfter(LS) > LS ? b.cal[p].add(LS, 0) : LS, rm(p) - 1)) : fin || b.typ[p] === 1 ? LS : LS - 1; if (v < LF[p]) LF[p] = v; }
    }
    return (i) => (LF[i] === Infinity ? null : LF[i] - r.EFi[i]);
  }
  const s0 = slack(base, g);
  /** hand-over of a place: lift-in of a module, else its open activity with the least slack to the goal, else the last one */
  const ends = new Map(); function endOf(k) {
    if (ends.has(k)) return ends.get(k); const L = (k.length === 3 ? [...Array(N).keys()].filter((i) => b.typ[i] !== 3 && A(i).facility_code === k) : G1.get(k) || []).filter(open); let e = LIFT(k);
    if (e == null) { const T = L.filter(task), C = (T.length ? T : L).filter((i) => s0(i) != null).sort((x, y) => s0(x) - s0(y) || base.EFi[y] - base.EFi[x]); e = C[0]; }
    const own = e == null ? L.filter(task) : L.filter((i) => task(i) && before(e).has(i)), o = L.length ? { k, e: e == null ? null : e, own: own.length ? own : L.filter(task), L } : null; ends.set(k, o); return o;
  }
  const at = (o, r) => (o.e != null ? r.EFi[o.e] : o.own.reduce((m, i) => Math.max(m, r.EFi[i]), 0));

  /* ---- one pull ---- */
  /** shortens the work of place o until its hand-over is d days earlier than with the pulls before it (rd, free); d = Infinity: as far as it goes */
  function cut(o, d, rd, free) {
    const r0 = run(rd, free), e0 = at(o, r0), sl = o.e != null ? slack(r0, o.e, rd) : (i) => e0 - r0.EFi[i], W = o.own.filter((i) => { const v = sl(i); return v == null ? false : v < (d === Infinity ? 1e9 : d); });
    const f = (s) => { const q = new Map(rd); W.forEach((i) => { const n = Math.max(1, (rd.get(i) || b.rd[i])); q.set(i, Math.max(1, Math.round(n * s))); }); return q; }, end = (s) => { const q = f(s), r = run(q, free); return { q, r, d: e0 - at(o, r) }; }, z = end(CAP); if (d >= z.d) return { rd: z.q, r: z.r, d: z.d, max: z.d, s: z.d ? CAP : 1, W, e0 };
    let lo = CAP, hi = 1, best = z; for (let n = 0; n < 9; n++) { const m = (lo + hi) / 2, x = end(m); if (x.d >= d) { lo = m; best = x; } else hi = m; }
    /* whole workdays jump over the wanted day: what is not needed goes back, a day for each activity, those that gave the largest share first, until the hand-over is as close to that day as the calendar lets it be */
    const was = (i) => rd.get(i) || b.rd[i], O = best.d > d ? W.filter((i) => best.q.get(i) < was(i)).sort((i, j) => best.q.get(i) / was(i) - best.q.get(j) / was(j) || was(j) - was(i) || i - j) : [];
    for (let from = 0, n = 0; from < O.length && n < 4 && best.d > d; n++) {
      let ok = 0, top = O.length - from, hit = null; const base1 = best.q;
      while (ok < top) { const m = (ok + top + 1) >> 1, q = new Map(base1); for (let j = from; j < from + m; j++) q.set(O[j], q.get(O[j]) + 1); const r = run(q, free), e = e0 - at(o, r); if (e >= d) { ok = m; hit = { q, r, d: e }; } else top = m - 1; }
      if (hit) best = hit; from += ok + 1;
    }
    return { rd: best.q, r: best.r, d: best.d, max: z.d, s: lo, W, e0 };
  }

  /* ---- the whole simulation ---- */
  /** pulls = [{ k place, d days }], free = set of activity numbers whose planned start is released. In the order of the hand-over dates, so later work gains on top of earlier work */
  function simulate(pulls, free) {
    free = free || new Set(); const key = pulls.map((p) => p.k + ':' + p.d).sort().join() + '|' + [...free].join(), c = runs.get(key); if (c) return c;
    let rd = new Map(), r = run(rd, free); const rows = []; pulls.map((p) => ({ p, o: endOf(p.k) })).filter((x) => x.o && x.o.own.length).sort((x, y) => at(x.o, base) - at(y.o, base)).forEach(({ p, o }) => {
      const x = cut(o, p.d, rd, free), rb = r; rd = x.rd; r = x.r; const T = x.W.filter((i) => (rd.get(i) || 0) < b.rd[i]), a0 = T.reduce((s, i) => s + b.rd[i], 0), a1 = T.reduce((s, i) => s + rd.get(i), 0);
      rows.push({ k: p.k, want: p.d, d: x.d, max: x.max, tasks: T, less: a0 ? 1 - a1 / a0 : 0, from: b.dd && x.e0, to: at(o, r), e: o.e, goal: rb.EFi[g] - r.EFi[g], stop: x.d < p.d ? holder(o, r) : null });
    });
    const S = { rows, rd, free, r, won: base.EFi[g] - r.EFi[g], ms: miles(r), dd: damages(r), path: path(r, rd), slack: null }; S.rows.sort((x, y) => pulls.findIndex((p) => p.k === x.k) - pulls.findIndex((p) => p.k === y.k)); runs.set(key, S); if (runs.size > 60) runs.delete(runs.keys().next().value); return S;
  }
  /** what a place that cannot come any earlier waits for: the first activity outside of it on its driving chain */
  function holder(o, r) { if (o.e == null) return null; const own = new Set(o.own), L = R.driving(b, r, b.ids[o.e], 200).map((id) => IX[id]), x = L.find((i) => !own.has(i)); if (x != null) return { i: x, k: keyOf(x), n: A(x).activity_name, ef: r.EFi[x] }; const z = L[L.length - 1]; return b.st[z] === 0 && r.ESi[z] === b.hold[z] ? { i: z, fixed: 1, n: A(z).activity_name, es: r.ESi[z] } : null; }
  /** key milestones: baseline, forecast and simulated date */
  const miles = (r) => { const L = KM.map((k) => k[0]); if (goal && !L.includes(goal)) L.push(goal); return L.map((id) => { const a = M.msAct[id], i = IX[a], m = M.ms[id] || {}, k = KM.find((x) => x[0] === id); return i == null || !open(i) ? null : { id, a, n: short(k ? k[1] : m.milestone_name), bl: d10(m.bl_date), f0: base.EFi[i], f1: r.EFi[i], d: base.EFi[i] - r.EFi[i], s0: m.bl_date ? base.EFi[i] - num(d10(m.bl_date)) : null, s1: m.bl_date ? r.EFi[i] - num(d10(m.bl_date)) : null, goal: a === G }; }).filter(Boolean); };
  /** delay damages of the contract sections with and without the simulation, as on the Recovery plan page */
  const damages = (r) => { let u = 0; const L = M.sec.filter((s) => R.n(s.dd_rate_usd_day) > 0 && ok(M.msAct[s.completion_ms_id])).map((s) => { const i = IX[M.msAct[s.completion_ms_id]], t = num(d10(s.tfc_date)), x = (e) => R.ddExposure(e - t, R.n(s.dd_rate_usd_day), R.n(s.dd_cap_usd) || null), a = x(base.EFi[i]), z = x(r.EFi[i]); u += a - z; return { id: s.section_id, n: s.section_name, a, z, won: a - z }; }); return { won: u, L }; };

  /* ---- the path to the goal ---- */
  /** the chain that decides the date, first activity first, put together by place. how it begins: now = in progress or free to start, plan = a planned start date later than the logic (can be released), fixed = a mandatory date */
  function path(r) {
    const L = R.driving(b, r, G, N).map((id) => IX[id]).reverse(), S = []; let x = null;
    for (const i of L) { if (b.typ[i]) { if (b.typ[i] !== 3 && x) x.ms = x.ms.concat(i); continue; } const k = keyOf(i); if (!x || x.k !== k) { x = { k, ids: [], ms: [], es: b.st[i] === 1 ? D0 : r.ESi[i], going: b.st[i] === 1 }; S.push(x); } x.ids.push(i); x.ef = r.EFi[i]; }
    S.forEach((s) => { s.n = nameOf(s.k, s.ids); }); S.forEach((s) => { if (S.some((x) => x.k !== s.k && x.n === s.n)) s.n += ' (' + s.k.replace(/^\w\w:/, '') + ')'; }); const i = L[0], st = b.st[i], h = st === 0 && b.hold[i] && !(r.ESi[i] > b.hold[i]) ? b.hold[i] : 0; let why = 'now', room = 0; if (st === 3) why = 'fixed'; else if (h && !(b.typ[i])) { why = 'plan'; const f = run(new Map(), new Set([i])); room = Math.max(0, r.ESi[i] - f.ESi[i]); if (!room) why = 'now'; }
    return { S, first: i, why, room, n: L.length };
  }
  /** name of a place: area, purchase order with what it delivers, work package; one single activity by its own name */
  function nameOf(k, ids) { if (k.endsWith('+')) return name(k.slice(0, -1)) + ', work after lift-in'; if (k.length === 3 || has(k)) return name(k); const L = ids || (endOf(k) || {}).own || [], a = A(L[0]), w = M.wp[k.slice(3)]; if (k.startsWith('po:') || L.length === 1 || !w) return short(a.activity_name) || k.slice(3); return short(w.wp_name) || k.slice(3); }

  /* ---- where a push helps ---- */
  /** how far one place can come forward on top of the other pulls, and what it waits for then */
  function probe(k, pulls, free) { const o = endOf(k); if (!o || !o.own.length) return null; const S = simulate(pulls.filter((p) => p.k !== k && p.d > 0), free), x = cut(o, Infinity, S.rd, S.free); return { max: x.d, stop: holder(o, x.r), goal: S.r.EFi[g] - x.r.EFi[g], n: x.W.length }; }
  /** the places on the path with the days they can win for the goal when their work takes half of the time, best first */
  function levers(S) { return S.path.S.filter((s, i, L) => L.findIndex((x) => x.k === s.k) === i).map((s) => { const o = endOf(s.k), at0 = S.rows.find((x) => x.k === s.k); if (!o || !o.own.length) return null; const x = cut(o, Infinity, S.rd, S.free); return { k: s.k, n: s.n, own: x.d, goal: S.r.EFi[g] - x.r.EFi[g], used: at0 ? at0.d : 0 }; }).filter((x) => x && x.goal > 0).sort((x, y) => y.goal - x.goal || x.own - y.own); }
  /** slack of a place to the goal in days; null = its work is not tied to the goal */
  const room = (k, S) => { const f = S ? S.slack || (S.slack = slack(S.r, g, S.rd)) : s0; let m = null; for (const o of [endOf(k), endOf(k + '+')]) if (o) for (const i of o.L) { const v = f(i); if (v != null && (m == null || v < m)) m = v; } return m; };
  /** days the hand-over of a place is earlier in the simulation */
  const earlier = (k, S) => { const o = endOf(k); return o ? at(o, base) - at(o, S.r) : 0; };

  /* ---- what it takes ---- */
  /** crews and hours that give the shorter duration, per work package with productivity data: the cheapest feasible set. null = no productivity data */
  function measures(row, S) {
    const W = {}; row.tasks.forEach((i) => { const w = A(i).wp_id; (W[w] || (W[w] = [0, 0])); W[w][0] += b.rd[i]; W[w][1] += S.rd.get(i); });
    return Object.entries(W).map(([w, [a, z]]) => {
      const n = short((M.wp[w] || {}).wp_name) || w, less = 1 - z / a, f = E.frontOf(M, w, 'E'), out = { w, n, less, days: a - z }; if (!f || !(f.R > 0) || !(f.N0 > 0) || !(f.u > 0) || !f.rate) return out;
      const wd0 = f.R / (f.N0 * f.co * f.pi), P = M.P, H = [0, 11, 12].filter((h) => !h || h > f.hpd), Y = [0, 7].filter((v) => !v || v > f.dpw), Z = f.shifts > 1 ? [0] : [0, 2]; let best = null, near = null;
      for (let c = 0; c <= 10; c++) for (const h of H) for (const y of Y) for (const s of Z) { if (!c && !h && !y && !s) continue; const L = { addCrews: c, hours: h, days: y, shifts: s }, x = R.simulate(f, L, P); if (x.flags.some((q) => !q.soft && (c || q.code !== 'CONGESTION')) || !isFinite(x.cost.total)) continue; const q = 1 - x.wdRaw / wd0, v = { L, less: q, cost: x.cost.total, workers: x.addWorkers }; if (q >= less - 0.004 && (!best || v.cost < best.cost)) best = v; if (!near || q > near.less) near = v; }
      return Object.assign(out, { f, crews: f.N0 / f.shifts, set: best, near: best ? null : near, full: f.area ? f.N0 / f.shifts * f.cs > Math.floor(f.area / P.m2PerWorker) : false });
    });
  }
  return { goal: G, gi: g, gms: ms(G), base, simulate, probe, levers, measures, room, earlier, endOf, nameOf, keyOf, goals: KM.map((k) => [k[0], short(k[1])]).filter((k) => tied(M.msAct[k[0]])), gc: ms(G).contract_id || '', gname: short((KM.find((k) => M.msAct[k[0]] === G) || [])[1] || ms(G).milestone_name), places: [...G1.keys()], act: (i) => Object.assign({ id: b.ids[i] }, A(i)), iso: (k) => R.iso(k * DAY), D0, find: (id) => (IX[id] == null ? null : IX[id]), tied: (k) => room(k) != null, N, check: () => R.cpmCheck(b) };
}
