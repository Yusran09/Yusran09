/*! ADH PMIS · recovery_calc.js · Recovery Plan engine (pure functions, no DOM)
 *  UMD: window.RCV (browser) / module.exports (Node).  DUMMY DATA – FOR DEMONSTRATION ONLY
 *  Implements the P1 calculation rules CR-01…CR-13 (ADH_Productivity_Norms_Template, Calc_Rules)
 *  plus the P8 recovery levers, feasibility checks, cost model, recovery curve, tracking and a
 *  bound-preserving CPM forward pass that re-forecasts milestones from new remaining durations.
 *  Dates are ISO strings (yyyy-mm-dd, UTC). Full precision; rounding only for display.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RCV = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var VERSION = '1.0.0';

  /* ------------------------------------------------------------------ helpers */
  function n(v) { if (v === '' || v == null) return 0; var x = +v; return isFinite(x) ? x : 0; }
  function nn(v) { if (v === '' || v == null) return null; var x = +v; return isFinite(x) ? x : null; }
  function div(a, b) { return b ? a / b : null; }
  function rd(v, dp) { if (v == null || !isFinite(v)) return v; var m = Math.pow(10, dp == null ? 2 : dp); return Math.round(v * m) / m; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function sum(a, f) { var s = 0; for (var i = 0; i < a.length; i++) { s += n(f ? f(a[i]) : a[i]); } return s; }
  function prod(a) { var p = 1; for (var i = 0; i < a.length; i++) p *= a[i]; return p; }

  /* ------------------------------------------------------------------ dates */
  function ms(d) { d = String(d).slice(0, 10); return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function addDays(d, k) { return iso(ms(d) + k * 864e5); }
  function daysBetween(a, b) { return Math.round((ms(b) - ms(a)) / 864e5); }     // b − a in calendar days
  function dow(d) { return new Date(ms(d)).getUTCDay(); }
  function friday(d) { return addDays(d, (5 - dow(d) + 7) % 7); }                 // week ending (Sat–Fri week)
  function month(d) { return +String(d).slice(5, 7); }

  /* ------------------------------------------------------------------ working-day calendars (dim_calendar_day.is_workday) */
  function bisectL(a, x) { var lo = 0, hi = a.length; while (lo < hi) { var m = (lo + hi) >> 1; if (a[m] < x) lo = m + 1; else hi = m; } return lo; }
  function bisectR(a, x) { var lo = 0, hi = a.length; while (lo < hi) { var m = (lo + hi) >> 1; if (a[m] <= x) lo = m + 1; else hi = m; } return lo; }
  function Cal(id, days, meta) {
    var D = days.slice().sort(), last = D[D.length - 1];
    var c = {
      id: id, days: D, meta: meta || {},
      next: function (d) { var i = bisectR(D, d); return i < D.length ? D[i] : addDays(last, 1 + (i - D.length)); },      // first workday > d
      onAfter: function (d) { var i = bisectL(D, d); return i < D.length ? D[i] : addDays(last, 1); },                     // first workday ≥ d
      onBefore: function (d) { var i = bisectR(D, d) - 1; return i >= 0 ? D[i] : D[0]; },                                  // last workday ≤ d
      add: function (d, k) { var i = bisectL(D, d) + k; if (i < 0) return D[0]; if (i < D.length) return D[i]; return addDays(last, i - D.length + 1); }, // k-th workday after workday d
      count: function (a, b) { return Math.max(0, bisectR(D, b) - bisectR(D, a)); },                                       // workdays in (a, b]
      isWork: function (d) { var i = bisectL(D, d); return i < D.length && D[i] === d; }
    };
    return c;
  }

  /* ------------------------------------------------------------------ norms (P1 template identity) */
  // basis: MH_PER_UOM (default) | UOM_PER_CREW_DAY | UOM_PER_LEAD_DAY (e.g. dia-inch per welder-day) | VESSEL_DAYS_PER_UOM
  function norm(x) {
    var cs = n(x.crew_size) || 1, hpd = n(x.hours_per_day) || 10, lead = n(x.lead_per_crew) || 1, basis = x.basis || 'MH_PER_UOM', u;
    if (basis === 'UOM_PER_CREW_DAY') u = div(cs * hpd, n(x.value));
    else if (basis === 'UOM_PER_LEAD_DAY') u = div(cs * hpd, lead * n(x.value));
    else u = n(x.unit_rate_mh_per_uom != null ? x.unit_rate_mh_per_uom : x.value);
    var co = div(cs * hpd, u);                                   // crew output per crew-day at PI = 1
    return { norm_id: x.norm_id, u: u, cs: cs, hpd: hpd, co: co, lead: lead, uom: x.uom, crew_id: x.crew_id, status: x.status || 'INDICATIVE',
      vd: nn(x.vessel_days_per_uom), hs: nn(x.hs_limit_m), basis: basis, lead_per_day: div(co, lead) };
  }

  /* ------------------------------------------------------------------ P1 calculation rules */
  var CR = {
    earnedMh: function (qty, stepW, u) { return n(qty) * n(stepW) * n(u); },                                  // CR-01
    pi: function (e, a) { return div(n(e), n(a)); },                                                         // CR-02
    piCorr: function (pi, cfs) { return pi == null ? null : pi * prod((cfs || []).map(function (c) { return typeof c === 'number' ? c : c.m; })); }, // CR-03
    crewDays: function (rem, co, piC) { return div(n(rem), n(co) * n(piC)); },                               // CR-04
    crews: function (crewDays, wd) { return wd > 0 ? Math.ceil(crewDays / wd - 1e-9) : null; },              // CR-05 (rounded up)
    vesselDays: function (qty, vd, downtime) { return n(qty) * n(vd) / (1 - n(downtime)); },                 // CR-06
    rates: function (rem, wks, qty4) {                                                                        // CR-07
      var req = div(n(rem), n(wks)), act = n(qty4) / 4, r = div(req, act);
      return { required: req, actual: act, ratio: r, rag: r == null ? 'neutral' : r > 1.25 ? 'crit' : r > 1.0 ? 'warn' : 'ok' };
    },
    capWorkers: function (area, m2, shifts) { return area ? Math.floor(n(area) / (n(m2) || 12)) * (shifts || 1) : null; }, // CR-08 (per shift × shifts)
    lostMh: function (aImp, eImp, piUn) { return n(aImp) - div(n(eImp), n(piUn)); },                         // CR-09
    etcMh: function (remEarnedMh, piF) { return div(n(remEarnedMh), n(piF)); },                              // CR-10
    headcount: function (mhWk, hpd, dpw, att) { return div(n(mhWk), n(hpd) * n(dpw) * (att == null ? 0.92 : att)); }, // CR-11
    pob: function (crews, size, shifts, marine) { return n(crews) * n(size) * (shifts || 1) + n(marine); },  // CR-12
    recAch: function (achieved, planned) { return div(n(achieved), n(planned)); }                             // CR-13
  };

  /* ------------------------------------------------------------------ default parameters (editable in the UI; provenance in the methodology) */
  var DEFAULTS = {
    cf: { 'CF-01': 0.85, 'CF-04': 0.85, 'CF-05': 0.88, 'CF-06': 0.90, 'CF-07': 0.60, 'CF-09': 0.90, 'CF-11': 0.85, 'CF-12': 0.80, 'CF-13': 0.85 },
    m2PerWorker: 12, congWarn: 0.90, attendance: 0.92, hpdBase: 10, dpwBase: 6, h60: 60,
    mobCrew: 2, mobSub: 4, learnCrew: 4, learnSub: 6, otPremium: 0.5, nightAllow: 0.15, subUplift: 0.15,
    mobCost: 1800, wqtCost: 650, campDay: 30, supPct: 0.12, welderPool: 60, subPool: 40, gateLead: 10,
    offHours: 12, offShifts: 2, offCrews: 6, pobFpso: 160, pobAsv: 300, pobBase: 334, asvDay: 95000,
    weekly: { onTrack: 0.95, fail: 0.85, failWeeks: 2, recFail: 0.50, recWeeks: 4, progDays: 14 },
    maxWeeks: 156
  };
  function params(over) {
    var p = JSON.parse(JSON.stringify(DEFAULTS));
    if (over) Object.keys(over).forEach(function (k) { if (k === 'cf' || k === 'weekly') Object.assign(p[k], over[k]); else p[k] = over[k]; });
    return p;
  }

  /* ------------------------------------------------------------------ gap analysis of a front (CR-03…CR-11)
     f: {R, u, cs, hpd, co, pi, piCum, cal, shifts, N0, area, wlp, qty4, mhWk4, dd, target, gate} */
  function gap(f, P) {
    P = P || DEFAULTS;
    var wd = f.target ? f.cal.count(f.dd, f.target) : null, dpw = f.dpw || P.dpwBase, wks = wd == null ? null : wd / dpw;
    var cf = f.cfNow || [], piC = CR.piCorr(f.pi, cf);
    var cd = CR.crewDays(f.R, f.co, piC), req = CR.crews(cd, wd);
    var rates = CR.rates(f.R, wks, f.qty4);
    var mhReq = div(f.R * f.u, piC), mhWkReq = wks ? mhReq / wks : null;
    var q0 = f.N0 * f.co * piC, d0 = q0 > 0 ? Math.ceil(f.R / q0 - 1e-9) : null;
    var fin0 = d0 == null ? null : f.cal.add(f.cal.next(f.dd), d0 - 1);
    var capShift = f.area ? Math.floor(f.area / P.m2PerWorker) : null, capCrewsShift = capShift == null ? null : Math.floor(capShift / f.cs);
    return {
      R: f.R, u: f.u, co: f.co, pi: f.pi, piCum: f.piCum, cf: cf, piCorr: piC, wd: wd, wks: wks, crewDays: cd,
      crewsReq: req, crewsReqShift: req == null ? null : Math.ceil(req / (f.shifts || 1) - 1e-9), crewsOnSite: f.N0, crewsGap: req == null ? null : req - f.N0,
      reqRateWk: rates.required, actRateWk: rates.actual, ratio: rates.ratio, rateRag: rates.rag,
      mhReq: mhReq, mhWkReq: mhWkReq, mhWkNow: f.mhWk4,
      hcReq: mhWkReq == null ? null : CR.headcount(mhWkReq, f.hpd, dpw, P.attendance), hcNow: CR.headcount(f.mhWk4, f.hpd, dpw, P.attendance),
      welderReq: req == null ? null : req * f.wlp, welderNow: f.N0 * f.wlp, welderGap: req == null ? null : (req - f.N0) * f.wlp,
      capWorkersShift: capShift, capCrewsShift: capCrewsShift, densityNow: f.area ? f.N0 / (f.shifts || 1) * f.cs / f.area : null,
      qDay0: q0, wd0: d0, finish0: fin0, gate: f.gate || null,
      feasibleCrews: capCrewsShift == null || req == null ? null : Math.ceil(req / (f.shifts || 1) - 1e-9) <= capCrewsShift
    };
  }

  /* ------------------------------------------------------------------ lever simulation (weekly) – returns finish, MH, cost and feasibility flags
     levers L: {addCrews, subCrews (per shift), hours (h per shift), days (per week), shifts, carryHull, carryOff} */
  function simulate(f, L, P) {
    P = P || DEFAULTS; L = L || {};
    var cf = P.cf, S0 = f.shifts || 1, S1 = Math.max(S0, L.shifts || S0), c0 = f.N0 / S0;
    var dC = Math.max(0, L.addCrews || 0), dS = Math.max(0, L.subCrews || 0), h0 = f.hpd || P.hpdBase, h1 = L.hours || h0;
    var d0 = f.dpw || P.dpwBase, d1 = L.days || d0, xh = clamp(L.carryHull || 0, 0, 0.9), xo = clamp(L.carryOff || 0, 0, 0.9 - xh);
    var flags = [], cfUsed = {};
    var shiftAdd = (S1 - S0) * c0;                                       // crews mobilised for the added shift (night)
    var perShift = c0 + dC + dS, workersShift = perShift * f.cs;
    var cap = f.area ? Math.floor(f.area / P.m2PerWorker) : null;        // CR-08 cap per shift
    var congest = 1;
    if (cap != null) {
      if (workersShift > cap + 1e-9) flags.push({ code: 'CONGESTION', txt: 'Congestion cap (CR-08): ' + Math.round(workersShift) + ' > ' + cap + ' workers per shift' });
      else if (workersShift >= P.congWarn * cap && (dC + dS) > 0) { congest = cf['CF-04']; cfUsed['CF-04'] = congest; }
    }
    var addWelders = (dC + dS) * S1 * f.wlp + shiftAdd * f.wlp;
    if (dC * S1 * f.wlp + shiftAdd * f.wlp > (f.welderPool != null ? f.welderPool : P.welderPool) + 1e-9) flags.push({ code: 'WELDERS', txt: 'Welder availability: ' + Math.round(dC * S1 * f.wlp + shiftAdd * f.wlp) + ' > pool ' + (f.welderPool != null ? f.welderPool : P.welderPool) });
    if (dS * S1 * f.wlp > (f.subPool != null ? f.subPool : P.subPool) + 1e-9) flags.push({ code: 'WELDERS', txt: 'Subcontractor welder pool: ' + Math.round(dS * S1 * f.wlp) + ' > ' + (f.subPool != null ? f.subPool : P.subPool) });
    if (L.shifts && L.shifts > 1 && S0 > 1) flags.push({ code: 'NA', txt: 'Already on ' + S0 + ' shifts (' + f.calId + ')', soft: true });
    var fh = h1 / h0, fdays = d1 / d0, ot = h1 * d1 > P.h60 + 1e-9 ? cf['CF-06'] : 1;
    if (ot < 1) cfUsed['CF-06'] = ot;
    var Ryard = f.R * (1 - xh - xo), base = f.co * f.pi;                  // qty per crew-day at PI basis
    var t = f.dd, left = Ryard, wk = 0, qty = [], mh = 0, mhNew = 0, mhSub = 0, mhNight = 0, wdSum = 0, finish = null, hc = [];
    var effMh = function (mult) { return f.u / (f.pi * mult); };          // MH per unit at the multiplier
    while (left > 1e-9 && wk < P.maxWeeks) {
      wk++;
      var we = addDays(friday(addDays(t, 1)), 0), wd = f.cal.count(t, we);
      var gE = congest * ot, gN = congest * ot * (wk <= P.mobCrew + P.learnCrew ? cf['CF-09'] : 1), gS = congest * ot * (wk <= P.mobSub + P.learnSub ? cf['CF-09'] : 1);
      var nN = wk > P.mobCrew ? dC * S1 : 0, nSh = wk > P.mobCrew ? shiftAdd : 0, nSub = wk > P.mobSub ? dS * S1 : 0;
      var gSh = gN * cf['CF-05'];
      if (nSh) cfUsed['CF-05'] = cf['CF-05'];
      if (nN && gN < congest * ot) cfUsed['CF-09'] = cf['CF-09'];
      var pg = L.piGain && wk > P.mobCrew ? L.piGain : 1;
      if (pg !== 1) { gE *= pg; gN *= pg; gSh *= pg; gS *= pg; }
      var perDay = (f.N0 * gE + nN * gN + nSh * gSh + nSub * gS) * base * fh * fdays;
      var weekQty = perDay * wd, q = Math.min(left, weekQty), share = weekQty > 0 ? q / weekQty : 0;
      var dayIdx = perDay > 0 ? Math.ceil(q / perDay - 1e-9) : wd;
      mh += share * wd * fdays * ((f.N0 * f.cs * h1) + (nN + nSh + nSub) * f.cs * h1);
      mhNew += share * wd * fdays * (nN * f.cs * h1);
      mhSub += share * wd * fdays * (nSub * f.cs * h1);
      mhNight += share * wd * fdays * (nSh * f.cs * h1);
      hc.push({ week: we, crews: f.N0 + nN + nSh + nSub, workers: (f.N0 + nN + nSh + nSub) * f.cs, qty: q, mh: share * wd * fdays * (f.N0 + nN + nSh + nSub) * f.cs * h1 });
      qty.push(q); left -= q;
      if (left <= 1e-9) { finish = wd > 0 ? f.cal.add(f.cal.next(t), Math.max(1, dayIdx) - 1) : we; wdSum += perDay > 0 ? q / perDay : 0; }
      else wdSum += wd;
      t = we;
    }
    if (finish == null) {                                                // beyond the weekly horizon: extrapolate at the last daily rate
      var lastDay = hc.length ? hc[hc.length - 1].qty / Math.max(1, f.cal.count(addDays(t, -7), t)) : 0;
      if (lastDay > 0) { var extra = Math.ceil(left / lastDay - 1e-9); finish = f.cal.add(f.cal.next(t), extra - 1); wdSum += extra; mh += left * f.u / (f.pi * congest * ot); left = 0; }
      else { finish = t; flags.push({ code: 'RATE', txt: 'No output at this resource level' }); }
    }
    var wdRaw = wdSum;
    var gated = false;
    if (f.gate && f.gate.bound && finish < f.gate.bound) { finish = f.gate.bound; gated = true; flags.push({ code: 'GATING', txt: 'IFC / material gate: earliest finish ' + f.gate.bound + ' (' + f.gate.txt + ')', soft: true }); }
    // carry-over (CF-12 × CF-11 on hull at the integration yard; CF-07 offshore)
    var qh = f.R * xh, qo = f.R * xo, mhH = qh ? qh * f.u / (f.pi * cf['CF-12'] * cf['CF-11']) : 0, mhO = qo ? qo * f.u / (f.pi * cf['CF-07']) : 0;
    if (qh) { cfUsed['CF-12'] = cf['CF-12']; cfUsed['CF-11'] = cf['CF-11']; }
    if (qo) cfUsed['CF-07'] = cf['CF-07'];
    var pobCap = P.pobFpso + P.pobAsv, offCrewsT = Math.max(0, Math.min(P.offCrews * P.offShifts, Math.floor((pobCap - P.pobBase) / f.cs)));
    var offDay = offCrewsT * f.co * (P.offHours / h0) * f.pi * cf['CF-07'], offDays = qo ? (offDay > 0 ? Math.ceil(qo / offDay - 1e-9) : 9999) : 0;
    var pobAdd = qo ? offCrewsT * f.cs : 0, pobNeed = qo ? P.pobBase + pobAdd : 0;
    if (qo && !offCrewsT) flags.push({ code: 'POB', txt: 'No POB headroom offshore (' + P.pobBase + ' / ' + pobCap + ')' });
    if (qo && pobNeed > pobCap) flags.push({ code: 'POB', txt: 'Offshore POB (CR-12): ' + pobNeed + ' > ' + pobCap + ' (FPSO + ASV)' });
    var hullDays = qh && f.hullRate ? Math.ceil(qh / (f.hullRate * cf['CF-12'] * cf['CF-11']) - 1e-9) : 0;
    // cost model (incremental vs the current forecast of the same scope)
    var r = f.rate, base0 = f.R * f.u / f.pi, mhYard0 = Ryard * f.u / f.pi;
    var addWorkers = (dC + dS) * S1 * f.cs + shiftAdd * f.cs, stayDays = addWorkers ? Math.max(0, daysBetween(addDays(f.dd, 7 * Math.min(P.mobCrew, P.mobSub)), finish)) : 0;
    var otShare = h1 * d1 > h0 * d0 ? (h1 * d1 - h0 * d0) / (h1 * d1) : 0;
    var c = {
      ineff: (mh - mhYard0) * r,
      quality: L.qualityCost || 0,
      ot: mh * otShare * r * P.otPremium,
      night: mhNight * r * P.nightAllow,
      sub: mhSub * r * P.subUplift,
      mob: addWorkers * P.mobCost,
      wqt: addWelders * P.wqtCost,
      camp: addWorkers * stayDays * P.campDay,
      sup: (mhNew + mhSub + mhNight) * r * P.supPct,
      hull: qh ? (mhH - qh * f.u / f.pi) * r : 0,
      off: qo ? mhO * (f.rateOff || r) - qo * f.u / f.pi * r : 0,
      asv: qo ? offDays * P.asvDay : 0
    };
    c.total = sum(Object.keys(c), function (k) { return c[k]; });
    var wdYard = f.cal.count(f.dd, finish);
    return {
      finish: finish, wd: wdYard, wdRaw: wdRaw, weeks: wk, qtyWeeks: qty, hc: hc, Ryard: Ryard, mhYard: mh, mhBase: base0, mhHull: mhH, mhOff: mhO, qHull: qh, qOff: qo,
      hullDays: hullDays, offDays: offDays, pobNeed: pobNeed, pobCap: pobCap, addWorkers: addWorkers, addWelders: addWelders,
      workersShift: workersShift, cap: cap, cf: cfUsed, flags: flags, gated: gated,
      feasible: !flags.some(function (x) { return !x.soft; }), cost: c,
      levers: { addCrews: dC, subCrews: dS, hours: h1, days: d1, shifts: S1, carryHull: xh, carryOff: xo, piGain: L.piGain || 1 }
    };
  }

  /* compare a lever set with the current forecast of the front: front days recovered and duration scale for the CPM pass */
  function evaluate(f, L, P) {
    var s0 = simulate(f, {}, P), s1 = simulate(f, L, P);
    var q0 = f.N0 * f.co * f.pi, wd0 = q0 > 0 ? f.R / q0 : 0, wd1 = s1.wdRaw;
    var scale = wd0 > 0 ? Math.min(1.5, wd1 / wd0) : 1;
    return { base: s0, sim: s1, days: daysBetween(s1.finish, s0.finish), scale: scale, cost: s1.cost.total, feasible: s1.feasible, flags: s1.flags };
  }

  /* ------------------------------------------------------------------ CPM forward pass (bound-preserving)
     acts: [{id, type: TASK|START_MS|FINISH_MS|LOE, cal}], rels: [[pred, succ, type]], snap: {id: {es, ef, as, af}}, cals: {id: Cal}, dd
     Integer day numbers and per-calendar prefix counts keep one pass well below a millisecond (used inside the optimiser). */
  var D0 = Math.floor(ms('2023-01-01') / 864e5);
  function dnum(d) { return Math.floor(ms(d) / 864e5); }
  function dstr(k) { return iso(k * 864e5); }
  function fastCal(cal) {
    var wd = cal.days.map(dnum), last = wd[wd.length - 1], size = last - D0 + 400, ord = new Int32Array(size), j = 0;
    for (var x = 0; x < size; x++) { while (j < wd.length && wd[j] <= D0 + x) j++; ord[x] = j; }
    var at = function (i) { return i < wd.length ? wd[i] : last + 1 + (i - wd.length); };
    var o = function (k) { var x = k - D0; return x < 0 ? 0 : x >= size ? wd.length + (x - size + 1) : ord[x]; };   // workdays ≤ day k
    return {
      next: function (k) { return at(o(k)); }, onAfter: function (k) { return at(o(k - 1)); },
      add: function (k, n2) { return at(o(k) - 1 + n2); }, count: function (a, b) { return Math.max(0, o(b) - o(a)); }
    };
  }
  function cpmPrepare(acts, rels, snap, cals, dd) {
    var idx = {}, ids = [], A = [];
    acts.forEach(function (a) { if (snap[a.id] && idx[a.id] == null) { idx[a.id] = ids.length; ids.push(a.id); A.push(a); } });
    var N = ids.length, P = [], S = [];
    for (var i = 0; i < N; i++) { P.push([]); S.push([]); }
    rels.forEach(function (r) { var a = idx[r[0]], b = idx[r[1]]; if (a != null && b != null) { P[b].push([a, r[2] === 'FS' || !r[2] ? 0 : 1]); S[a].push(b); } });
    var fc = {}; Object.keys(cals).forEach(function (k) { fc[k] = fastCal(cals[k]); });
    var cal = A.map(function (a) { return fc[a.cal] || fc._; });
    var typ = new Int8Array(N), es0 = new Int32Array(N), ef0 = new Int32Array(N);
    A.forEach(function (a, i) { typ[i] = a.type === 'TASK' ? 0 : a.type === 'START_MS' ? 1 : a.type === 'FINISH_MS' ? 2 : 3; var s = snap[ids[i]]; es0[i] = dnum(s.es); ef0[i] = dnum(s.ef); });
    var b = { idx: idx, ids: ids, A: A, P: P, S: S, cal: cal, typ: typ, snapES: es0, snapEF: ef0, dd: dnum(dd), ddIso: dd, st: new Int8Array(N), hold: new Int32Array(N), rd: new Int32Array(N), snap: snap, cals: cals };
    b.order = topo(N, P);
    // classify against the snapshot: 0 not started, 1 in progress, 2 done / LOE, 3 fixed (mandatory date earlier than logic)
    var ES = new Int32Array(N), EF = new Int32Array(N);
    for (var k = 0; k < N; k++) {
      var id = b.order[k], s = snap[ids[id]], c = cal[id];
      if (s.af || typ[id] === 3) { b.st[id] = 2; ES[id] = es0[id]; EF[id] = ef0[id]; continue; }
      if (s.as) { b.st[id] = 1; b.rd[id] = c.count(b.dd, ef0[id]); ES[id] = es0[id]; EF[id] = ef0[id]; continue; }
      var pe = bound(b, id, ES, EF, P);
      if (pe > es0[id]) { b.st[id] = 3; ES[id] = es0[id]; EF[id] = ef0[id]; continue; }
      if (pe < es0[id]) b.hold[id] = es0[id];
      if (typ[id] === 0) b.rd[id] = c.count(es0[id] - 1, ef0[id]);
      ES[id] = es0[id]; EF[id] = ef0[id];
    }
    // public string views (used by the engine): status / remaining duration by id
    b.stId = {}; b.rdId = {}; b.preds = {};
    ids.forEach(function (id, i) { b.stId[id] = ['N', 'P', 'D', 'F'][b.st[i]]; b.rdId[id] = b.rd[i]; b.preds[id] = P[i].map(function (p) { return [ids[p[0]], p[1] ? 'SS' : 'FS']; }); });
    return b;
  }
  function topo(N, P) {
    var indeg = new Int32Array(N), out = [], q = [], i;
    for (i = 0; i < N; i++) out.push([]);
    for (i = 0; i < N; i++) P[i].forEach(function (p) { indeg[i]++; out[p[0]].push(i); });
    for (i = 0; i < N; i++) if (!indeg[i]) q.push(i);
    for (var h = 0; h < q.length; h++) out[q[h]].forEach(function (s) { if (--indeg[s] === 0) q.push(s); });
    if (q.length !== N) throw new Error('CPM: logic loop (' + (N - q.length) + ' activities)');
    return q;
  }
  function bound(b, id, ES, EF, P) {
    var c = b.cal[id], t = b.typ[id], pe = c.next(b.dd), pl = P[id];
    for (var j = 0; j < pl.length; j++) {
      var p = pl[j][0], v;
      if (pl[j][1] === 0) v = t === 2 ? EF[p] : b.typ[p] === 1 ? c.onAfter(EF[p]) : c.next(EF[p]);
      else v = t === 2 ? ES[p] : c.onAfter(ES[p]);
      if (v > pe) pe = v;
    }
    return pe;
  }
  function cpmRun(b, ovr) {
    ovr = ovr || {};
    var N = b.ids.length, P = b.P, order = b.order, rdO = null;
    if ((ovr.del && ovr.del.length) || (ovr.add && ovr.add.length)) {
      P = P.slice();
      var touch = {};
      (ovr.del || []).forEach(function (r) { var s2 = b.idx[r[1]], p2 = b.idx[r[0]]; if (s2 == null || p2 == null) return; if (!touch[s2]) { P[s2] = P[s2].slice(); touch[s2] = 1; } P[s2] = P[s2].filter(function (p) { return p[0] !== p2; }); });
      (ovr.add || []).forEach(function (r) { var s2 = b.idx[r[1]], p2 = b.idx[r[0]]; if (s2 == null || p2 == null) return; if (!touch[s2]) { P[s2] = P[s2].slice(); touch[s2] = 1; } P[s2].push([p2, r[2] === 'FS' || !r[2] ? 0 : 1]); });
      order = topo(N, P);
    }
    if (ovr.rd) { rdO = new Int32Array(N).fill(-1); Object.keys(ovr.rd).forEach(function (id) { var i = b.idx[id]; if (i != null) rdO[i] = ovr.rd[id]; }); }
    var ES = new Int32Array(N), EF = new Int32Array(N);
    for (var k = 0; k < N; k++) {
      var id = order[k], st = b.st[id], c = b.cal[id];
      if (st >= 2) { ES[id] = b.snapES[id]; EF[id] = b.snapEF[id]; continue; }
      var r1 = rdO && rdO[id] >= 0 ? rdO[id] : b.rd[id];
      if (st === 1) { ES[id] = b.snapES[id]; EF[id] = c.add(c.next(b.dd), Math.max(1, r1) - 1); continue; }
      var es = bound(b, id, ES, EF, P);
      if (b.hold[id] > es) es = b.hold[id];
      if (b.typ[id] === 0) { es = c.onAfter(es); ES[id] = es; EF[id] = c.add(es, Math.max(1, r1) - 1); }
      else { ES[id] = es; EF[id] = es; }
    }
    return view(b, ES, EF, P);
  }
  function view(b, ES, EF, P) {
    return { ESi: ES, EFi: EF, P: P,
      es: function (id) { var i = b.idx[id]; return i == null ? null : dstr(ES[i]); },
      ef: function (id) { var i = b.idx[id]; return i == null ? null : dstr(EF[i]); } };
  }
  function cpmCheck(b) {
    var r = cpmRun(b, null), bad = [];
    for (var i = 0; i < b.ids.length; i++) if (r.ESi[i] !== b.snapES[i] || r.EFi[i] !== b.snapEF[i]) bad.push(b.ids[i]);
    return bad;
  }
  // driving predecessor chain of an activity in a run (for "next limiting path")
  function driving(b, run, id, maxLen) {
    var out = [], cur = b.idx[id], guard = 0, P = run.P || b.P;
    while (cur != null && guard++ < (maxLen || 60)) {
      out.push(b.ids[cur]);
      if (b.st[cur] !== 0) break;
      var c = b.cal[cur], t = b.typ[cur], best = null, pl = P[cur];
      for (var j = 0; j < pl.length; j++) {
        var p = pl[j][0], v = pl[j][1] === 0 ? (t === 2 ? run.EFi[p] : b.typ[p] === 1 ? c.onAfter(run.EFi[p]) : c.next(run.EFi[p])) : (t === 2 ? run.ESi[p] : c.onAfter(run.ESi[p]));
        if (v === run.ESi[cur] && (best == null || run.EFi[p] > run.EFi[best])) best = p;
      }
      cur = best;
    }
    return out;
  }

  /* ------------------------------------------------------------------ greedy combination (best value per USD, feasibility first)
     cands: [{id, apply(state) → state'}], score(state) → {ms, fronts, cost, feasible} */
  function greedy(state0, cands, score, opt) {
    opt = opt || {};
    var W = opt.weight || 10, maxSteps = opt.maxSteps || 40, s = state0, ctx = opt.ctx ? opt.ctx(s) : null, cur = score(s, ctx), steps = [];
    for (var k = 0; k < maxSteps; k++) {
      if (opt.target != null && cur.ms >= opt.target) break;
      var best = null;
      cands.forEach(function (c) {
        if (opt.filter && !opt.filter(c, ctx)) return;
        var s2 = c.apply(s); if (!s2) return;
        var r = score(s2, ctx); if (!r.feasible) return;
        var dv = W * (r.ms - cur.ms) + (r.fronts - cur.fronts), dc = Math.max(1, r.cost - cur.cost);
        if (dv <= 1e-9) return;
        var eff = dv / dc;
        if (opt.maxCostPerDay && r.ms > cur.ms && (r.cost - cur.cost) / (r.ms - cur.ms) > opt.maxCostPerDay) return;
        if (!best || eff > best.eff) best = { c: c, s: s2, r: r, eff: eff, dv: dv };
      });
      if (!best) break;
      steps.push({ id: best.c.id, label: best.c.label, ms: best.r.ms, fronts: best.r.fronts, cost: best.r.cost, dMs: best.r.ms - cur.ms, dCost: best.r.cost - cur.cost });
      s = best.s;
      if (opt.ctx) { ctx = opt.ctx(s); cur = score(s, ctx); } else cur = best.r;
    }
    return { state: s, result: cur, steps: steps };
  }

  /* ------------------------------------------------------------------ weekly tracking (R-REC-06 / R-REC-05) */
  function track(rows, T) {
    T = T || DEFAULTS.weekly;
    var below = 0, cumT = 0, cumA = 0, out = [];
    rows.forEach(function (r) {
      var has = r.actual != null;
      if (has) { cumT += n(r.target); cumA += n(r.actual); }
      var wkPct = has ? div(n(r.actual), n(r.target)) : null, cumPct = has ? div(cumA, cumT) : null;
      if (has) below = wkPct != null && wkPct < T.fail ? below + 1 : 0;
      var st = !has ? 'NOT_STARTED' : below >= T.failWeeks ? 'FAILED' : (wkPct != null && wkPct < T.fail) || (cumPct != null && cumPct < T.onTrack) ? 'AT_RISK' : 'ON_TRACK';
      out.push(Object.assign({}, r, { wkPct: wkPct, cumPct: cumPct, cumTarget: has ? cumT : null, cumActual: has ? cumA : null, below: has ? below : null, status: st,
        trigger: st === 'FAILED' && below === T.failWeeks ? 'R-REC-06' : '' }));
    });
    return out;
  }
  function programmeDue(instr, received, dd, days) {
    if (!instr) return null;
    var due = addDays(instr, days == null ? 14 : days);
    return { due: due, received: received || null, overdue: !received && dd > due, daysOver: !received && dd > due ? daysBetween(due, dd) : 0, trigger: !received && dd > due ? 'R-REC-07' : '' };
  }

  /* ------------------------------------------------------------------ delay damages exposure (8.8) */
  function ddExposure(days, rate, cap) { var v = Math.max(0, n(days)) * n(rate); return cap ? Math.min(v, n(cap)) : v; }

  return {
    VERSION: VERSION, n: n, nn: nn, div: div, rd: rd, clamp: clamp, sum: sum,
    ms: ms, iso: iso, addDays: addDays, daysBetween: daysBetween, friday: friday, dow: dow, month: month,
    Cal: Cal, norm: norm, CR: CR, DEFAULTS: DEFAULTS, params: params,
    gap: gap, simulate: simulate, evaluate: evaluate,
    cpmPrepare: cpmPrepare, cpmRun: cpmRun, cpmCheck: cpmCheck, driving: driving,
    greedy: greedy, track: track, programmeDue: programmeDue, ddExposure: ddExposure
  };
}));
