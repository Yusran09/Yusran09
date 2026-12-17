/* ADH PMIS Hub Recovery layer 1.6 – recovery_calc 1.0.0 */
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

/* ADH PMIS Hub · Recovery Plan engine (P8) – builds delayed fronts, gap analysis, levers, CPM re-forecast,
   recommended combination, recovery curve, tracking and letter context from the PMIS tables.
   UMD: window.P8E (browser, needs window.RCV) / module.exports (Node). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root.RCV || require('../P8_Recovery/lib/recovery_calc.js'));
  else root.P8E = factory(root.RCV);
}(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  var VERSION = '1.0.0', n = R.n, div = R.div;

  /* ---------------------------------------------------------------- configuration (assumptions documented in Recovery_Methodology_P8.md) */
  var KEY_MS = [['MS-K1-08', 'First module lift-in'], ['MS-K1-09', 'Last module lift-in'], ['MS-K1-11', 'MC at yard'], ['MS-K1-13', 'Sail-away (Section 2)'],
    ['MS-K1-16', 'Offshore hook-up complete'], ['MS-K1-17', 'RFSU'], ['MS-K1-18', 'First gas (Section 3)']];
  var EVENT_SCOPE = {                                   // event → work fronts (A-P8-02)
    'K1-EV-005': { disc: ['PIP', 'ELE', 'INS'], loc: 'TSY', phase: 'C', fac: 'F20' },
    'K1-EV-006': { disc: ['PIP'], modules: ['F20-M03', 'F20-M04', 'F20-M07', 'F20-M08'], phase: 'C' },
    'K1-EV-003': { modules: ['F20-M09'], phase: 'C' },
    'K1-EV-002': { disc: ['MEC-R'], modules: ['F20-M03', 'F20-M04', 'F20-M08'], phase: 'C' }
  };
  var CASES = [
    { id: 'E05', code: 'E05', events: ['K1-EV-005'], k: 'K1', target: 'LIFT', targets: ['F20-STR-M03-1100', 'F20-STR-M04-1100', 'F20-STR-M08-1100'], targetName: 'Lift-in M03 / M04 / M08 (average)', title: 'E05 · Welder shortage SC02 – piping M03 / M04 / M08 (TSY)',
      sub: 'Piping fronts of SC02 at TSY, with the E&I and coating fronts that share the module path to load-out and lift-in.',
      fronts: [['WP-C-F20-PIP-03', 'E'], ['WP-C-F20-PIP-04', 'E'], ['WP-C-F20-PIP-08', 'E'], ['WP-C-F20-ELE-03', 'E'], ['WP-C-F20-ELE-04', 'E'], ['WP-C-F20-ELE-08', 'E'],
        ['WP-C-F20-INS-03', 'E'], ['WP-C-F20-INS-04', 'E'], ['WP-C-F20-INS-08', 'E'], ['WP-C-F20-CTG-03', 'P'], ['WP-C-F20-CTG-04', 'P'], ['WP-C-F20-CTG-08', 'P']],
      caseLevers: ['RESEQUENCE', 'EXPEDITE_SUPPLY:GATES'] },
    { id: 'E03E06', code: 'E03+E06', events: ['K1-EV-003', 'K1-EV-006'], k: 'K1', target: 'MS-K1-13', title: 'E03 + E06 · Compression module path → integration → sail-away',
      sub: 'GTG module M09 ahead of the compression modules in the lift sequence (E03) and duplex weld repairs on M03 / M04 / M08 (E06); integration and yard commissioning to sail-away.',
      fronts: [['WP-C-F20-PIP-03', 'E'], ['WP-C-F20-PIP-04', 'E'], ['WP-C-F20-PIP-08', 'E'], ['WP-C-F20-PIP-09', 'E'], ['WP-C-F20-ELE-09', 'E'], ['WP-C-F20-CTG-09', 'E'],
        ['WP-C-F20-PIP-21', 'P'], ['WP-C-F20-ELE-21', 'P'], ['WP-C-F20-INS-21', 'P'], ['WP-C-F20-SAF-21', 'P'], ['WP-H-F20-COM-01', 'P'], ['WP-H-F20-COM-02', 'P']],
      targetName: 'Sail-away (Section 2)', caseLevers: ['RESEQUENCE', 'VESSEL_SPREAD', 'PARALLEL_WORK', 'EXPEDITE_SUPPLY:K1-PO-0014', 'EXPEDITE_SUPPLY:K1-PO-0021', 'CARRY_OVER_OFFSHORE:COM'] }
  ];
  var ASSUME = {                                        // A-P8 assumptions (editable through params.case)
    expediteDays: 40, expediteCost: 1500000, expediteMinShare: 0.6,
    reseqCost: 150000, hlv2: { day: 300000, mob: 2500000, crane: 5000, util: 0.9, hs: 1.5, name: 'HLV-2 (TBN, VO-008)' },
    precom: { day: 18000, mob: 40, tempT: 25 }, workMin: 0.75,
    comCarry: 0.02, repairTarget: 0.02, repairK: 1.5, dssShare: 0.30
  };
  var WEATHER = { 1: [0.55, 0.70, 0.82], 2: [0.58, 0.72, 0.84], 3: [0.70, 0.82, 0.90], 4: [0.80, 0.90, 0.95], 5: [0.82, 0.91, 0.96], 6: [0.72, 0.85, 0.92],
    7: [0.66, 0.80, 0.90], 8: [0.65, 0.80, 0.90], 9: [0.72, 0.85, 0.93], 10: [0.80, 0.90, 0.95], 11: [0.75, 0.86, 0.93], 12: [0.60, 0.74, 0.85] }; // P1 Weather_Baseline (Hs 1.5 / 2.0 / 2.5 m)
  function workable(d, hs) { var w = WEATHER[R.month(d)] || [1, 1, 1]; return hs <= 1.5 ? w[0] : hs <= 2.0 ? w[1] : w[2]; }

  function by(a, k) { var o = {}; (a || []).forEach(function (x) { o[x[k]] = x; }); return o; }
  function grp(a, k) { var o = {}; (a || []).forEach(function (x) { (o[x[k]] = o[x[k]] || []).push(x); }); return o; }
  function d10(v) { return v ? String(v).slice(0, 10) : ''; }

  /* ---------------------------------------------------------------- model */
  function build(T, meta, opt) {
    opt = opt || {};
    var dd = d10(meta.data_date), M = { dd: dd, meta: meta, P: R.params(opt.params), A: {}, warn: [] };
    (T.dim_activity || []).forEach(function (a) { M.A[a.activity_id] = a; });
    var days = {}; (T.dim_calendar_day || []).forEach(function (c) { if (c.is_workday === true || c.is_workday === 'TRUE' || c.is_workday === 1) (days[c.calendar_id] = days[c.calendar_id] || []).push(d10(c.date_key)); });
    M.calRow = by(T.dim_calendar, 'calendar_id'); M.cals = {};
    Object.keys(days).forEach(function (k) { M.cals[k] = R.Cal(k, days[k], M.calRow[k]); });
    M.cals._ = M.cals['CAL-YARD'] || M.cals[Object.keys(M.cals)[0]];
    var snap = {}; (T.fact_schedule_snapshot || []).forEach(function (s) { snap[s.activity_id] = { es: d10(s.early_start), ef: d10(s.early_finish), as: d10(s.actual_start), af: d10(s.actual_finish), tf: n(s.total_float_wd), bf: d10(s.bl_finish) }; });
    M.snap = snap;
    var acts = Object.keys(M.A).map(function (id) { var a = M.A[id]; return { id: id, type: a.activity_type, cal: a.calendar_id }; });
    var rels = (T.dim_activity_rel || []).map(function (r) { return [r.pred_activity_id, r.succ_activity_id, r.rel_type || 'FS']; });
    M.cpm = R.cpmPrepare(acts, rels, snap, M.cals, dd);
    M.run0 = R.cpmRun(M.cpm);
    M.cpmBad = opt.check ? R.cpmCheck(M.cpm) : null;
    M.norm = by(T.dim_norm, 'norm_id'); M.wp = by(T.dim_wp, 'wp_id'); M.area = by(T.dim_area, 'area_code'); M.mod = by(T.dim_module, 'module_no');
    M.ves = by(T.dim_vessel, 'vessel_id'); M.con = by(T.dim_contract, 'contract_id'); M.sub = by(T.dim_subcon, 'subcon_id'); M.ms = by(T.dim_milestone, 'milestone_id');
    M.sec = T.dim_section || []; M.ev = by(T.fact_event, 'event_id'); M.evL = T.fact_event || []; M.ra = T.fact_recovery_action || []; M.imp = T.fact_impact || [];
    M.rule = by(T.app_rule, 'rule_id'); M.lift = by(T.fact_lift, 'module_no'); M.risk = by(T.dim_risk, 'risk_id');
    // milestone activity map
    M.msAct = {}; Object.keys(M.A).forEach(function (id) { var a = M.A[id]; if (a.milestone_id && /MS$/.test(a.activity_type)) M.msAct[a.milestone_id] = id; });
    (T.dim_milestone || []).forEach(function (m) { if (m.activity_id && M.A[m.activity_id] && !M.msAct[m.milestone_id]) M.msAct[m.milestone_id] = m.activity_id; });
    // labour rates (Derived = BAC ÷ BAC_MH of labour / subcontract CAs, A-P8-05)
    var rate = {}; (T.dim_control_account || []).forEach(function (c) {
      if ((c.cost_type === 'L' || c.cost_type === 'S') && n(c.bac_mh) > 0) { var k = c.contract_id + '|' + c.phase_code + '|' + c.facility_code; var r = rate[k] || (rate[k] = { usd: 0, mh: 0 }); r.usd += n(c.bac_usd); r.mh += n(c.bac_mh); }
      if (c.wp_id && (c.cost_type === 'L' || c.cost_type === 'S') && n(c.bac_mh) > 0) rate['WP|' + c.wp_id] = { usd: n(c.bac_usd), mh: n(c.bac_mh) };
    });
    M.rate = function (k, ph, fac, wp) { var r = (wp && rate['WP|' + wp]) || rate[k + '|' + ph + '|' + fac] || rate[k + '|' + ph + '|F20']; return r ? r.usd / r.mh : null; };
    // productivity history per WP (≤ DD)
    M.prod = grp((T.fact_productivity || []).filter(function (p) { return d10(p.week_ending) <= dd; }).sort(function (a, b) { return d10(a.week_ending) < d10(b.week_ending) ? -1 : 1; }), 'wp_id');
    M.pv = grp(T.fact_pv_weekly || [], 'wp_id');
    var eS = 0, aS = 0; Object.keys(M.prod).forEach(function (wp) { var h = M.prod[wp], l = h[h.length - 1], w = M.wp[wp]; if (w && w.contract_id === 'K1' && w.phase_code === 'C' && l) { eS += n(l.earned_mh_cum); aS += n(l.actual_mh_cum); } });
    M.piK1 = aS ? eS / aS : 0.85;
    // latest predicted weight per module
    var wl = {}; (T.fact_weight_report || []).forEach(function (w) { var k = w.module_no, d = d10(w.report_date); if (!wl[k] || d > wl[k].d) wl[k] = { d: d, t: 0 }; });
    (T.fact_weight_report || []).forEach(function (w) { var k = w.module_no; if (wl[k] && d10(w.report_date) === wl[k].d) wl[k].t += n(w.predicted_weight_t); });
    M.weight = wl;
    // NDT repair rate (last 4 weeks) per module & DSS
    var nd = {}; (T.fact_ndt || []).forEach(function (x) { var d = d10(x.week_ending); if (d > R.addDays(dd, -28) && d <= dd && /PIPE/.test(x.weld_category)) { var k = x.area_code + '|' + (x.weld_category === 'PIPE_DSS' ? 'DSS' : 'ALL'); var o = nd[k] || (nd[k] = { t: 0, r: 0 }); o.t += n(x.welds_tested); o.r += n(x.welds_rejected); } });
    M.ndt = nd;
    M.stored = { plan: T.recovery_plan || null, action: T.recovery_action || null, tracking: T.recovery_tracking || null };
    M.normOver = opt.normOver || {};
    M.piBasis = opt.piBasis || 'pi4';
    M.fronts = {}; M.detected = detect(M);
    return M;
  }

  /* ---------------------------------------------------------------- triggers (P1 business rules) */
  function lastProd(M, wp) { var h = M.prod[wp] || []; return h.length ? h[h.length - 1] : null; }
  function detect(M) {
    var out = [];
    Object.keys(M.prod).forEach(function (wp) {
      var h = M.prod[wp], w = M.wp[wp]; if (!w || h.length < 4) return;
      var l4 = h.slice(-4), fired = l4.every(function (p) { return p.pi_4wk !== '' && p.pi_4wk != null && n(p.pi_4wk) < 0.85; }), last = h[h.length - 1];
      if (fired && n(last.remaining_qty) > 0) out.push({ wp: wp, rule: 'R-REC-03', pi4: n(last.pi_4wk), rem: n(last.remaining_qty) });
    });
    M.msSlip = KEY_MS.concat([['MS-K1-05', 'Compression packages delivered'], ['MS-K1-04', 'Hull float-out']]).map(function (m) {
      var aid = M.msAct[m[0]], s = aid && M.snap[aid], bl = (M.ms[m[0]] || {}).bl_date;
      var f = s ? (s.af || s.ef) : null, slip = f && bl ? R.daysBetween(d10(bl), f) : null;
      return { id: m[0], name: m[1], bl: d10(bl), fc: f, slip: slip, done: !!(s && s.af), fired: slip != null && slip > 14 && !(s && s.af) ? 'R-REC-02' : '' };
    });
    M.liftSlip = Object.keys(M.lift).map(function (k) { var l = M.lift[k]; var sl = l.plan_date && l.bl_date ? R.daysBetween(d10(l.bl_date), d10(l.plan_date)) : null; return { module: k, lift: l.lift_id, bl: d10(l.bl_date), plan: d10(l.plan_date), slip: sl, fired: !l.actual_date && sl > 10 ? 'R-REC-04' : '' }; });
    return out;
  }
  function eventsOf(M, w) {
    var out = [];
    Object.keys(EVENT_SCOPE).forEach(function (eid) {
      var s = EVENT_SCOPE[eid], e = M.ev[eid]; if (!e) return;
      if (s.phase && w.phase_code !== s.phase) return;
      if (s.fac && w.facility_code !== s.fac) return;
      if (s.disc && s.disc.indexOf(w.disc_code) < 0) return;
      if (s.modules && s.modules.indexOf(w.area_code) < 0) return;
      if (s.loc && (w.location_code || '').replace('LOC-', '') !== s.loc) return;
      out.push(e);
    });
    return out;
  }
  function route(evs) {
    if (!evs.length) return { code: 'ASSESS', label: 'Assess cause (EOT / claims)', bearer: 'CONTRACTOR' };
    var ne = evs.every(function (e) { return e.excusability === 'NE'; }), ex = evs.some(function (e) { return e.excusability === 'EC' || e.excusability === 'EN'; });
    return ne ? { code: '8.7', label: '8.7 recovery – Contractor\'s cost', bearer: 'CONTRACTOR' } : ex && !evs.some(function (e) { return e.excusability === 'NE'; }) ? { code: 'EOT', label: 'EOT route', bearer: 'EMPLOYER' } :
      { code: 'MIXED', label: 'Split: 8.7 for NE share, EOT for excusable share', bearer: 'CONTRACTOR' };
  }

  /* ---------------------------------------------------------------- fronts (WP based) */
  function frontOf(M, wpId, role) {
    var key = wpId + '|' + JSON.stringify(M.normOver[(M.wp[wpId] || {}).norm_id] || '') + '|' + M.piBasis;
    if (M.fronts[key]) return M.fronts[key];
    var w = M.wp[wpId]; if (!w) return null;
    var P = M.P, last = lastProd(M, wpId), h = M.prod[wpId] || [], l4 = h.slice(-4);
    var nr = M.norm[w.norm_id] || {}, over = M.normOver[w.norm_id], nm = R.norm(Object.assign({}, nr, over || {})), nmBase = R.norm(nr);
    var cal = M.cals[w.calendar_id] || M.cals._, crow = M.calRow[w.calendar_id] || {}, shifts = n(crow.shifts_per_day) || 1, dpw = n(crow.days_per_week) || 6;
    var mh4 = R.sum(l4, function (p) { return p.actual_mh_wk; }) / 4, e4 = R.sum(l4, function (p) { return p.earned_mh_wk; });
    var piM = M.piBasis === 'cum' ? n(last && last.pi_cum) : M.piBasis === 'norm' ? 1 : n(last && last.pi_4wk);
    var pi = piM > 0 ? piM : n(last && last.pi_cum) || 1;
    var acts = Object.keys(M.A).filter(function (id) { var a = M.A[id]; return a.wp_id === wpId && a.activity_type === 'TASK' && M.cpm.stId[id] !== 'D' && !/carry-over/i.test(a.activity_name); })
      .sort(function (a, b) { return M.run0.ef(a) < M.run0.ef(b) ? -1 : 1; });
    var started = !!(last && (n(last.actual_mh_cum) > 0)), assumed = false, Rq = n(last && last.remaining_qty);
    if (!started) {                                           // not started: planned crews from the schedule, contractor-average PI (A-P8-06)
      var first = acts[0], lastA = acts[acts.length - 1], wdT = first ? cal.count(R.addDays(M.run0.es(first), -1), M.run0.ef(lastA)) : 0;
      var bmh = R.sum(acts, function (id) { return M.A[id].budget_mh; }); Rq = R.sum(acts, function (id) { return M.A[id].budget_qty; }) || n(w.basis_qty);
      mh4 = wdT ? bmh / wdT * dpw : 0; pi = M.piK1 || 0.85; assumed = true;
    }
    var N0 = mh4 / (nm.cs * nm.hpd * dpw);
    var hull = Object.keys(M.A).filter(function (id) { var a = M.A[id]; return a.wp_id === wpId && /carry-over on hul/i.test(a.activity_name) && M.cpm.stId[id] !== 'D'; });
    var hullRate = hull.length ? R.sum(hull, function (id) { return M.A[id].budget_qty; }) / R.sum(hull, function (id) { return M.cpm.rdId[id] || 1; }) : null;
    var lastAct = acts[acts.length - 1], area = M.area[w.area_code] || {}, crewWlp = /PIP/.test(w.disc_code) ? 2 : 0;
    // gate: open procurement / engineering predecessors of the front activities (schedule logic) + lead
    var gate = null;
    acts.forEach(function (id) {
      M.cpm.preds[id].forEach(function (p) {
        var pa = M.A[p[0]]; if (!pa || (pa.phase_code !== 'P' && pa.phase_code !== 'E') || M.cpm.stId[p[0]] === 'D') return;
        var b = M.cals[w.calendar_id] ? M.cals[w.calendar_id].add(M.cals[w.calendar_id].next(M.run0.ef(p[0])), P.gateLead - 1) : null;
        if (b && (!gate || b > gate.bound)) gate = { bound: b, act: p[0], txt: (pa.po_no || pa.activity_id) + ' ' + (pa.phase_code === 'P' ? 'material' : 'IFC') + ' ' + M.run0.ef(p[0]) + ' + ' + P.gateLead + ' wd' };
      });
    });
    var evs = eventsOf(M, w), rt = route(evs), firedRules = [];
    if (l4.length === 4 && l4.every(function (p) { return n(p.pi_4wk) < 0.85 && p.pi_4wk !== ''; })) firedRules.push('R-REC-03');
    var f = {
      id: wpId, role: role || 'E', wp: w, title: w.wp_name, k: w.contract_id, module: w.area_code, disc: w.disc_code, loc: (w.location_code || '').replace('LOC-', ''), subcon: w.subcon_id,
      calId: w.calendar_id, cal: cal, shifts: shifts, dpw: dpw, hpd: nm.hpd, cs: nm.cs, u: nm.u, co: nm.co, nm: nm, nmBase: nmBase, normId: w.norm_id, normStatus: (over ? 'EDITED' : nr.status || 'INDICATIVE'),
      R: Rq, started: started, piAssumed: assumed, uom: nr.uom || w.basis_uom, basis: n(w.basis_qty), pi: pi, pi4: n(last && last.pi_4wk), piCum: n(last && last.pi_cum), mhWk4: mh4,
      qty4: nmBase.u ? e4 / nmBase.u : 0, N0: N0, area: n(area.work_area_m2) || null, wlp: crewWlp, rate: M.rate(w.contract_id, w.phase_code, w.facility_code, wpId), rateOff: M.rate(w.contract_id, 'H', w.facility_code),
      acts: acts, lastAct: lastAct, ef0: lastAct ? M.run0.ef(lastAct) : null, bf: lastAct ? (M.snap[lastAct] || {}).bf : null, hull: hull, hullRate: hullRate, gate: gate,
      events: evs, route: rt, rules: firedRules, dd: M.dd, history: h, welderPool: P.welderPool, subPool: P.subPool
    };
    f.gapBase = R.gap(Object.assign({}, f, { target: f.bf && f.bf > M.dd ? f.bf : null }), P);
    M.fronts[key] = f;
    return f;
  }

  /* ---------------------------------------------------------------- case evaluation: levers → CPM overrides → milestones, cost, flags */
  function caseDef(id) { for (var i = 0; i < CASES.length; i++) if (CASES[i].id === id) return CASES[i]; return null; }
  function liftIds(M) { return Object.keys(M.A).filter(function (id) { return /^F20-STR-(M\d\d|PR)-1100$/.test(id); }); }
  function liftChain(M) { var ids = liftIds(M), set = {}; ids.forEach(function (i) { set[i] = 1; }); var links = []; ids.forEach(function (s) { M.cpm.preds[s].forEach(function (p) { if (set[p[0]]) links.push([p[0], s]); }); }); return links; }
  function comChains(M) {                                // yard commissioning sequence links (phase H, yard calendar)
    var isC = function (id) { var a = M.A[id]; return a && a.phase_code === 'H' && a.calendar_id === 'CAL-YARD' && a.activity_type === 'TASK' && M.cpm.stId[id] !== 'D'; };
    var links = []; Object.keys(M.A).forEach(function (s) { if (!isC(s)) return; M.cpm.preds[s].forEach(function (p) { if (isC(p[0]) && p[1] === 'FS') links.push([p[0], s]); }); });
    return links;
  }
  // E06: duplex weld repair rate → PI gain = (1 + rr0·k·s) ÷ (1 + rr1·k·s); cost = welder re-qualification (WQT) + NDT technicians (A-P8-10)
  function repairLever(M, f, rr1) {
    var A = ASSUME, nd = M.ndt[f.module + '|DSS'] || M.ndt[f.module + '|ALL'], rr0 = nd && nd.t ? nd.r / nd.t : null;
    if (rr0 == null) { var t = 0, r = 0; Object.keys(M.ndt).forEach(function (k) { if (/\|DSS$/.test(k)) { t += M.ndt[k].t; r += M.ndt[k].r; } }); rr0 = t ? r / t : 0.03; }
    var ks = A.repairK * A.dssShare, gain = rr0 > rr1 ? (1 + rr0 * ks) / (1 + rr1 * ks) : 1, welders = Math.round(f.N0 * f.wlp);
    return { piGain: gain, qualityCost: welders * 1200 + 2 * 26 * 6 * 10 * (f.rate || 40), rr0: rr0, rr1: rr1 };
  }
  function gatePos(M, C) { var out = []; C.fronts.forEach(function (fr) { var f = frontOf(M, fr[0]); var p = f && f.gate && M.A[f.gate.act] && M.A[f.gate.act].po_no; if (p && out.indexOf(p) < 0) out.push(p); }); return out; }
  function targetsOf(M, C) { return C.targets || (M.msAct[C.target] ? [M.msAct[C.target]] : []); }
  function poActs(M, po) { return Object.keys(M.A).filter(function (id) { return M.A[id].po_no === po && M.cpm.stId[id] !== 'D' && M.A[id].activity_type === 'TASK'; }); }
  function offReceiver(M) {                              // first offshore task on the RFSU driving path (receives carried-over scope)
    var rfsu = M.msAct['MS-K1-17'], ch = rfsu ? R.driving(M.cpm, M.run0, rfsu, 200) : [];
    for (var i = 0; i < ch.length; i++) { var a = M.A[ch[i]]; if (a.calendar_id === 'CAL-OFF' && a.activity_type === 'TASK' && a.phase_code === 'H') return ch[i]; }
    return null;
  }

  // state: {levers: {wpId: {...}}, cl: {RESEQUENCE: true, ...}}
  function evalCase(M, caseId, state) {
    var C = caseDef(caseId), P = M.P, rd = {}, del = [], add = [], flags = [], cost = { fronts: 0, caseLv: 0 }, lines = [], sims = {};
    state = state || { levers: {}, cl: {} };
    C.fronts.forEach(function (fr) {
      var f = frontOf(M, fr[0], fr[1]); if (!f) return;
      var L = state.levers[f.id];
      if (!L || !Object.keys(L).some(function (k) { return L[k]; })) return;
      if (L.repair) L = Object.assign({}, L, repairLever(M, f, L.repair));
      var ev = R.evaluate(f, L, P); sims[f.id] = ev;
      ev.flags.forEach(function (x) { flags.push(Object.assign({ front: f.id }, x)); });
      f.acts.forEach(function (id) { rd[id] = Math.max(1, Math.round(M.cpm.rdId[id] * ev.scale)); });
      if (ev.sim.hullDays && f.hull.length) { var hid = f.hull[0]; rd[hid] = (rd[hid] || M.cpm.rdId[hid]) + ev.sim.hullDays; }
      if (ev.sim.offDays) { var oid = offReceiver(M); if (oid) rd[oid] = (rd[oid] || M.cpm.rdId[oid]) + ev.sim.offDays; }
      cost.fronts += ev.cost;
      lines.push({ front: f.id, cost: ev.cost, days: ev.days, sim: ev.sim });
    });
    var cl = state.cl || {}, A = ASSUME, caseLines = [];
    if (cl.RESEQUENCE) {
      var links = liftChain(M);
      links.forEach(function (l) { del.push(l); });
      // lift order by readiness (barge transport finish of each module in the current pass)
      var pre = R.cpmRun(M.cpm, { rd: rd }), ids = liftIds(M).filter(function (i) { return M.cpm.stId[i] !== 'D'; });
      var ready = ids.map(function (i) { var tr = i.replace('-1100', '-6010'); return { id: i, r: pre.ef(tr) || pre.es(i) }; }).sort(function (a, b) { return a.r < b.r ? -1 : a.r > b.r ? 1 : 0; });
      for (var i = 1; i < ready.length; i++) add.push([ready[i - 1].id, ready[i].id, 'FS']);
      var moved = ready.filter(function (x, i) { return links.every(function (l) { return !(l[1] === x.id && i > 0 && l[0] === ready[i - 1].id); }); }).length;
      var c1 = moved * A.reseqCost;
      // weather window check of the new lift dates
      var hs1 = n((M.ves.VS01 || {}).hs_limit_m) || 2, post = R.cpmRun(M.cpm, { rd: rd, del: del, add: add });
      var wx = ready.filter(function (x) { var w1 = workable(post.ef(x.id), hs1); return post.ef(x.id) !== pre.ef(x.id) && w1 < A.workMin && w1 < workable(pre.ef(x.id), hs1); });   // moved into a worse window
      var fl = wx.map(function (x) { return { code: 'WEATHER', txt: 'Weather window: ' + x.id.slice(8, 11) + ' lift ' + post.ef(x.id) + ' (workability ' + Math.round(workable(post.ef(x.id), 2) * 100) + '% < ' + A.workMin * 100 + '%)' }; });
      caseLines.push({ lever: 'RESEQUENCE', cost: c1, flags: fl, txt: 'Lift-in in order of module readiness (' + moved + ' positions changed)' });
    }
    if (cl.VESSEL_SPREAD) {
      var h2 = A.hlv2, pre2 = R.cpmRun(M.cpm, { rd: rd, del: del, add: add }), lifts = liftIds(M).filter(function (i) { return M.cpm.stId[i] !== 'D'; })
        .map(function (i) { var m = M.A[i].module_no || ('F20-' + i.slice(8, 11)), lw = n((M.lift[m] || {}).lift_weight_t) || (M.weight[m] || {}).t || 0; return { id: i, m: m, w: lw, r: pre2.es(i) }; })
        .sort(function (a, b) { return a.r < b.r ? -1 : 1; });
      var heavy = lifts.filter(function (x) { return x.w > h2.crane * h2.util; }), light = lifts.filter(function (x) { return x.w <= h2.crane * h2.util; });
      // remove the whole chain and rebuild two streams: heavy on VS01, light on HLV-2
      liftChain(M).forEach(function (l) { if (!del.some(function (d) { return d[0] === l[0] && d[1] === l[1]; })) del.push(l); });
      add = add.filter(function (a) { return !(/^F20-STR-/.test(a[0]) && /-1100$/.test(a[0]) && /-1100$/.test(a[1])); });
      for (var j = 1; j < heavy.length; j++) add.push([heavy[j - 1].id, heavy[j].id, 'FS']);
      for (var k2 = 1; k2 < light.length; k2++) add.push([light[k2 - 1].id, light[k2].id, 'FS']);
      var post2 = R.cpmRun(M.cpm, { rd: rd, del: del, add: add });
      var span = light.length ? Math.max(1, R.daysBetween(post2.es(light[0].id), post2.ef(light[light.length - 1].id)) + 1) : 0;
      var fl2 = heavy.map(function (x) { return { code: 'WEIGHT', soft: true, txt: x.m.slice(4) + ' ' + Math.round(x.w) + ' t > ' + Math.round(h2.crane * h2.util) + ' t (HLV-2 crane × ' + h2.util + ') – stays on VS01' }; });
      light.forEach(function (x) { var wv = workable(post2.ef(x.id), h2.hs); if (wv < A.workMin) fl2.push({ code: 'WEATHER', txt: 'Weather window HLV-2: ' + x.m.slice(4) + ' ' + post2.ef(x.id) + ' (Hs ' + h2.hs + ' m workability ' + Math.round(wv * 100) + '%)' }); });
      caseLines.push({ lever: 'VESSEL_SPREAD', cost: h2.mob + span * h2.day, flags: fl2, txt: h2.name + ' for ' + light.length + ' light modules (' + span + ' d campaign); ' + heavy.length + ' heavy modules stay on VS01' });
    }
    if (cl.PARALLEL_WORK) {
      var cl3 = comChains(M), excl = [], keep = [];
      // weight check: temporary pre-commissioning equipment on modules before load-out (A-P8-09)
      ['F20-M03', 'F20-M04', 'F20-M08'].forEach(function (m) { var wt = (M.weight[m] || {}).t, nte = n((M.mod[m] || {}).nte_weight_t); if (wt && nte && wt + A.precom.tempT > nte) excl.push(m); });
      var nxt = {}; cl3.forEach(function (l) { (nxt[l[0]] = nxt[l[0]] || []).push(l[1]); });
      cl3.forEach(function (l) {
        var a0 = M.A[l[0]], a1 = M.A[l[1]];
        if (excl.indexOf(a0.area_code) >= 0 || excl.indexOf(a1.area_code) >= 0) { keep.push(l); return; }
        var n2 = nxt[l[1]] && nxt[l[1]][0];
        del.push(l);
        if (n2) add.push([l[0], n2, 'FS']);                     // two interleaved streams (c_i → c_i+2)
      });
      var post3 = R.cpmRun(M.cpm, { rd: rd, del: del, add: add }), ids3 = Object.keys(nxt), s0 = null, s1 = null;
      ids3.forEach(function (id) { if (!s0 || post3.es(id) < s0) s0 = post3.es(id); if (!s1 || post3.ef(id) > s1) s1 = post3.ef(id); });
      var spanP = s0 && s1 ? R.daysBetween(s0, s1) : 0;
      caseLines.push({ lever: 'PARALLEL_WORK', cost: spanP * A.precom.day + A.precom.mob * P.mobCost, flags: excl.map(function (m) { return { code: 'WEIGHT', soft: true, txt: m.slice(4) + ' excluded: ' + Math.round(M.weight[m].t) + ' t + ' + A.precom.tempT + ' t temporary equipment > NTE ' + n(M.mod[m].nte_weight_t) + ' t' }; }),
        txt: 'Two yard commissioning streams with temporary power (' + spanP + ' d rental)' + (excl.length ? '; ' + excl.join(', ') + ' kept sequential (weight)' : '') });
    }
    Object.keys(cl).filter(function (k) { return cl[k] && /^EXPEDITE_SUPPLY:/.test(k); }).forEach(function (k) {
      var po = k.split(':')[1], ids = po === 'GATES' ? gatePos(M, C).reduce(function (a, p) { return a.concat(poActs(M, p)); }, []) : poActs(M, po), gain = A.expediteDays * (po === 'GATES' ? Math.max(1, gatePos(M, C).length) : 1), used = 0;
      if (po === 'GATES') po = gatePos(M, C).join(', ');
      ids.sort(function (a, b) { return (M.cpm.rdId[b] || 0) - (M.cpm.rdId[a] || 0); }).forEach(function (id) {
        if (used >= gain) return; var r0 = rd[id] || M.cpm.rdId[id], cut = Math.min(gain - used, Math.floor(r0 * (1 - A.expediteMinShare)));
        if (cut > 0) { rd[id] = r0 - cut; used += cut; }
      });
      caseLines.push({ lever: k, cost: used ? A.expediteCost : 0, flags: used ? [] : [{ code: 'NA', soft: true, txt: po + ' has no remaining duration to compress' }], txt: 'Expedite ' + po + ' (partial shipment / air-freight): −' + used + ' wd' });
    });
    if (cl['CARRY_OVER_OFFSHORE:COM']) {
      var x = A.comCarry, links4 = comChains(M), ids4 = {}; links4.forEach(function (l) { if (!/M08/.test(l[0])) ids4[l[0]] = 1; if (!/M08/.test(l[1])) ids4[l[1]] = 1; });
      var mhY = 0; Object.keys(ids4).forEach(function (id) { var r0 = rd[id] || M.cpm.rdId[id]; rd[id] = Math.max(1, r0 - Math.round(r0 * x)); mhY += n(M.A[id].budget_mh) * x * (M.cpm.stId[id] === 'P' ? 0.5 : 1); });
      var cf7 = P.cf['CF-07'], mhO = mhY / cf7, crewsOff = Math.max(1, Math.floor((P.pobFpso + P.pobAsv - P.pobBase) / 6)), offDay = crewsOff * 6 * P.offHours, dOff = Math.ceil(mhO / offDay);
      var oid2 = offReceiver(M); if (oid2) rd[oid2] = (rd[oid2] || M.cpm.rdId[oid2]) + dOff;
      var rY = M.rate('K1', 'H', 'F20') || 82, pob = P.pobBase + crewsOff * 6, fl4 = pob > P.pobFpso + P.pobAsv ? [{ code: 'POB', txt: 'Offshore POB ' + pob + ' > ' + (P.pobFpso + P.pobAsv) }] : [];
      caseLines.push({ lever: 'CARRY_OVER_OFFSHORE:COM', cost: mhO * rY - mhY * rY + dOff * P.asvDay, flags: fl4, mhYard: mhY, mhOff: mhO, offDays: dOff, pob: pob, receiver: oid2,
        txt: Math.round(x * 100) + '% of yard commissioning scope offshore: ' + Math.round(mhY) + ' MH yard → ' + Math.round(mhO) + ' MH offshore (factor ' + cf7 + '), +' + dOff + ' d offshore, POB ' + pob });
    }
    caseLines.forEach(function (l) { cost.caseLv += l.cost; l.flags.forEach(function (x) { flags.push(Object.assign({ lever: l.lever }, x)); }); });
    var run = R.cpmRun(M.cpm, { rd: rd, del: del, add: add });
    var tg = targetsOf(M, C), tgt = tg[0], base = M.run0;
    var res = {
      caseId: caseId, run: run, rd: rd, del: del, add: add, lines: lines, caseLines: caseLines, sims: sims, flags: flags,
      feasible: !flags.some(function (x) { return !x.soft; }), cost: cost.fronts + cost.caseLv, costFronts: cost.fronts, costCase: cost.caseLv,
      ms: tg.length ? R.sum(tg, function (id) { return R.daysBetween(run.ef(id), base.ef(id)); }) / tg.length : 0, target: C.target, targetAct: tgt, targets: tg,
      targetRows: tg.map(function (id) { var bl = (M.snap[id] || {}).bf; return { id: id, name: M.A[id].activity_name, bl: bl, before: base.ef(id), after: run.ef(id), days: R.daysBetween(run.ef(id), base.ef(id)), slipAfter: bl ? R.daysBetween(bl, run.ef(id)) : null }; }),
      fronts: 0, frontDays: {}
    };
    C.fronts.forEach(function (fr) { var f = frontOf(M, fr[0]); if (f && f.lastAct) { var dv = R.daysBetween(run.ef(f.lastAct), base.ef(f.lastAct)); res.frontDays[f.id] = dv; if (!state.path || state.path[f.id]) res.fronts += Math.max(0, dv); } });
    var tgtIdx = -1; KEY_MS.forEach(function (m, i) { if (m[0] === C.target) tgtIdx = i; });
    res.milestones = KEY_MS.map(function (m) { var id = M.msAct[m[0]], bl = d10((M.ms[m[0]] || {}).bl_date); return { id: m[0], name: m[1], bl: bl, before: id ? base.ef(id) : null, after: id ? run.ef(id) : null, days: id ? R.daysBetween(run.ef(id), base.ef(id)) : null, slipAfter: id && bl ? R.daysBetween(bl, run.ef(id)) : null }; });
    res.milestones.forEach(function (m, i) {
      if (m.days != null && m.days < 0 && i >= Math.max(0, tgtIdx)) { res.flags.push({ code: 'HARM', txt: m.name + ' later by ' + (-m.days) + ' d (carry-over / logic change)' }); res.feasible = false; }
    });
    var liftT = ['F20-STR-M03-1100', 'F20-STR-M04-1100', 'F20-STR-M08-1100'];
    res.liftDays = R.sum(liftT, function (id) { return R.daysBetween(run.ef(id), base.ef(id)); }) / liftT.length;
    // delay damages exposure (8.8) on Sections with a rate
    var dd = 0, ddRows = [];
    M.sec.filter(function (s) { return s.contract_id === C.k && n(s.dd_rate_usd_day) > 0; }).forEach(function (s) {
      var aid = M.msAct[s.completion_ms_id]; if (!aid) return;
      var b0 = R.daysBetween(d10(s.tfc_date), base.ef(aid)), b1 = R.daysBetween(d10(s.tfc_date), run.ef(aid)), cap = n(s.dd_cap_usd) || null;
      var e0 = R.ddExposure(b0, n(s.dd_rate_usd_day), cap), e1 = R.ddExposure(b1, n(s.dd_rate_usd_day), cap);
      dd += e0 - e1; ddRows.push({ section: s.section_id, ms: s.completion_ms_id, tfc: d10(s.tfc_date), late0: b0, late1: b1, rate: n(s.dd_rate_usd_day), cap: cap, exp0: e0, exp1: e1, avoided: e0 - e1 });
    });
    res.ddAvoided = dd; res.ddRows = ddRows;
    var rt = routeOfCase(M, C); res.route = rt; res.bearer = rt.bearer; res.eacImpact = rt.bearer === 'EMPLOYER' ? res.cost : 0;
    res.costPerDay = res.ms > 0 ? res.cost / res.ms : null;
    var latest = tg.slice().sort(function (a, b) { return run.ef(a) < run.ef(b) ? 1 : -1; })[0];
    res.limit = latest ? R.driving(M.cpm, run, latest, 12) : [];
    return res;
  }
  function routeOfCase(M, C) { return route(C.events.map(function (e) { return M.ev[e]; }).filter(Boolean)); }

  /* ---------------------------------------------------------------- options table: each lever alone (vs no recovery) */
  function frontLeverSet(f, P) {
    var out = [], cap = f.area ? Math.floor(Math.floor(f.area / P.m2PerWorker) / f.cs) : 6, now = f.N0 / f.shifts, room = Math.max(0, cap - Math.ceil(now));
    out.push({ type: 'ADD_CREWS', key: 'addCrews', v: Math.max(1, Math.min(room || 2, 4)), unit: 'crews / shift', label: '+' + Math.max(1, Math.min(room || 2, 4)) + ' crews per shift' });
    out.push({ type: 'EXTEND_HOURS', key: 'hours', v: 12, unit: 'h / shift', label: '12 h shifts (from ' + f.hpd + ' h)' });
    out.push({ type: 'EXTEND_HOURS', key: 'days', v: 7, unit: 'days / week', label: '7-day week' });
    out.push({ type: 'SECOND_SHIFT', key: 'shifts', v: 2, unit: 'shifts', label: f.shifts > 1 ? 'Second shift (already ' + f.shifts + ' shifts)' : 'Second shift (night)' });
    out.push({ type: 'ADD_SUBCON', key: 'subCrews', v: 2, unit: 'crews / shift', label: '+2 subcontractor crews per shift' });
    if (f.hull.length) out.push({ type: 'OFFLOAD_SCOPE', key: 'carryHull', v: 0.10, unit: 'share', label: '10% to hull carry-over (KBY)' });
    out.push({ type: 'CARRY_OVER_OFFSHORE', key: 'carryOff', v: 0.05, unit: 'share', label: '5% carried over offshore' });
    if (/PIP/.test(f.disc) && ['F20-M03', 'F20-M04', 'F20-M07', 'F20-M08'].indexOf(f.module) >= 0) out.push({ type: 'ADD_CREWS', key: 'repair', v: ASSUME.repairTarget, unit: 'repair rate', label: 'Welder re-qualification + NDT (DSS repair rate → ' + ASSUME.repairTarget * 100 + '%)' });
    return out;
  }
  function options(M, caseId) {
    var C = caseDef(caseId), P = M.P, rows = [], base = evalCase(M, caseId, { levers: {}, cl: {} });
    C.fronts.forEach(function (fr) {
      var f = frontOf(M, fr[0], fr[1]); if (!f || !f.R) return;
      frontLeverSet(f, P).forEach(function (o) {
        var st = { levers: {}, cl: {} }; st.levers[f.id] = {}; st.levers[f.id][o.key] = o.v;
        var r = evalCase(M, caseId, st), sim = r.sims[f.id];
        rows.push({ id: f.id + ':' + o.key, front: f.id, module: f.module, type: o.type, key: o.key, value: o.v, unit: o.unit, label: o.label,
          daysFront: r.frontDays[f.id] || 0, daysRate: sim ? sim.days : 0, daysMs: r.ms, lift: r.liftDays, mc: (r.milestones[2] || {}).days, rfsu: (r.milestones[5] || {}).days, residual: base.milestones.length ? residual(M, C, r) : null, cost: r.cost, bearer: r.bearer, eac: r.eacImpact, dd: r.ddAvoided,
          feasible: r.feasible && !(sim && sim.flags.some(function (x) { return x.code === 'NA'; })), flags: r.flags, risk: riskOf(o.type) });
      });
    });
    C.caseLevers.forEach(function (lv) {
      var st = { levers: {}, cl: {} }; st.cl[lv] = true;
      var r = evalCase(M, caseId, st), line = r.caseLines[0] || {};
      rows.push({ id: lv, front: 'Case', module: '', type: lv.split(':')[0], key: lv, value: 1, unit: '', label: line.txt || lv, daysFront: null, daysMs: r.ms, lift: r.liftDays, mc: (r.milestones[2] || {}).days, rfsu: (r.milestones[5] || {}).days, residual: residual(M, C, r),
        cost: r.cost, bearer: r.bearer, eac: r.eacImpact, dd: r.ddAvoided, feasible: r.feasible, flags: r.flags, risk: riskOf(lv.split(':')[0]) });
    });
    return { rows: rows, base: base };
  }
  function residual(M, C, r) { return r.targetRows.length ? R.sum(r.targetRows, function (x) { return x.slipAfter; }) / r.targetRows.length : null; }
  function riskOf(type) {
    return ({ ADD_CREWS: 'Congestion, learning curve, supervision ratio', EXTEND_HOURS: 'Fatigue, HSE exposure', SECOND_SHIFT: 'Night productivity, lighting, QA cover',
      ADD_SUBCON: 'Mobilisation lead, interface, learning', OFFLOAD_SCOPE: 'Re-access after lift-in, integration congestion', CARRY_OVER_OFFSHORE: 'Offshore productivity, POB, weather, RFSU slip',
      RESEQUENCE: 'Ballast / stability and HLV rigging changes', VESSEL_SPREAD: 'Second HLV availability, quay space, weather (Hs 1.5 m)', PARALLEL_WORK: 'Temporary power, SIMOPS, PTW load',
      EXPEDITE_SUPPLY: 'Vendor capacity, air-freight limits' })[type] || '';
  }

  /* ---------------------------------------------------------------- recommended combination (greedy, best value per USD, feasible only) */
  function optimise(M, caseId, opt) {
    opt = opt || {};
    var C = caseDef(caseId), P = M.P, fronts = C.fronts.map(function (fr) { return frontOf(M, fr[0], fr[1]); }).filter(function (f) { return f && f.R > 0; });
    var cands = [];
    fronts.forEach(function (f) {
      var capC = f.area ? Math.floor(Math.floor(f.area / P.m2PerWorker) / f.cs) : 6;
      var mk = function (key, step, max, label) { cands.push({ id: f.id + ':' + key, front: f.id, label: label, apply: function (s) {
        var L = Object.assign({}, s.levers[f.id] || {}), v = (L[key] || (key === 'hours' ? f.hpd : key === 'days' ? f.dpw : key === 'shifts' ? f.shifts : 0)) + step;
        if (v > max + 1e-9) return null; L[key] = Math.round(v * 100) / 100; var s2 = { levers: Object.assign({}, s.levers), cl: s.cl }; s2.levers[f.id] = L; return s2; } }); };
      mk('addCrews', 1, Math.max(0, capC - Math.ceil(f.N0 / f.shifts)), f.id + ' +1 crew/shift');
      mk('hours', 1, 12, f.id + ' +1 h/shift');
      mk('days', 1, 7, f.id + ' 7-day week');
      if (f.shifts < 2) mk('shifts', 1, 2, f.id + ' second shift');
      mk('subCrews', 1, 3, f.id + ' +1 subcon crew/shift');
      if (f.hull.length) mk('carryHull', 0.05, 0.20, f.id + ' +5% hull carry-over');
      if (/PIP/.test(f.disc) && ['F20-M03', 'F20-M04', 'F20-M07', 'F20-M08'].indexOf(f.module) >= 0) cands.push({ id: f.id + ':repair', front: f.id, label: f.id + ' DSS repair rate → 2%', apply: function (s) { var L = Object.assign({}, s.levers[f.id] || {}); if (L.repair) return null; L.repair = ASSUME.repairTarget; var s2 = { levers: Object.assign({}, s.levers), cl: s.cl }; s2.levers[f.id] = L; return s2; } });
      mk('carryOff', 0.05, 0.15, f.id + ' +5% offshore carry-over');
    });
    C.caseLevers.forEach(function (lv) { cands.push({ id: lv, label: lv, apply: function (s) { if (s.cl[lv]) return null; var c = Object.assign({}, s.cl); c[lv] = true; return { levers: s.levers, cl: c }; } }); });
    var memo = {}, tgs = targetsOf(M, C);
    var score = function (s, ctx) {
      var s2 = { levers: s.levers, cl: s.cl, path: ctx || null }, key = JSON.stringify(s2);
      if (!memo[key]) { var r = evalCase(M, caseId, s2); memo[key] = { ms: r.ms, fronts: r.fronts, cost: r.cost, feasible: r.feasible, r: r }; }
      return memo[key];
    };
    var ctxOf = function (s) {                              // fronts on the current driving path of the target milestone
      var r = evalCase(M, caseId, { levers: s.levers, cl: s.cl }), set = {}, path = {};
      tgs.forEach(function (t) { R.driving(M.cpm, r.run, t, 400).forEach(function (id) { set[id] = 1; }); });
      fronts.forEach(function (f) { if (f.acts.some(function (a) { return set[a]; })) path[f.id] = 1; });
      return path;
    };
    var need = tgs.length ? R.sum(tgs, function (id) { var bl = (M.snap[id] || {}).bf; return bl ? R.daysBetween(bl, M.run0.ef(id)) : 0; }) / tgs.length : null;
    var g = R.greedy({ levers: {}, cl: {} }, cands, score, { target: opt.target != null ? opt.target : need, maxSteps: opt.maxSteps || 30, weight: 10, maxCostPerDay: opt.maxCostPerDay, ctx: ctxOf, filter: function (c, ctx) { return !c.front || !ctx || ctx[c.front]; } });
    return { state: { levers: g.state.levers, cl: g.state.cl }, steps: g.steps, result: evalCase(M, caseId, { levers: g.state.levers, cl: g.state.cl }), need: need };
  }

  /* ---------------------------------------------------------------- recovery curve & weekly targets for a front */
  function curve(M, f, L) {
    var P = M.P, s0 = R.simulate(f, {}, P), s1 = R.simulate(f, L || {}, P), u0 = f.nmBase.u || f.u;
    var hist = (f.history || []).slice(-12).map(function (p) { return { week: d10(p.week_ending), qty: n(p.earned_mh_wk) / u0, mh: n(p.actual_mh_wk) }; });
    var done = f.basis - f.R, cumA = done, weeks = [], t0 = 0, t1 = 0;
    var n0 = s0.hc.length, n1 = s1.hc.length, nn = Math.max(n0, n1);
    for (var i = 0; i < nn; i++) {
      var a = s0.hc[i], b = s1.hc[i]; t0 += a ? a.qty : 0; t1 += b ? b.qty : 0;
      weeks.push({ week: (b || a).week, base: done + t0, target: done + t1, tQty: b ? b.qty : 0, tMh: b ? b.mh : 0, tHc: b ? b.workers : 0, bQty: a ? a.qty : 0 });
    }
    return { hist: hist, done: done, weeks: weeks, finish0: s0.finish, finish1: s1.finish, s0: s0, s1: s1 };
  }

  /* ---------------------------------------------------------------- tracking of a stored plan (recovery_tracking) against actual progress */
  function tracking(M, planId) {
    var rows = (M.stored.tracking || []).filter(function (t) { return t.plan_id === planId; }), out = {};
    var byF = grp(rows, 'front_id');
    Object.keys(byF).forEach(function (fid) {
      var f = frontOf(M, (byF[fid][0] || {}).wp_id || fid); var u0 = f ? (f.nmBase.u || f.u) : 1;
      var hist = {}; ((f && f.history) || []).forEach(function (p) { hist[d10(p.week_ending)] = n(p.earned_mh_wk) / u0; });
      var list = byF[fid].sort(function (a, b) { return d10(a.track_week) < d10(b.track_week) ? -1 : 1; }).map(function (t) {
        var w = d10(t.track_week), act = t.achieved_qty_wk !== '' && t.achieved_qty_wk != null ? n(t.achieved_qty_wk) : (w <= M.dd && hist[w] != null ? hist[w] : null);
        return { week: w, target: n(t.target_qty_wk), actual: act, uom: t.uom, tMh: n(t.target_mh_wk), tHc: n(t.target_hc) };
      });
      out[fid] = R.track(list, M.P.weekly);
    });
    return out;
  }

  /* ---------------------------------------------------------------- letter context for the Correspondence module (P9) */
  function letterCtx(M, plan, trk, kind) {
    var failed = [], prog = null;
    Object.keys(trk || {}).forEach(function (fid) { (trk[fid] || []).forEach(function (r) { if (r.trigger) failed.push({ front: fid, week: r.week, wkPct: r.wkPct, cumPct: r.cumPct }); }); });
    if (plan) prog = R.programmeDue(d10(plan.instruction_date), d10(plan.programme_received_date), M.dd, M.P.weekly.progDays);
    var lt = kind || (failed.length || (prog && prog.overdue) ? 'LT-NTC' : 'LT-ROP');
    return {
      letter_type: lt, sub_clause: lt === 'LT-NTC' ? '15.1' : lt === 'LT-PRG' ? '8.3' : '8.7', contract_id: plan ? plan.contract_id : 'K1', plan_id: plan ? plan.plan_id : null,
      rule_ids: (failed.length ? ['R-REC-06'] : []).concat(prog && prog.overdue ? ['R-REC-07'] : []), data_date: M.dd,
      facts: { failed_weeks: failed, programme: prog, events: plan ? String(plan.event_ids || '').split(',').filter(Boolean) : [] },
      requested: lt === 'LT-NTC' ? 'Remedy the failure to achieve the accepted recovery rate and submit a revised programme (8.3) with resources by the due date.' :
        'Submit a revised programme (8.3) describing the revised methods to expedite progress (8.7) within ' + M.P.weekly.progDays + ' days.',
      status: 'DRAFT_CONTEXT', created: new Date().toISOString().slice(0, 19).replace('T', ' ')
    };
  }

  /* ---------------------------------------------------------------- plan rows for the Sheets tabs (recovery_plan / recovery_action / recovery_tracking) */
  var PLAN_NO = { E05: 'K1-RP02', E03E06: 'K1-RP03' };
  function leverRows(M, C, state, res, steps) {
    var rows = [], marg = {};
    (steps || []).forEach(function (st) { var k = st.id.split(':'), key = k.length > 1 && /^WP-/.test(k[0]) ? k[0] + ':' + k[1] : st.id; var m = marg[key] || (marg[key] = { d: 0, c: 0 }); m.d += st.dMs; m.c += st.dCost; });
    Object.keys(state.levers || {}).forEach(function (fid) {
      var L = state.levers[fid], f = frontOf(M, fid), sim = res.sims[fid];
      // cost in the final plan: the front's simulated cost, split over its levers by their marginal cost when added (rows add up to the plan cost)
      var keys = Object.keys(L).filter(function (k) { return L[k]; }), wts = keys.map(function (k) { return Math.max(0, (marg[fid + ':' + k] || { c: 0 }).c); }), wSum = R.sum(wts, function (x) { return x; });
      var gross = sim ? n(sim.cost) : R.sum(keys, function (k) { return (marg[fid + ':' + k] || { c: 0 }).c; });
      Object.keys(L).forEach(function (key) {
        if (!L[key]) return;
        var share = wSum > 0 ? wts[keys.indexOf(key)] / wSum : 1 / keys.length;
        var type = key === 'addCrews' || key === 'repair' ? 'ADD_CREWS' : key === 'hours' || key === 'days' ? 'EXTEND_HOURS' : key === 'shifts' ? 'SECOND_SHIFT' : key === 'subCrews' ? 'ADD_SUBCON' : key === 'carryHull' ? 'OFFLOAD_SCOPE' : 'CARRY_OVER_OFFSHORE';
        var m = marg[fid + ':' + key] || { d: 0, c: 0 };
        rows.push({ front_id: fid, wp_id: fid, module_no: f.module, action_type: type, lever_key: key, lever_value: L[key],
          lever_unit: { addCrews: 'crews/shift', subCrews: 'crews/shift', hours: 'h/shift', days: 'days/week', shifts: 'shifts', carryHull: 'share', carryOff: 'share', repair: 'repair rate' }[key],
          description: leverText(f, key, L[key]), feasible: sim ? sim.feasible : true, reason: sim ? sim.flags.map(function (x) { return x.txt; }).join('; ') : '',
          days_front: res.frontDays[fid] || 0, days_ms: Math.round(m.d * 10) / 10, cost: gross * share, end: sim ? sim.sim.finish : null, norm_id: f.normId });
      });
    });
    (res.caseLines || []).forEach(function (l) {
      var m = marg[l.lever] || { d: 0, c: l.cost };
      rows.push({ front_id: 'CASE', wp_id: '', module_no: '', action_type: l.lever.split(':')[0], lever_key: l.lever, lever_value: 1, lever_unit: '', description: l.txt,
        feasible: !l.flags.some(function (x) { return !x.soft; }), reason: l.flags.map(function (x) { return x.txt; }).join('; '), days_front: null, days_ms: Math.round(m.d * 10) / 10, cost: l.cost, end: null, norm_id: '' });
    });
    return rows;
  }
  function leverText(f, key, v) {
    var w = (f.module || '').replace('F20-', '') + ' ' + f.disc;
    return { addCrews: w + ': +' + v + ' crew(s) per shift (' + f.nm.crew_id + ', ' + f.cs + ' persons)', subCrews: w + ': +' + v + ' subcontractor crew(s) per shift', hours: w + ': ' + v + ' h shifts',
      days: w + ': ' + v + '-day week', shifts: w + ': ' + v + ' shifts', carryHull: w + ': ' + Math.round(v * 100) + '% of remaining scope to hull carry-over (KBY)',
      carryOff: w + ': ' + Math.round(v * 100) + '% of remaining scope carried over offshore', repair: w + ': welder re-qualification + NDT, DSS repair rate → ' + Math.round(v * 1000) / 10 + '%' }[key];
  }
  function planRows(M, caseId, state, o) {
    o = o || {};
    var C = caseDef(caseId), res = evalCase(M, caseId, state), plan = PLAN_NO[caseId] || 'K1-RP09', rev = o.rev == null ? 1 : o.rev, pid = plan + '-R' + rev;
    var tr = res.targetRows, last = tr.slice().sort(function (a, b) { return a.after < b.after ? 1 : -1; })[0] || {};
    var evs = C.events.map(function (e) { return M.ev[e]; }).filter(Boolean), rules = {};
    C.fronts.forEach(function (fr) { var f = frontOf(M, fr[0]); (f && f.rules || []).forEach(function (r) { rules[r] = 1; }); });
    M.msSlip.forEach(function (m) { if (m.fired) rules[m.fired] = 1; });
    var pRow = {
      plan_id: pid, plan_no: plan, revision: rev, contract_id: C.k, case_code: C.code, title: C.title, source: o.source || 'ENGINE', event_ids: C.events.join(','),
      trigger_rule_ids: Object.keys(rules).sort().join(','), cause_ref: evs.map(function (e) { return e.cause_ref; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(','),
      excusability: evs.every(function (e) { return e.excusability === 'NE'; }) ? 'NE' : (evs[0] || {}).excusability || '', route: res.route.code,
      target_ref: C.target === 'LIFT' ? 'LIFT:M03/M04/M08' : C.target, target_date: last.bl || '', plan_date: o.planDate || M.dd, data_date: M.dd,
      forecast_before: last.before || '', forecast_after: last.after || '', planned_recovery_d: Math.round(res.ms * 10) / 10, achieved_recovery_d: '', recovery_ach_pct: '',
      cost_usd: Math.round(res.cost), cost_bearer: res.bearer, eac_impact_usd: Math.round(res.eacImpact), dd_exposure_avoided_usd: Math.round(res.ddAvoided),
      norm_basis: C.fronts.some(function (fr) { var f = frontOf(M, fr[0]); return f && f.normStatus !== 'INDICATIVE'; }) ? 'EDITED / COMPANY' : 'INDICATIVE (P1)',
      status: o.status || 'PROPOSED', instruction_letter_type: o.instrType || '', instruction_date: o.instrDate || '', programme_due_date: o.instrDate ? R.addDays(o.instrDate, M.P.weekly.progDays) : '',
      programme_received_date: o.received || '', tracking_status: '', letter_ctx_json: '', levers_json: JSON.stringify({ levers: state.levers, cl: state.cl }), notes: o.notes || '' };
    var acts = leverRows(M, C, state, res, o.steps).map(function (a, i) {
      return { action_key: pid + '~' + (i < 9 ? '0' : '') + (i + 1), plan_id: pid, contract_id: C.k, front_id: a.front_id, wp_id: a.wp_id, module_no: a.module_no, action_type: a.action_type,
        lever_key: a.lever_key, lever_value: a.lever_value, lever_unit: a.lever_unit, description: a.description, feasible: a.feasible ? 'TRUE' : 'FALSE', infeasible_reason: a.reason,
        days_recovered_front: a.days_front == null ? '' : a.days_front, days_recovered_ms: a.days_ms, residual_delay_d: '', cost_usd: Math.round(a.cost), cost_bearer: res.bearer,
        eac_impact_usd: res.bearer === 'EMPLOYER' ? Math.round(a.cost) : 0, dd_exposure_avoided_usd: '', selected: 'TRUE', start_date: M.cals._.next(M.dd), end_date: a.end || '',
        status: o.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'PROPOSED', src_action_id: '', norm_id: a.norm_id };
    });
    if (acts.length) {                                          // rounding: action costs add up exactly to the plan cost
      var diff = pRow.cost_usd - R.sum(acts, function (x) { return x.cost_usd; }), big = acts.reduce(function (a, x) { return x.cost_usd > a.cost_usd ? x : a; }, acts[0]);
      if (diff) { big.cost_usd += diff; if (big.eac_impact_usd) big.eac_impact_usd += diff; }
    }
    var trk = [];
    Object.keys(state.levers || {}).forEach(function (fid) {
      var f = frontOf(M, fid), cv = curve(M, f, state.levers[fid].repair ? Object.assign({}, state.levers[fid], repairLever(M, f, state.levers[fid].repair)) : state.levers[fid]), cum = 0;
      cv.weeks.forEach(function (w) {
        cum += w.tQty;
        trk.push({ track_key: pid + '~' + fid + '~' + w.week, plan_id: pid, contract_id: C.k, front_id: fid, wp_id: fid, track_week: w.week, uom: f.uom,
          target_qty_wk: Math.round(w.tQty * 100) / 100, target_qty_cum: Math.round((cv.done + cum) * 100) / 100, target_mh_wk: Math.round(w.tMh), target_hc: Math.round(w.tHc),
          achieved_qty_wk: '', achieved_qty_cum: '', achieved_mh_wk: '', achievement_wk_pct: '', achievement_cum_pct: '', status: 'NOT_STARTED', consecutive_below: '', letter_trigger: '', letter_type: '' });
      });
    });
    return { plan: pRow, actions: acts, tracking: trk, result: res };
  }

  return { VERSION: VERSION, KEY_MS: KEY_MS, PLAN_NO: PLAN_NO, planRows: planRows, repairLever: repairLever, CASES: CASES, ASSUME: ASSUME, WEATHER: WEATHER, EVENT_SCOPE: EVENT_SCOPE,
    build: build, frontOf: frontOf, evalCase: evalCase, options: options, optimise: optimise, curve: curve, tracking: tracking, letterCtx: letterCtx,
    caseDef: caseDef, workable: workable, offReceiver: offReceiver, frontLeverSet: frontLeverSet, liftChain: liftChain, comChains: comChains };
}));

/* ADH PMIS Hub · Recovery layer core (P8) – loader, model cache, UI state and report pack registration.
   Reads through the P3 Web App (role × contract permissions); the engine (window.P8E + window.RCV) runs in the browser. */
(function () {
  'use strict';
  var H = window.HUB, A = window.ADH, R = window.RCV, E = window.P8E;
  if (!H || !A || !R || !E) return;
  var esc = A.util.esc, I = A.icon;
  if (A.icons && A.icons.paths) {
    var PI = A.icons.paths;
    PI.recovery = PI.recovery || 'M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4M12 8v4l3 2';
    PI.lever = PI.lever || 'M4 18h16M7 18V9M12 18V5M17 18v-6';
    PI.norm = PI.norm || 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5';
    PI.refresh = PI.refresh || 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7';
    PI.save = PI.save || 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6';
    PI.info = PI.info || 'M12 8h.01M11 12h1v5h1M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z';
    PI.search = PI.search || 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4';
  }
  var P8 = H.p8 = { version: '1.6', E: E, R: R };
  var memo = {}, key = function () { return (H.session && H.session.token) || 'anon'; };
  P8.denied = {}; P8.missing = {};
  function read(t, q) {
    return H.read(t, q).catch(function (e) {
      var c = (e && e.code) || '';
      if (/^FORBIDDEN/.test(c)) { P8.denied[t] = 1; return []; }
      var msg = String((e && e.message) || '');
      if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND/.test(c) || (/VALIDATION/.test(c) && /unknown table|no such table|not found/i.test(msg))) { P8.missing[t] = 1; return null; }
      if (/VALIDATION/.test(c) && /unknown column/i.test(msg)) {
        if (!q || !q.select || / in where/i.test(msg)) { P8.missing[t] = 1; return null; }
        var q2 = {}; Object.keys(q).forEach(function (x) { if (x !== 'select') q2[x] = q[x]; });   // read the columns the table has; absent ones stay empty
        return H.read(t, q2).catch(function (e2) {
          var c2 = (e2 && e2.code) || '';
          if (/^FORBIDDEN/.test(c2)) { P8.denied[t] = 1; return []; }
          if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND|VALIDATION/.test(c2)) { P8.missing[t] = 1; return null; }
          throw e2;
        });
      }
      throw e;
    });
  }
  P8.dd = function () { return ((H.data && H.data.meta && H.data.meta.data_date) || '2026-11-20').slice(0, 10); };
  /* UI state – kept for the browser session (norm edits, PI basis, levers per case, selected case / front) */
  var SKEY = 'adh.p8.ui';
  P8.ui = (function () { try { return JSON.parse(sessionStorage.getItem(SKEY) || 'null') || {}; } catch (e) { return {}; } })();
  P8.ui.normOver = P8.ui.normOver || {}; P8.ui.levers = P8.ui.levers || {}; P8.ui.piBasis = P8.ui.piBasis || 'pi4'; P8.ui.case = P8.ui.case || 'E05';
  P8.save = function () { try { sessionStorage.setItem(SKEY, JSON.stringify(P8.ui)); } catch (e) { /* private mode */ } };

  P8.load = function () {
    var k = key();
    if (memo[k] && memo[k].T) return memo[k].T;
    var dd = P8.dd(), from = R.addDays(dd, -175);
    var pr = Promise.all([H.data.dims(), H.data.up()]).then(function (r) {
      var d = r[0], up = r[1];
      return Promise.all([
        read('dim_activity', { select: 'activity_id,calendar_id,budget_qty,budget_mh,uom,norm_id,po_no' }),
        read('dim_activity_rel', { select: 'pred_activity_id,succ_activity_id,rel_type' }),
        read('dim_wp', { select: 'wp_id,calendar_id,location_code,norm_id,basis_qty,basis_uom' }),
        read('dim_calendar'), read('dim_calendar_day', { select: 'calendar_id,date_key,is_workday', where: "is_workday = true and date_key >= '" + from + "'" }),
        read('dim_area', { select: 'area_code,work_area_m2' }), read('dim_norm'), read('dim_vessel'),
        read('dim_control_account', { select: 'ca_id,wp_id,contract_id,phase_code,facility_code,cost_type,bac_usd,bac_mh', where: "cost_type in ('L','S')" }),
        read('fact_productivity', { select: 'week_ending,wp_id,contract_id,earned_mh_wk,actual_mh_wk,pi_4wk,earned_mh_cum,actual_mh_cum,pi_cum,remaining_qty', where: "contract_id = 'K1' and week_ending <= '" + dd + "' and week_ending >= '" + from + "'" }),
        read('fact_weight_report', { select: 'module_no,report_date,predicted_weight_t', where: "report_date >= '" + R.addDays(dd, -62) + "' and report_date <= '" + dd + "'" }),
        read('fact_ndt', { select: 'week_ending,area_code,weld_category,welds_tested,welds_rejected', where: "week_ending > '" + R.addDays(dd, -35) + "' and week_ending <= '" + dd + "'" }),
        read('fact_event'), read('fact_lift'), read('recovery_plan'), read('recovery_action'), read('recovery_tracking')
      ]).then(function (x) {
        var ax = {}; (x[0] || []).forEach(function (a) { ax[a.activity_id] = a; });
        var acts = (d.actL || []).map(function (a) { return Object.assign({}, a, ax[a.activity_id] || {}); });
        var wpx = {}; (x[2] || []).forEach(function (w) { wpx[w.wp_id] = w; });
        var wp = Object.keys(d.wp).map(function (id) { return Object.assign({}, d.wp[id], wpx[id] || {}); });
        return {
          dim_activity: acts, dim_activity_rel: x[1] || [], fact_schedule_snapshot: up.rows || [], dim_calendar: x[3] || [], dim_calendar_day: x[4] || [], dim_area: x[5] || [], dim_norm: x[6] || [], dim_vessel: x[7] || [],
          dim_wp: wp, dim_module: d.modL || d.mods || [], dim_section: d.sec || [], dim_contract: d.conL || [], dim_subcon: Object.keys(d.sub || {}).map(function (k3) { return d.sub[k3]; }), dim_milestone: d.ms || [],
          dim_control_account: x[8] || [], fact_productivity: x[9] || [], fact_weight_report: x[10] || [], fact_ndt: x[11] || [], fact_event: x[12] || [], fact_lift: x[13] || [],
          recovery_plan: x[14], recovery_action: x[15], recovery_tracking: x[16]
        };
      });
    });
    memo[k] = { T: pr };
    pr.catch(function () { delete memo[k]; });
    return pr;
  };
  P8.model = function () {
    var k = key(), mk = k + '|' + P8.ui.piBasis;
    if (memo[mk] && memo[mk].M) { var M0 = memo[mk].M; return M0.then(function (M) { if (M.ok) { M.normOver = P8.ui.normOver; M.fronts = {}; } return M; }); }
    var pm = P8.load().then(function (T) {
      var need = ['dim_calendar_day', 'fact_productivity'].filter(function (t) { return !T[t] || !T[t].length; });
      if (!T.dim_activity || !T.dim_activity.length || need.length) return { ok: false, missing: need.length ? need : ['dim_activity'], denied: Object.keys(P8.denied) };
      var M = E.build(T, { data_date: P8.dd() }, { normOver: P8.ui.normOver, piBasis: P8.ui.piBasis });
      M.ok = true; M.denied = Object.keys(P8.denied); M.missing = Object.keys(P8.missing); M.T = T;
      return M;
    });
    memo[mk] = { M: pm };
    pm.catch(function () { delete memo[mk]; });
    return pm;
  };
  P8.reset = function () { memo = {}; P8.denied = {}; P8.missing = {}; };
  var inv0 = H.invalidate;
  if (typeof inv0 === 'function') H.invalidate = function () { P8.reset(); return inv0.apply(H, arguments); };

  /* stored plans (recovery_plan / recovery_action / recovery_tracking) */
  P8.plans = function (M, caseCode) { return (M.stored.plan || []).filter(function (p) { return !caseCode || p.case_code === caseCode; }).sort(function (a, b) { return a.plan_id < b.plan_id ? -1 : 1; }); };
  P8.levers = function (M, caseId) {                     // UI levers ← session ← stored Rev ≥ 1 levers_json ← none
    if (P8.ui.levers[caseId]) return P8.ui.levers[caseId];
    var C = E.caseDef(caseId), st = P8.plans(M, C.code).filter(function (p) { return n(p.revision) >= 1 && p.levers_json; }).pop();
    if (st) { try { var j = JSON.parse(st.levers_json); return { levers: j.levers || {}, cl: j.cl || {}, from: st.plan_id }; } catch (e) { /* ignore */ } }
    return null;
  };
  function n(v) { return R.n(v); }
  P8.who = function () {                                  // permissions per module (whoami) – cached per session token
    var k = key(); if (memo['who|' + k]) return memo['who|' + k];
    var pr = H.api('whoami', {}).then(function (r) { P8._perm = (r && r.permissions) || {}; return P8._perm; }).catch(function () { P8._perm = {}; return {}; });
    memo['who|' + k] = pr; return pr;
  };
  P8.perm = function (mod, k) { var p = (P8._perm || {})[mod] || ''; var m = new RegExp('(^|\\s)' + k + ':([A-Z])').exec(p); return m ? m[2] : ''; };
  P8.canWrite = function (k) { var p = P8.perm('MOD-16', k || 'K1'); return p === 'W' || p === 'A'; };
  P8.canLetter = function (k) { var p = P8.perm('MOD-17', k || 'K1'); return p === 'W' || p === 'A'; };
  P8.esc = esc; P8.I = I;

  /* Recovery Plan Report pack in the Reports page (view = report layout of the recovery module) */
  var PACK = { id: 'p8-recovery', title: 'Recovery Plan Report', icon: 'recovery', p7: true,
    desc: 'Recovery Plan: gap analysis per front, options with feasibility, recommended levers, milestones and delay damages, recovery curve, weekly targets and tracking of accepted plans. Data date, norms indicative unless edited.',
    build: async function () { var m = await H.loadModule('recovery'); return m.packData(); },
    view: async function (main, ctx) { var m = await H.loadModule('recovery'); var M = await P8.model(); if (!ctx.isCurrent()) return; return m.report(main, ctx, M, 'ALL'); } };
  var lm0 = H.loadModule;
  H.loadModule = async function (name) {
    var m = await lm0.apply(this, arguments);
    if (m && name === 'reports' && Array.isArray(m.REPORTS) && !m.__p8) { if (!m.REPORTS.some(function (r) { return r.id === PACK.id; })) m.REPORTS.push(PACK); m.__p8 = 1; }
    return m;
  };
}());

