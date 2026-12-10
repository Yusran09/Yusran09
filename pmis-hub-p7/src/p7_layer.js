/* ADH PMIS Hub Cost & EVM layer 1.5 – evm_calc 1.0.0 */
/*! ADH PMIS · evm_calc.js · Cost & EVM calculator (pure functions, no DOM)
 *  UMD: window.EVM (browser) / module.exports (Node).
 *  Conventions: positive variance = favourable; index > 1 = favourable; full precision,
 *  rounding only for display; a zero denominator returns null (shown as "–").
 *  RAG thresholds are wrapped from HUB.calc.rag when the hub is present (same thresholds otherwise).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EVM = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var div = function (a, b) { return isNum(a) && isNum(b) && b !== 0 ? a / b : null; };
  var sub = function (a, b) { return isNum(a) && isNum(b) ? a - b : null; };
  var num = function (v) { return v === null || v === undefined || v === '' ? 0 : +v || 0; };

  /* ---- RAG (Appendix B rules; wrapped from HUB.calc.rag when available) ---- */
  var RAG0 = {
    idx: function (e) { return e == null ? 'neutral' : e >= 0.95 ? 'ok' : e >= 0.9 ? 'warn' : 'crit'; },
    prog: function (e, t) { return e != null && t ? (e >= 0.95 * t ? 'ok' : e >= 0.9 * t ? 'warn' : 'crit') : 'neutral'; },
    slip: function (e) { return e == null ? 'neutral' : e <= 0 ? 'ok' : e <= 30 ? 'warn' : 'crit'; },
    delay: function (e) { return e == null ? 'neutral' : e <= 0 ? 'ok' : e <= 14 ? 'warn' : 'crit'; },
    tfc: function (e) { return e == null ? 'neutral' : e > 10 ? 'ok' : e >= 0 ? 'warn' : 'crit'; },
    afe: function (e) { return e == null ? 'neutral' : e <= 0 ? 'ok' : e <= 0.05 ? 'warn' : 'crit'; },
    vac: function (e) { return e == null ? 'neutral' : e >= -0.02 ? 'ok' : e >= -0.05 ? 'warn' : 'crit'; },
    crit: function (e) { return e == null ? 'neutral' : e <= 0.1 ? 'ok' : e <= 0.2 ? 'warn' : 'crit'; },
    mpw: function (e) { return e == null ? 'neutral' : e >= 0.95 ? 'ok' : e >= 0.85 ? 'warn' : 'crit'; },
    wgt: function (e) { return e == null ? 'neutral' : e <= 0.95 ? 'ok' : e <= 0.97 ? 'warn' : 'crit'; },
    trir: function (e) { return e == null ? 'neutral' : e <= 0.5 ? 'ok' : e <= 1 ? 'warn' : 'crit'; },
    cont: function (e, t) { return e == null ? 'neutral' : e <= t + 0.1 ? 'ok' : e <= t + 0.2 ? 'warn' : 'crit'; },
    tf: function (e) { return e == null ? 'neutral' : e < 0 ? 'crit' : e <= 10 ? 'warn' : 'ok'; }
  };
  function rag() {
    try { if (typeof HUB !== 'undefined' && HUB.calc && HUB.calc.rag) return HUB.calc.rag; } catch (e) { /* node */ }
    return RAG0;
  }
  /* Cost & EVM rules that are not part of the hub set (documented in the methodology) */
  var RAGX = {
    tcpi: function (gap) { return gap == null ? 'neutral' : gap <= 0.05 ? 'ok' : gap <= 0.1 ? 'warn' : 'crit'; },
    adequacy: function (a) { return a == null ? 'neutral' : a >= 1 ? 'ok' : a >= 0.8 ? 'warn' : 'crit'; },
    residual: function (r) { if (r == null) return 'neutral'; r = Math.abs(r); return r <= 0.01 ? 'ok' : r <= 0.03 ? 'warn' : 'crit'; },
    varc: function (r) { return r == null ? 'neutral' : r >= 1 ? 'ok' : r >= 0.9 ? 'warn' : 'crit'; }
  };

  /* ---- basic indices ---- */
  function basic(o) {
    var bac = o.bac, pv = o.pv, ev = o.ev, ac = o.ac;
    var sv = sub(ev, pv), cv = sub(ev, ac);
    return {
      bac: bac, pv: pv, ev: ev, ac: ac,
      sv: sv, cv: cv, svp: div(sv, pv), cvp: div(cv, ev),
      spi: div(ev, pv), cpi: div(ev, ac),
      pctComplete: div(ev, bac), pctSpent: div(ac, bac)
    };
  }

  /* ---- EAC family, ETC, VAC, TCPI, reasonableness flags ----
   * eac(o): o.eac = official EAC (EAC of record) if given; else EAC4 = AC + etcCam. */
  function eac(o) {
    var b = basic(o), bac = o.bac, ev = o.ev, ac = o.ac;
    var eac1 = isNum(ac) && isNum(bac) && isNum(ev) ? ac + (bac - ev) : null;
    var eac2 = div(bac, b.cpi);
    var ci = isNum(b.cpi) && isNum(b.spi) ? b.cpi * b.spi : null;
    var eac3 = ci ? ac + (bac - ev) / ci : null;
    var eac4 = isNum(o.etcCam) ? ac + o.etcCam : null;
    var off = isNum(o.eac) ? o.eac : eac4;
    var etc = sub(off, ac), vac = sub(bac, off);
    var tcpiBac = div(sub(bac, ev), sub(bac, ac));
    var tcpiEac = div(sub(bac, ev), sub(off, ac));
    var gap = isNum(tcpiEac) && isNum(b.cpi) ? tcpiEac - b.cpi : null;
    var lo = eac1, hi = eac3;
    if (isNum(lo) && isNum(hi) && lo > hi) { var t = lo; lo = hi; hi = t; }
    var inRange = isNum(off) && isNum(lo) && isNum(hi) ? off >= lo - 1e-9 && off <= hi + 1e-9 : null;
    var flags = [];
    if (isNum(off) && isNum(eac1) && off < eac1 - 1e-9) flags.push('optimistic');
    if (RAGX.tcpi(gap) === 'crit') flags.push('tcpi-unrealistic');
    return {
      sv: b.sv, cv: b.cv, svp: b.svp, cvp: b.cvp, spi: b.spi, cpi: b.cpi,
      pctComplete: b.pctComplete, pctSpent: b.pctSpent,
      eac1: eac1, eac2: eac2, eac3: eac3, eac4: eac4, eac: off,
      etc: etc, vac: vac, vacp: div(vac, bac),
      tcpiBac: tcpiBac, tcpiEac: tcpiEac, tcpiGap: gap, tcpiRag: RAGX.tcpi(gap),
      tcpiAt: function (e) { return div(sub(bac, ev), sub(e, ac)); },
      range: { lo: lo, hi: hi, inRange: inRange }, flags: flags
    };
  }

  /* ---- Earned Schedule ----
   * pvCum[i] = cumulative PV at the end of period i+1 (PV_cum(0) = 0). at, pd in periods. */
  function es(pvCum, ev, at, pd) {
    var n = pvCum.length, out = { es: null, svt: null, spit: null, ieact: null, c: null };
    if (!n || !isNum(ev)) return out;
    var P = function (k) { return k <= 0 ? 0 : pvCum[Math.min(k, n) - 1]; };
    var bac = pvCum[n - 1];
    if (pd == null) { pd = n; for (var j = 1; j <= n; j++) { if (P(j) >= bac - 1e-9) { pd = j; break; } } }
    var e;
    if (ev >= bac - 1e-9) { e = pd; out.c = pd; }
    else {
      var c = 0;
      for (var k = 1; k <= n; k++) { if (P(k) <= ev + 1e-9) c = k; else break; }
      if (Math.abs(P(c) - ev) <= 1e-9 && c > 0) {          // PV plateau: earliest period reaching the value
        while (c > 1 && Math.abs(P(c - 1) - ev) <= 1e-9) c--;
        e = c;
      } else {
        var d = P(c + 1) - P(c);
        e = d > 0 ? c + (ev - P(c)) / d : c;
      }
      out.c = c;
    }
    out.es = e; out.svt = isNum(at) ? e - at : null; out.spit = div(e, at);
    out.ieact = out.spit ? pd / out.spit : null; out.pd = pd;
    return out;
  }

  /* ---- roll-up: sum first, recompute indices ---- */
  function rollup(rows, keys) {
    keys = keys || ['bac', 'pv', 'ev', 'ac', 'eac', 'etc'];
    var s = {}; keys.forEach(function (k) { s[k] = 0; });
    (rows || []).forEach(function (r) { keys.forEach(function (k) { s[k] += num(r[k]); }); });
    var e = eac({ bac: s.bac, pv: s.pv, ev: s.ev, ac: s.ac, eac: 'eac' in s ? s.eac : undefined });
    Object.keys(e).forEach(function (k) { if (k !== 'tcpiAt' && !(k in s)) s[k] = e[k]; });
    s.vac = e.vac; s.vacp = e.vacp;
    return s;
  }

  /* ---- lens b: contract value ---- */
  function voStatusAt(v, cutoff) {
    var sd = v.status_date || '', sub_ = v.submission_date || '';
    if (sd && sd <= cutoff) return v.status;
    if (sub_ && sub_ <= cutoff) return 'PENDING';
    return null;                                   // post cut-off
  }
  function contractValue(o) {
    var approved = 0;
    (o.vos || []).forEach(function (v) {
      if (voStatusAt(v, o.cutoff) === 'APPROVED') approved += num(v.approved_usd);
    });
    var cv = num(o.aca) + approved;
    return { aca: num(o.aca), vo: approved, cv: cv, ub: isNum(o.bac) ? cv - o.bac : null };
  }
  function certification(o) {
    var evB = o.evB, cert = o.certified;
    var accrual = Math.max(0, evB - cert), acB = cert + accrual, gap = cert - evB;
    return { gap: gap, accrual: accrual, acB: acB, cpiB: div(evB, acB), over: gap > 0, gapPct: div(gap, o.cv) };
  }

  /* ---- waterfall AFE → EAC (closes to 0 through an explicit residual) ---- */
  function waterfall(o) {
    var run = num(o.base), bars = [{ key: 'base', label: o.baseLabel || 'Base budget', type: 'base', start: 0, end: run, value: run }];
    var sum = 0;
    (o.steps || []).forEach(function (s) {
      var v = num(s.value); sum += v;
      bars.push({ key: s.key, label: s.label, type: v >= 0 ? 'up' : 'down', start: run, end: run + v, value: v });
      run += v;
    });
    var residual = num(o.eac) - num(o.base) - sum;
    bars.push({ key: 'other', label: 'Other / unallocated', type: 'other', start: run, end: run + residual, value: residual });
    run += residual;
    bars.push({ key: 'eac', label: o.eacLabel || 'EAC (official)', type: 'total', start: 0, end: num(o.eac), value: num(o.eac) });
    var close = num(o.base) + sum + residual - num(o.eac);
    return { bars: bars, residual: residual, residualPct: div(residual, o.eac), residualRag: RAGX.residual(div(residual, o.eac)), close: Math.abs(close) < 1e-6 ? 0 : close };
  }

  /* ---- contingency & adequacy ---- */
  function contingency(o) {
    var led = (o.ledger || []).slice().sort(function (a, b) {
      var x = (a.txn_date || '') + (a.cont_txn_id || ''), y = (b.txn_date || '') + (b.cont_txn_id || '');
      return x < y ? -1 : x > y ? 1 : 0;
    });
    var initial = 0, draw = 0, ret = 0, rc = 0, after = [];
    led.forEach(function (t) {
      var a = num(t.amount_usd);
      if (t.txn_date <= o.cutoff) {
        if (t.txn_type === 'INITIAL') initial += a;
        else if (a < 0) draw += -a; else ret += a;
        rc = isNum(+t.balance_after_usd) && t.balance_after_usd !== '' && t.balance_after_usd != null ? +t.balance_after_usd : rc + a;
      } else after.push(t);
    });
    var drawdown = draw - ret;
    var afe = num(o.afe), eacV = num(o.eac);
    var cb = isNum(o.cb) ? o.cb : afe - rc;
    var headroom = afe - eacV, unfunded = eacV - cb;
    var p80 = isNum(o.p80) ? o.p80 : null;
    var adequacy = p80 ? headroom / p80 : null;
    var ffc = p80 != null ? eacV + p80 : null;
    return {
      initial: initial, drawdown: drawdown, drawdownGross: draw, returns: ret, rc: rc, cb: cb,
      identity: cb + rc - afe, drawdownPct: div(draw, initial), drawdownNetPct: div(drawdown, initial),
      headroom: headroom, unfunded: unfunded, eacVsAfe: div(eacV - afe, afe),
      p80: p80, adequacy: adequacy, adequacyRag: RAGX.adequacy(adequacy),
      shortfall: p80 != null ? Math.max(0, p80 - headroom) : null,
      ffc: ffc, supplement: ffc != null ? Math.max(0, ffc - afe) : null, after: after
    };
  }

  /* ---- Monte Carlo: Bernoulli(p) × Triangular(min, ML, max), mulberry32, correlation 0 ---- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function triInv(u, mn, ml, mx) {
    if (!(mx > mn)) return ml;
    var fc = (ml - mn) / (mx - mn);
    return u < fc ? mn + Math.sqrt(u * (mx - mn) * (ml - mn)) : mx - Math.sqrt((1 - u) * (mx - mn) * (mx - ml));
  }
  function pct(sorted, q) {               // nearest rank
    if (!sorted.length) return null;
    var k = Math.ceil(q * sorted.length) - 1;
    return sorted[Math.max(0, Math.min(sorted.length - 1, k))];
  }
  function mc(o) {
    var risks = o.risks || [], N = o.iterations || 10000, rnd = mulberry32(o.seed == null ? 20261031 : o.seed);
    var tot = new Float64Array(N), sum = 0;
    for (var i = 0; i < N; i++) {
      var s = 0;
      for (var j = 0; j < risks.length; j++) {
        var r = risks[j], u1 = rnd(), u2 = rnd();
        if (u1 < r.p) s += triInv(u2, r.min, r.ml, r.max);
      }
      tot[i] = s; sum += s;
    }
    var sorted = Array.prototype.slice.call(tot).sort(function (a, b) { return a - b; });
    var emv = 0, analytic = 0;
    risks.forEach(function (r) { emv += r.p * r.ml; analytic += r.p * (r.min + r.ml + r.max) / 3; });
    var tornado = risks.map(function (r) {
      var lo = emv - r.p * r.ml + r.p * r.min, hi = emv - r.p * r.ml + r.p * r.max;
      return { id: r.id, title: r.title, lo: lo, hi: hi, width: hi - lo, emv: r.p * r.ml };
    }).sort(function (a, b) { return b.width - a.width || (a.id < b.id ? -1 : 1); }).slice(0, 10);
    return {
      n: N, seed: o.seed == null ? 20261031 : o.seed, emv: emv, meanAnalytic: analytic,
      mean: N ? sum / N : null, p10: pct(sorted, 0.1), p50: pct(sorted, 0.5), p80: pct(sorted, 0.8), p90: pct(sorted, 0.9),
      min: sorted[0], max: sorted[sorted.length - 1], sorted: o.keepSamples ? sorted : undefined, tornado: tornado
    };
  }
  function histogram(sorted, bins) {
    if (!sorted || !sorted.length) return [];
    var mn = sorted[0], mx = sorted[sorted.length - 1], w = (mx - mn) / bins || 1, h = [];
    for (var b = 0; b < bins; b++) h.push({ x0: mn + b * w, x1: mn + (b + 1) * w, n: 0 });
    sorted.forEach(function (v) { var b = Math.min(bins - 1, Math.floor((v - mn) / w)); h[b].n++; });
    var c = 0; h.forEach(function (x) { c += x.n; x.cdf = c / sorted.length; });
    return h;
  }

  /* ---- delay damages ---- */
  function ld(o) {
    var cap = isNum(o.cap) ? o.cap : num(o.capPct) * num(o.basis);
    var days = Math.max(0, num(o.days)), raw = days * num(o.rate);
    var v = Math.min(raw, cap);
    return { days: days, raw: raw, ld: v, capped: raw > cap, cap: cap, capDays: div(cap, o.rate), pctCap: div(v, cap) };
  }

  /* ---- VAR trigger check ---- */
  var THR = { cvp: 0.05, svp: 0.05, spi: 0.95, cpi: 0.95 };
  function varCheck(o) {
    var m = o.m || {}, t = o.thresholds || THR, tr = [];
    if (isNum(m.cvp) && Math.abs(m.cvp) > t.cvp) tr.push('CV%');
    if (isNum(m.svp) && Math.abs(m.svp) > t.svp) tr.push('SV%');
    if (isNum(m.spi) && m.spi < t.spi) tr.push('SPI');
    if (isNum(m.cpi) && m.cpi < t.cpi) tr.push('CPI');
    return { required: tr.length > 0, triggers: tr };
  }

  /* ---- measured mile (AACE 25R-03) ---- */
  function measuredMile(o) {
    var u = o.unimpacted || {}, i = o.impacted || {};
    var piU = div(u.earned, u.actual), expected = div(i.earned, piU);
    return { piU: piU, piI: div(i.earned, i.actual), expected: expected, lop: isNum(expected) ? i.actual - expected : null };
  }

  return {
    VERSION: VERSION, THR: THR, RAG0: RAG0, RAGX: RAGX,
    get rag() { return rag(); },
    basic: basic, eac: eac, es: es, rollup: rollup, voStatusAt: voStatusAt,
    contractValue: contractValue, certification: certification, waterfall: waterfall,
    contingency: contingency, mc: mc, mulberry32: mulberry32, triInv: triInv, pct: pct, histogram: histogram,
    ld: ld, varCheck: varCheck, measuredMile: measuredMile, div: div
  };
});

/*! ADH PMIS · Cost & EVM engine (pure; no DOM). Browser: window.P7E · Node: module.exports(EVM)
 *  Input: T = {table: rows[]} read through the hub read API (or CSV in tests), meta = {cost_cutoff, data_date}.
 *  Output: model M used by every Cost & EVM page, report and export (same numbers everywhere). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.P7E = factory(root.EVM);
})(typeof self !== 'undefined' ? self : this, function (EVM) {
  'use strict';
  var PARAMS = {
    var_thr: { cvp: 0.05, svp: 0.05, spi: 0.95, cpi: 0.95 }, var_floor_usd: 0,
    pending_vo_factor: 1.0, trend_in_eac_p: 0.5, claims_in_eac: ['AGREED', 'DETERMINED'],
    claims_exposure: ['NOD', 'PARTICULARS', 'CONSULTATION'], ld_basis: 'ACA', ld_section: 'K1-S3', ld_ms: 'MS-K1-18',
    mc_iterations: 10000, mc_seed: 20261031, residual_warn: 0.01, residual_crit: 0.03,
    eac_trend_months: 12, index_trend_months: 24, cf_forecast_months: 24, tcpi_ok: 0.05, tcpi_warn: 0.10,
    adequacy_ok: 1.0, adequacy_warn: 0.8
  };
  var KEY_MS = [['MS-K1-04', 'Float-out'], ['MS-K1-11', 'MC at yard'], ['MS-K1-13', 'Sail-away'], ['MS-K1-17', 'RFSU'], ['MS-K1-18', 'First gas / WTO'], ['MS-K0-02', 'Project first gas']];
  var SUP_MS = ['MS-K2-05', 'MS-K2-06', 'MS-K2-07', 'MS-K3-07', 'MS-K3-08', 'MS-K4-04', 'MS-K4-05', 'MS-K5-05'];
  var COMPLETION_MS = { K0: 'MS-K0-02', K1: 'MS-K1-18', K2: 'MS-K2-07', K3: 'MS-K3-08', K4: 'MS-K4-05', K5: 'MS-K5-05' };
  var GROUP = { E: 'E', P: 'P', C: 'C', I: 'C', H: 'C', M: 'M' };
  var GROUP_LABEL = { E: 'Engineering', P: 'Procurement', C: 'Construction & installation', M: 'Owner management' };
  var CORDER = ['K1', 'K2', 'K3', 'K4', 'K5', 'K0'];

  /* ---------- helpers ---------- */
  var n = function (v) { return v === '' || v == null ? 0 : +v || 0; };
  var nn = function (v) { return v === '' || v == null || isNaN(+v) ? null : +v; };
  var d10 = function (v) { if (!v) return ''; if (typeof v === 'string') return v.slice(0, 10); try { return new Date(v).toISOString().slice(0, 10); } catch (e) { return ''; } };
  var div = EVM.div;
  function ms(d) { return Date.parse(d + 'T00:00:00Z'); }
  function days(a, b) { return a && b ? Math.round((ms(a) - ms(b)) / 864e5) : null; }
  function addDays(d, k) { var t = new Date(ms(d)); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); }
  function mEnd(y, m) { return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); }
  function meAdd(me, k) { var y = +me.slice(0, 4), m = +me.slice(5, 7) + k; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return mEnd(y, m); }
  function meOf(d) { return mEnd(+d.slice(0, 4), +d.slice(5, 7)); }
  function monthsDiff(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); }
  function sum(a, f) { var s = 0; for (var i = 0; i < a.length; i++) s += f ? f(a[i]) : a[i]; return s; }
  function by(a, f) { var o = {}; a.forEach(function (x) { var k = f(x); (o[k] = o[k] || []).push(x); }); return o; }
  function median(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  function rnd(v, k) { if (v == null) return null; var p = Math.pow(10, k); return Math.round(v * p) / p; }
  function isLstk(c) { return /^FIDIC/i.test(c.contract_form || ''); }
  var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fD(iso) { if (!iso) return '–'; var p = String(iso).slice(0, 10).split('-'); return +p[2] + ' ' + MONS[+p[1] - 1] + ' ' + p[0]; }
  function fri(d) { var t = new Date(ms(d)), w = t.getUTCDay(); return addDays(d, (5 - w + 7) % 7); }

  function run(T, meta, opt) {
    opt = opt || {};
    var P = JSON.parse(JSON.stringify(PARAMS));
    if (opt.iterations) P.mc_iterations = opt.iterations;
    var CUT = d10(meta.cost_cutoff || '2026-10-31'), DD = d10(meta.data_date || '2026-11-20');
    var PREV = meAdd(CUT, -1), SNAP_PREV = null;
    var avail = function (t) { return Array.isArray(T[t]); };
    var tab = function (t) { return avail(T[t]) ? T[t] : (T[t] || []); };
    var M = { meta: { cost_cutoff: CUT, data_date: DD, prev_cutoff: PREV, engine: '1.0.0', evm_calc: EVM.VERSION }, params: P, missing: [], denied: opt.denied || [], dq: {} };
    ['dim_contract', 'dim_control_account', 'fact_evm_monthly', 'fact_eac_monthly'].forEach(function (t) { if (!avail(t)) M.missing.push(t); });
    if (M.missing.length) { M.ok = false; return M; }
    M.ok = true;

    /* ---------- contracts ---------- */
    var CON = {}; tab('dim_contract').forEach(function (c) { CON[c.contract_id] = c; });
    var CIDS = CORDER.filter(function (k) { return CON[k]; });
    var lstk = {}; CIDS.forEach(function (k) { lstk[k] = isLstk(CON[k]); });
    var MSD = {}; tab('dim_milestone').forEach(function (m) { MSD[m.milestone_id] = m; });

    /* ---------- control accounts → reporting CA (contract × facility × discipline group) ---------- */
    var CA = {}, RCA = {}, WP2R = {};
    tab('dim_control_account').forEach(function (c) {
      var g = c.contract_id === 'K0' ? 'M' : (GROUP[c.phase_code] || 'C');
      var r = 'CA-' + c.contract_id + '-' + c.facility_code + '-' + g;
      CA[c.ca_id] = { ca_id: c.ca_id, rca: r, wp_id: c.wp_id, contract: c.contract_id, facility: c.facility_code, group: g, cam: c.cam_obs_code, ev_method: c.ev_method, bac: n(c.bac_usd), bac_mh: n(c.bac_mh), pmb: c.pmb_version, cost_type: c.cost_type, phase: c.phase_code };
      if (!RCA[r]) RCA[r] = { id: r, contract: c.contract_id, facility: c.facility_code, group: g, label: c.facility_code + ' · ' + GROUP_LABEL[g], cams: {}, methods: {}, cas: [], bac_mh: 0 };
      RCA[r].cams[c.cam_obs_code] = 1; RCA[r].methods[c.ev_method] = (RCA[r].methods[c.ev_method] || 0) + 1; RCA[r].cas.push(c.ca_id); RCA[r].bac_mh += n(c.bac_mh);
      WP2R[c.wp_id] = r;
    });
    var RIDS = Object.keys(RCA).sort(function (a, b) {
      var x = CIDS.indexOf(RCA[a].contract), y = CIDS.indexOf(RCA[b].contract);
      return x - y || (a < b ? -1 : 1);
    });

    /* ---------- monthly EVM (all months) per CA ---------- */
    var EVMR = tab('fact_evm_monthly'), months = {}, byMonth = {};
    EVMR.forEach(function (r) { var me = d10(r.month_end); months[me] = 1; (byMonth[me] = byMonth[me] || []).push(r); });
    var MONTHS = Object.keys(months).sort().filter(function (m) { return m <= CUT; });
    var present = {}; (byMonth[CUT] || []).forEach(function (r) { present[r.contract_id] = 1; });
    CIDS = CIDS.filter(function (k) { return present[k]; });            // role scope: only readable contracts
    M.partial = CIDS.length < Object.keys(CON).length;
    var EAC = {}, EACP = {}, EACM = {};
    tab('fact_eac_monthly').forEach(function (r) {
      var me = d10(r.month_end);
      if (me === CUT) EAC[r.ca_id] = r; else if (me === PREV) EACP[r.ca_id] = r;
      (EACM[me] = EACM[me] || []).push(r);
    });
    function aggAt(me, keyOf) {
      var o = {};
      (byMonth[me] || []).forEach(function (r) {
        var k = keyOf(r); if (k == null) return;
        var a = o[k] || (o[k] = { bac: 0, pv: 0, ev: 0, ac: 0, cert: 0, pvm: 0, evm: 0, acm: 0, bac_mh: 0, pv_mh: 0, ev_mh: 0, ac_mh: 0, eac: 0, eac_prev: 0, eac_mh: 0, n: 0 });
        a.bac += n(r.bac_usd); a.pv += n(r.pv_usd_cum); a.ev += n(r.ev_usd_cum); a.ac += n(r.ac_usd_cum); a.cert += n(r.certified_usd_cum);
        a.pvm += n(r.pv_usd_month); a.evm += n(r.ev_usd_month); a.acm += n(r.ac_usd_month);
        a.bac_mh += n(r.bac_mh); a.pv_mh += n(r.pv_mh_cum); a.ev_mh += n(r.ev_mh_cum); a.ac_mh += n(r.ac_mh_cum); a.n++;
        if (me === CUT) {
          var e = EAC[r.ca_id], ep = EACP[r.ca_id];
          a.eac += e ? n(e.eac_usd_official) : n(r.bac_usd); a.eac_prev += ep ? n(ep.eac_usd_official) : n(r.bac_usd);
          a.eac_mh += e ? n(e.eac_mh_official) : 0;
        }
      });
      return o;
    }
    var kCA = function (r) { return r.ca_id; }, kR = function (r) { return CA[r.ca_id] ? CA[r.ca_id].rca : null; };
    var kF = function (r) { return CA[r.ca_id] ? r.contract_id + '|' + CA[r.ca_id].facility : null; };
    var kC = function (r) { return r.contract_id; }, kP = function () { return 'PROJECT'; };
    function metrics(a) {
      var e = EVM.eac({ bac: a.bac, pv: a.pv, ev: a.ev, ac: a.ac, eac: a.eac });
      var o = { bac: a.bac, pv: a.pv, ev: a.ev, ac: a.ac, cert: a.cert, accrual: a.ac - a.cert, eac: a.eac, eac_prev: a.eac_prev, d_eac: a.eac - a.eac_prev,
        sv: e.sv, cv: e.cv, svp: e.svp, cvp: e.cvp, spi: e.spi, cpi: e.cpi, pct_complete: e.pctComplete, pct_spent: e.pctSpent,
        eac1: e.eac1, eac2: e.eac2, eac3: e.eac3, etc: e.etc, vac: e.vac, vacp: e.vacp, tcpi_bac: e.tcpiBac, tcpi_eac: e.tcpiEac,
        tcpi_gap: e.tcpiGap, tcpi_rag: e.tcpiRag, range_lo: e.range.lo, range_hi: e.range.hi, in_range: e.range.inRange, optimistic: e.flags.indexOf('optimistic') >= 0,
        pv_m: a.pvm, ev_m: a.evm, ac_m: a.acm, spi_m: div(a.evm, a.pvm), cpi_m: div(a.evm, a.acm),
        bac_mh: a.bac_mh, pv_mh: a.pv_mh, ev_mh: a.ev_mh, ac_mh: a.ac_mh, eac_mh: a.eac_mh };
      o.rag_spi = EVM.rag.idx(o.spi); o.rag_cpi = EVM.rag.idx(o.cpi); o.rag_vac = EVM.rag.vac(o.vacp);
      return o;
    }
    var cur = { ca: aggAt(CUT, kCA), r: aggAt(CUT, kR), f: aggAt(CUT, kF), c: aggAt(CUT, kC), p: aggAt(CUT, kP) };
    var X = {}; ['ca', 'r', 'f', 'c', 'p'].forEach(function (lv) { X[lv] = {}; Object.keys(cur[lv]).forEach(function (k) { X[lv][k] = metrics(cur[lv][k]); }); });
    var PRJ = X.p.PROJECT;

    /* ---------- PMB monthly series (history + future PMB, D-03) and Earned Schedule ---------- */
    var FUT = {};   // future PV per CA per month (> CUT) from fact_budget_timephased (PMB of record)
    var budHist = {};
    tab('fact_budget_timephased').forEach(function (r) {
      var me = d10(r.month_end), v = n(r.pv_usd_month);
      if (me > CUT) { (FUT[r.ca_id] = FUT[r.ca_id] || {})[me] = (FUT[r.ca_id][me] || 0) + v; }
      else budHist[r.ca_id] = (budHist[r.ca_id] || 0) + v;
    });
    var d03 = { max_abs_diff: 0, scaled: 0 };
    function series(keyOf, key) {
      var hist = {}, ac = {}, ev = {}, eacm = {};
      MONTHS.forEach(function (me) {
        (byMonth[me] || []).forEach(function (r) {
          if (keyOf(r) !== key) return;
          hist[me] = (hist[me] || 0) + n(r.pv_usd_cum); ev[me] = (ev[me] || 0) + n(r.ev_usd_cum); ac[me] = (ac[me] || 0) + n(r.ac_usd_cum);
        });
      });
      var fut = {}, bac = 0, pvcut = 0;
      (byMonth[CUT] || []).forEach(function (r) {
        if (keyOf(r) !== key) return;
        bac += n(r.bac_usd); pvcut += n(r.pv_usd_cum);
        var f = FUT[r.ca_id] || {}; Object.keys(f).forEach(function (me) { fut[me] = (fut[me] || 0) + f[me]; });
      });
      var fm = Object.keys(fut).sort(), fs = sum(fm, function (m) { return fut[m]; }), need = bac - pvcut, k = fs > 0 ? need / fs : 0;
      if (Math.abs(fs - need) > 0.5) d03.scaled++;
      d03.max_abs_diff = Math.max(d03.max_abs_diff, Math.abs(fs - need));
      var all = MONTHS.filter(function (m) { return m in hist; }), pvc = all.map(function (m) { return hist[m]; });
      var run = pvcut; fm.forEach(function (m) { run += fut[m] * k; all.push(m); pvc.push(run); });
      // trim leading months without PV
      var s0 = 0; while (s0 < pvc.length && pvc[s0] <= 0) s0++;
      var mo = all.slice(s0), pv = pvc.slice(s0);
      var pd = pv.length; for (var j = 0; j < pv.length; j++) { if (pv[j] >= bac - 0.5) { pd = j + 1; break; } }
      var at = mo.indexOf(CUT) + 1;
      return { months: mo, pv: pv, ev: mo.map(function (m) { return m <= CUT ? (ev[m] || 0) : null; }), ac: mo.map(function (m) { return m <= CUT ? (ac[m] || 0) : null; }), bac: bac, pd: pd, at: at, start: mo.length ? meAdd(mo[0], -1) : null };
    }
    function esOf(S, ev, atIdx) {
      if (!S.pv.length || atIdx < 1) return { es: null, svt: null, spit: null, ieact: null };
      var r = EVM.es(S.pv, ev, atIdx, S.pd);
      r.at = atIdx; r.pd = S.pd;
      if (r.ieact != null && S.start) {
        var whole = Math.floor(r.ieact), frac = r.ieact - whole, a = meAdd(S.start, whole), b = meAdd(S.start, whole + 1);
        r.ieac_date = addDays(a, Math.round(frac * days(b, a)));
      }
      return r;
    }
    var SER = { p: series(kP, 'PROJECT'), c: {}, r: {} };
    CIDS.forEach(function (k) { SER.c[k] = series(kC, k); });
    RIDS.forEach(function (k) { SER.r[k] = series(kR, k); });
    M.d03 = { future_vs_remaining_max_abs_usd: d03.max_abs_diff, scopes_scaled: d03.scaled };
    function attachES(m, S) { var e = esOf(S, m.ev, S.at); m.es = e.es; m.svt = e.svt; m.spit = e.spit; m.ieact = e.ieact; m.ieac_date = e.ieac_date || null; m.pd = e.pd; m.at = e.at; m.rag_spit = EVM.rag.idx(e.spit); }
    attachES(PRJ, SER.p); CIDS.forEach(function (k) { attachES(X.c[k], SER.c[k]); }); RIDS.forEach(function (k) { if (X.r[k]) attachES(X.r[k], SER.r[k]); });

    /* ---------- schedule snapshots (milestone forecasts) ---------- */
    var SNAPS = {}; tab('dim_snapshot').forEach(function (s) { SNAPS[s.snapshot_id] = s; });
    var MSACT = {}; Object.keys(MSD).forEach(function (id) { MSACT[MSD[id].activity_id] = id; });
    var MSH = {};      // milestone → [{snapshot, data_date, fc, actual, tf}]
    tab('fact_schedule_snapshot').forEach(function (r) {
      var id = MSACT[r.activity_id]; if (!id) return;
      var s = SNAPS[r.snapshot_id] || {}, typ = s.snapshot_type || (/BL/.test(r.snapshot_id) ? 'BL' : 'UPDATE');
      if (typ !== 'UPDATE') return;
      var dd = d10(r.data_date || s.data_date);
      (MSH[id] = MSH[id] || []).push({ snap: r.snapshot_id, dd: dd, fc: d10(r.actual_finish) || d10(r.early_finish), actual: !!d10(r.actual_finish), tf: nn(r.total_float_wd) });
    });
    Object.keys(MSH).forEach(function (k) { MSH[k].sort(function (a, b) { return a.dd < b.dd ? -1 : 1; }); });
    function msAt(id, date) { var h = MSH[id] || [], o = null; h.forEach(function (x) { if (x.dd <= date) o = x; }); return o; }
    function msPrev(id, date) { var h = (MSH[id] || []).filter(function (x) { return x.dd <= date; }); return h.length > 1 ? h[h.length - 2] : null; }

    /* IEAC(t) vs CPM forecast of the completion milestone (latest update ≤ cost cut-off) */
    CIDS.forEach(function (k) {
      var m = X.c[k], mid = COMPLETION_MS[k], s = msAt(mid, CUT);
      m.cpm_ms = mid; m.cpm_fc = s ? s.fc : null; m.cpm_dd = s ? s.dd : null;
      m.ieac_vs_cpm_days = m.ieac_date && m.cpm_fc ? days(m.ieac_date, m.cpm_fc) : null;
    });
    (function () { var s = msAt('MS-K0-02', CUT); PRJ.cpm_ms = 'MS-K0-02'; PRJ.cpm_fc = s ? s.fc : null; PRJ.ieac_vs_cpm_days = PRJ.ieac_date && PRJ.cpm_fc ? days(PRJ.ieac_date, PRJ.cpm_fc) : null; })();

    /* ---------- EAC projection & ETC time-phasing (D-07) ---------- */
    function projection(S, m, finish) {
      var etc = m.eac - m.ac, fut = [], tot = 0, cutI = S.months.indexOf(CUT);
      for (var i = cutI + 1; i < S.months.length; i++) { var inc = S.pv[i] - S.pv[i - 1]; fut.push([S.months[i], inc]); tot += inc; }
      var pmbFinish = fut.length ? fut[fut.length - 1][0] : CUT;
      var F = finish && finish > CUT ? finish : pmbFinish;
      var pts = [[0, 0]], run = 0, span = days(pmbFinish, CUT) || 1;
      fut.forEach(function (x) { run += x[1]; pts.push([days(x[0], CUT) / span, tot ? run / tot : 1]); });
      function G(tau) {
        if (tau <= 0) return 0; if (tau >= 1) return 1;
        for (var j = 1; j < pts.length; j++) if (pts[j][0] >= tau) { var a = pts[j - 1], b = pts[j]; return a[1] + (b[1] - a[1]) * (tau - a[0]) / ((b[0] - a[0]) || 1); }
        return 1;
      }
      var out = [], spanF = days(F, CUT) || 1, me = meAdd(CUT, 1), prev = 0, guard = 0;
      while (guard++ < 240) {
        var tau = Math.min(1, days(me, CUT) / spanF), g = G(tau), cum = etc * g;
        out.push({ month: me, etc_m: cum - prev, ac_fc_cum: m.ac + cum }); prev = cum;
        if (tau >= 1) break; me = meAdd(me, 1);
      }
      return { etc: etc, finish: F, pmb_finish: pmbFinish, months: out };
    }
    var PROJ = { c: {} };
    CIDS.forEach(function (k) { PROJ.c[k] = projection(SER.c[k], X.c[k], X.c[k].cpm_fc); });
    (function () {   // project projection = Σ contract projections
      var mm = {}; CIDS.forEach(function (k) { PROJ.c[k].months.forEach(function (x) { mm[x.month] = (mm[x.month] || 0) + x.etc_m; }); });
      var ks = Object.keys(mm).sort(), run = PRJ.ac;
      PROJ.p = { etc: PRJ.eac - PRJ.ac, finish: ks[ks.length - 1], months: ks.map(function (k) { run += mm[k]; return { month: k, etc_m: mm[k], ac_fc_cum: run }; }) };
    })();

    /* ---------- funnel at cost cut-off (single counting) ---------- */
    var VO = tab('fact_vo'), TR = tab('fact_trend'), CL = tab('fact_claim_eot'), EVT = tab('fact_event'), RK = tab('fact_risk');
    var EVTD = {}; EVT.forEach(function (e) { EVTD[e.event_id] = e; });
    function voStage(v, at) {
      var st = EVM.voStatusAt({ status: v.status, status_date: d10(v.status_date), submission_date: d10(v.submission_date) }, at);
      if (st == null) return 'after';
      if (st === 'APPROVED') return 'vo_approved';
      if (st === 'PENDING' || st === 'PROPOSED' || st === 'SUBMITTED') return 'vo_pending';
      return 'rejected';
    }
    var VOD = {}; VO.forEach(function (v) { VOD[v.vo_no] = v; });
    function trStage(t, at) {
      if (d10(t.raised_date) > at) return 'after';
      if (t.status === 'CONVERTED_VO') { var v = VOD[t.vo_no]; if (v && voStage(v, at) !== 'after') return 'converted'; return 'trend'; }
      if (t.status === 'REJECTED') return 'rejected';
      if (t.status === 'CLOSED_NO_IMPACT') return 'closed';
      return 'trend';
    }
    function prob(t) { var p = n(t.probability_pct); return p > 1 ? p / 100 : p; }
    function clStage(c, at) {
      var st = c.status, det = d10(c.determination_date), fdc = d10(c.fdc_date), noc = d10(c.noc_date);
      if (st === 'LAPSED') return noc && noc <= at ? 'lapsed' : 'after';
      if (st === 'AGREED' || st === 'DETERMINED') { if (det && det <= at) return 'in_eac'; if (fdc && fdc <= at) return 'exposure'; if (noc && noc <= at) return 'exposure'; return 'after'; }
      if (noc && noc <= at) return 'exposure';
      return 'after';
    }
    function funnel(at) {
      var F = { items: [], vo_approved: {}, vo_pending: {}, trends_in: {}, trends_exp: {}, claims_in: {}, claims_exp: {}, rejected: [], after: [], linkedEvent: {} };
      CIDS.forEach(function (k) { ['vo_approved', 'vo_pending', 'trends_in', 'trends_exp', 'claims_in', 'claims_exp'].forEach(function (s) { F[s][k] = 0; }); });
      VO.forEach(function (v) {
        var s = voStage(v, at), k = v.contract_id, val = s === 'vo_approved' ? n(v.approved_usd) : n(v.claimed_usd) * (s === 'vo_pending' ? P.pending_vo_factor : 1);
        var it = { type: 'VO', id: v.vo_no, contract: k, title: v.title, stage: s, value: val, claimed: n(v.claimed_usd), approved: nn(v.approved_usd), days_claimed: nn(v.claimed_days), days_approved: nn(v.approved_days), status: v.status, status_date: d10(v.status_date), submission: d10(v.submission_date), approval: d10(v.approval_date), instruction: d10(v.instruction_date), ca_id: v.ca_id, milestone: v.milestone_id, event: v.event_id, trend: v.trend_no, bcr: v.bcr_ref };
        F.items.push(it);
        if (s === 'vo_approved' || s === 'vo_pending') F[s][k] += val;   // a VO is a separate instructed change: not netted against claims
        else if (s === 'rejected') F.rejected.push(it); else if (s === 'after') F.after.push(it);
      });
      TR.forEach(function (t) {
        var s = trStage(t, at), k = t.contract_id, p = prob(t), val = n(t.cost_est_usd), inE = s === 'trend' && p >= P.trend_in_eac_p;
        var it = { type: 'TREND', id: t.trend_no, contract: k, title: t.title, stage: s === 'trend' ? (inE ? 'trend_in_eac' : 'trend_exposure') : s, value: val, p: p, raised: d10(t.raised_date), status: t.status, vo: t.vo_no, risk: t.risk_id, event: t.event_id, trend_type: t.trend_type, ca_id: t.ca_id };
        F.items.push(it);
        if (s === 'trend') { if (inE) { F.trends_in[k] += val; if (t.event_id) F.linkedEvent[t.event_id] = (F.linkedEvent[t.event_id] || 0) + val; } else F.trends_exp[k] += val; }
        else if (s === 'rejected') F.rejected.push(it); else if (s === 'after') F.after.push(it);
      });
      CL.forEach(function (c) {
        var s = clStage(c, at), k = c.contract_id, linked = F.linkedEvent[c.event_id] || 0;
        var val = s === 'in_eac' ? Math.max(0, n(c.cost_determined_usd) - linked) : s === 'exposure' ? Math.max(0, n(c.cost_claimed_usd) - linked) : n(c.cost_claimed_usd);
        var it = { type: 'CLAIM', id: c.claim_id, contract: k, stage: s === 'in_eac' ? 'claim_in_eac' : s === 'exposure' ? 'claim_exposure' : s, value: val, linked: linked, status: c.status, event: c.event_id, milestone: c.milestone_id, eot_claimed: nn(c.eot_claimed_d), eot_determined: nn(c.eot_determined_d), cost_claimed: n(c.cost_claimed_usd), cost_determined: nn(c.cost_determined_usd), agree_deadline: d10(c.agree_deadline), determ_deadline: d10(c.determ_deadline), determination: d10(c.determination_date), noc: d10(c.noc_date), fdc: d10(c.fdc_date), time_bar: c.time_bar_status, sub_clause: c.sub_clause_basis };
        F.items.push(it);
        if (s === 'in_eac') F.claims_in[k] += val; else if (s === 'exposure') F.claims_exp[k] += val; else if (s === 'after') F.after.push(it);
      });
      return F;
    }
    var FC = funnel(CUT), FD = funnel(DD);

    /* risks at cost cut-off */
    var rMonth = CUT, rRows = RK.filter(function (r) { return d10(r.month_end) === rMonth; });
    var DRK = {}; tab('dim_risk').forEach(function (r) { DRK[r.risk_id] = r; });
    var riskLink = {};
    FC.items.forEach(function (it) { if (it.type === 'TREND' && it.risk && it.stage !== 'rejected' && it.stage !== 'closed' && it.stage !== 'after') riskLink[it.risk] = (riskLink[it.risk] ? riskLink[it.risk] + ', ' : '') + it.id; });
    EVT.forEach(function (e) {
      if (!e.risk_id) return;
      var on = d10(e.awareness_date) || d10(e.start_date);
      if (on && on <= CUT) riskLink[e.risk_id] = (riskLink[e.risk_id] ? riskLink[e.risk_id] + ', ' : '') + e.event_id + (e.responsible_party === 'CONTRACTOR' ? ' (contractor-borne)' : '');
    });
    var OPEN = ['OPEN', 'MITIGATING'];
    var risks = rRows.map(function (r) {
      var p = n(r.probability_pct); if (p > 1) p /= 100;
      var d = DRK[r.risk_id] || {};
      return { id: r.risk_id, title: d.title || r.risk_id, category: d.category || '', contract: r.contract_id, status: r.status, p: p, p_score: nn(r.p_score), i_score: nn(r.i_score), min: n(r.cost_min_usd), ml: n(r.cost_ml_usd), max: n(r.cost_max_usd), emv: p * n(r.cost_ml_usd), emv_ds: n(r.emv_usd), link: riskLink[r.risk_id] || null, milestone: d.milestone_id || null };
    }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    risks.forEach(function (r) {
      r.open = OPEN.indexOf(r.status) >= 0;
      r.in_eac = r.link ? 'Linked – ' + r.link : r.status === 'REALISED' ? 'Realised – in waterfall' : r.open ? 'No – exposure' : 'Closed';
      r.in_mc = r.open && !r.link;
      r.realised_step = r.status === 'REALISED' && !r.link;
    });
    var trendExp = FC.items.filter(function (it) { return it.stage === 'trend_exposure'; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    var mcSet = risks.filter(function (r) { return r.in_mc; }).map(function (r) { return { id: r.id, title: r.title, p: r.p, min: r.min, ml: r.ml, max: r.max, kind: 'RISK', contract: r.contract }; })
      .concat(trendExp.map(function (t) { return { id: t.id, title: t.title, p: t.p, min: t.value, ml: t.value, max: t.value, kind: 'TREND', contract: t.contract }; }));
    var MC = EVM.mc({ risks: mcSet, iterations: P.mc_iterations, seed: P.mc_seed, keepSamples: true });
    var hist = EVM.histogram(MC.sorted, 40);

    /* ---------- waterfall per contract & project ---------- */
    var FX = {}; tab('fact_forex').forEach(function (r) { if (d10(r.month_end) <= CUT) FX[r.contract_id] = (FX[r.contract_id] || 0) - n(r.fx_variance_usd); });
    var realK = {}; risks.forEach(function (r) { if (r.realised_step) realK[r.contract] = (realK[r.contract] || 0) + r.ml; });
    var STEP_LABEL = { vo_approved: 'VO approved', vo_pending: 'VO pending', trends: 'Trends (p ≥ 0.5)', claims: 'Claims agreed / determined', realised_risk: 'Realised risk', productivity: 'Productivity / performance loss', forex: 'Forex' };
    function stepsFor(k) {
      var c = X.c[k], prod = lstk[k] ? 0 : (c.cpi ? c.bac / c.cpi - c.bac : 0);
      return [['vo_approved', FC.vo_approved[k]], ['vo_pending', FC.vo_pending[k]], ['trends', FC.trends_in[k]], ['claims', FC.claims_in[k]], ['realised_risk', realK[k] || 0], ['productivity', prod], ['forex', FX[k] || 0]]
        .map(function (s) { return { key: s[0], label: STEP_LABEL[s[0]], value: s[1] || 0 }; });
    }
    var WF = { c: {} };
    CIDS.forEach(function (k) { var w = EVM.waterfall({ base: n(CON[k].afe_usd), eac: X.c[k].eac, steps: stepsFor(k) }); w.base = n(CON[k].afe_usd); w.eac = X.c[k].eac; w.steps = stepsFor(k); WF.c[k] = w; });
    (function () {
      var st = Object.keys(STEP_LABEL).map(function (key) { return { key: key, label: STEP_LABEL[key], value: sum(CIDS, function (k) { var s = WF.c[k].steps.filter(function (x) { return x.key === key; })[0]; return s ? s.value : 0; }) }; });
      var base = sum(CIDS, function (k) { return n(CON[k].afe_usd); });
      var w = EVM.waterfall({ base: base, eac: PRJ.eac, steps: st }); w.base = base; w.eac = PRJ.eac; w.steps = st; WF.p = w;
    })();

    /* ---------- lens a: cost summary per contract + contingency ---------- */
    var LED = tab('fact_contingency');
    var initial = sum(LED.filter(function (t) { return t.txn_type === 'INITIAL'; }), function (t) { return n(t.amount_usd); });
    var drawK = {}; LED.forEach(function (t) { if (t.txn_type !== 'INITIAL' && d10(t.txn_date) <= CUT && t.contract_id) drawK[t.contract_id] = (drawK[t.contract_id] || 0) - n(t.amount_usd); });
    var COMM = {}; tab('fact_commitment').forEach(function (r) { if (d10(r.txn_date || r.month_end) <= CUT) COMM[r.contract_id] = (COMM[r.contract_id] || 0) + n(r.amount_usd_eq || r.amount_usd); });
    var A = { c: {} };
    CIDS.forEach(function (k) {
      var c = X.c[k], afe = n(CON[k].afe_usd), dd = drawK[k] || 0;
      var comm = lstk[k] ? n(CON[k].aca_usd) + FC.vo_approved[k] : (COMM[k] != null ? COMM[k] : null);
      A.c[k] = { afe: afe, drawdown: dd, cb: afe + dd, commitment: comm, commitment_src: lstk[k] ? 'ACA + approved VO' : 'Purchase and service orders', commitment_ds: COMM[k] != null ? COMM[k] : null,
        pct_committed: comm == null ? null : div(comm, afe), incurred: c.ac, certified: c.cert, accrual: c.ac - c.cert, pct_incurred: div(c.ac, c.eac),
        etc: c.eac - c.ac, eac: c.eac, eac_vs_afe: div(c.eac - afe, afe), rag_afe: EVM.rag.afe(div(c.eac - afe, afe)), headroom: afe - c.eac, unfunded: c.eac - (afe + dd), eac_prev: c.eac_prev, d_eac: c.d_eac };
    });
    var afeContracts = sum(CIDS, function (k) { return n(CON[k].afe_usd); }), afeProject = afeContracts + initial;
    var cbTot = sum(CIDS, function (k) { return A.c[k].cb; });
    var CONT = EVM.contingency({ ledger: LED.map(function (t) { return { cont_txn_id: t.cont_txn_id, txn_date: d10(t.txn_date), txn_type: t.txn_type, amount_usd: n(t.amount_usd), balance_after_usd: t.balance_after_usd }; }), cutoff: CUT, afe: afeProject, cb: cbTot, eac: PRJ.eac, p80: MC.p80 });
    CONT.progress = PRJ.pct_complete; CONT.rag_cont = EVM.rag.cont(CONT.drawdownPct, PRJ.pct_complete); CONT.p50 = MC.p50; CONT.mean = MC.mean;
    CONT.balance_dd = (function () { var b = null; LED.slice().sort(function (a, b2) { return d10(a.txn_date) + a.cont_txn_id < d10(b2.txn_date) + b2.cont_txn_id ? -1 : 1; }).forEach(function (t) { if (d10(t.txn_date) <= DD) b = n(t.balance_after_usd); }); return b; })();
    CONT.after_cutoff_movement = CONT.balance_dd == null ? 0 : CONT.balance_dd - CONT.rc;
    CONT.timeline = LED.slice().sort(function (a, b) { return d10(a.txn_date) + a.cont_txn_id < d10(b.txn_date) + b.cont_txn_id ? -1 : 1; }).map(function (t) { return { id: t.cont_txn_id, date: d10(t.txn_date), type: t.txn_type, contract: t.contract_id || '', amount: n(t.amount_usd), balance: n(t.balance_after_usd), ref: t.source_ref || '', after: d10(t.txn_date) > CUT }; });
    A.p = { afe: afeProject, afe_contracts: afeContracts, contingency_initial: initial, cb: cbTot, rc: CONT.rc, commitment: sum(CIDS, function (k) { return A.c[k].commitment || 0; }), incurred: PRJ.ac, certified: PRJ.cert, accrual: PRJ.ac - PRJ.cert, etc: PRJ.eac - PRJ.ac, eac: PRJ.eac,
      eac_vs_afe: div(PRJ.eac - afeProject, afeProject), rag_afe: EVM.rag.afe(div(PRJ.eac - afeProject, afeProject)), headroom: afeProject - PRJ.eac, unfunded: PRJ.eac - cbTot, drawdown: CONT.drawdown, pct_incurred: div(PRJ.ac, PRJ.eac), eac_prev: PRJ.eac_prev, d_eac: PRJ.d_eac };
    A.p.pct_committed = div(A.p.commitment, afeProject);

    /* EAC trend (12 months) and movement bridge (previous month → cut-off) */
    var EAC_T = []; for (var i = P.eac_trend_months - 1; i >= 0; i--) {
      var me = meAdd(CUT, -i), rows = EACM[me] || [], o = { month: me, total: 0 }, have = {};
      CIDS.forEach(function (k) { o[k] = 0; });
      rows.forEach(function (r) { if (!(r.contract_id in o)) return; have[r.ca_id] = 1; o.total += n(r.eac_usd_official); o[r.contract_id] += n(r.eac_usd_official); });
      Object.keys(CA).forEach(function (id) { var c = CA[id]; if (!have[id] && (c.contract in o)) { o[c.contract] += c.bac; o.total += c.bac; } });   // no EAC row yet → BAC (same rule as the cut-off roll-up)
      EAC_T.push(o);
    }
    var fPrev = funnel(PREV);
    var BR = (function () {
      var drv = [['vo_approved', 'VO approved'], ['vo_pending', 'VO pending'], ['trends_in', 'Trends (p ≥ 0.5)'], ['claims_in', 'Claims agreed / determined']];
      var rows = drv.map(function (d) { var o = { driver: d[1], key: d[0], total: 0 }; CIDS.forEach(function (k) { o[k] = (FC[d[0]][k] || 0) - (fPrev[d[0]][k] || 0); o.total += o[k]; }); return o; });
      var other = { driver: 'CAM re-estimate / other (not linked to a recorded change)', key: 'other', total: 0 };
      CIDS.forEach(function (k) { other[k] = X.c[k].d_eac - sum(rows, function (r) { return r[k]; }); other.total += other[k]; });
      rows.push(other);
      var tot = { driver: 'EAC movement', key: 'total', total: PRJ.d_eac }; CIDS.forEach(function (k) { tot[k] = X.c[k].d_eac; }); rows.push(tot);
      return { from: PREV, to: CUT, rows: rows };
    })();

    /* ---------- lens b: contract value EVM (USD · cost cut-off) ---------- */
    var IPC = tab('fact_ipc_payment'), certIPC = {};
    IPC.forEach(function (l) { if (d10(l.period_end) <= CUT && (l.line_type === 'MILESTONE' || l.line_type === 'ADJUSTMENT')) certIPC[l.contract_id] = (certIPC[l.contract_id] || 0) + n(l.certified_usd); });
    var LB = {};
    CIDS.forEach(function (k) {
      var c = X.c[k];
      if (!lstk[k]) { LB[k] = { kind: 'performance', bac: c.bac, pv: c.pv, ev: c.ev, ac: c.ac, spi: c.spi, cpi: c.cpi, note: 'Owner / reimbursable scope: EVM on performance, CPI = cost efficiency borne by Company' }; return; }
      var cvo = EVM.contractValue({ aca: n(CON[k].aca_usd), bac: c.bac, cutoff: CUT, vos: VO.filter(function (v) { return v.contract_id === k; }).map(function (v) { return { status: v.status, status_date: d10(v.status_date), submission_date: d10(v.submission_date), approved_usd: n(v.approved_usd) }; }) });
      var pvp = div(c.pv, c.bac), evp = div(c.ev, c.bac), pvB = pvp * cvo.cv, evB = evp * cvo.cv;
      var cert = certIPC[k] != null ? certIPC[k] : c.cert;
      var ce = EVM.certification({ evB: evB, certified: cert, cv: cvo.cv });
      LB[k] = { kind: 'contract', aca: cvo.aca, vo_approved: cvo.vo, cv: cvo.cv, ub: cvo.ub, bac: c.bac, pv_pct: pvp, ev_pct: evp, pv_b: pvB, ev_b: evB, sv_b: evB - pvB, spi_b: div(evB, pvB), spi_pmb: c.spi,
        certified: cert, cert_src: certIPC[k] != null ? 'fact_ipc_payment (MILESTONE + ADJUSTMENT)' : 'fact_evm_monthly.certified_usd_cum', accrual: ce.accrual, ac_b: ce.acB, cpi_b: ce.cpiB, gap: ce.gap, gap_pct: ce.gapPct, over: ce.over,
        ac_pmb: c.ac, cpi_pmb: c.cpi, ac_gt_ev: c.ac > c.ev + 0.5 };
    });

    /* ---------- reporting CA table, VAR (USD) ---------- */
    var VAR = [];
    var relBy = { vo: by(VO, function (v) { return CA[v.ca_id] ? CA[v.ca_id].rca : '?'; }), tr: by(TR, function (t) { return CA[t.ca_id] ? CA[t.ca_id].rca : '?'; }) };
    var CAUSE = { SCOPE: 'Scope change', ESTIMATE: 'Estimating', PRICE: 'Vendor & material', QUANTITY: 'Design maturity', PRODUCTIVITY: 'Productivity', SCHEDULE: 'Interface', RISK_REALISED: 'Other',
      VENDOR_LATE: 'Vendor & material', CONTRACTOR_PRODUCTIVITY: 'Productivity', QUALITY_REWORK: 'Productivity', ADVERSE_CLIMATE: 'Weather & site', VARIATION: 'Client-caused', OTHER_CONTRACTOR: 'Interface', AUTHORITY_DELAY: 'Other', UNFORESEEABLE_PHYSICAL: 'Weather & site', SUBCON_PERFORMANCE: 'Subcontractor' };
    RIDS.forEach(function (r) {
      var m = X.r[r]; if (!m) return;
      var v = EVM.varCheck({ m: m, thresholds: P.var_thr });
      m.var_required = v.required && Math.abs(m.cv || 0) >= P.var_floor_usd; m.triggers = v.triggers;
      if (!m.var_required) return;
      var rel = [];
      (relBy.vo[r] || []).forEach(function (x) { if (voStage(x, CUT) !== 'after') rel.push({ type: 'VO', id: x.vo_no, cause: CAUSE.VARIATION, val: n(x.approved_usd) || n(x.claimed_usd) }); });
      (relBy.tr[r] || []).forEach(function (x) { if (trStage(x, CUT) === 'trend') rel.push({ type: 'TREND', id: x.trend_no, cause: CAUSE[x.trend_type] || 'Other', val: n(x.cost_est_usd) }); });
      var cats = {}; rel.forEach(function (x) { cats[x.cause] = (cats[x.cause] || 0) + Math.abs(x.val); });
      var top = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; });
      VAR.push({ var_id: 'VAR-' + CUT.slice(0, 7) + '-' + r.slice(3), ca: r, contract: RCA[r].contract, lens: 'USD · PMB', period: CUT.slice(0, 7), triggers: v.triggers,
        cum: { sv: m.sv, svp: m.svp, cv: m.cv, cvp: m.cvp, spi: m.spi, cpi: m.cpi }, month: { sv: m.ev_m - m.pv_m, cv: m.ev_m - m.ac_m, spi: m.spi_m, cpi: m.cpi_m },
        cause_category: top.length ? top[0] : 'CAM input required', cause: top.length ? top.join(' / ') + ' – see ' + rel.map(function (x) { return x.id; }).join(', ') : 'CAM input required',
        related: rel.map(function (x) { return x.type + ' ' + x.id; }), d_eac: m.d_eac, vac: m.vac, svt: m.svt, corrective_action: 'CAM input required', owner: Object.keys(RCA[r].cams).join(', '), due: 'CAM input required',
        eac_proposal: 'CAM input required', approval: 'CAM → Project Controls Manager', status: 'Draft' });
    });

    /* ---------- lens c: MH EVM K1 (progress & manpower cut-off) ---------- */
    var LC = null;
    if (avail('fact_productivity') && avail('fact_pv_weekly')) {
      var PROD = tab('fact_productivity').filter(function (r) { return r.contract_id === 'K1'; });
      var PVW = tab('fact_pv_weekly').filter(function (r) { return r.contract_id === 'K1'; });
      var last = {}; PROD.forEach(function (r) { var w = d10(r.week_ending); if (w <= DD && (!last[r.wp_id] || w > last[r.wp_id].w)) last[r.wp_id] = { w: w, e: n(r.earned_mh_cum), a: n(r.actual_mh_cum) }; });
      var bcws = {}, pvwk = {};
      PVW.forEach(function (r) { var w = d10(r.week_ending), k = WP2R[r.wp_id] || 'CA-K1-?'; pvwk[w] = (pvwk[w] || 0) + n(r.pv_mh_wk); if (w <= DD) bcws[k] = (bcws[k] || 0) + n(r.pv_mh_wk); });
      var bcwp = {}, acwp = {}; Object.keys(last).forEach(function (wp) { var k = WP2R[wp] || 'CA-K1-?'; bcwp[k] = (bcwp[k] || 0) + last[wp].e; acwp[k] = (acwp[k] || 0) + last[wp].a; });
      var rows = RIDS.filter(function (r) { return RCA[r].contract === 'K1'; }).map(function (r) {
        var e = EVM.eac({ bac: RCA[r].bac_mh, pv: bcws[r] || 0, ev: bcwp[r] || 0, ac: acwp[r] || 0 });
        var o = { ca: r, label: RCA[r].label, bac: RCA[r].bac_mh, bcws: bcws[r] || 0, bcwp: bcwp[r] || 0, acwp: acwp[r] || 0, sv: e.sv, cv: e.cv, svp: e.svp, cvp: e.cvp, spi: e.spi, cpi: e.cpi, eac: e.eac2, vac: e.eac2 == null ? null : RCA[r].bac_mh - e.eac2, tcpi_bac: e.tcpiBac };
        o.vacp = div(o.vac, o.bac); var v = EVM.varCheck({ m: o, thresholds: P.var_thr }); o.var_required = v.required; o.triggers = v.triggers; o.rag_spi = EVM.rag.idx(o.spi); o.rag_cpi = EVM.rag.idx(o.cpi);
        return o;
      });
      var t = { bac: sum(rows, function (r) { return r.bac; }), bcws: sum(rows, function (r) { return r.bcws; }), bcwp: sum(rows, function (r) { return r.bcwp; }), acwp: sum(rows, function (r) { return r.acwp; }) };
      var e = EVM.eac({ bac: t.bac, pv: t.bcws, ev: t.bcwp, ac: t.acwp });
      t.sv = e.sv; t.cv = e.cv; t.svp = e.svp; t.cvp = e.cvp; t.spi = e.spi; t.cpi = e.cpi; t.eac = e.eac2; t.vac = t.bac - e.eac2; t.vacp = div(t.vac, t.bac); t.tcpi_bac = e.tcpiBac; t.overrun_pct = div(e.eac2, t.bac) - 1;
      var wk = Object.keys(pvwk).sort(), cum = 0, pvc = wk.map(function (w) { cum += pvwk[w]; return cum; }), s0 = 0; while (s0 < pvc.length && pvc[s0] <= 0) s0++;
      wk = wk.slice(s0); pvc = pvc.slice(s0);
      var at = 0; wk.forEach(function (w, i) { if (w <= DD) at = i + 1; });
      var pd = pvc.length; for (var j = 0; j < pvc.length; j++) if (pvc[j] >= t.bac - 0.5) { pd = j + 1; break; }
      var es = EVM.es(pvc, t.bcwp, at, pd); t.es_wk = es.es; t.at_wk = at; t.pd_wk = pd; t.svt_wk = es.svt; t.spit = es.spit; t.ieact_wk = es.ieact;
      t.rag_spi = EVM.rag.idx(t.spi); t.rag_cpi = EVM.rag.idx(t.cpi);
      // weekly curve (from first PV week to data date) + EAC (MH) projection marker
      var byW = {}; PROD.forEach(function (r) { var w = d10(r.week_ending); if (w <= DD) { var o = byW[w] || (byW[w] = { e: 0, a: 0 }); o.e += n(r.earned_mh_wk); o.a += n(r.actual_mh_wk); } });
      var ce = 0, ca = 0, curve = wk.filter(function (w) { return w <= DD; }).map(function (w, i) { var b = byW[w] || { e: 0, a: 0 }; ce += b.e; ca += b.a; return { week: w, bcws: pvc[i], bcwp: ce, acwp: ca }; });
      LC = { asof: DD, rows: rows, total: t, curve: curve, pv_weeks: wk, pv_cum: pvc, contractor_var: rows.filter(function (r) { return r.var_required; }).map(function (r) { return { var_id: 'CVAR-' + DD.slice(0, 7) + '-' + r.ca.slice(3), ca: r.ca, lens: 'MH · K1 contractor', triggers: r.triggers, spi: r.spi, cpi: r.cpi, svp: r.svp, cvp: r.cvp, cause: 'Contractor input required', status: 'Draft' }; }) };
    }

    /* ---------- productivity: PI 4-wk blocks & measured mile (K1) ---------- */
    var MM = null;
    if (avail('fact_productivity')) {
      var weekly = {}; tab('fact_productivity').forEach(function (r) { if (r.contract_id !== 'K1') return; var w = d10(r.week_ending); if (w > DD) return; var o = weekly[w] || (weekly[w] = { e: 0, a: 0 }); o.e += n(r.earned_mh_wk); o.a += n(r.actual_mh_wk); });
      var wks = Object.keys(weekly).sort();
      var ev5 = EVT.filter(function (e) { return e.contract_id === 'K1' && /PRODUCTIVITY/.test(e.event_category || '') && d10(e.start_date) && d10(e.start_date) <= DD; })
        .sort(function (a, b) { return d10(a.start_date) < d10(b.start_date) ? -1 : 1; });
      var trP = TR.filter(function (t) { return t.contract_id === 'K1' && t.trend_type === 'PRODUCTIVITY' && t.event_id; })[0];
      var evI = trP && EVTD[trP.event_id] ? EVTD[trP.event_id] : ev5[0];
      if (evI && wks.length) {
        var iStart = fri(d10(evI.start_date));
        var imp = wks.filter(function (w) { return w >= iStart; }), pre = wks.filter(function (w) { return w < iStart; });
        var blocks = []; for (var b = pre.length; b - 4 >= 0 && blocks.length < 13; b -= 4) { var ws = pre.slice(b - 4, b), e4 = sum(ws, function (w) { return weekly[w].e; }), a4 = sum(ws, function (w) { return weekly[w].a; }); if (a4 > 0) blocks.push({ from: ws[0], to: ws[3], earned: e4, actual: a4, pi: e4 / a4 }); }
        var best = blocks.slice().sort(function (a, b2) { return b2.pi - a.pi || (a.to < b2.to ? 1 : -1); })[0];
        var ie = sum(imp, function (w) { return weekly[w].e; }), ia = sum(imp, function (w) { return weekly[w].a; });
        if (best) {
          var mm = EVM.measuredMile({ unimpacted: { earned: best.earned, actual: best.actual }, impacted: { earned: ie, actual: ia } });
          MM = { contract: 'K1', event: evI.event_id, event_title: evI.title, trend: trP ? trP.trend_no : null, impacted_from: imp[0], impacted_to: imp[imp.length - 1], impacted_weeks: imp.length, unimpacted_from: best.from, unimpacted_to: best.to, unimpacted: best, impacted: { earned: ie, actual: ia, pi: div(ie, ia) }, pi_u: mm.piU, expected: mm.expected, lop_mh: mm.lop, blocks: blocks.reverse(), usd_company: 0, bearer: 'Contractor (LSTK) – USD only if compensable' };
        }
      }
      // PI 4-wk blocks backward from data date (D-11)
      var pi4 = []; for (var q = wks.length; q - 4 >= 0 && pi4.length < 13; q -= 4) { var w4 = wks.slice(q - 4, q); pi4.push({ to: w4[3], pi: div(sum(w4, function (w) { return weekly[w].e; }), sum(w4, function (w) { return weekly[w].a; })) }); }
      M.pi4_blocks = pi4.reverse();
    }

    /* ---------- manpower histogram & POB ---------- */
    var MP = null;
    if (avail('fact_manpower')) {
      var from = addDays(DD, -7 * 51), wk2 = {}, locs = {};
      tab('fact_manpower').forEach(function (r) { var w = d10(r.week_ending); if (w < from || w > DD) return; var o = wk2[w] || (wk2[w] = { plan: 0, act: 0, loc: {} }); o.plan += n(r.headcount_plan); o.act += n(r.headcount_avg); o.loc[r.location_code] = (o.loc[r.location_code] || 0) + n(r.headcount_avg); locs[r.location_code] = 1; });
      var W = Object.keys(wk2).sort(), peak = null; W.forEach(function (w) { if (!peak || wk2[w].act > wk2[peak].act) peak = w; });
      MP = { weeks: W.map(function (w) { return { week: w, plan: wk2[w].plan, actual: wk2[w].act, loc: wk2[w].loc }; }), locations: Object.keys(locs).sort(), peak_week: peak, peak: peak ? wk2[peak].act : null, last: W.length ? wk2[W[W.length - 1]] : null };
      if (MP.last) { MP.ratio = div(MP.last.act, MP.last.plan); MP.rag = EVM.rag.mpw(MP.ratio); }
    }
    var POB = null;
    if (avail('fact_marine_ops')) {
      var day = {}; tab('fact_marine_ops').forEach(function (r) { var d = d10(r.op_date); if (d > DD) return; day[d] = (day[d] || 0) + n(r.pob); });
      var wk3 = {}; Object.keys(day).forEach(function (d) { var w = fri(d); wk3[w] = Math.max(wk3[w] || 0, day[d]); });
      var W3 = Object.keys(wk3).sort().filter(function (w) { return w >= addDays(DD, -7 * 51); });
      POB = { weeks: W3.map(function (w) { return { week: w, pob: wk3[w] }; }), peak: W3.length ? Math.max.apply(null, W3.map(function (w) { return wk3[w]; })) : null };
    }

    /* ---------- change & trend page (cost cut-off) ---------- */
    var pend = FC.items.filter(function (it) { return it.type === 'VO' && it.stage === 'vo_pending'; });
    pend.forEach(function (it) { it.age = days(CUT, it.submission || it.status_date); });
    var buckets = [['0–30', 0, 30], ['31–60', 31, 60], ['61–90', 61, 90], ['> 90', 91, 1e9]].map(function (b) { var xs = pend.filter(function (it) { return it.age >= b[1] && it.age <= b[2]; }); return { bucket: b[0], count: xs.length, usd: sum(xs, function (x) { return x.value; }) }; });
    var appr = FC.items.filter(function (it) { return it.type === 'VO' && it.stage === 'vo_approved' && it.approval && it.submission; });
    var trRaised = TR.filter(function (t) { return d10(t.raised_date) <= CUT; }), trConv = FC.items.filter(function (it) { return it.type === 'TREND' && it.stage === 'converted'; });
    var riskOpen = risks.filter(function (r) { return r.open; });
    var CHG = {
      funnel: [
        { stage: 'Risk (open, not promoted)', count: riskOpen.filter(function (r) { return !r.link; }).length, usd: sum(riskOpen.filter(function (r) { return !r.link; }), function (r) { return r.emv; }), basis: 'EMV' },
        { stage: 'Trend', count: FC.items.filter(function (it) { return it.type === 'TREND' && /^trend_/.test(it.stage); }).length, usd: sum(FC.items.filter(function (it) { return it.type === 'TREND' && /^trend_/.test(it.stage); }), function (it) { return it.value; }), basis: 'Estimate' },
        { stage: 'VO pending', count: pend.length, usd: sum(pend, function (it) { return it.value; }), basis: 'Claimed × 1.0' },
        { stage: 'VO approved', count: FC.items.filter(function (it) { return it.stage === 'vo_approved'; }).length, usd: sum(CIDS, function (k) { return FC.vo_approved[k]; }), basis: 'Approved' },
        { stage: 'In EAC', count: FC.items.filter(function (it) { return /vo_approved|vo_pending|trend_in_eac|claim_in_eac/.test(it.stage); }).length, usd: sum(CIDS, function (k) { return FC.vo_approved[k] + FC.vo_pending[k] + FC.trends_in[k] + FC.claims_in[k]; }), basis: 'Waterfall steps' }
      ],
      rejected: { count: FC.rejected.length, usd: sum(FC.rejected, function (it) { return it.claimed != null ? it.claimed : it.value; }) },
      pending_usd: sum(pend, function (it) { return it.value; }), pending_pct_afe: div(sum(pend, function (it) { return it.value; }), afeProject),
      aged_gt90: pend.filter(function (it) { return it.age > 90; }).length, aged_gt90_usd: sum(pend.filter(function (it) { return it.age > 90; }), function (it) { return it.value; }),
      median_cycle_days: median(appr.map(function (it) { return days(it.approval, it.submission); })),
      trend_conversion: div(trConv.length, trRaised.length), trends_raised: trRaised.length, trends_converted: trConv.length,
      aging: buckets, items: FC.items, after: FC.after
    };

    /* ---------- cash flow (cost cut-off) ---------- */
    var CF = null;
    if (avail('fact_ipc_payment') || avail('fact_cashflow')) {
      var ipcs = {}; IPC.forEach(function (l) {
        var o = ipcs[l.ipc_no] || (ipcs[l.ipc_no] = { ipc: l.ipc_no, contract: l.contract_id, period_end: d10(l.period_end), issued: d10(l.ipc_issue_date), due: d10(l.payment_due_date), paid: d10(l.paid_date), statement: d10(l.statement_date), gross: 0, advance: 0, recovery: 0, retention: 0, net: 0 });
        var v = n(l.certified_usd); o.net += v;
        if (l.line_type === 'MILESTONE' || l.line_type === 'ADJUSTMENT') o.gross += v; else if (l.line_type === 'ADVANCE') o.advance += v; else if (l.line_type === 'ADVANCE_RECOVERY') o.recovery += v; else if (l.line_type === 'RETENTION') o.retention += v;
      });
      var IP = Object.keys(ipcs).sort().map(function (k) { var o = ipcs[k]; o.term_days = days(o.due, o.issued); o.days_to_pay = o.paid ? days(o.paid, o.issued) : null; o.late_days = o.paid && o.due ? days(o.paid, o.due) : null; o.in_cut = o.period_end <= CUT; o.paid_by_cut = !!o.paid && o.paid <= CUT; return o; });
      var inC = IP.filter(function (o) { return o.in_cut; });
      var CFR = tab('fact_cashflow'), act = {}, bl = {}, fc = {}, fcK = {};
      CFR.forEach(function (r) {
        var me = d10(r.month_end), v = n(r.net_payment_usd);
        if (r.cf_version === 'ACTUAL' && me <= CUT) { act[me] = (act[me] || 0) + v; }
        else if (r.cf_version === 'BL') bl[me] = (bl[me] || 0) + v;
        else if (r.cf_version === 'FORECAST' && me > CUT) { fc[me] = (fc[me] || 0) + v; (fcK[me] = fcK[me] || {})[r.contract_id] = (fcK[me][r.contract_id] || 0) + v; }
      });
      var actK0K5 = sum(CFR.filter(function (r) { return r.cf_version === 'ACTUAL' && d10(r.month_end) <= CUT && !lstk[r.contract_id]; }), function (r) { return n(r.net_payment_usd); });
      var f3 = 0, f24 = 0; Object.keys(fc).forEach(function (me) { var k = monthsDiff(CUT, me); if (k >= 1 && k <= 3) f3 += fc[me]; if (k >= 1 && k <= P.cf_forecast_months) f24 += fc[me]; });
      var mAll = {}; [act, bl, fc].forEach(function (o) { Object.keys(o).forEach(function (m) { mAll[m] = 1; }); });
      var ML = Object.keys(mAll).sort().filter(function (m) { return m <= meAdd(CUT, P.cf_forecast_months); });
      var cA = 0, cB = 0, cF = null, curve = ML.map(function (m) { cB += bl[m] || 0; if (m <= CUT) cA += act[m] || 0; else { if (cF == null) cF = cA; cF += fc[m] || 0; } return { month: m, plan_m: bl[m] || 0, actual_m: m <= CUT ? act[m] || 0 : null, plan_cum: cB, actual_cum: m <= CUT ? cA : null, forecast_cum: m > CUT ? cF : (m === CUT ? cA : null) }; });
      var f24rows = []; for (var q2 = 1; q2 <= P.cf_forecast_months; q2++) { var mm2 = meAdd(CUT, q2), o2 = { month: mm2, total: fc[mm2] || 0 }; CIDS.forEach(function (k) { o2[k] = (fcK[mm2] || {})[k] || 0; }); f24rows.push(o2); }
      CF = { certified: sum(inC, function (o) { return o.gross; }), certified_k: (function () { var o = {}; inC.forEach(function (x) { o[x.contract] = (o[x.contract] || 0) + x.gross; }); return o; })(),
        paid_ipc: sum(IP.filter(function (o) { return o.paid_by_cut; }), function (o) { return o.net; }), paid_owner_services: actK0K5,
        advance_outstanding: sum(inC, function (o) { return o.advance + o.recovery; }), retention_held: -sum(inC, function (o) { return o.retention; }),
        net_pending: sum(inC.filter(function (o) { return !o.paid_by_cut; }), function (o) { return o.net; }), fc3: f3, fc24: f24, ipc: IP, curve: curve, forecast24: f24rows,
        actual_cum: cA, plan_cum_at_cut: sum(Object.keys(bl).filter(function (m) { return m <= CUT; }), function (m) { return bl[m]; }) };
      CF.paid = CF.paid_ipc + CF.paid_owner_services;
      CF.late_ipcs = IP.filter(function (o) { return o.late_days != null && o.late_days > 0; }).length;
    }

    /* ---------- impact summary (progress cut-off) ---------- */
    var IMP = null;
    if (avail('fact_impact')) {
      var IR = tab('fact_impact').filter(function (r) { return d10(r.as_of_date) <= DD; });
      var asof = IR.reduce(function (m, r) { return d10(r.as_of_date) > m ? d10(r.as_of_date) : m; }, '');
      IR = IR.filter(function (r) { return d10(r.as_of_date) === asof; });
      var stageC = {}; FC.items.forEach(function (it) { stageC[it.type + '|' + it.id] = it.stage; });
      var stageD = {}; FD.items.forEach(function (it) { stageD[it.type + '|' + it.id] = it; });
      var evInEac = {}; FC.items.forEach(function (it) { if (it.event && /vo_approved|vo_pending|trend_in_eac|claim_in_eac/.test(it.stage)) evInEac[it.event] = (evInEac[it.event] ? evInEac[it.event] + ', ' : '') + it.id; });
      SNAP_PREV = (function () { var s = msPrev('MS-K1-18', DD); return s ? s.dd : null; })();
      function cls(bp, k) {
        if (bp === 'EMPLOYER') return { bearer: 'Company', cls: 'EC' };
        if (bp === 'CONTRACTOR') return { bearer: 'Contractor', cls: 'NE' };
        if (bp === 'NEUTRAL') return { bearer: 'Neutral', cls: 'EN' };
        if (/^K\d$/.test(bp || '')) return bp === k ? { bearer: 'Contractor', cls: 'NE' } : { bearer: 'Company (recoverable from ' + bp + ')', cls: 'EC', recover: bp };
        return { bearer: bp || '–', cls: '–' };
      }
      function srcDate(r) {
        var t = r.source_type, id = r.source_ref;
        if (t === 'VO') { var v = VOD[id]; return v ? (d10(v.submission_date) || d10(v.instruction_date) || d10(v.status_date)) : ''; }
        if (t === 'EVENT') { var e = EVTD[id]; return e ? (d10(e.awareness_date) || d10(e.start_date)) : ''; }
        if (t === 'TREND') { var x = TR.filter(function (q) { return q.trend_no === id; })[0]; return x ? d10(x.raised_date) : ''; }
        return '';
      }
      function inEac(r) {
        var t = r.source_type, id = r.source_ref, s;
        if (t === 'VO') s = stageC['VO|' + id];
        else if (t === 'TREND') s = stageC['TREND|' + id];
        else if (t === 'EVENT') return evInEac[id] ? 'Yes – via ' + evInEac[id] : 'No';
        else return 'No – exposure (risk)';
        if (s === 'vo_approved') return 'Yes – VO approved'; if (s === 'vo_pending') return 'Yes – VO pending'; if (s === 'trend_in_eac') return 'Yes – trend';
        if (s === 'after' || s == null) return 'No – after cost cut-off'; return 'No';
      }
      var lines = IR.map(function (r) {
        var c = cls(r.bearing_party, r.contract_id), sd = srcDate(r), ie = inEac(r);
        var title = r.source_type === 'VO' ? (VOD[r.source_ref] || {}).title : r.source_type === 'EVENT' ? (EVTD[r.source_ref] || {}).title : r.source_type === 'TREND' ? (TR.filter(function (q) { return q.trend_no === r.source_ref; })[0] || {}).title : (DRK[r.source_ref] || {}).title;
        var st = stageD[(r.source_type === 'EVENT' ? 'X' : r.source_type) + '|' + r.source_ref];
        return { id: r.impact_line_id, type: r.source_type, ref: r.source_ref, title: title || r.source_ref, contract: r.contract_id, status: r.status, basis: r.impact_basis, milestone: r.milestone_id || '', days: n(r.impact_days), usd: n(r.impact_usd),
          bearing: r.bearing_party, bearer: c.bearer, cls: c.cls, recover: c.recover || null, company: /^Company/.test(c.bearer), in_eac: ie, in_eac_yes: /^Yes/.test(ie), src_date: sd, interface: r.interface_id || '',
          bridge: sd && SNAP_PREV && sd > SNAP_PREV ? 'New' : (st && st.status_date && SNAP_PREV && st.status_date > SNAP_PREV && st.status_date <= DD ? 'Changed' : 'Unchanged') };
      });
      var MSI = KEY_MS.concat(SUP_MS.map(function (m) { return [m, (MSD[m] || {}).milestone_name || m]; })).map(function (x) {
        var id = x[0], d = MSD[id] || {}, s = msAt(id, DD), p = msPrev(id, DD), bl = d10(d.bl_date);
        var o = { id: id, label: x[1], key: KEY_MS.some(function (k) { return k[0] === id; }), contract: d.contract_id, section: d.section_id || '', bl: bl, fc: s ? s.fc : null, actual: s ? s.actual : false, tf: s ? s.tf : null, dd: s ? s.dd : null,
          net_slip: s && bl ? days(s.fc, bl) : null, fc_prev: p ? p.fc : null, dd_prev: p ? p.dd : null, net_slip_prev: p && bl ? days(p.fc, bl) : null };
        o.delta = o.net_slip != null && o.net_slip_prev != null ? o.net_slip - o.net_slip_prev : null; o.rag = EVM.rag.delay(o.net_slip); o.rag_tf = EVM.rag.tf(o.tf);
        var L = lines.filter(function (l) { return l.milestone === id; }), pos = L.filter(function (l) { return l.days > 0; }), tot = sum(pos, function (l) { return l.days; });
        var sh = { EC: 0, EN: 0, NE: 0 }; pos.forEach(function (l) { if (sh[l.cls] != null) sh[l.cls] += l.days; });
        o.isolated_pos = tot; o.mitigation = sum(L.filter(function (l) { return l.days < 0; }), function (l) { return l.days; });
        o.attr = { EC: tot ? o.net_slip * sh.EC / tot : null, EN: tot ? o.net_slip * sh.EN / tot : null, NE: tot ? o.net_slip * sh.NE / tot : null, basis: 'Provisional – pending windows analysis' };
        o.hist = (MSH[id] || []).filter(function (h) { return h.dd <= DD; }).map(function (h) { return { dd: h.dd, net_slip: bl ? days(h.fc, bl) : null }; });
        return o;
      });
      var msBy = {}; MSI.forEach(function (m) { msBy[m.id] = m; });
      /* LD K1 (Section 3 / TfC) */
      var ldMs = msBy[P.ld_ms], k1 = CON.K1 || {}, tfc = d10(k1.tfc_date), slipT = ldMs && ldMs.fc && tfc ? days(ldMs.fc, tfc) : null;
      var secOK = function (mid) { var d = MSD[mid] || {}; return !d.section_id || d.section_id === P.ld_section; };
      var clD = FD.items.filter(function (it) { return it.type === 'CLAIM' && it.contract === 'K1'; });
      var eotDet = sum(clD.filter(function (it) { return it.stage === 'claim_in_eac' && secOK(it.milestone); }), function (it) { return it.eot_determined || 0; });
      var eotCl = sum(clD.filter(function (it) { return (it.stage === 'claim_in_eac' || it.stage === 'claim_exposure') && secOK(it.milestone); }), function (it) { return it.eot_claimed || 0; });
      var basis = P.ld_basis === 'ACA' ? n(k1.aca_usd) : n(k1.aca_usd) + (FD.vo_approved.K1 || 0);
      var cap = n(k1.dd_cap_usd) || 0.1 * basis, rate = n(k1.dd_rate_usd_day);
      var worstD = slipT == null ? null : Math.max(0, slipT - eotDet), bestD = slipT == null ? null : Math.max(0, slipT - eotCl);
      var neRaw = ldMs && ldMs.attr.NE != null ? ldMs.attr.NE : null, provD = neRaw == null ? worstD : Math.min(worstD, Math.max(bestD, neRaw));
      var LD = { milestone: P.ld_ms, section: P.ld_section, tfc: tfc, fc: ldMs ? ldMs.fc : null, net_slip: slipT, eot_determined: eotDet, eot_claimed: eotCl, rate: rate, cap: cap, cap_days: div(cap, rate), basis: P.ld_basis,
        worst: EVM.ld({ days: worstD, rate: rate, cap: cap }), prov: EVM.ld({ days: provD, rate: rate, cap: cap }), best: EVM.ld({ days: bestD, rate: rate, cap: cap }), ne_unclamped: neRaw,
        note: 'Potential recovery from K1, shown separately; never netted against EAC or the waterfall.' };
      var comp = lines.filter(function (l) { return l.company; });
      var inE = sum(comp.filter(function (l) { return l.in_eac_yes; }), function (l) { return l.usd; }), outE = sum(comp.filter(function (l) { return !l.in_eac_yes; }), function (l) { return l.usd; });
      var drvM = {}; comp.forEach(function (l) { var dk = l.ref || l.id, dv = drvM[dk] || (drvM[dk] = { ref: dk, title: l.title, usd: 0 }); dv.usd += l.usd || 0; });
      var drivers = Object.keys(drvM).map(function (dk) { return drvM[dk]; }).sort(function (a, b) { return b.usd - a.usd; }).slice(0, 2);
      var REC = tab('fact_recovery_action').map(function (r) { var c = n(r.cost_usd), a = nn(r.achieved_recovery_d); return { id: r.action_id, contract: r.contract_id, type: r.action_type, description: r.description, status: r.status, cost: c, bearer: r.cost_bearer, planned: nn(r.planned_recovery_d), achieved: a, usd_per_day: a ? c / a : null, start: d10(r.start_date), end: d10(r.end_date) }; });
      var standby = lines.filter(function (l) { return l.recover; }).map(function (l) { return { id: l.id, contract: l.contract, ref: l.ref, title: l.title, milestone: l.milestone, days: l.days, usd: l.usd, recover: l.recover, in_eac: l.in_eac }; });
      FD.items.filter(function (it) { return it.type === 'CLAIM' && it.contract !== 'K1' && it.event && EVTD[it.event] && EVTD[it.event].event_category === 'OTHER_CONTRACTOR'; }).forEach(function (it) { standby.push({ id: it.id, contract: it.contract, ref: it.event, title: 'Claim ' + it.id + ' (' + it.status + ')', milestone: it.milestone, days: it.eot_claimed, usd: it.cost_claimed, recover: 'K1 via LD (capped)', in_eac: it.stage === 'claim_in_eac' ? 'Yes' : 'No – exposure' + (it.linked ? ' (linked ' + (it.linked / 1e6).toFixed(1) + ' M in EAC)' : '') }); });
      var cumSrc = {}; comp.forEach(function (l) { var m = l.src_date ? meOf(l.src_date) : meOf(asof); (cumSrc[l.type] = cumSrc[l.type] || {})[m] = (cumSrc[l.type][m] || 0) + l.usd; });
      var fg = msBy['MS-K1-18'], sa = msBy['MS-K1-13'];
      var nProg = REC.filter(function (r) { return r.status === 'IN_PROGRESS'; }).length, nProp = REC.filter(function (r) { return r.status === 'PROPOSED'; });
      var M6 = 1e6, f1 = function (v) { return (v / M6).toFixed(1); };
      var summary = [
        'First gas / WTO (MS-K1-18) is forecast ' + fD(fg && fg.fc) + ', net slip ' + (fg ? fg.net_slip : '–') + ' d (' + (fg && fg.delta != null ? (fg.delta > 0 ? '+' : '') + fg.delta + ' d' : 'no change') + ' vs the ' + fD(fg && fg.dd_prev) + ' update); sail-away net slip ' + (sa ? sa.net_slip : '–') + ' d (' + (sa && sa.delta != null ? (sa.delta > 0 ? '+' : '') + sa.delta + ' d' : 'no change') + ').',
        'Company-borne impact is USD ' + f1(inE + outE) + ' M: ' + f1(inE) + ' M already in the EAC of record and ' + f1(outE) + ' M outside it.',
        'K1 delay damages range USD ' + f1(LD.best.ld) + '–' + f1(LD.worst.ld) + ' M (provisional ' + f1(LD.prov.ld) + ' M, ' + Math.round((LD.worst.pctCap || 0) * 100) + '% of the USD ' + f1(cap) + ' M cap at worst); recovery potential only, not netted.',
        'Top drivers: ' + drivers.map(function (d) { return d.ref + ' ' + (d.title || '') + ' (USD ' + f1(d.usd) + ' M)'; }).join('; ') + '.',
        nProg + ' recovery action(s) in progress (' + Math.round(sum(REC.filter(function (r) { return r.status === 'IN_PROGRESS'; }), function (r) { return r.achieved || 0; })) + ' d recovered of ' + Math.round(sum(REC.filter(function (r) { return r.status === 'IN_PROGRESS'; }), function (r) { return r.planned || 0; })) + ' d planned); decision needed on ' + (nProp.map(function (r) { return r.id + ' – ' + r.description + ' (' + (r.planned != null ? r.planned + ' d planned, ' : '') + 'cost bearer ' + (r.bearer || '–') + ')'; }).join('; ') || 'none') + '.'
      ];
      IMP = { asof: asof, prev: SNAP_PREV, lines: lines, milestones: MSI, ms: msBy, ld: LD, company_in_eac: inE, company_out_eac: outE, company_total: inE + outE, recovery: REC, standby: standby, cum_src: cumSrc, summary: summary,
        bridge: { new: lines.filter(function (l) { return l.bridge === 'New'; }).map(function (l) { return l.id; }), changed: lines.filter(function (l) { return l.bridge === 'Changed'; }).map(function (l) { return l.id; }), from: SNAP_PREV, to: asof } };
    }

    /* ---------- risk page ---------- */
    var EMVT = []; for (var i2 = 11; i2 >= 0; i2--) { var me2 = meAdd(CUT, -i2); EMVT.push({ month: me2, emv: sum(RK.filter(function (r) { return d10(r.month_end) === me2 && OPEN.indexOf(r.status) >= 0; }), function (r) { var p = n(r.probability_pct); if (p > 1) p /= 100; return p * n(r.cost_ml_usd); }), count: RK.filter(function (r) { return d10(r.month_end) === me2 && OPEN.indexOf(r.status) >= 0; }).length }); }
    var mx = []; for (var pS = 5; pS >= 1; pS--) for (var iS = 1; iS <= 5; iS++) mx.push({ p: pS, i: iS, n: riskOpen.filter(function (r) { return r.p_score === pS && r.i_score === iS; }).length, ids: riskOpen.filter(function (r) { return r.p_score === pS && r.i_score === iS; }).map(function (r) { return r.id; }) });
    var QRA = (function () { var q = tab('fact_qra').filter(function (r) { return d10(r.run_date) <= CUT; }); if (!q.length) return null; var run = q.reduce(function (m, r) { return d10(r.run_date) > m.d ? { d: d10(r.run_date), id: r.qra_run_id } : m; }, { d: '', id: '' }); var rows = q.filter(function (r) { return r.qra_run_id === run.id && r.result_type === 'PERCENTILE'; }); var f = function (t, p) { var x = rows.filter(function (r) { return r.target_ref === t && r.percentile === p; })[0]; return x ? (x.value_usd ? n(x.value_usd) : d10(x.value_date)) : null; }; return { run: run.id, date: run.d, cost_p50: f('PROJECT_COST', 'P50'), cost_p80: f('PROJECT_COST', 'P80'), rfsu_p50: f('RFSU', 'P50'), rfsu_p80: f('RFSU', 'P80') }; })();
    var RSK = { month: rMonth, risks: risks, open_count: riskOpen.length, emv_open: sum(riskOpen, function (r) { return r.emv; }), emv_open_ds: sum(riskOpen, function (r) { return r.emv_ds; }), emv_mc: MC.emv, mc: { n: MC.n, seed: MC.seed, mean: MC.mean, mean_analytic: MC.meanAnalytic, p10: MC.p10, p50: MC.p50, p80: MC.p80, p90: MC.p90, min: MC.min, max: MC.max, items: mcSet }, tornado: MC.tornado, hist: hist, emv_trend: EMVT, matrix: mx, qra: QRA,
      claims_exposure: sum(CIDS, function (k) { return FC.claims_exp[k]; }), claims_exposure_items: FC.items.filter(function (it) { return it.stage === 'claim_exposure'; }).map(function (it) { return { id: it.id, contract: it.contract, value: it.value, claimed: it.cost_claimed, linked: it.linked }; }) };

    /* ---------- DQ (reported tests computed from the same data) ---------- */
    M.dq = {
      X03: { labels: (function () { var o = {}; Object.keys(EAC).forEach(function (k) { o[EAC[k].eac_method] = (o[EAC[k].eac_method] || 0) + 1; }); return o; })(), cpi_labelled: Object.keys(EAC).filter(function (k) { return /CPI/.test(EAC[k].eac_method || ''); }).length,
        mismatch: Object.keys(EAC).filter(function (k) { return /CPI/.test(EAC[k].eac_method || '') && X.ca && X.ca[k] && X.ca[k].cpi > 0 && X.ca[k].bac > 0; }).map(function (k) { var x = X.ca[k], ref = x.bac / x.cpi; return { ca: k, eac: x.eac, ref: ref, gap: x.eac / ref - 1 }; }).filter(function (o) { return isFinite(o.gap) && Math.abs(o.gap) > 0.05; }).sort(function (a, b) { return Math.abs(b.gap) - Math.abs(a.gap); }) },
      X05: { max_probability_pct: TR.reduce(function (m, t) { return Math.max(m, n(t.probability_pct)); }, 0), unit: TR.reduce(function (m, t) { return Math.max(m, n(t.probability_pct)); }, 0) <= 1 ? 'fraction' : 'percent' },
      X06: { vo: FC.items.filter(function (it) { return it.type === 'VO' && it.stage === 'after'; }).map(function (it) { return it.id; }), trend: FC.items.filter(function (it) { return it.type === 'TREND' && it.stage === 'after'; }).map(function (it) { return it.id; }), contingency: CONT.after.map(function (t) { return t.cont_txn_id; }), claim: FC.items.filter(function (it) { return it.type === 'CLAIM' && it.stage === 'after'; }).map(function (it) { return it.id; }) },
      X07: { balance_cost_cutoff: CONT.rc, balance_data_date: CONT.balance_dd, movement: CONT.after_cutoff_movement },
      X08: { approved_vo_not_in_pmb: sum(CIDS, function (k) { return FC.vo_approved[k]; }), pmb_versions: Object.keys(CA).reduce(function (o, k) { o[CA[k].pmb] = 1; return o; }, {}), ub: (function () { var o = {}; CIDS.forEach(function (k) { if (LB[k] && LB[k].kind === 'contract') o[k] = LB[k].ub; }); return o; })() },
      X10: CIDS.filter(function (k) { return lstk[k] && X.c[k].ac > X.c[k].ev + 0.5; }).map(function (k) { return { contract: k, ac_minus_ev: X.c[k].ac - X.c[k].ev }; }),
      D03: M.d03
    };

    /* ---------- KPIs (project scope unless stated) ---------- */
    var varReq = RIDS.filter(function (r) { return X.r[r] && X.r[r].var_required; }).length;
    var K = {
      'K-EVM-04': PRJ.sv, 'K-EVM-05': PRJ.cv, 'K-EVM-06': PRJ.svp, 'K-EVM-07': PRJ.cvp, 'K-EVM-08': PRJ.cpi, 'K-EVM-09': PRJ.spi, 'K-EVM-10': PRJ.bac, 'K-EVM-11': PRJ.eac,
      'K-EVM-12': PRJ.eac2, 'K-EVM-13': PRJ.eac3, 'K-EVM-15': PRJ.etc, 'K-EVM-16': PRJ.vac, 'K-EVM-17': PRJ.tcpi_bac, 'K-EVM-18': PRJ.tcpi_gap,
      'K-EVM-19': LC ? LC.total.cpi : null, 'K-EVM-20': LC ? LC.total.spi : null, 'K-EVM-21': PRJ.cert - PRJ.ev, 'K-EVM-22': PRJ.spit, 'K-EVM-23': PRJ.ieac_vs_cpm_days,
      'K-EVM-24': LB.K1 && LB.K1.kind === 'contract' ? sum(CIDS.filter(function (k) { return LB[k].kind === 'contract'; }), function (k) { return LB[k].gap; }) : null,
      'K-EVM-25': LC ? LC.total.overrun_pct : null, 'K-EVM-26': varReq ? VAR.length / varReq : 1,
      'K-CST-03': CONT.drawdownPct, 'K-CST-07': A.p.eac_vs_afe, 'K-CST-08': A.p.headroom, 'K-CST-09': A.p.unfunded, 'K-CST-10': CONT.rc, 'K-CST-11': CONT.adequacy, 'K-CST-12': CONT.supplement,
      'K-CHG-04': CHG.pending_usd, 'K-CHG-05': CHG.aged_gt90, 'K-CHG-06': CHG.trend_conversion, 'K-CHG-07': CHG.median_cycle_days,
      'K-CF-01': CF ? CF.certified : null, 'K-CF-02': CF ? CF.paid : null, 'K-CF-03': CF ? CF.advance_outstanding : null, 'K-CF-04': CF ? CF.retention_held : null, 'K-CF-05': CF ? CF.net_pending : null, 'K-CF-06': CF ? CF.fc3 : null, 'K-CF-07': CF ? CF.fc24 : null,
      'K-RSK-04': RSK.open_count, 'K-RSK-05': RSK.emv_open, 'K-RSK-06': MC.p50, 'K-RSK-07': MC.p80, 'K-RSK-08': CONT.shortfall,
      'K-IMP-03': IMP ? (IMP.milestones.filter(function (m) { return m.id === 'MS-K1-18'; })[0] || {}).net_slip : null, 'K-IMP-04': IMP ? IMP.company_total : null, 'K-IMP-05': IMP ? IMP.ld.worst.ld : null,
      'K-PRD-07': MM ? MM.lop_mh : null
    };

    M.contracts = CIDS; M.lstk = lstk; M.con = CIDS.reduce(function (o, k) { o[k] = { name: CON[k].contract_name, form: CON[k].contract_form, aca: n(CON[k].aca_usd), afe: n(CON[k].afe_usd), tfc: d10(CON[k].tfc_date), lstk: lstk[k], ret_limit: CON[k].retention_limit_usd == null || CON[k].retention_limit_usd === '' ? null : n(CON[k].retention_limit_usd) }; return o; }, {});
    M.ca = X.ca; M.cam = CA; M.rca = X.r; M.rca_ids = RIDS; M.rca_meta = RCA; M.fac = X.f; M.c = X.c; M.p = PRJ;
    M.ser = SER; M.proj = PROJ; M.lensA = A; M.lensB = LB; M.lensC = LC && LC.total && LC.total.bac > 0 ? LC : null; M.wf = WF; M.cont = CONT; M.eac_trend = EAC_T; M.bridge = BR;
    M.funnel = { cut: FC, dd: FD }; M.chg = CHG; M.risk = RSK; M.cf = CF; M.imp = IMP; M.mm = MM; M.mp = MP; M.pob = POB; M.var = VAR; M.var_required = varReq; M.kpi = K;
    M.index_trend = (function () {
      var out = []; for (var i3 = P.index_trend_months - 1; i3 >= 0; i3--) {
        var me3 = meAdd(CUT, -i3), a = aggAt(me3, kP).PROJECT; if (!a) continue;
        var at3 = SER.p.months.indexOf(me3) + 1, e3 = at3 > 0 ? EVM.es(SER.p.pv, a.ev, at3, SER.p.pd) : {};
        var row = { month: me3, spi: div(a.ev, a.pv), cpi: div(a.ev, a.ac), spit: e3.spit == null ? null : e3.spit };
        CIDS.forEach(function (k) { var c = aggAt(me3, kC)[k]; row['spi_' + k] = c ? div(c.ev, c.pv) : null; row['cpi_' + k] = c ? div(c.ev, c.ac) : null; });
        out.push(row);
      }
      return out;
    })();
    return M;
  }
  return { run: run, PARAMS: PARAMS, KEY_MS: KEY_MS, COMPLETION_MS: COMPLETION_MS, GROUP_LABEL: GROUP_LABEL, CORDER: CORDER };
});

/* ADH PMIS Hub · Cost & EVM layer – namespace, loader, shared UI (HUB.p7) */
(function () {
  'use strict';
  var A = window.ADH, H = window.HUB;
  if (!A || !H || !window.EVM || !window.P7E) return;
  var F = A.fmt, esc = A.util.esc, I = A.icon, EVM = window.EVM, E = window.P7E;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* icons used by the cost pages (A.icon style: 24 × 24, stroke) */
  if (A.icons && A.icons.paths) {
    var PI = A.icons.paths;
    PI.impact = PI.impact || 'M3 20h18M5 17l4-6 3 3 4-7 3 4M14 4h6v6';
    PI.cash = PI.cash || 'M3 7h18v10H3zM7 12h.01M17 12h.01M12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z';
    PI.trend = PI.trend || 'M4 17l6-6 4 4 6-6M14 9h6v6';
    PI.change = PI.change || 'M7 4v13M7 17l-3-3M7 17l3-3M17 20V7M17 7l-3 3M17 7l3 3';
    PI.gauge = PI.gauge || 'M4 16a8 8 0 1 1 16 0M12 16l4-5';
    PI.flag = PI.flag || 'M5 21V4M5 4h11l-2 4 2 4H5';
  }

  var P = H.p7 = { version: '1.5', EVM: EVM, E: E };
  P.$ = function (s, r) { return (r || document).querySelector(s); };
  P.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  P.esc = esc;
  var meta = function () { return (H.data && H.data.meta) || {}; };
  P.cut = function () { return (meta().cost_cutoff || '2026-10-31').slice(0, 10); };
  P.dd = function () { return (meta().data_date || '2026-11-20').slice(0, 10); };
  function addDays(d, k) { var t = new Date(Date.parse(d + 'T00:00:00Z')); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); }
  function meAdd(me, k) { var y = +me.slice(0, 4), m = +me.slice(5, 7) + k; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); }
  P.addDays = addDays; P.meAdd = meAdd;
  P.daysBetween = function (a, b) { return a && b ? Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5) : null; };
  P.sumF = function (a, k) { return a.reduce(function (s, x) { var v = typeof k === 'function' ? k(x) : x[k]; return s + (v || 0); }, 0); };

  /* ---------------- formatting (display only; engine keeps full precision) ---------------- */
  var num = F.num, MINUS = F.MINUS || '−';
  P.f = {
    M: function (v, dp) { return v == null || !isFinite(v) ? '–' : num(v / 1e6, dp == null ? 1 : dp); },
    sM: function (v, dp) { return v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + num(v / 1e6, dp == null ? 1 : dp); },
    usdM: function (v, dp) { return v == null || !isFinite(v) ? '–' : 'USD ' + num(v / 1e6, dp == null ? 1 : dp) + ' M'; },
    idx: function (v, dp) { return v == null || !isFinite(v) ? '–' : num(v, dp == null ? 3 : dp); },
    pct: function (v, dp) { return v == null || !isFinite(v) ? '–' : num(v * 100, dp == null ? 1 : dp) + '%'; },
    spct: function (v, dp) { return v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + num(v * 100, dp == null ? 1 : dp) + '%'; },
    int: function (v) { return v == null || !isFinite(v) ? '–' : num(v, 0); },
    sint: function (v) { return v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + num(v, 0); },
    mh: function (v) { return v == null || !isFinite(v) ? '–' : num(v, 0); },
    mhM: function (v, dp) { return v == null || !isFinite(v) ? '–' : num(v / 1e6, dp == null ? 2 : dp) + ' M'; },
    d: function (iso) { return iso ? F.date(iso) : '–'; },
    D: function (iso) { if (!iso) return '–'; var p = String(iso).slice(0, 10).split('-'); return +p[2] + ' ' + MON[+p[1] - 1] + ' ' + p[0]; },
    mon: function (iso) { var p = String(iso).slice(0, 7).split('-'); return MON[+p[1] - 1] + ' ' + p[0].slice(2); },
    days: function (v) { return v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + num(v, 0) + ' d'; }
  };
  P.rag = function () { return EVM.rag; };
  P.RL = { ok: 'On track', warn: 'At risk', crit: 'Critical', neutral: 'Info' };
  P.CON_CLS = { K1: 'c1', K2: 'c2', K3: 'c3', K4: 'c4', K5: 'c5', K0: 'c8' };
  P.SRC_CLS = { VO: 'c1', EVENT: 'c2', RISK: 'c3', TREND: 'c4' };

  /* ---------------- loader: reads through the hub read API; denied / missing tracked per table ---------------- */
  var memo = {};
  function key() { return (H.session && H.session.token) || 'anon'; }
  function spec() {
    var c = P.cut(), d = P.dd(), c12 = meAdd(c, -12), pmb = (H.settings && H.settings.CURRENT_PMB) || 'PMB-0';
    return {
      dim_contract: {},
      dim_control_account: { select: 'ca_id,wp_id,contract_id,phase_code,facility_code,disc_code,cost_type,cam_obs_code,ev_method,bac_usd,bac_mh,pmb_version' },
      dim_milestone: { select: 'milestone_id,milestone_name,contract_id,section_id,ms_type,bl_date,activity_id' },
      dim_risk: { select: 'risk_id,title,category,contract_id,milestone_id' },
      dim_snapshot: { select: 'snapshot_id,contract_id,snapshot_type,data_date' },
      fact_evm_monthly: { select: 'month_end,ca_id,contract_id,bac_usd,pv_usd_cum,ev_usd_cum,ac_usd_cum,certified_usd_cum,pv_usd_month,ev_usd_month,ac_usd_month,bac_mh,pv_mh_cum,ev_mh_cum,ac_mh_cum', where: "month_end <= '" + c + "'" },
      fact_eac_monthly: { select: 'month_end,ca_id,contract_id,eac_usd_official,eac_method,eac_mh_official', where: "month_end > '" + c12 + "' and month_end <= '" + c + "'" },
      fact_budget_timephased: { select: 'ca_id,contract_id,month_end,pv_usd_month', where: "month_end > '" + c + "'" },
      fact_contingency: {}, fact_vo: {}, fact_trend: {}, fact_claim_eot: {}, fact_event: {}, fact_recovery_action: {},
      fact_impact: { where: "as_of_date <= '" + d + "'" },
      fact_risk: { select: 'risk_id,month_end,contract_id,probability_pct,cost_min_usd,cost_ml_usd,cost_max_usd,p_score,i_score,status,emv_usd', where: "month_end > '" + c12 + "' and month_end <= '" + c + "'" },
      fact_ipc_payment: { select: 'ipc_no,contract_id,period_end,statement_date,ipc_issue_date,payment_due_date,paid_date,line_type,certified_usd,claimed_usd,vo_no,ca_id' },
      fact_cashflow: { select: 'month_end,contract_id,cf_version,gross_usd,net_payment_usd' },
      fact_commitment: { select: 'txn_date,month_end,contract_id,source_type,amount_usd_eq,amount_usd' },
      fact_forex: { select: 'month_end,contract_id,fx_variance_usd,usd_at_budget,usd_at_actual' },
      fact_qra: { select: 'qra_run_id,run_date,target_ref,percentile,result_type,value_usd,value_date' },
      fact_pv_weekly: { select: 'week_ending,wp_id,contract_id,pv_mh_wk', where: "contract_id = 'K1' and budget_version = '" + pmb + "'" },
      fact_productivity: { select: 'week_ending,wp_id,contract_id,earned_mh_wk,actual_mh_wk,earned_mh_cum,actual_mh_cum', where: "contract_id = 'K1' and week_ending <= '" + d + "'" },
      fact_manpower: { select: 'week_ending,contract_id,location_code,headcount_plan,headcount_avg', where: "week_ending > '" + addDays(d, -364) + "' and week_ending <= '" + d + "'" },
      fact_marine_ops: { select: 'op_date,vessel_id,contract_id,pob', where: "op_date > '" + addDays(d, -371) + "' and op_date <= '" + d + "'" }
    };
  }
  P.denied = {}; P.missing = {};
  function read(t, q) {
    return H.read(t, q).catch(function (e) {
      var c = (e && e.code) || '';
      if (/^FORBIDDEN/.test(c)) { P.denied[t] = 1; return undefined; }
      var msg = String((e && e.message) || '');
      if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND/.test(c) || (/VALIDATION/.test(c) && /unknown table|no such table|not found/i.test(msg))) { P.missing[t] = 1; return undefined; }
      if (/VALIDATION/.test(c) && /unknown column/i.test(msg)) {
        if (!q || !q.select || / in where/i.test(msg)) { P.missing[t] = 1; return undefined; }
        var q2 = {}; Object.keys(q).forEach(function (x) { if (x !== 'select') q2[x] = q[x]; });   // read the columns the table has; absent ones stay empty
        return H.read(t, q2).catch(function (e2) {
          var c2 = (e2 && e2.code) || '';
          if (/^FORBIDDEN/.test(c2)) { P.denied[t] = 1; return undefined; }
          if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND|VALIDATION/.test(c2)) { P.missing[t] = 1; return undefined; }
          throw e2;
        });
      }
      throw e;
    });
  }
  P.load = function () {
    var k = key();
    if (memo[k] && memo[k].T) return memo[k].T;
    var S = spec(), names = Object.keys(S);
    var pr = Promise.all(names.map(function (t) { return read(t, S[t]); })).then(function (res) {
      var T = {}; names.forEach(function (t, i) { T[t] = res[i]; });
      var acts = (T.dim_milestone || []).map(function (m) { return "'" + String(m.activity_id).replace(/'/g, '') + "'"; }).filter(function (x) { return x !== "''"; });
      if (!acts.length) { T.fact_schedule_snapshot = undefined; return T; }
      return read('fact_schedule_snapshot', { select: 'snapshot_id,activity_id,contract_id,data_date,early_finish,actual_finish,total_float_wd', where: 'activity_id in (' + acts.join(',') + ')' })
        .then(function (r) { T.fact_schedule_snapshot = r; return T; });
    });
    memo[k] = { T: pr };
    pr.catch(function () { delete memo[k]; });
    return pr;
  };
  P.model = function () {
    var k = key();
    if (memo[k] && memo[k].M) return memo[k].M;
    var pm = P.load().then(function (T) {
      var M = E.run(T, { cost_cutoff: P.cut(), data_date: P.dd() }, { denied: Object.keys(P.denied) });
      M.denied = Object.keys(P.denied); M.missing = (M.missing || []).concat(Object.keys(P.missing));
      return M;
    });
    memo[k] = memo[k] || {}; memo[k].M = pm;
    pm.catch(function () { if (memo[k]) delete memo[k].M; });
    return pm;
  };
  P.reset = function () { memo = {}; P.denied = {}; P.missing = {}; };
  P.x = function () { return H.loadModule('xlib'); };

  /* ---------------- scope ---------------- */
  P.scopeK = function (M, scope) { return !scope || scope === 'ALL' ? M.contracts.slice() : M.contracts.indexOf(scope) >= 0 ? [scope] : []; };
  P.scopeLbl = function (scope) { return !scope || scope === 'ALL' ? 'Project' : scope; };
  P.inScope = function (scope, k) { return !scope || scope === 'ALL' || scope === k; };

  /* ---------------- shared UI ---------------- */
  P.tag = function (el, k, v) { if (el) { el.setAttribute('data-k', k); el.setAttribute('data-v', v == null || !isFinite(v) ? '' : String(v)); } return el; };
  P.v = function (k, v, text) { return '<span data-k="' + esc(k) + '" data-v="' + (v == null || (typeof v === 'number' && !isFinite(v)) ? '' : esc(String(v))) + '">' + text + '</span>'; };
  P.prov = function (kind, tip) { return '<span class="p7-prov" data-kind="' + kind + '" tabindex="0" data-tip="' + esc(tip || '') + '">' + kind + '</span>'; };
  P.asof = function (which) { return '<span class="p7-asof" data-asof="' + which + '">' + (which === 'cost' ? P.f.d(P.cut()) : P.f.d(P.dd())) + '</span>'; };
  P.banner = function (host, M, extra) {
    var html = '<div class="p7-cut" role="note" aria-label="Cut-off dates for this page">' +
      '<span class="p7-chip p7-chip--cost" tabindex="0" data-tip="Cost cut-off (month end): PV / EV / AC / BAC from fact_evm_monthly, EAC of record from fact_eac_monthly, VO status, trends, contingency ledger, risk register month, IPC and cash flow."><i class="dot" aria-hidden="true"></i>Cost cut-off <b>' + P.f.D(P.cut()) + '</b></span>' +
      '<span class="p7-chip p7-chip--prog" tabindex="0" data-tip="Progress & manpower cut-off (weekly data date): MH EVM K1 (BCWS / BCWP / ACWP), manpower, productivity, milestone forecasts (schedule update) and the impact register."><i class="dot" aria-hidden="true"></i>Progress & manpower <b>' + P.f.D(P.dd()) + '</b></span>' +
      (extra || '') + '</div>';
    host.insertAdjacentHTML('afterbegin', html);
    if (M && M.partial) host.insertAdjacentHTML('beforeend', '<p class="p7-partial" role="note">Your role reads ' + esc(M.contracts.join(', ')) + ' only – totals cover the readable contracts, not the whole project.</p>');
  };
  /* page scaffold on top of the shared execution scaffold (title, actions, KPI strip, grid) */
  P.page = async function (main, o) {
    var X = await P.x();
    var pg = X.page(main, { title: o.title, sub: o.sub, actions: o.actions, bar: o.bar });
    var hd = P.$('.ui-page-hd', main);
    var wrap = document.createElement('div'); wrap.className = 'p7-top';
    hd.insertAdjacentElement('afterend', wrap);
    P.banner(wrap, o.M, o.chips);
    if (o.k2) { var k2 = document.createElement('section'); k2.className = 'ui-kpis hub-kpis'; k2.id = 'xK2'; k2.setAttribute('aria-label', 'Key indicators – second row'); pg.k.insertAdjacentElement('afterend', k2); pg.k2 = k2; }
    pg.X = X;
    return pg;
  };
  P.kpi = function (host, o, tip, k, raw, asof) {
    var el = document.createElement('div'); host.appendChild(el); A.kpi(el, o); el.setAttribute('tabindex', '0');
    if (tip) el.setAttribute('data-tip', tip);
    if (k) P.tag(el, k, raw);
    if (asof) { var top = P.$('.ui-kpi__top', el); if (top) top.insertAdjacentHTML('beforeend', P.asof(asof)); }
    return el;
  };
  P.card = function (g, id, title, sub, span, extra) {
    g.insertAdjacentHTML('beforeend', '<section class="ui-card ' + (span || 's-12') + '" aria-labelledby="' + id + '-h"><div class="ui-card__hd"><div><h2 id="' + id + '-h">' + esc(title) + '</h2>' +
      (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (extra || '') + '</div><div class="ui-card__bd"><div id="' + id + '"></div></div></section>');
    return P.$('#' + id, g);
  };
  P.state = function (host, kind, table) {
    var t = kind === 'denied' ? 'No access' : 'Data not available', tx = kind === 'denied' ? 'Your role cannot read ' + table + '. Ask the Project Controls Manager for access.' : 'Data not available – ' + table + '.';
    host.innerHTML = '<div class="ui-state" data-state="' + kind + '"><div class="ui-state__ico">' + I(kind === 'denied' ? 'lock' : 'info') + '</div><h3>' + esc(t) + '</h3><p>' + esc(tx) + '</p></div>';
  };
  P.need = function (host, M, tables) {    // returns false (and paints a state) when a required table is denied / missing
    for (var i = 0; i < tables.length; i++) {
      var t = tables[i];
      if ((M.denied || []).indexOf(t) >= 0) { P.state(host, 'denied', t); return false; }
      if ((M.missing || []).indexOf(t) >= 0) { P.state(host, 'missing', t); return false; }
    }
    return true;
  };
  P.mini = function (pairs) {
    return '<dl class="p7-mini">' + pairs.map(function (p) {
      return '<div><dt>' + esc(p[0]) + (p[4] ? ' ' + p[4] : '') + '</dt><dd' + (p[2] ? ' data-rag="' + p[2] + '"' : '') + (p[3] ? ' data-k="' + esc(p[3][0]) + '" data-v="' + (p[3][1] == null ? '' : p[3][1]) + '"' : '') + '>' + p[1] + '</dd></div>';
    }).join('') + '</dl>';
  };
  P.tags = function (list) { return list.map(function (t) { return '<span class="p7-tag"' + (t[1] ? ' data-rag="' + t[1] + '"' : '') + '>' + esc(t[0]) + '</span>'; }).join(' '); };
  P.ragTxt = function (r) { return r === 'ok' ? 'G' : r === 'warn' ? 'A' : r === 'crit' ? 'R' : ''; };
  P.ragCell = function (v, r, txt) { return '<span class="ui-rag" data-rag="' + (r || 'neutral') + '">' + esc(txt != null ? txt : '') + '</span>'; };

  /* var-card (§9): data-driven draft – cause cites linked records or "CAM input required" */
  P.varCard = function (v) {
    var f = P.f, m = v.cum || {};
    return '<article class="p7-var" data-var="' + esc(v.var_id) + '"><div class="p7-var__hd"><h4>' + I('alert', { cls: 'sm' }) + ' ' + esc(v.var_id) + ' · ' + esc(v.ca) + '</h4><div class="p7-var__tr">' +
      '<span class="p7-tag">' + esc(v.lens) + '</span>' + v.triggers.map(function (t) { return '<span class="p7-tag" data-rag="crit">' + I('warning', { cls: 'sm' }) + ' ' + esc(t) + '</span>'; }).join('') +
      '<span class="p7-tag">' + esc(v.status) + '</span></div></div>' +
      '<div class="p7-var__m">' + (v.lens.indexOf('MH') >= 0 ?
        [['SPI (MH)', f.idx(v.spi)], ['CPI (MH)', f.idx(v.cpi)], ['SV%', f.spct(v.svp)], ['CV%', f.spct(v.cvp)]] :
        [['SV cum', f.sM(m.sv)], ['SV%', f.spct(m.svp)], ['CV cum', f.sM(m.cv)], ['CV%', f.spct(m.cvp)], ['SPI', f.idx(m.spi)], ['CPI', f.idx(m.cpi)], ['SV month', f.sM((v.month || {}).sv)], ['CV month', f.sM((v.month || {}).cv)], ['ΔEAC', f.sM(v.d_eac)], ['VAC', f.sM(v.vac)], ['SV(t)', v.svt == null ? '–' : num(v.svt, 2) + ' mo']])
        .map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div>' +
      '<dl><dt>Cause</dt><dd>' + esc(v.cause || v.cause_category || 'CAM input required') + '</dd>' +
      (v.related ? '<dt>Related records</dt><dd>' + (v.related.length ? v.related.map(function (r) { return '<span class="p7-tag">' + esc(r) + '</span>'; }).join(' ') : '–') + '</dd>' : '') +
      '<dt>Corrective action</dt><dd>' + esc(v.corrective_action || 'CAM input required') + '</dd><dt>Owner (CAM)</dt><dd>' + esc(v.owner || '–') + '</dd><dt>Due date</dt><dd>' + esc(v.due || 'CAM input required') + '</dd>' +
      (v.approval ? '<dt>Approval</dt><dd>' + esc(v.approval) + '</dd>' : '') + '</dl></article>';
  };

  /* small HTML table used by cards and reports (exportable through P.sheet) */
  var WRAP = /^(Title|Description|Basis|Cause|Corrective action|Driver|Related records|Name|Note)$/i, WRAPS = /^(Rule|Recover from|In EAC\?|Related|Aspect|Form|Cost bearer|Bearer|Type)$/i,
    ENUMC = /^(Type|Status|Stage|Kind|Class|Bearer|Cost bearer|Lens|Status \/ stage|Category|Source)$/i,
    ACR = /^(VO|EOT|LD|NCR|RFI|LSTK|EPCI|EPC|FIDIC|IPC|PO|CA|WP|BCR|UB|MR|QRA|ACA|AFE|EAC|ETC|BAC|CPI|SPI|MH|USD|IDR|HSE|QA|QC|MC|NE|EC|EN|PMB|CAM|NOC|NOD|NOI|FDC|DAAB|DAB|TOC|DNP|RFSU|MCC|RFC|WTO|IFC|IFR|LOI|LOA|POB|NPT|CPM|K[0-9])$/;
  P.hum = function (v, col) {
    var s = String(v);
    if (/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(s) || (col && ENUMC.test(col) && /^[A-Z]{3,}$/.test(s) && !ACR.test(s))) {
      s = s.split('_').map(function (w) { return ACR.test(w) ? w : w.toLowerCase(); }).join(' ');
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
    return s;
  };
  P.htable = function (cols, rows, o) {
    o = o || {};
    var cl = function (c) { var k = (c.n ? 'n' : '') + (c.w || (!c.n && WRAP.test(c.l)) ? ' w' : !c.n && WRAPS.test(c.l) ? ' ws' : ''); k = k.trim(); return k ? ' class="' + k + '"' : ''; };
    return '<div class="ui-tbl__wrap"' + (o.h ? ' style="--tbl-h:' + o.h + 'px"' : '') + '><table class="p7-rtbl"' + (o.id ? ' id="' + o.id + '"' : '') + '>' + (o.caption ? '<caption class="sr-only">' + esc(o.caption) + '</caption>' : '') +
      '<thead><tr>' + cols.map(function (c) { return '<th scope="col"' + cl(c) + '>' + esc(c.l).replace(/^(\S{1,2}) /, '$1&nbsp;').replace(/ (\S{1,3})$/, '&nbsp;$1') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr' + (r._tot ? ' class="tot"' : '') + '>' + cols.map(function (c) {
          var v = typeof c.k === 'function' ? c.k(r) : r[c.k], txt = c.f ? c.f(v, r) : (v == null || v === '' ? '–' : esc(P.hum(v, c.l))), rag = c.rag ? c.rag(v, r) : null;
          return '<td' + cl(c) + (rag ? ' data-rag="' + rag + '"' : '') + (c.key ? ' data-k="' + esc(c.key(r)) + '" data-v="' + (v == null || (typeof v === 'number' && !isFinite(v)) ? '' : esc(String(v))) + '"' : '') + '>' + txt + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  };
  /* compact VAR register (one row per draft) – the full drafts open below it */
  P.varTable = function (vr) {
    var f = P.f, g = function (v) { return v.lens.indexOf('MH') >= 0 ? v : (v.cum || {}); }, ix = function (x) { return x == null ? null : EVM.rag.idx(x); };
    return P.htable([{ l: 'VAR ID', k: 'var_id' }, { l: 'Control account', k: 'ca' }, { l: 'Lens', k: 'lens' }, { l: 'Triggers', k: function (v) { return v.triggers.join(' / '); } },
      { l: 'SV%', n: 1, k: function (v) { return g(v).svp; }, f: function (x) { return f.spct(x); } }, { l: 'CV%', n: 1, k: function (v) { return g(v).cvp; }, f: function (x) { return f.spct(x); } },
      { l: 'SPI', n: 1, k: function (v) { return g(v).spi; }, f: function (x) { return f.idx(x); }, rag: ix }, { l: 'CPI', n: 1, k: function (v) { return g(v).cpi; }, f: function (x) { return f.idx(x); }, rag: ix },
      { l: 'ΔEAC USD M', n: 1, k: 'd_eac', f: function (x) { return f.sM(x); } }, { l: 'Owner (CAM)', k: 'owner' }, { l: 'Status', k: 'status' }], vr, { caption: 'VAR register', h: 420 });
  };
  /* payment terms per LSTK contract – effective rates from the IPC register up to the cost cut-off */
  P.terms = function (M) {
    var by = {};
    ((M.cf || {}).ipc || []).forEach(function (o) { if (!o.in_cut) return; var a = by[o.contract] || (by[o.contract] = { g: 0, adv: 0, ret: 0 }); a.g += o.gross || 0; a.adv += o.advance || 0; a.ret += o.retention || 0; });
    return M.contracts.filter(function (k) { return M.lstk[k]; }).map(function (k) {
      var a = by[k] || { g: 0, adv: 0, ret: 0 }, c = M.con[k] || {};
      return { k: k, form: c.form || '', adv: c.aca && a.adv ? a.adv / c.aca : null, ret: a.g && a.ret ? Math.abs(a.ret) / a.g : null, lim: c.ret_limit, held: Math.abs(a.ret) };
    });
  };
  /* Excel sheet from the same column spec: {name, title, cols:[{l, k, t}], rows} – coloured writer applies */
  P.sheet = function (name, title, cols, rows) {
    return { name: name, title: title, cols: cols.map(function (c) { return { label: c.l, type: c.t || (c.n ? 'num' : 'text'), width: c.w || (c.n ? 13 : 22) }; }),
      rows: rows.map(function (r) { return cols.map(function (c) { var v = typeof c.k === 'function' ? c.k(r) : r[c.k]; if (c.x) v = c.x(v, r); return v == null || (typeof v === 'number' && !isFinite(v)) ? '' : v; }); }) };
  };
  P.book = function (file, sheets, title) {
    var stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return A.xlsx.downloadBook(file + '_' + stamp, sheets, { title: title });
  };
  P.btn = function (id, icon, label, cls) { return '<button type="button" class="ui-btn ui-btn--sm' + (cls ? ' ' + cls : '') + '" id="' + id + '">' + I(icon, { cls: 'sm' }) + esc(label) + '</button>'; };
  P.link = function (href, label) { return '<a href="' + href + '">' + esc(label) + '</a>'; };
  P.caLink = function (id) { return '<a href="#/ca/' + encodeURIComponent(id) + '" class="mono">' + esc(id) + '</a>'; };
  P.ms = function (iso) { return Date.parse(iso + 'T00:00:00Z'); };

  /* lens b summed over LSTK contracts in scope (sums first, then indices) */
  P.lensB = function (M, ks) {     // contract-value lens over the LSTK contracts in scope (sums first, then indices)
    const L = ks.map((k) => M.lensB[k]).filter((x) => x && x.kind === 'contract');
    if (!L.length) return null;
    const s = {}; ['aca', 'vo_approved', 'cv', 'ub', 'bac', 'pv_b', 'ev_b', 'certified', 'accrual', 'ac_b', 'gap'].forEach((k) => { s[k] = L.reduce((a, x) => a + x[k], 0); });
    s.spi_b = s.pv_b ? s.ev_b / s.pv_b : null; s.cpi_b = s.ac_b ? s.ev_b / s.ac_b : null; s.gap_pct = s.cv ? s.gap / s.cv : null; s.n = L.length;
    return s;
  };
  
  /* mobile tabs for the three lens panels (phone ≤ 900 px) */
  P.lensTabs = function (host, labels) {
    var tabs = host.querySelector('.p7-tabs'), cards = P.$$('.p7-lens > .ui-card', host);
    if (!tabs) return;
    tabs.innerHTML = labels.map(function (l, i) { return '<button type="button" role="tab" aria-selected="' + (i === 0) + '" data-i="' + i + '">' + esc(l) + '</button>'; }).join('');
    function sel(i) { P.$$('button', tabs).forEach(function (b, j) { b.setAttribute('aria-selected', String(i === j)); }); cards.forEach(function (c, j) { c.setAttribute('data-off', i === j ? '0' : '1'); }); }
    P.$$('button', tabs).forEach(function (b) {
      b.onclick = function () { sel(+b.getAttribute('data-i')); };
      b.onkeydown = function (e) { var i = +b.getAttribute('data-i'); if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var j = (i + (e.key === 'ArrowRight' ? 1 : labels.length - 1)) % labels.length; sel(j); P.$$('button', tabs)[j].focus(); e.preventDefault(); } };
    });
    sel(0);
  };
})();

/* ADH PMIS Hub · Cost & EVM charts (Tideline semantics). Built on ADH.charts.frame: legend, keyboard / hover
 * tooltips, "Data table" toggle and resize come from the kit frame. Colours only through classes bound to tokens. */
(function () {
  'use strict';
  var A = window.ADH, P = window.HUB && window.HUB.p7;
  if (!A || !A.charts || !A.charts.frame || !P) return;
  var C = A.charts, frame = C.frame, esc = A.util.esc, F = A.fmt, f = P.f;
  var r1 = function (v) { return Math.round(v * 10) / 10; };
  var lin = function (d0, d1, r0, r1_) { var k = (r1_ - r0) / ((d1 - d0) || 1); return function (v) { return r0 + (v - d0) * k; }; };
  function nice(lo, hi, n) {
    if (hi === lo) hi = lo + 1;
    var span = hi - lo, step = Math.pow(10, Math.floor(Math.log10(span / n))), e = span / n / step;
    step *= e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1;
    var a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step, t = [];
    for (var v = a; v <= b + step / 2; v += step) t.push(+v.toFixed(10));
    return { min: a, max: b, ticks: t, step: step };
  }
  function txt(x, y, s, cls, anchor, extra) { return '<text x="' + r1(x) + '" y="' + r1(y) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + ' class="' + (cls || 't-lbl') + '"' + (extra || '') + '>' + esc(s) + '</text>'; }
  function tip(key, label, value) { return '<div class="tip-row"><i class="ch-key ch-key--box ' + key + '"></i>' + esc(label) + '<span>' + esc(value) + '</span></div>'; }
  var uidN = 0; function uid(p) { uidN++; return p + uidN; }
  function hatch(id, alt) { return '<pattern id="' + id + '" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><rect width="6" height="6" class="' + (alt ? 'p7-hb2' : 'p7-hb') + '"/><line x1="0" y1="0" x2="0" y2="6" class="' + (alt ? 'p7-hl2' : 'p7-hl') + '"/></pattern>'; }
  function yAxis(sc, ticks, x0, x1, fmt) { return ticks.map(function (t) { var y = r1(sc(t)); return '<line class="grid" x1="' + x0 + '" x2="' + x1 + '" y1="' + y + '" y2="' + y + '"/>' + txt(x0 - 6, y + 4, fmt(t), 't-lbl', 'end'); }).join(''); }
  function short(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  var M6 = 1e6, fm = function (v) { return F.num(v / M6, 1); };
  function q4(hi) { hi = hi > 0 && isFinite(hi) ? hi : 1; var raw = hi / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p, e = 1e-9; var st = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].filter(function (c) { return m <= c + e; })[0] * p; return { min: 0, max: st * 4, step: st }; }
  function dg(v) { for (var d = 0; d < 3; d++) { var x = v * Math.pow(10, d); if (Math.abs(x - Math.round(x)) < 1e-6 * Math.max(1, Math.abs(x))) return d; } return 3; }
  function chip(xc, y, label, W) { var cw = Math.round(String(label).length * 6.2 + 16), x = Math.max(2, Math.min(W - cw - 2, xc - cw / 2)); return '<rect class="r-chip" x="' + r1(x) + '" y="' + y + '" width="' + cw + '" height="15" rx="7.5"/>' + txt(x + cw / 2, y + 11, label, 't-chip', 'middle'); }
  function every(n, bw, lw) { return Math.max(1, Math.round(n / 8), Math.ceil((lw + 10) / Math.max(1, bw))); }

  /* ---------------- waterfall: AFE (base + hatched contingency) → steps → Other → EAC ---------------- */
  C.waterfall = function (host, o) {
    var bars = o.bars, cont = o.contingency || 0, afe = o.afe != null ? o.afe : bars[0].value + cont, last = bars[bars.length - 1];
    var lv = []; bars.forEach(function (b) { if (b.type !== 'base' && b.type !== 'total') { lv.push(b.start, b.end); } });
    lv.push(bars[0].value, last.value, afe);
    var lo0 = Math.min.apply(null, lv), hi0 = Math.max.apply(null, lv), pad = (hi0 - lo0) * 0.12 || hi0 * 0.02;
    var sc0 = nice(Math.max(0, lo0 - pad), hi0 + pad * 0.6, 5);
    var summary = (o.title || 'AFE to EAC') + ': base ' + f.usdM(bars[0].value) + (cont ? ' plus contingency ' + f.usdM(cont) + ' (AFE ' + f.usdM(afe) + ')' : '') + '; ' +
      bars.filter(function (b) { return b.type !== 'base' && b.type !== 'total'; }).map(function (b) { return b.label + ' ' + f.sM(b.value); }).join(', ') + '; EAC ' + f.usdM(last.value) + '. Closing difference ' + (o.close || 0) + '.';
    var rows = []; bars.forEach(function (b) { rows.push([b.label, b.type === 'base' || b.type === 'total' ? fm(b.value) : (b.value >= 0 ? '+' : '') + fm(b.value), fm(b.end)]); });
    if (cont) rows.splice(1, 0, ['Contingency (AFE)', fm(cont), fm(afe)]);
    return frame(host, { title: o.title || 'AFE → EAC waterfall', summary: summary, note: o.note,
      legend: [{ key: 'k-stone', label: 'Base budget', box: 1 }].concat(cont ? [{ key: 'k-hatch', label: 'Contingency (in AFE)', box: 1 }] : [], [{ key: 'k-copper', label: 'Increase', box: 1 }, { key: 'k-moss', label: 'Decrease', box: 1 }, { key: 'k-hatch2', label: 'Other / unallocated', box: 1 }, { key: 'k-ink', label: 'EAC', box: 1 }, { key: 'k-baseline', label: 'AFE ' + fm(afe), dash: 1 }]),
      table: { cols: ['Step', 'USD M', 'Running total USD M'], rows: rows } }, function (W) {
      var l = 56, r = 12, t = 22, n = bars.length, bw = (W - l - r) / n, narrow = bw < 52, b = narrow ? 84 : 54, h = (o.height || 300) + (narrow ? 30 : 0), gap = Math.min(18, bw * 0.28);
      var sy = lin(sc0.min, sc0.max, h - b, t), id1 = uid('wfh'), id2 = uid('wfo');
      var s = '<defs>' + hatch(id1) + hatch(id2, true) + '</defs>' + yAxis(sy, sc0.ticks, l, W - r, function (v) { return F.num(v / M6, 0); });
      var tg = [], fl = sy(sc0.min);
      bars.forEach(function (bar, i) {
        var x = l + i * bw + gap / 2, w = bw - gap, y0, y1, cls, lab;
        if (bar.type === 'base' || bar.type === 'total') { y0 = fl; y1 = sy(bar.value); cls = bar.type === 'base' ? 'f-stone' : 'f-ink'; }
        else { y0 = sy(Math.min(bar.start, bar.end)); y1 = sy(Math.max(bar.start, bar.end)); cls = bar.type === 'up' ? 'f-copper' : bar.type === 'down' ? 'f-moss' : ''; }
        var top = Math.min(y0, y1), ht = Math.max(1.5, Math.abs(y0 - y1));
        s += '<rect data-i="' + i + '" x="' + r1(x) + '" y="' + r1(top) + '" width="' + r1(w) + '" height="' + r1(ht) + '"' + (bar.type === 'other' ? ' fill="url(#' + id2 + ')"' : ' class="' + cls + '"') + ' rx="2"/>';
        if (bar.type === 'base' && cont) { var yc = sy(bar.value + cont); s += '<rect x="' + r1(x) + '" y="' + r1(yc) + '" width="' + r1(w) + '" height="' + r1(Math.max(1, sy(bar.value) - yc)) + '" fill="url(#' + id1 + ')" rx="2"/>'; top = yc; }
        if ((bar.type === 'base' || bar.type === 'total') && sc0.min > 0) s += '<path class="s-cut" d="M' + r1(x - 3) + ' ' + r1(fl - 9) + 'l' + r1(w + 6) + ' -6M' + r1(x - 3) + ' ' + r1(fl - 4) + 'l' + r1(w + 6) + ' -6"/>';
        lab = bar.type === 'base' || bar.type === 'total' ? fm(bar.type === 'base' && cont ? bar.value + cont : bar.value) : (bar.value >= 0 ? '+' : '') + fm(bar.value);
        if (!narrow || bar.type === 'base' || bar.type === 'total') s += txt(Math.max(l + 22, Math.min(W - r - 22, x + w / 2)), top - 5, lab, 't-val', 'middle');
        var SHORT = { base: cont ? 'AFE' : 'Base', vo_approved: 'VO approved', vo_pending: 'VO pending', trends: 'Trends', claims: 'Claims', realised_risk: 'Realised risk', productivity: 'Productivity', forex: 'Forex', other: 'Other', eac: 'EAC' };
        var lname = SHORT[bar.key] || bar.label;
        if (narrow) { var xr = r1(x + w / 2 + 4), yr = r1(h - b + 12); s += '<text x="' + xr + '" y="' + yr + '" text-anchor="end" class="t-lbl" transform="rotate(-45 ' + xr + ' ' + yr + ')">' + esc(short(lname, 16)) + '</text>'; }
        else {
          var lim = Math.max(6, Math.floor((bw - 6) / 6.4)), l1 = '', l2 = '';
          short(lname, 30).split(' ').forEach(function (wd) { if (!l2 && (!l1 || (l1 + ' ' + wd).length <= lim)) l1 = l1 ? l1 + ' ' + wd : wd; else l2 = l2 ? l2 + ' ' + wd : wd; });
          s += txt(x + w / 2, h - b + 15, short(l1, lim + 4), 't-lbl', 'middle') + (l2 ? txt(x + w / 2, h - b + 28, short(l2, lim + 2), 't-lbl', 'middle') : '');
        }
        if (i < n - 1) { var nx = l + (i + 1) * bw + gap / 2, lvl = sy(bar.type === 'total' ? bar.value : bar.end); s += '<line class="s-conn" x1="' + r1(x + w) + '" x2="' + r1(nx) + '" y1="' + r1(lvl) + '" y2="' + r1(lvl) + '"/>'; }
        tg.push({ x: x, y: top, w: w, h: ht, html: '<b>' + esc(bar.label) + '</b>' + tip(bar.type === 'up' ? 'k-copper' : bar.type === 'down' ? 'k-moss' : bar.type === 'total' ? 'k-ink' : 'k-stone', bar.type === 'base' || bar.type === 'total' ? 'Value' : 'Step', (bar.type === 'base' || bar.type === 'total' ? '' : bar.value >= 0 ? '+' : '') + fm(bar.value) + ' M') + (bar.type !== 'base' && bar.type !== 'total' ? tip('k-baseline', 'Running total', fm(bar.end) + ' M') : '') + (bar.type === 'base' && cont ? tip('k-hatch', 'Contingency', fm(cont) + ' M') + tip('k-baseline', 'AFE', fm(afe) + ' M') : '') });
      });
      var ya = sy(afe); s += '<line class="s-ref" x1="' + l + '" x2="' + (W - r) + '" y1="' + r1(ya) + '" y2="' + r1(ya) + '"/>';
      s += txt(l - 6, t - 8, 'USD M', 't-lbl', 'end');
      return { h: h, svg: s, targets: tg, mode: 'item', summary: summary };
    });
  };

  /* ---------------- tornado: swing around Σ EMV, top 10 ---------------- */
  C.tornado = function (host, o) {
    var it = o.items.slice(0, 10), c = o.center, all = [c];
    it.forEach(function (x) { all.push(x.lo, x.hi); });
    var sc0 = nice(Math.min.apply(null, all), Math.max.apply(null, all), 5);
    var summary = 'Top ' + it.length + ' risks by swing around Σ EMV ' + f.usdM(c) + '. Widest: ' + (it[0] ? it[0].id + ' ' + f.usdM(it[0].lo) + ' to ' + f.usdM(it[0].hi) : '–') + '.';
    return frame(host, { title: o.title || 'Tornado – risk swing', summary: summary, note: o.note,
      legend: [{ key: 'k-dvp3', label: 'Down side (p × min)', box: 1 }, { key: 'k-dvn3', label: 'Up side (p × max)', box: 1 }, { key: 'k-ink', label: 'Σ EMV', dash: 0 }],
      table: { cols: ['Risk', 'Low USD M', 'High USD M', 'Swing USD M'], rows: it.map(function (x) { return [x.id + ' ' + (x.title || ''), fm(x.lo), fm(x.hi), fm(x.hi - x.lo)]; }) } }, function (W) {
      var lab = Math.min(260, Math.max(120, W * 0.32)), l = lab + 8, r = 16, t = 14, rowH = 26, h = t + it.length * rowH + 30;
      var sx = lin(sc0.min, sc0.max, l, W - r), s = '', tg = [];
      sc0.ticks.forEach(function (v) { var x = r1(sx(v)); s += '<line class="grid" x1="' + x + '" x2="' + x + '" y1="' + t + '" y2="' + (h - 24) + '"/>' + txt(x, h - 8, F.num(v / M6, 0), 't-lbl', 'middle'); });
      it.forEach(function (x, i) {
        var y = t + i * rowH + 4, bh = rowH - 8, xc = sx(c), xl = sx(x.lo), xh = sx(x.hi);
        s += txt(l - 8, y + bh / 2 + 4, short(x.id + ' ' + (x.title || ''), Math.floor(lab / 6.3)), 't-lbl', 'end');
        s += '<rect data-i="' + i + '" class="f-dvp3" x="' + r1(Math.min(xl, xc)) + '" y="' + r1(y) + '" width="' + r1(Math.max(1, Math.abs(xc - xl))) + '" height="' + bh + '" rx="2"/>';
        s += '<rect class="f-dvn3" x="' + r1(xc) + '" y="' + r1(y) + '" width="' + r1(Math.max(1, xh - xc)) + '" height="' + bh + '" rx="2"/>';
        tg.push({ x: Math.min(xl, xc), y: y, w: Math.max(4, xh - Math.min(xl, xc)), h: bh, html: '<b>' + esc(x.id) + '</b> ' + esc(x.title || '') + tip('k-dvp3', 'Low', fm(x.lo) + ' M') + tip('k-dvn3', 'High', fm(x.hi) + ' M') + tip('k-ink', 'EMV', fm(x.emv) + ' M') });
      });
      var xc0 = r1(sx(c)); s += '<line class="s-cut" x1="' + xc0 + '" x2="' + xc0 + '" y1="' + (t - 4) + '" y2="' + (h - 24) + '" style="stroke-width:1.5"/>' + txt(xc0, t - 4, 'Σ EMV ' + fm(c), 't-val', 'middle');
      return { h: h + 4, svg: s, targets: tg, mode: 'item', summary: summary };
    });
  };

  /* ---------------- histogram (manpower): stacked actual + stepped plan + peak marker ---------------- */
  C.histogram = function (host, o) {
    var L = o.labels, S = o.series, n = L.length, tot = L.map(function (_, i) { return S.reduce(function (a, s) { return a + (s.values[i] || 0); }, 0); });
    var hi = Math.max.apply(null, tot.concat(o.plan || [0])), sc0 = nice(0, hi * 1.08, 4), pk = tot.indexOf(Math.max.apply(null, tot));
    var summary = (o.title || 'Histogram') + ': latest ' + F.int(tot[n - 1]) + ' ' + (o.unit || '') + (o.plan ? ' against plan ' + F.int(o.plan[n - 1]) : '') + '; peak ' + F.int(tot[pk]) + ' in week ending ' + F.date(L[pk]) + '.';
    return frame(host, { title: o.title || 'Histogram', summary: summary, note: o.note,
      legend: S.map(function (s) { return { key: 'k-' + s.cls, label: s.label, box: 1 }; }).concat(o.plan ? [{ key: 'k-stone', label: o.planLabel || 'Plan' }] : []),
      table: { cols: ['Week ending'].concat(S.map(function (s) { return s.label; }), ['Total'], o.plan ? ['Plan'] : []), rows: L.map(function (w, i) { return [F.date(w)].concat(S.map(function (s) { return F.int(s.values[i]); }), [F.int(tot[i])], o.plan ? [F.int(o.plan[i])] : []); }) } }, function (W) {
      var h = o.height || 260, l = 48, r = 10, t = 18, b = 30, bw = (W - l - r) / n, sy = lin(0, sc0.max, h - b, t), s = yAxis(sy, sc0.ticks, l, W - r, F.int), tg = [];
      L.forEach(function (w, i) {
        var x = l + i * bw + 1, cw = Math.max(1, bw - 2), acc = 0;
        S.forEach(function (sr) { var v = sr.values[i] || 0; if (!v) return; var y1 = sy(acc + v), y0 = sy(acc); s += '<rect class="f-' + sr.cls + '" x="' + r1(x) + '" y="' + r1(y1) + '" width="' + r1(cw) + '" height="' + r1(Math.max(0.5, y0 - y1 - (S.length > 1 ? 2 : 0))) + '"/>'; acc += v; });
        if (i % Math.max(1, Math.round(n / 8)) === 0) s += txt(x + cw / 2, h - 10, F.date(w), 't-lbl', 'middle');
        tg.push({ x: x + cw / 2, y: sy(tot[i]), html: '<b>Week ending ' + F.date(w) + '</b>' + S.map(function (sr) { return tip('k-' + sr.cls, sr.label, F.int(sr.values[i])); }).join('') + tip('k-ink', 'Total', F.int(tot[i])) + (o.plan ? tip('k-stone', o.planLabel || 'Plan', F.int(o.plan[i])) : '') });
      });
      if (o.plan) { var d = ''; o.plan.forEach(function (v, i) { var x0 = l + i * bw, x1 = x0 + bw, y = r1(sy(v)); d += (i ? 'L' : 'M') + r1(x0) + ' ' + y + 'L' + r1(x1) + ' ' + y; }); s += '<path class="halo" d="' + d + '"/><path class="s-plan-step" d="' + d + '"/>'; }
      var px = l + pk * bw + bw / 2, py = sy(tot[pk]); s += '<path class="mk-ink" d="M' + r1(px - 5) + ' ' + r1(py - 12) + 'h10l-5 7z"/>' + txt(px, py - 15, 'Peak ' + F.int(tot[pk]), 't-val', 'middle');
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };

  /* ---------------- aging: 0–30 / 31–60 / 61–90 / > 90 days (sequential primary tints) ---------------- */
  C.aging = function (host, o) {
    var R = o.rows, B = ['0–30', '31–60', '61–90', '> 90'], hi = Math.max.apply(null, R.map(function (r) { return r.b.reduce(function (a, v) { return a + v; }, 0); }).concat([1]));
    var summary = (o.title || 'Aging') + ': ' + R.map(function (r) { return r.label + ' ' + r.b.map(function (v, i) { return B[i] + ' d ' + F.num(v, o.dp || 0); }).join(', '); }).join('; ') + '.';
    return frame(host, { title: o.title || 'Aging', summary: summary, note: o.note,
      legend: B.map(function (b, i) { return { key: 'k-seq' + (i + 1), label: b + ' d', box: 1 }; }),
      table: { cols: ['Item'].concat(B.map(function (b) { return b + ' d'; })), rows: R.map(function (r) { return [r.label].concat(r.b.map(function (v) { return F.num(v, o.dp || 0); })); }) } }, function (W) {
      var lab = 120, l = lab + 8, r = 70, t = 8, rowH = 34, h = t + R.length * rowH + 8, sx = lin(0, hi, l, W - r), s = '', tg = [];
      R.forEach(function (row, i) {
        var y = t + i * rowH + 6, bh = rowH - 12, x = l;
        s += txt(l - 8, y + bh / 2 + 4, row.label, 't-lbl', 'end');
        row.b.forEach(function (v, j) { if (!v) return; var w = sx(v) - l; s += '<rect class="f-seq' + (j + 1) + '" x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(Math.max(1, w - 2)) + '" height="' + bh + '" rx="2"/>'; tg.push({ x: x, y: y, w: w, h: bh, html: '<b>' + esc(row.label) + ' · ' + B[j] + ' d</b>' + tip('k-seq' + (j + 1), o.unitLabel || 'Value', F.num(v, o.dp || 0)) }); x += w; });
        if (row.b[3]) s += '<path class="f-crit" d="M' + r1(x + 8) + ' ' + r1(y + bh - 1) + 'l6 -11l6 11z"/>' + txt(x + 30, y + bh / 2 + 4, '> 90 d', 't-crit', 'start');
      });
      return { h: h, svg: s, targets: tg, mode: 'item', summary: summary };
    });
  };

  /* ---------------- cash flow S-curve: monthly plan vs actual columns + cumulative plan / actual / forecast ---------------- */
  C.cashflow = function (host, o) {
    var M = o.months, n = M.length, cut = o.cutoff;
    var hiM = Math.max.apply(null, o.plan_m.concat(o.actual_m.map(function (v) { return v || 0; }), [1]));
    var hiC = Math.max.apply(null, o.plan_cum.concat(o.actual_cum.map(function (v) { return v || 0; }), o.forecast_cum.map(function (v) { return v || 0; }), [1]));
    var ic = M.reduce(function (a, m, i) { return m <= cut ? i : a; }, 0);
    var summary = (o.title || 'Cash flow') + ': cumulative actual ' + f.usdM(o.actual_cum[ic]) + ' against plan ' + f.usdM(o.plan_cum[ic]) + ' at cost cut-off ' + f.D(cut) + '; forecast reaches ' + f.usdM(o.forecast_cum[n - 1] || o.actual_cum[ic]) + ' by ' + F.month(M[n - 1]) + '.';
    return frame(host, { title: o.title || 'Cash flow S-curve', summary: summary, note: o.note,
      legend: [{ key: 'k-pvsoft2', label: 'Plan (month)', box: 1 }, { key: 'k-ink', label: 'Actual (month)', box: 1 }, { key: 'k-stone', label: 'Plan cumulative' }, { key: 'k-ink', label: 'Actual cumulative' }, { key: 'k-copper', label: 'Forecast cumulative', dash: 1 }],
      table: { cols: ['Month', 'Plan', 'Actual', 'Plan cum', 'Actual cum', 'Forecast cum'], rows: M.map(function (m, i) { return [F.month(m), fm(o.plan_m[i]), o.actual_m[i] == null ? '–' : fm(o.actual_m[i]), fm(o.plan_cum[i]), o.actual_cum[i] == null ? '–' : fm(o.actual_cum[i]), o.forecast_cum[i] == null ? '–' : fm(o.forecast_cum[i])]; }) } }, function (W) {
      var h = o.height || 300, l = 52, r = 52, t = 22, b = 30, bw = (W - l - r) / n, sL = q4(hiM), sR = q4(hiC), dL = dg(sL.step / M6), dR = dg(sR.step / M6), ev = every(n, bw, 38);
      var syL = lin(0, sL.max, h - b, t), syR = lin(0, sR.max, h - b, t), s = '', tg = [];
      [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { var y = r1(lin(0, 1, h - b, t)(q)); s += '<line class="grid" x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '"/>' + txt(l - 6, y + 4, F.num(sL.max * q / M6, dL), 't-lbl', 'end') + txt(W - r + 6, y + 4, F.num(sR.max * q / M6, dR), 't-lbl', 'start'); });
      M.forEach(function (m, i) {
        var x = l + i * bw, cw = Math.max(1, (bw - 3) / 2);
        s += '<rect class="f-pvsoft" x="' + r1(x + 1) + '" y="' + r1(syL(o.plan_m[i])) + '" width="' + r1(cw) + '" height="' + r1(Math.max(0, h - b - syL(o.plan_m[i]))) + '"/>';
        if (o.actual_m[i] != null) s += '<rect class="f-ink" x="' + r1(x + 1 + cw) + '" y="' + r1(syL(Math.max(0, o.actual_m[i]))) + '" width="' + r1(cw) + '" height="' + r1(Math.max(0, h - b - syL(Math.max(0, o.actual_m[i])))) + '"/>';
        if (i % ev === 0) s += txt(x + bw / 2, h - 10, F.month(m), 't-lbl', 'middle');
        tg.push({ x: x + bw / 2, y: syR(o.actual_cum[i] != null ? o.actual_cum[i] : o.forecast_cum[i] || 0), html: '<b>' + F.month(m) + '</b>' + tip('k-pvsoft2', 'Plan month', fm(o.plan_m[i]) + ' M') + (o.actual_m[i] != null ? tip('k-ink', 'Actual month', fm(o.actual_m[i]) + ' M') : '') + tip('k-stone', 'Plan cum', fm(o.plan_cum[i]) + ' M') + (o.actual_cum[i] != null ? tip('k-ink', 'Actual cum', fm(o.actual_cum[i]) + ' M') : '') + (o.forecast_cum[i] != null && m > cut ? tip('k-copper', 'Forecast cum', fm(o.forecast_cum[i]) + ' M') : '') });
      });
      function pth(vals, from) { var d = '', on = false; vals.forEach(function (v, i) { if (v == null || (from != null && i < from)) { on = false; return; } d += (on ? 'L' : 'M') + r1(l + i * bw + bw / 2) + ' ' + r1(syR(v)); on = true; }); return d; }
      var dp = pth(o.plan_cum), da = pth(o.actual_cum), fcv = o.forecast_cum.map(function (v, i) { return i === ic ? o.actual_cum[ic] : v; }), df = pth(fcv, ic);
      s += '<path class="halo" d="' + dp + '"/><path class="ln s-pv" d="' + dp + '"/><path class="halo" d="' + da + '"/><path class="ln s-actual" d="' + da + '"/><path class="halo" d="' + df + '"/><path class="ln s-eac dash" d="' + df + '"/>';
      var xc = r1(l + ic * bw + bw); s += '<line class="s-cut" x1="' + xc + '" x2="' + xc + '" y1="' + (t - 6) + '" y2="' + (h - b) + '"/>' + chip(xc, t - 20, 'Cut-off ' + F.date(cut), W);
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };

  /* ---------------- dot range: EAC1–EAC3 band, EAC2 point, official EAC (ink), BAC marker ---------------- */
  C.dotrange = function (host, o) {
    var R = o.rows, all = []; R.forEach(function (r) { [r.eac1, r.eac2, r.eac3, r.official, r.bac].forEach(function (v) { if (v != null && isFinite(v)) all.push(v); }); });
    var sc0 = nice(Math.min.apply(null, all) * 0.98, Math.max.apply(null, all) * 1.02, 5);
    var summary = R.map(function (r) { return r.label + ': official EAC ' + f.usdM(r.official) + ' vs statistical range ' + f.usdM(Math.min(r.eac1, r.eac3)) + '–' + f.usdM(Math.max(r.eac1, r.eac3)) + ', BAC ' + f.usdM(r.bac); }).join('; ') + '.';
    return frame(host, { title: o.title || 'EAC range', summary: summary, note: o.note,
      legend: [{ key: 'k-pvsoft2', label: 'EAC1–EAC3 range', box: 1 }, { key: 'k-stone', label: 'EAC1 / EAC2 / EAC3', box: 1 }, { key: 'k-ink', label: 'EAC of record', box: 1 }, { key: 'k-baseline', label: 'BAC', dash: 1 }],
      table: { cols: ['Scope', 'EAC1', 'EAC2', 'EAC3', 'EAC of record', 'BAC'], rows: R.map(function (r) { return [r.label, fm(r.eac1), fm(r.eac2), fm(r.eac3), fm(r.official), fm(r.bac)]; }) } }, function (W) {
      var lab = R.length > 1 ? 110 : 8, l = lab + 10, r = 16, t = 16, rowH = 38, h = t + R.length * rowH + 26, sx = lin(sc0.min, sc0.max, l, W - r), s = '', tg = [];
      sc0.ticks.forEach(function (v) { var x = r1(sx(v)); s += '<line class="grid" x1="' + x + '" x2="' + x + '" y1="' + t + '" y2="' + (h - 22) + '"/>' + txt(x, h - 6, F.num(v / M6, v / M6 < 100 ? 1 : 0), 't-lbl', 'middle'); });
      R.forEach(function (row, i) {
        var y = t + i * rowH + rowH / 2, a = Math.min(row.eac1, row.eac3), b2 = Math.max(row.eac1, row.eac3);
        if (R.length > 1) s += txt(l - 10, y + 4, row.label, 't-lbl', 'end');
        if (isFinite(a) && isFinite(b2)) s += '<rect class="f-pvsoft" x="' + r1(sx(a)) + '" y="' + r1(y - 7) + '" width="' + r1(Math.max(2, sx(b2) - sx(a))) + '" height="14" rx="7"/>';
        [['EAC1', row.eac1], ['EAC2', row.eac2], ['EAC3', row.eac3]].forEach(function (p) { if (p[1] != null && isFinite(p[1])) s += '<circle class="mk-stone" cx="' + r1(sx(p[1])) + '" cy="' + r1(y) + '" r="4"/>'; });
        if (row.bac != null) s += '<line class="s-ref" x1="' + r1(sx(row.bac)) + '" x2="' + r1(sx(row.bac)) + '" y1="' + r1(y - 13) + '" y2="' + r1(y + 13) + '"/>';
        if (row.official != null) s += '<circle class="mk-ink" cx="' + r1(sx(row.official)) + '" cy="' + r1(y) + '" r="7"/>';
        tg.push({ x: sx(Math.min(a, row.official, row.bac || a)) - 4, y: y - 12, w: Math.abs(sx(Math.max(b2, row.official, row.bac || b2)) - sx(Math.min(a, row.official, row.bac || a))) + 8, h: 24, html: '<b>' + esc(row.label) + '</b>' + tip('k-stone', 'EAC1 AC + (BAC − EV)', fm(row.eac1) + ' M') + tip('k-stone', 'EAC2 BAC ÷ CPI', fm(row.eac2) + ' M') + tip('k-stone', 'EAC3 CPI × SPI', fm(row.eac3) + ' M') + tip('k-ink', 'EAC of record', fm(row.official) + ' M') + tip('k-baseline', 'BAC', fm(row.bac) + ' M') });
      });
      return { h: h, svg: s, targets: tg, mode: 'item', summary: summary };
    });
  };

  /* ---------------- generic line chart: ISO labels, entity classes, refs, index bands, cut-off ---------------- */
  C.p7line = function (host, o) {
    var L = o.labels, n = L.length, S = o.series, vals = [];
    S.forEach(function (s) { s.values.forEach(function (v) { if (v != null && isFinite(v)) vals.push(v); }); });
    (o.refs || []).forEach(function (r) { vals.push(r.v); });
    if (o.bands === 'idx') vals.push(1.05, 0.85);
    var lo = o.min != null ? o.min : Math.min.apply(null, vals), hi = o.max != null ? o.max : Math.max.apply(null, vals);
    var sc0 = nice(o.min != null ? lo : lo - (hi - lo) * 0.05, o.max != null ? hi : hi + (hi - lo) * 0.05, 5), yf = o.yFmt || function (v) { return F.num(v / M6, 0); }, vf = o.vFmt || function (v) { return fm(v) + ' M'; };
    var lastI = function (s) { for (var i = n - 1; i >= 0; i--) if (s.values[i] != null) return i; return -1; };
    var summary = (o.title || 'Trend') + ': ' + n + ' points from ' + F.date(L[0]) + ' to ' + F.date(L[n - 1]) + '. Latest – ' + S.map(function (s) { var i = lastI(s); return s.label + ' ' + (i < 0 ? 'n/a' : vf(s.values[i])); }).join('; ') + '.';
    return frame(host, { title: o.title || 'Trend', summary: summary, note: o.note,
      legend: S.map(function (s) { return { key: 'k-' + s.cls, label: s.label, dash: s.dash ? 1 : 0 }; }).concat((o.refs || []).map(function (r) { return { key: 'k-baseline', label: r.label, dash: 1 }; }), o.bands === 'idx' ? [{ key: 'k-one', label: '1.00 reference', dash: 1 }] : []),
      table: { cols: [o.xTitle || 'Date'].concat(S.map(function (s) { return s.label; })), rows: L.map(function (d, i) { return [o.xFmt ? o.xFmt(d) : F.date(d)].concat(S.map(function (s) { return s.values[i] == null ? '–' : vf(s.values[i]); })); }) } }, function (W) {
      var h = o.height || 260, l = 50, r = 14, t = 18, b = 28, sy = lin(sc0.min, sc0.max, h - b, t), t0 = P.ms(L[0]), t1 = P.ms(L[n - 1]), sx = lin(t0, t1 === t0 ? t0 + 1 : t1, l, W - r), s = '', tg = [];
      if (o.bands === 'idx') {
        var yb = function (v) { return r1(Math.max(t, Math.min(h - b, sy(v)))); };
        s += '<rect class="band-ok" x="' + l + '" y="' + yb(sc0.max) + '" width="' + (W - l - r) + '" height="' + Math.max(0, yb(0.95) - yb(sc0.max)) + '"/>' +
          '<rect class="band-warn" x="' + l + '" y="' + yb(0.95) + '" width="' + (W - l - r) + '" height="' + Math.max(0, yb(0.9) - yb(0.95)) + '"/>' +
          '<rect class="band-crit" x="' + l + '" y="' + yb(0.9) + '" width="' + (W - l - r) + '" height="' + Math.max(0, yb(sc0.min) - yb(0.9)) + '"/>';
      }
      s += yAxis(sy, sc0.ticks, l, W - r, yf);
      var xl = function (i) { return String(o.xFmt ? o.xFmt(L[i]) : F.month(L[i])); }, lw = L.reduce(function (m, d, i) { return Math.max(m, xl(i).length); }, 0) * 6.2;
      var lastX = -1e9, gap = Math.max(o.labelGap || 64, lw + 14), idx = [];
      L.forEach(function (d, i) { var x = sx(P.ms(d)); if (x - lastX >= (idx.length === 1 && idx[0] === 0 ? Math.max(gap, lw * 1.5 + 12) : gap)) { idx.push(i); lastX = x; } });
      if (idx[idx.length - 1] === n - 1) idx.pop();
      while (idx.length && sx(P.ms(L[n - 1])) - sx(P.ms(L[idx[idx.length - 1]])) < (idx[idx.length - 1] === 0 ? lw * 2 + 12 : lw * 1.5 + 12)) idx.pop();
      idx.push(n - 1);
      idx.forEach(function (i) { s += txt(sx(P.ms(L[i])), h - 9, o.xFmt ? o.xFmt(L[i]) : F.month(L[i]), 't-lbl', i === n - 1 && n > 1 ? 'end' : i === 0 ? 'start' : 'middle'); });
      if (o.bands === 'idx') { var y1 = r1(sy(1)); s += '<line class="s-one" x1="' + l + '" x2="' + (W - r) + '" y1="' + y1 + '" y2="' + y1 + '"/>' + txt(W - r - 2, y1 - 4, '1.00', 't-lbl', 'end'); }
      (o.refs || []).forEach(function (rf) { var y = r1(sy(rf.v)); s += '<line class="s-ref" x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '"/>' + txt(l + 4, y - 4, rf.label, 't-lbl', 'start'); });
      if (o.cutoff && o.cutoff >= L[0] && o.cutoff <= L[n - 1]) { var xc = r1(sx(P.ms(o.cutoff))); s += '<line class="s-cut" x1="' + xc + '" x2="' + xc + '" y1="' + (t - 4) + '" y2="' + (h - b) + '"/>' + chip(xc, t - 19, 'Cut-off ' + F.date(o.cutoff), W); }
      S.forEach(function (sr) {
        var d = '', on = false, prevY = null;
        sr.values.forEach(function (v, i) {
          if (v == null || !isFinite(v)) { on = false; return; }
          var x = r1(sx(P.ms(L[i]))), y = r1(sy(v));
          if (sr.step && on) d += 'L' + x + ' ' + prevY;
          d += (on ? 'L' : 'M') + x + ' ' + y; on = true; prevY = y;
        });
        s += '<path class="halo" d="' + d + '"/><path class="ln s-' + sr.cls + (sr.dash ? ' dash' : '') + '" d="' + d + '"' + (sr.width ? ' style="stroke-width:' + sr.width + '"' : '') + '/>';
        if (sr.hollow) sr.values.forEach(function (v, i) { if (v != null && isFinite(v) && (i % Math.max(1, Math.round(n / 14)) === 0 || i === n - 1)) s += '<circle class="mk-hollow" cx="' + r1(sx(P.ms(L[i]))) + '" cy="' + r1(sy(v)) + '" r="3.5"/>'; });
      });
      L.forEach(function (d, i) { tg.push({ x: sx(P.ms(d)), y: t, html: '<b>' + (o.xFmt ? o.xFmt(d) : F.date(d)) + '</b>' + S.map(function (sr) { return sr.values[i] == null || !isFinite(sr.values[i]) ? '' : tip('k-' + sr.cls, sr.label, vf(sr.values[i])); }).join('') }); });
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };

  /* ---------------- stacked columns by entity + optional cumulative line (right axis, same unit) ---------------- */
  C.p7stack = function (host, o) {
    var L = o.labels, n = L.length, S = o.series, tot = L.map(function (_, i) { return S.reduce(function (a, s) { return a + (s.values[i] || 0); }, 0); });
    var cum = [], c0 = o.cumStart || 0; tot.forEach(function (v) { c0 += v; cum.push(c0); });
    var neg = Math.min.apply(null, tot) < 0, sL = neg ? nice(Math.min.apply(null, tot), Math.max.apply(null, tot.concat([1])), 4) : q4(Math.max.apply(null, tot.concat([1]))), sR = q4(Math.max.apply(null, cum.concat([1])));
    var dL = dg((sL.max - sL.min) / 4 / M6), dR = dg(sR.step / M6);
    var summary = (o.title || 'Stacked') + ': total ' + f.usdM(tot.reduce(function (a, v) { return a + v; }, 0)) + ' over ' + n + ' months; peak month ' + F.month(L[tot.indexOf(Math.max.apply(null, tot))]) + '.';
    return frame(host, { title: o.title || 'Stacked columns', summary: summary, note: o.note,
      legend: S.map(function (s) { return { key: 'k-' + s.cls, label: s.label, box: 1 }; }).concat(o.cum ? [{ key: 'k-copper', label: o.cumLabel || 'Cumulative', dash: 1 }] : []),
      table: { cols: ['Month'].concat(S.map(function (s) { return s.label; }), ['Total'], o.cum ? [o.cumLabel || 'Cumulative'] : []), rows: L.map(function (m, i) { return [F.month(m)].concat(S.map(function (s) { return fm(s.values[i] || 0); }), [fm(tot[i])], o.cum ? [fm(cum[i])] : []); }) } }, function (W) {
      var h = o.height || 280, l = 50, r = o.cum ? 50 : 12, t = 16, b = 28, bw = (W - l - r) / n, sy = lin(sL.min, sL.max, h - b, t), syR = lin(0, sR.max, h - b, t), s = '', tg = [];
      [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { var v = sL.min + (sL.max - sL.min) * q, y = r1(sy(v)); s += '<line class="grid" x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '"/>' + txt(l - 6, y + 4, F.num(v / M6, dL), 't-lbl', 'end') + (o.cum ? txt(W - r + 6, y + 4, F.num(sR.max * q / M6, dR), 't-lbl', 'start') : ''); });
      L.forEach(function (m, i) {
        var x = l + i * bw + 2, cw = Math.max(1, bw - 4), pos = 0;
        S.forEach(function (sr) { var v = sr.values[i] || 0; if (v <= 0) return; var y1 = sy(pos + v), y0 = sy(pos); s += '<rect class="f-' + sr.cls + '" x="' + r1(x) + '" y="' + r1(y1) + '" width="' + r1(cw) + '" height="' + r1(Math.max(0.5, y0 - y1 - 1.5)) + '"/>'; pos += v; });
        if (i % every(n, bw, 38) === 0) s += txt(x + cw / 2, h - 9, F.month(m), 't-lbl', 'middle');
        tg.push({ x: x + cw / 2, y: sy(tot[i]), html: '<b>' + F.month(m) + '</b>' + S.map(function (sr) { return sr.values[i] ? tip('k-' + sr.cls, sr.label, fm(sr.values[i]) + ' M') : ''; }).join('') + tip('k-ink', 'Total', fm(tot[i]) + ' M') + (o.cum ? tip('k-copper', o.cumLabel || 'Cumulative', fm(cum[i]) + ' M') : '') });
      });
      if (o.cum) { var d = cum.map(function (v, i) { return (i ? 'L' : 'M') + r1(l + i * bw + bw / 2) + ' ' + r1(syR(v)); }).join(''); s += '<path class="halo" d="' + d + '"/><path class="ln s-eac dash" d="' + d + '"/>'; }
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };

  /* ---------------- Monte Carlo: histogram + CDF with P50 / P80 markers ---------------- */
  C.mcdist = function (host, o) {
    var B = o.hist, n = B.length, mx = Math.max.apply(null, B.map(function (b) { return b.n; }).concat([1])), x0 = B[0].x0, x1 = B[n - 1].x1;
    var summary = 'Monte Carlo ' + F.int(o.n) + ' iterations (seed ' + o.seed + '): mean ' + f.usdM(o.mean) + ', P50 ' + f.usdM(o.p50) + ', P80 ' + f.usdM(o.p80) + '.';
    return frame(host, { title: o.title || 'Exposure distribution', summary: summary, note: o.note,
      legend: [{ key: 'k-pvsoft2', label: 'Iterations per bin', box: 1 }, { key: 'k-ink', label: 'Cumulative probability' }, { key: 'k-copper', label: 'P50 / P80', dash: 1 }],
      table: { cols: ['From USD M', 'To USD M', 'Iterations', 'Cumulative'], rows: B.map(function (b) { return [fm(b.x0), fm(b.x1), F.int(b.n), F.pct(b.cdf)]; }) } }, function (W) {
      var h = o.height || 260, l = 46, r = 44, t = 20, b = 28, sx = lin(x0, x1, l, W - r), qy = q4(mx * 1.04), sy = lin(0, qy.max, h - b, t), sc = lin(0, 1, h - b, t), s = '', tg = [], ticks = nice(x0, x1, 5).ticks;
      [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { var y = r1(sc(q)); s += '<line class="grid" x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '"/>' + txt(W - r + 6, y + 4, F.pct(q, 0), 't-lbl', 'start') + txt(l - 6, y + 4, F.int(qy.max * q), 't-lbl', 'end'); });
      ticks.forEach(function (v) { if (v < x0 || v > x1) return; s += txt(sx(v), h - 9, F.num(v / M6, 0), 't-lbl', 'middle'); });
      B.forEach(function (bn, i) { var xa = sx(bn.x0), xb = sx(bn.x1); s += '<rect class="f-pvsoft" x="' + r1(xa + 0.5) + '" y="' + r1(sy(bn.n)) + '" width="' + r1(Math.max(0.5, xb - xa - 1)) + '" height="' + r1(h - b - sy(bn.n)) + '"/>'; tg.push({ x: (xa + xb) / 2, y: sy(bn.n), html: '<b>' + fm(bn.x0) + '–' + fm(bn.x1) + ' M</b>' + tip('k-pvsoft2', 'Iterations', F.int(bn.n)) + tip('k-ink', 'Cumulative', F.pct(bn.cdf)) }); });
      var d = 'M' + r1(sx(x0)) + ' ' + r1(sc(0)) + B.map(function (bn) { return 'L' + r1(sx(bn.x1)) + ' ' + r1(sc(bn.cdf)); }).join(''); s += '<path class="halo" d="' + d + '"/><path class="s-cdf" d="' + d + '"/>';
      [['P50', o.p50, 10], ['P80', o.p80, 24]].forEach(function (p) { var x = r1(sx(p[1])); s += '<line class="ln s-eac dash" style="stroke-width:1.5" x1="' + x + '" x2="' + x + '" y1="' + t + '" y2="' + (h - b) + '"/>' + txt(x + 4, t + p[2], p[0] + ' ' + fm(p[1]), 't-val', 'start'); });
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };

  /* ---------------- contingency donut: drawn vs remaining, physical progress marker ---------------- */
  C.contDonut = function (host, o) {
    var dPct = o.drawdownPct, prog = o.progress;
    var summary = 'Contingency ' + f.usdM(o.initial) + ': drawn ' + F.pct(dPct) + ' against physical progress ' + F.pct(prog) + '; remaining ' + f.usdM(o.rc) + ' at cost cut-off.';
    return frame(host, { title: 'Contingency drawdown vs progress', summary: summary, srTable: true,
      legend: [{ key: 'k-copper', label: 'Drawn', box: 1 }, { key: 'k-pvsoft2', label: 'Remaining', box: 1 }, { key: 'k-ink', label: 'Physical progress' }],
      table: { cols: ['Measure', 'Value'], rows: [['Initial', fm(o.initial)], ['Drawn (gross)', F.pct(dPct)], ['Remaining USD M', fm(o.rc)], ['Physical progress', F.pct(prog)]] } }, function (W) {
      var size = Math.min(W, 200), cx = W / 2, cy = size / 2 + 4, R = size / 2 - 14, sw = 18, a = function (q) { return -Math.PI / 2 + q * 2 * Math.PI; };
      function arc(rr, q0, q1) { var x0 = cx + rr * Math.cos(a(q0)), y0 = cy + rr * Math.sin(a(q0)), x1 = cx + rr * Math.cos(a(q1)), y1 = cy + rr * Math.sin(a(q1)); return 'M' + r1(x0) + ' ' + r1(y0) + 'A' + rr + ' ' + rr + ' 0 ' + (q1 - q0 > 0.5 ? 1 : 0) + ' 1 ' + r1(x1) + ' ' + r1(y1); }
      var s = '<path d="' + arc(R, 0, 0.9999) + '" class="ln" style="stroke:var(--chart-pv-soft);stroke-width:' + sw + '"/>' + (dPct > 0 ? '<path d="' + arc(R, 0, Math.min(0.9999, dPct)) + '" class="ln" style="stroke:var(--chart-eac);stroke-dasharray:none;stroke-width:' + sw + ';stroke-linecap:butt"/>' : '') +
        '<path d="' + arc(R + sw / 2 + 5, 0, Math.min(0.9999, Math.max(0.001, prog))) + '" class="ln s-actual" style="stroke-width:3"/>' +
        txt(cx, cy - 4, fm(o.rc), 't-val', 'middle', ' style="font-size:20px"') + txt(cx, cy + 14, 'USD M remaining', 't-lbl', 'middle');
      return { h: size + 10, svg: s, targets: [{ x: cx - R, y: cy - R, w: 2 * R, h: 2 * R, html: '<b>Contingency</b>' + tip('k-copper', 'Drawn (gross)', F.pct(dPct)) + tip('k-ink', 'Physical progress', F.pct(prog)) + tip('k-pvsoft2', 'Remaining', fm(o.rc) + ' M') }], mode: 'item', summary: summary };
    });
  };
  /* ---------------- classic S-curve (generic): periodic columns on the left axis, cumulative lines on the right axis (same unit) ---------------- */
  C.p7dual = function (host, o) {
    var M = o.months, n = M.length, cut = o.cutoff, cols = o.columns, lines = o.lines;
    var hiM = 1, hiC = 1; cols.forEach(function (c) { c.values.forEach(function (v) { if (v != null && v > hiM) hiM = v; }); }); lines.forEach(function (l) { l.values.forEach(function (v) { if (v != null && v > hiC) hiC = v; }); });
    (o.refs || []).forEach(function (r) { if (r.v > hiC) hiC = r.v; });
    var ic = M.reduce(function (a, m, i) { return m <= cut ? i : a; }, 0), vf = o.vFmt || function (v) { return fm(v) + ' M'; };
    var summary = (o.title || 'S-curve') + ': at ' + f.D(cut) + ' ' + lines.map(function (l) { return l.label + ' ' + (l.values[ic] == null ? 'n/a' : vf(l.values[ic])); }).join(', ') + '.';
    return frame(host, { title: o.title || 'S-curve', summary: summary, note: o.note,
      legend: cols.map(function (c) { return { key: 'k-' + c.key, label: c.label, box: 1 }; }).concat(lines.map(function (l) { return { key: 'k-' + l.key, label: l.label, dash: l.dash ? 1 : 0 }; }), (o.refs || []).map(function (r) { return { key: 'k-baseline', label: r.label, dash: 1 }; })),
      table: { cols: ['Month'].concat(cols.map(function (c) { return c.label; }), lines.map(function (l) { return l.label; })), rows: M.map(function (m, i) { return [F.month(m)].concat(cols.map(function (c) { return c.values[i] == null ? '–' : vf(c.values[i]); }), lines.map(function (l) { return l.values[i] == null ? '–' : vf(l.values[i]); })); }) } }, function (W) {
      var h = o.height || 280, l = 52, r = 52, t = 22, b = 30, bw = (W - l - r) / n, sL = q4(hiM), sR = q4(hiC * 1.02), dL = dg(sL.step / M6), dR = dg(sR.step / M6), yf = o.yFmt || function (v, d) { return F.num(v / M6, d); };
      var syL = lin(0, sL.max, h - b, t), syR = lin(0, sR.max, h - b, t), s = '', tg = [], nc = cols.length;
      [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { var y = r1(lin(0, 1, h - b, t)(q)); s += '<line class="grid" x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '"/>' + txt(l - 6, y + 4, yf(sL.max * q, dL), 't-lbl', 'end') + txt(W - r + 6, y + 4, yf(sR.max * q, dR), 't-lbl', 'start'); });
      M.forEach(function (m, i) {
        var x = l + i * bw, cw = Math.max(0.8, (bw - 2) / nc);
        cols.forEach(function (c, j) { var v = c.values[i]; if (v == null || v <= 0) return; s += '<rect class="' + c.cls + '" x="' + r1(x + 1 + j * cw) + '" y="' + r1(syL(v)) + '" width="' + r1(Math.max(0.6, cw - 0.6)) + '" height="' + r1(Math.max(0, h - b - syL(v))) + '"/>'; });
        if (i % every(n, bw, 38) === 0) s += txt(x + bw / 2, h - 10, F.month(m), 't-lbl', 'middle');
        tg.push({ x: x + bw / 2, y: t, html: '<b>' + F.month(m) + '</b>' + cols.map(function (c) { return c.values[i] == null ? '' : tip('k-' + c.key, c.label, vf(c.values[i])); }).join('') + lines.map(function (ln) { return ln.values[i] == null ? '' : tip('k-' + ln.key, ln.label, vf(ln.values[i])); }).join('') });
      });
      (o.refs || []).forEach(function (rf) { var y = r1(syR(rf.v)); s += '<line class="s-ref" x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '"/>' + txt(l + 4, y - 4, rf.label, 't-lbl', 'start'); });
      lines.forEach(function (ln) { var d = '', on = false; ln.values.forEach(function (v, i) { if (v == null) { on = false; return; } d += (on ? 'L' : 'M') + r1(l + i * bw + bw / 2) + ' ' + r1(syR(v)); on = true; }); s += '<path class="halo" d="' + d + '"/><path class="ln ' + ln.cls + (ln.dash ? ' dash' : '') + '" d="' + d + '"/>'; });
      var xc = r1(l + ic * bw + bw); s += '<line class="s-cut" x1="' + xc + '" x2="' + xc + '" y1="' + (t - 6) + '" y2="' + (h - b) + '"/>' + chip(xc, t - 20, 'Cut-off ' + F.date(cut), W);
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };
})();

/* ADH PMIS Hub · Cost & EVM layer – additive extensions of existing pages (manpower, productivity, reports) and report packs */
(function () {
  'use strict';
  var A = window.ADH, H = window.HUB, P = H && H.p7;
  if (!A || !H || !P) return;
  var f = P.f, esc = A.util.esc, I = A.icon, CH = A.charts, F = A.fmt;

  /* keep the cost model in step with data refreshes (weekly input invalidates cached reads) */
  var inv0 = H.invalidate;
  if (typeof inv0 === 'function') H.invalidate = function () { P.reset(); return inv0.apply(this, arguments); };

  /* ---------------- report packs (registered into the Reports page list; Excel via its workbook writer) ---------------- */
  var M6 = 1e6;
  var fmtCell = function (t, v, col) {
    if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) return '–';
    if (t == null || t === 'text') return esc(P.hum(v, col));
    switch (t) { case 'M': return f.M(v); case 'M2': return f.M(v, 2); case 'sM': return f.sM(v); case 'pct': return f.pct(v); case 'spct': return f.spct(v); case 'idx': return f.idx(v); case 'd1': return F.num(v, 1); case 'int': return f.int(v); case 'days': return f.days(v); case 'date': return f.d(v); case 'mh': return f.mh(v); default: return esc(v); }
  };
  function secTable(s) {
    return P.htable(s.cols.map(function (c) { return { l: c.l, k: c.k, n: c.t && c.t !== 'date' && c.t !== 'text', f: function (v, r) { return fmtCell(c.t === 'sM' && r && (r.type === 'base' || r.type === 'total') ? 'M' : c.t, v, c.l); }, rag: c.rag, key: c.key }; }), s.rows, { caption: s.t });
  }
  function excelSec(s) {           // P6 report workbook format: cols {k, l, t}, rows objects (USD → USD M)
    var cols = s.cols.map(function (c, i) { return { k: 'c' + i, l: c.t === 'M' || c.t === 'M2' || c.t === 'sM' ? c.l + ' (USD M)' : c.l, t: c.t === 'M' || c.t === 'M2' || c.t === 'sM' ? 'num2' : c.t === 'idx' || c.t === 'd1' ? 'num2' : c.t === 'int' || c.t === 'days' || c.t === 'mh' ? 'int' : c.t === 'pct' || c.t === 'spct' ? 'pct' : null }; });
    var rows = s.rows.map(function (r) { var o = {}; s.cols.forEach(function (c, i) { var v = typeof c.k === 'function' ? c.k(r) : r[c.k]; if (typeof v === 'number' && (c.t === 'M' || c.t === 'M2' || c.t === 'sM')) v = Math.round(v / M6 * 1e6) / 1e6; o['c' + i] = v; }); return o; });
    return { t: s.t, cols: cols, rows: rows };
  }
  function rk(l, v, rag, u, def) { return { l: l, v: v, rag: rag || 'neutral', u: u || '', def: def || '' }; }
  function viewFn(pk) {
    return async function (main, ctx) {
      var M = await P.model(); if (!ctx.isCurrent()) return;
      var D = pk.make(M, ctx.scope), today = new Date().toISOString().slice(0, 10);
      main.innerHTML = '<article class="p7-rpt" data-report="' + pk.id + '"><header class="p7-rhd"><div><h1>' + esc(pk.title) + '</h1><p>Arunika Deepwater Hub · ' + esc(P.scopeLbl(ctx.scope)) + ' · revision 0 · issued ' + f.D(today) + '</p></div>' +
        '<div class="ui-row x-noprint"><a class="ui-btn" href="#/reports">' + I('reports') + 'All reports</a><button type="button" class="ui-btn" id="p7rX">' + I('download') + 'Excel</button><button type="button" class="ui-btn ui-btn--primary" id="p7rP">' + I('print') + 'Print / PDF</button></div></header><div id="p7rB"></div>' +
        '<section class="p7-sign" aria-label="Sign-off"><div><b>Prepared</b>Cost Engineer<span>Name · signature · date</span></div><div><b>Checked</b>Project Controls Manager<span>Name · signature · date</span></div><div><b>Approved</b>Project Manager<span>Name · signature · date</span></div></section>' +
        '<div class="p7-rkpi">' + D.kpis.map(function (k) { return '<div><span>' + esc(k.l) + '</span><b data-rag="' + k.rag + '"' + (k.key ? ' data-k="' + esc(k.key) + '" data-v="' + (k.raw == null ? '' : k.raw) + '"' : '') + '>' + esc(k.v) + (k.u ? ' <small>' + esc(k.u) + '</small>' : '') + '</b></div>'; }).join('') + '</div>' +
        D.secs.map(function (s, i) { return '<section class="p7-rsec' + (s.long ? ' p7-long' : '') + '"><h2>' + (i + 1) + '. ' + esc(s.t) + (s.sub ? '<small>' + esc(s.sub) + '</small>' : '') + '</h2>' + (s.html || '') + '<div id="p7rc' + i + '"></div>' + (s.cols ? secTable(s) : '') + (s.note ? '<p class="p7-note">' + esc(s.note) + '</p>' : '') + '</section>'; }).join('') + '</article>';
      P.banner(P.$('#p7rB', main), M);
      document.body.classList.add('p7-printing');
      var off = function () { if (!/[?&]r=p7-/.test(location.hash)) { document.body.classList.remove('p7-printing'); window.removeEventListener('hashchange', off); } };
      window.addEventListener('hashchange', off);
      D.secs.forEach(function (s, i) { if (s.chart) s.chart(P.$('#p7rc' + i, main)); });
      P.$('#p7rP', main).onclick = function () { window.print(); };
      P.$('#p7rX', main).onclick = async function () { var rm = await H.loadModule('reports'); rm.excel(pk.def, ctx.scope, await pk.def.build(ctx.scope)); };
      if (ctx.q.print === '1' && !navigator.webdriver) setTimeout(function () { window.print(); }, 500);
      H.out = H.out || {}; H.out.p7report = { id: pk.id, kpis: D.kpis.length, secs: D.secs.length };
    };
  }
  var PACKS = [];
  function pack(id, title, icon, desc, make) {
    var pk = { id: id, title: title, make: make };
    pk.def = { id: id, title: title, icon: icon, desc: desc, p7: true,
      build: async function (scope) { var M = await P.model(), D = make(M, scope); return { kpis: D.kpis, sections: D.secs.filter(function (s) { return s.cols; }).map(excelSec) }; },
      view: viewFn(pk) };
    PACKS.push(pk);
  }
  P.packs = PACKS;

  /* shared builders */
  function contractRows(M) { return M.contracts.map(function (k) { return Object.assign({ k: k }, M.lensA.c[k]); }).concat([Object.assign({ k: 'Total', _tot: 1 }, M.lensA.p)]); }
  var COLS_COST = [{ l: 'Contract', k: 'k' }, { l: 'AFE', k: 'afe', t: 'M' }, { l: 'CB', k: 'cb', t: 'M' }, { l: 'Commitment', k: 'commitment', t: 'M' }, { l: 'Incurred', k: 'incurred', t: 'M' }, { l: 'ETC', k: 'etc', t: 'M' }, { l: 'EAC', k: 'eac', t: 'M', key: function (r) { return r._tot ? 'lensA.p.eac' : 'lensA.c.' + r.k + '.eac'; } }, { l: 'EAC vs AFE', k: 'eac_vs_afe', t: 'spct', rag: function (v) { return EVM.rag.afe(v); } }, { l: 'Headroom', k: 'headroom', t: 'sM' }];
  function rcaRows(M, ks) { return M.rca_ids.filter(function (r) { return !ks || ks.indexOf(M.rca_meta[r].contract) >= 0; }).map(function (r) { return Object.assign({ id: r }, M.rca[r]); }); }
  var COLS_CA = [{ l: 'Control account', k: 'id' }, { l: 'BAC', k: 'bac', t: 'M' }, { l: 'PV', k: 'pv', t: 'M' }, { l: 'EV', k: 'ev', t: 'M' }, { l: 'AC', k: 'ac', t: 'M' }, { l: 'SV%', k: 'svp', t: 'spct' }, { l: 'CV%', k: 'cvp', t: 'spct' }, { l: 'SPI', k: 'spi', t: 'idx', rag: function (v) { return EVM.rag.idx(v); } }, { l: 'CPI', k: 'cpi', t: 'idx', rag: function (v) { return EVM.rag.idx(v); } }, { l: 'EAC', k: 'eac', t: 'M' }, { l: 'VAC', k: 'vac', t: 'sM' }, { l: 'VAR', k: function (r) { return r.var_required ? r.triggers.join(' / ') : ''; } }];
  function dq(M) {
    var d = M.dq || {}, out = [], x3 = d.X03 || {}, lb = x3.labels || {}, lk = Object.keys(lb).filter(function (k) { return k && k !== 'undefined'; }), mm = x3.mismatch || [];
    out.push('Cost cut-off ' + f.D(M.meta.cost_cutoff) + ' and progress cut-off ' + f.D(M.meta.data_date) + ' are never mixed in one ratio.');
    if (lk.length) out.push('EAC method labels: ' + lk.map(function (k) { return P.hum(k) + ' ' + lb[k]; }).join(', ') + (!x3.cpi_labelled ? ' – no CPI-labelled control account.' : mm.length ? ' – ' + mm.length + ' of ' + x3.cpi_labelled + ' CPI-labelled control accounts differ from BAC ÷ CPI by more than 5 % (' + mm.slice(0, 3).map(function (o) { return o.ca + ' ' + f.M(o.eac) + ' vs ' + f.M(o.ref); }).join('; ') + ' USD M) – method label to be confirmed by the CAM.' : ' – all ' + x3.cpi_labelled + ' CPI-labelled control accounts agree with BAC ÷ CPI within 5 %.'));
    if (d.X08) { var pv = Object.keys(d.X08.pmb_versions || {}).filter(function (k) { return k && k !== 'undefined'; }); out.push('Approved VO not yet in the PMB' + (pv.length ? ' (budget version ' + pv.join(', ') + ')' : '') + ': USD ' + f.M(d.X08.approved_vo_not_in_pmb) + ' M held as undistributed budget (UB).'); }
    if (d.X10 && d.X10.length) out.push('AC > EV on LSTK ' + d.X10.map(function (x) { return x.contract + ' ' + f.M(x.ac_minus_ev, 2); }).join(', ') + ' USD M: over-certification on some control accounts, not inefficiency.');
    if (d.X07) out.push('Contingency balance ' + f.M(d.X07.balance_cost_cutoff) + ' at cost cut-off and ' + f.M(d.X07.balance_data_date) + ' at data date.');
    if (d.X06) out.push('Records after cost cut-off: VO ' + (d.X06.vo.join(', ') || 'none') + '; trend ' + (d.X06.trend.join(', ') || 'none') + '; contingency ' + (d.X06.contingency.join(', ') || 'none') + '.');
    if (d.X05 && d.X05.max_probability_pct) out.push('Trend probability is recorded as ' + (d.X05.unit === 'fraction' ? 'a fraction (0–1)' : 'a percentage') + ' and shown in % throughout.');
    return out;
  }
  var dqHtml = function (M) { return '<ul class="p7-sum">' + dq(M).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>'; };

  pack('p7-cost', 'Monthly Cost Report', 'cost', 'Cost per contract vs AFE, contingency and adequacy, waterfall AFE → EAC, EAC bridge and trend, change, risk, cash flow – as of the cost cut-off.', function (M) {
    var A = M.lensA.p, C = M.cont, W = M.wf.p;
    var kp = [rk('EAC (official)', f.M(A.eac), 'neutral', 'USD M', 'K-EVM-11'), rk('EAC vs AFE', f.spct(A.eac_vs_afe, 2), EVM.rag.afe(A.eac_vs_afe), '', 'K-CST-07'), rk('Headroom', f.sM(A.headroom), A.headroom < 0 ? 'crit' : 'ok', 'USD M', 'K-CST-08'), rk('Contingency remaining', f.M(C.rc), C.rag_cont, 'USD M', 'K-CST-10'),
      rk('Unfunded overrun', f.M(A.unfunded), A.unfunded > 0 ? 'crit' : 'ok', 'USD M', 'K-CST-09'), rk('P80 exposure', f.M(C.p80), 'neutral', 'USD M', 'K-RSK-07'), rk('Adequacy @P80', f.idx(C.adequacy, 2), C.adequacyRag, '', 'K-CST-11'), rk('CPI', f.idx(M.p.cpi), EVM.rag.idx(M.p.cpi), '', 'K-EVM-08')];
    kp[0].key = 'lensA.p.eac'; kp[0].raw = A.eac; kp[3].key = 'cont.rc'; kp[3].raw = C.rc; kp[6].key = 'cont.adequacy'; kp[6].raw = C.adequacy;
    var ex = ['EAC of record is USD ' + f.M(A.eac) + ' M against an AFE of USD ' + f.M(A.afe) + ' M (' + f.spct(A.eac_vs_afe, 2) + '); headroom ' + f.sM(A.headroom) + ' M.',
      'Contingency remaining USD ' + f.M(C.rc) + ' M after ' + f.pct(C.drawdownPct) + ' drawdown against ' + f.pct(C.progress) + ' physical progress; unfunded overrun USD ' + f.M(A.unfunded) + ' M.',
      'Open exposure not in the EAC: P50 USD ' + f.M(C.p50) + ' M, P80 USD ' + f.M(C.p80) + ' M – adequacy ' + f.idx(C.adequacy, 2) + '; AFE supplement at P80 USD ' + f.M(C.supplement) + ' M.',
      'Waterfall: Other / unallocated ' + f.sM(W.residual) + ' M (' + f.spct(W.residualPct, 2) + ' of EAC) – EAC movement not explained by recorded changes; largest contract residuals ' + M.contracts.slice().sort(function (a, b) { return Math.abs(M.wf.c[b].residualPct) - Math.abs(M.wf.c[a].residualPct); }).slice(0, 2).map(function (k) { return k + ' ' + f.spct(M.wf.c[k].residualPct, 1); }).join(', ') + '.'];
    var CF = M.cf || {};
    return { kpis: kp, secs: [
      { t: 'Executive summary', html: '<ul class="p7-sum">' + ex.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' },
      { t: 'Cost summary per contract', sub: 'USD M', cols: COLS_COST, rows: contractRows(M) },
      { t: 'Contingency & adequacy', cols: [{ l: 'Measure', k: 'l' }, { l: 'Value', k: 'v', t: 'M' }, { l: 'Rule', k: 'r' }], rows: [{ l: 'Initial', v: C.initial, r: 'Initial transaction' }, { l: 'Drawdown (gross)', v: C.drawdownGross, r: 'Drawdown transactions ≤ cut-off' }, { l: 'Returned', v: C.returns, r: 'Return transactions' }, { l: 'Remaining (RC)', v: C.rc, r: 'ledger balance at cut-off' }, { l: 'Current budget (CB)', v: C.cb, r: 'Σ AFE + drawdown' }, { l: 'CB + RC − AFE', v: C.identity, r: 'identity = 0' }, { l: 'Headroom', v: C.headroom, r: 'AFE − EAC' }, { l: 'P50', v: C.p50, r: 'Monte Carlo' }, { l: 'P80 (required contingency)', v: C.p80, r: 'Monte Carlo' }, { l: 'Shortfall @P80', v: C.shortfall, r: 'max(0, P80 − headroom)' }, { l: 'FFC @P80', v: C.ffc, r: 'EAC + P80' }, { l: 'AFE supplement', v: C.supplement, r: 'max(0, FFC − AFE)' }] },
      { t: 'Waterfall AFE → EAC', sub: 'Company-borne, USD M', chart: function (h) { CH.waterfall(h, { bars: W.bars, contingency: A.contingency_initial, afe: A.afe, close: W.close, height: 250 }); }, cols: [{ l: 'Step', k: 'label' }, { l: 'USD M', k: 'value', t: 'sM' }, { l: 'Running total', k: 'end', t: 'M' }], rows: W.bars.filter(function (b) { return b.type !== 'total'; }).concat([W.bars[W.bars.length - 1]]) },
      { t: 'EAC movement bridge', sub: f.mon(M.bridge.from) + ' → ' + f.mon(M.bridge.to), cols: [{ l: 'Driver', k: 'driver' }].concat(M.contracts.map(function (k) { return { l: k, k: k, t: 'sM' }; }), [{ l: 'Total', k: 'total', t: 'sM' }]), rows: M.bridge.rows },
      { t: 'EAC trend – 12 months', chart: function (h) { CH.p7line(h, { title: 'EAC of record', labels: M.eac_trend.map(function (x) { return x.month; }), series: [{ label: 'Project EAC', cls: 'actual', values: M.eac_trend.map(function (x) { return x.total; }) }], refs: [{ v: A.afe, label: 'AFE ' + f.M(A.afe) }, { v: A.afe_contracts, label: 'Base ' + f.M(A.afe_contracts) }], height: 210 }); }, cols: [{ l: 'Month', k: 'month', t: 'date' }].concat(M.contracts.map(function (k) { return { l: k, k: k, t: 'M' }; }), [{ l: 'Total', k: 'total', t: 'M' }]), rows: M.eac_trend },
      { t: 'Change summary', cols: [{ l: 'Stage', k: 'stage' }, { l: 'Items', k: 'count', t: 'int' }, { l: 'USD M', k: 'usd', t: 'M' }, { l: 'Basis', k: 'basis' }], rows: M.chg.funnel },
      { t: 'Risk', sub: 'top 10 swing', cols: [{ l: 'Risk', k: 'id' }, { l: 'Title', k: 'title' }, { l: 'EMV', k: 'emv', t: 'M2' }, { l: 'Low', k: 'lo', t: 'M' }, { l: 'High', k: 'hi', t: 'M' }], rows: M.risk.tornado, note: 'Monte Carlo ' + M.risk.mc.n + ' iterations, seed ' + M.risk.mc.seed + ': P50 ' + f.M(C.p50) + ', P80 ' + f.M(C.p80) + ' USD M.' },
      { t: 'Cash flow summary', cols: [{ l: 'Measure', k: 'l' }, { l: 'USD M', k: 'v', t: 'M' }], rows: [{ l: 'Certified to date', v: CF.certified }, { l: 'Paid to date', v: CF.paid }, { l: 'Net pending', v: CF.net_pending }, { l: 'Advance outstanding', v: CF.advance_outstanding }, { l: 'Retention held', v: CF.retention_held }, { l: 'Forecast next 3 months', v: CF.fc3 }, { l: 'Forecast 24 months', v: CF.fc24 }] },
      { t: 'After cost cut-off', cols: [{ l: 'Record', k: 'id' }, { l: 'Type', k: 'type' }, { l: 'Contract', k: 'contract' }, { l: 'Value', k: 'value', t: 'M' }], rows: M.chg.after },
      { t: 'Data quality notes', html: dqHtml(M) },
      { t: 'Appendix – control accounts', long: true, cols: COLS_CA, rows: rcaRows(M) }] };
  });

  pack('p7-evm', 'EVM Report', 'evm', 'Three EVM lenses (USD at the cost cut-off, MH K1 at the progress cut-off), curves, CA table, VAR, EAC & TCPI tests, trend, Earned Schedule.', function (M) {
    var p = M.p, LC = M.lensC, lb = P.lensB(M, M.contracts);
    var kp = [rk('SPI', f.idx(p.spi), EVM.rag.idx(p.spi), '', 'K-EVM-09'), rk('CPI', f.idx(p.cpi), EVM.rag.idx(p.cpi), '', 'K-EVM-08'), rk('SPI(t)', f.idx(p.spit), EVM.rag.idx(p.spit), '', 'K-EVM-22'), rk('VAC (PMB)', f.sM(p.vac), EVM.rag.vac(p.vacp), 'USD M', 'K-EVM-16'),
      rk('SPI (MH) K1', LC ? f.idx(LC.total.spi) : '–', LC ? EVM.rag.idx(LC.total.spi) : 'neutral', '', 'K-EVM-20'), rk('CPI (MH) K1 (PI)', LC ? f.idx(LC.total.cpi) : '–', LC ? EVM.rag.idx(LC.total.cpi) : 'neutral', '', 'K-EVM-19'), rk('MH EAC overrun', LC ? f.spct(LC.total.overrun_pct) : '–', 'neutral', '', 'K-EVM-25'), rk('VAR compliance', f.pct(M.kpi['K-EVM-26'], 0), EVM.RAGX.varc(M.kpi['K-EVM-26']), M.var.length + ' of ' + M.var_required, 'K-EVM-26')];
    kp[1].key = 'p.cpi'; kp[1].raw = p.cpi; kp[0].key = 'p.spi'; kp[0].raw = p.spi;
    var ex = ['Project SPI ' + f.idx(p.spi) + ' and CPI ' + f.idx(p.cpi) + ' at ' + f.D(M.meta.cost_cutoff) + '; Earned Schedule ' + f.idx(p.es, 1) + ' of ' + p.at + ' months (SPI(t) ' + f.idx(p.spit) + '), IEAC(t) finish ' + f.d(p.ieac_date) + ' vs CPM ' + f.d(p.cpm_fc) + '.',
      'EAC of record USD ' + f.M(p.eac) + ' M; statistical range EAC1 ' + f.M(p.eac1) + ' – EAC3 ' + f.M(p.eac3) + ' M; VAC ' + f.sM(p.vac) + ' M (' + f.spct(p.vacp) + ').',
      lb ? 'Contract value (LSTK): CV ' + f.M(lb.cv) + ' M incl. UB ' + f.M(lb.ub) + ' M; certification gap ' + f.sM(lb.gap) + ' M (' + f.spct(lb.gap_pct) + ' of CV), certification index ' + f.idx(lb.cpi_b) + '.' : '',
      LC ? 'K1 manhours at ' + f.D(M.meta.data_date) + ': SPI (MH) ' + f.idx(LC.total.spi) + ', CPI (MH) ' + f.idx(LC.total.cpi) + ', EAC (MH) ' + f.mhM(LC.total.eac) + ' (' + f.spct(LC.total.overrun_pct) + ' vs BAC) – contractor-borne.' : '',
      M.var.length + ' control accounts are outside thresholds; VAR drafts generated for all of them (status Draft, CAM input required).'].filter(Boolean);
    var three = [{ l: 'Budget', a: 'AFE ' + f.M(M.lensA.p.afe) + ' / CB ' + f.M(M.lensA.p.cb), b: lb ? 'CV ' + f.M(lb.cv) + ' (UB ' + f.M(lb.ub) + ')' : '–', c: LC ? 'BAC (MH) ' + f.mhM(LC.total.bac) : '–' },
      { l: 'Plan / earned / actual', a: 'Commitment ' + f.M(M.lensA.p.commitment) + ' · incurred ' + f.M(M.lensA.p.incurred), b: lb ? 'PV_b ' + f.M(lb.pv_b) + ' · EV_b ' + f.M(lb.ev_b) + ' · AC_b ' + f.M(lb.ac_b) : '–', c: LC ? 'BCWS ' + f.mhM(LC.total.bcws) + ' · BCWP ' + f.mhM(LC.total.bcwp) + ' · ACWP ' + f.mhM(LC.total.acwp) : '–' },
      { l: 'Indices', a: 'EAC vs AFE ' + f.spct(M.lensA.p.eac_vs_afe), b: lb ? 'SPI_b ' + f.idx(lb.spi_b) + ' · CPI_b ' + f.idx(lb.cpi_b) : '–', c: LC ? 'SPI (MH) ' + f.idx(LC.total.spi) + ' · CPI (MH) ' + f.idx(LC.total.cpi) : '–' },
      { l: 'Forecast', a: 'EAC ' + f.M(M.lensA.p.eac) + ' · headroom ' + f.sM(M.lensA.p.headroom), b: lb ? 'Gap ' + f.sM(lb.gap) : '–', c: LC ? 'EAC (MH) ' + f.mhM(LC.total.eac) + ' · VAC (MH) ' + f.mhM(LC.total.vac) : '–' },
      { l: 'Unit · cut-off', a: 'USD M · ' + M.meta.cost_cutoff, b: 'USD M · ' + M.meta.cost_cutoff, c: 'MH · ' + M.meta.data_date }];
    var S = M.ser.p, pr = {}; M.proj.p.months.forEach(function (x) { pr[x.month] = x.ac_fc_cum; });
    var labs = S.months.concat(M.proj.p.months.map(function (x) { return x.month; }).filter(function (m) { return S.months.indexOf(m) < 0; })).sort();
    var at = function (a, m) { var i = S.months.indexOf(m); return i < 0 ? null : a[i]; };
    var secs = [
      { t: 'Executive summary', html: '<ul class="p7-sum">' + ex.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' },
      { t: 'Three lenses', sub: 'never mixed – unit, cut-off and meaning differ', cols: [{ l: 'Aspect', k: 'l' }, { l: 'a · Project cost (AFE)', k: 'a' }, { l: 'b · Contract value (USD)', k: 'b' }, { l: 'c · Performance (MH K1)', k: 'c' }], rows: three },
      { t: 'Curves', sub: 'USD (cost cut-off) and MH K1 (progress cut-off) on separate charts', chart: function (h) {
        h.innerHTML = '<div class="p7-r2"><div id="p7rcU"></div><div id="p7rcM"></div></div>';
        CH.p7line(P.$('#p7rcU', h), { title: 'Cumulative USD with EAC projection', labels: labs, cutoff: M.meta.cost_cutoff, height: 230, min: 0, series: [{ label: 'PV', cls: 'pv', values: labs.map(function (m) { return at(S.pv, m); }) }, { label: 'EV', cls: 'ev', values: labs.map(function (m) { return m <= M.meta.cost_cutoff ? at(S.ev, m) : null; }) }, { label: 'AC', cls: 'ac', values: labs.map(function (m) { return m <= M.meta.cost_cutoff ? at(S.ac, m) : null; }) }, { label: 'EAC projection', cls: 'eac', dash: true, values: labs.map(function (m) { return m === M.meta.cost_cutoff ? p.ac : pr[m] != null ? pr[m] : null; }) }], refs: [{ v: p.bac, label: 'BAC' }, { v: p.eac, label: 'EAC' }] });
        if (LC) { var C2 = LC.curve.filter(function (x, i) { return i % 3 === 0 || i === LC.curve.length - 1; }); CH.p7line(P.$('#p7rcM', h), { title: 'K1 cumulative MH', labels: C2.map(function (x) { return x.week; }), height: 230, min: 0, yFmt: function (v) { return F.num(v / 1e6, 0) + ' M'; }, vFmt: function (v) { return F.num(v, 0) + ' MH'; }, series: [{ label: 'BCWS', cls: 'pv', values: C2.map(function (x) { return x.bcws; }) }, { label: 'BCWP', cls: 'ev', values: C2.map(function (x) { return x.bcwp; }) }, { label: 'ACWP', cls: 'ac', values: C2.map(function (x) { return x.acwp; }) }], refs: [{ v: LC.total.bac, label: 'BAC (MH)' }] }); }
      } },
      { t: 'Contracts', cols: [{ l: 'Contract', k: 'k' }, { l: 'BAC', k: 'bac', t: 'M' }, { l: 'PV', k: 'pv', t: 'M' }, { l: 'EV', k: 'ev', t: 'M' }, { l: 'AC', k: 'ac', t: 'M' }, { l: 'SV', k: 'sv', t: 'sM' }, { l: 'CV', k: 'cv', t: 'sM' }, { l: 'SPI', k: 'spi', t: 'idx' }, { l: 'CPI', k: 'cpi', t: 'idx' }, { l: 'SPI(t)', k: 'spit', t: 'idx' }, { l: 'EAC', k: 'eac', t: 'M', key: function (r) { return r.k === 'Project' ? 'p.eac' : 'c.' + r.k + '.eac'; } }, { l: 'VAC', k: 'vac', t: 'sM' }], rows: M.contracts.map(function (k) { return Object.assign({ k: k }, M.c[k]); }).concat([Object.assign({ k: 'Project', _tot: 1 }, p)]) },
      { t: 'Control accounts', long: true, cols: COLS_CA, rows: rcaRows(M) },
      { t: 'Variance analysis reports (VAR)', long: true, html: M.var.length ? P.varTable(M.var) + M.var.map(P.varCard).join('') : '<p class="p7-note">No VAR required.</p>' },
      { t: 'EAC & TCPI tests', sub: 'range test applies to performance-based scope (K0, K5); LSTK tested by composition', cols: [{ l: 'Contract', k: 'k' }, { l: 'EAC1', k: 'eac1', t: 'M' }, { l: 'EAC2', k: 'eac2', t: 'M' }, { l: 'EAC3', k: 'eac3', t: 'M' }, { l: 'EAC of record', k: 'eac', t: 'M' }, { l: 'In range', k: function (r) { return M.lstk[r.k] ? 'composition test' : r.in_range ? 'yes' : r.optimistic ? 'optimistic' : 'above EAC3'; } }, { l: 'TCPI-EAC', k: 'tcpi_eac', t: 'idx' }, { l: 'TCPI − CPI', k: 'tcpi_gap', t: 'idx', rag: function (v) { return EVM.RAGX.tcpi(v); } }, { l: 'Waterfall residual', k: function (r) { return M.wf.c[r.k].residualPct; }, t: 'spct' }], rows: M.contracts.map(function (k) { return Object.assign({ k: k }, M.c[k]); }) },
      { t: 'Trend – indices', chart: function (h) { var IT = M.index_trend.slice(-12); CH.p7line(h, { title: 'SPI / CPI / SPI(t)', labels: IT.map(function (r) { return r.month; }), bands: 'idx', height: 210, yFmt: function (v) { return F.num(v, 2); }, vFmt: function (v) { return F.num(v, 3); }, series: [{ label: 'SPI', cls: 'pv', values: IT.map(function (r) { return r.spi; }) }, { label: 'CPI', cls: 'ac', values: IT.map(function (r) { return r.cpi; }) }, { label: 'SPI(t)', cls: 'ev', values: IT.map(function (r) { return r.spit; }) }] }); } },
      { t: 'Earned Schedule', cols: [{ l: 'Scope', k: 'k' }, { l: 'AT (months)', k: 'at', t: 'int' }, { l: 'ES', k: 'es', t: 'idx' }, { l: 'SV(t)', k: 'svt', t: 'idx' }, { l: 'SPI(t)', k: 'spit', t: 'idx' }, { l: 'PD', k: 'pd', t: 'int' }, { l: 'IEAC(t) finish', k: 'ieac_date', t: 'date' }, { l: 'CPM forecast', k: 'cpm_fc', t: 'date' }, { l: 'Δ days', k: 'ieac_vs_cpm_days', t: 'days' }], rows: M.contracts.map(function (k) { return Object.assign({ k: k }, M.c[k]); }).concat([Object.assign({ k: 'Project' }, p)]) },
      { t: 'Method notes', html: '<ul class="p7-sum"><li>EV of record = fact_evm_monthly on the current PMB; indices from sums (roll-up), never averaged.</li><li>EAC of record = CAM EAC (fact_eac_monthly); EAC1 = AC + (BAC − EV), EAC2 = BAC ÷ CPI, EAC3 = AC + (BAC − EV) ÷ (CPI × SPI) are reasonableness tests.</li><li>Earned Schedule on the rolled-up monthly PMB: ES = C + (EV − PV_C) ÷ (PV_C+1 − PV_C); IEAC(t) = PD ÷ SPI(t).</li><li>Lens b: CV = ACA + approved VO (status ≤ cut-off); EV_b = EV % × CV; certification gap = certified − EV_b.</li><li>Lens c: BCWS weekly PMB, BCWP / ACWP cumulative from fact_productivity at the data date; MH overrun is contractor-borne.</li></ul>' },
      { t: 'Data quality', html: dqHtml(M) }];
    return { kpis: kp, secs: secs };
  });

  pack('p7-impact', 'Impact Summary', 'impact', 'Net slip per milestone, Company-borne impact (in / out of EAC), K1 delay damages scenarios, standby & recovery, bridge to the previous update – as of the progress cut-off.', function (M) {
    var IM = M.imp; if (!IM) return { kpis: [], secs: [{ t: 'Impact register', html: '<p class="p7-note">Data not available – fact_impact.</p>' }] };
    var fg = IM.ms['MS-K1-18'], LD = IM.ld;
    var kp = [rk('Net slip first gas', f.days(fg.net_slip), fg.rag, '', 'K-IMP-03'), rk('Net slip sail-away', f.days(IM.ms['MS-K1-13'].net_slip), IM.ms['MS-K1-13'].rag, '', 'K-IMP-03'), rk('Company impact', f.M(IM.company_total), 'neutral', 'USD M', 'K-IMP-04'), rk('Outside EAC', f.M(IM.company_out_eac), IM.company_out_eac > 0 ? 'warn' : 'ok', 'USD M', 'K-IMP-04'),
      rk('LD worst', f.M(LD.worst.ld), 'neutral', 'USD M', 'K-IMP-05'), rk('LD provisional', f.M(LD.prov.ld), 'neutral', 'USD M', 'K-IMP-05'), rk('LD best', f.M(LD.best.ld), 'neutral', 'USD M', 'K-IMP-05'), rk('% of cap (worst)', f.pct(LD.worst.pctCap, 1), 'neutral', '', 'K-IMP-05')];
    kp[0].key = 'imp.ms.MS-K1-18.net_slip'; kp[0].raw = fg.net_slip; kp[4].key = 'imp.ld.worst.ld'; kp[4].raw = LD.worst.ld;
    var KMS = ['MS-K1-04', 'MS-K1-11', 'MS-K1-13', 'MS-K1-17', 'MS-K1-18'];
    return { kpis: kp, secs: [
      { t: 'Executive summary', html: '<ol class="p7-sum">' + IM.summary.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' },
      { t: 'Milestones', sub: 'net slip governs · attribution provisional – pending windows analysis', cols: [{ l: 'Milestone', k: 'id' }, { l: 'Name', k: 'label' }, { l: 'Baseline', k: 'bl', t: 'date' }, { l: 'Forecast', k: 'fc', t: 'date' }, { l: 'Net slip', k: 'net_slip', t: 'days', key: function (r) { return 'imp.ms.' + r.id + '.net_slip'; } }, { l: 'Δ vs previous', k: 'delta', t: 'days' }, { l: 'TF wd', k: 'tf', t: 'int' }, { l: 'EC d', k: function (r) { return r.attr.EC; }, t: 'd1' }, { l: 'EN d', k: function (r) { return r.attr.EN; }, t: 'd1' }, { l: 'NE d', k: function (r) { return r.attr.NE; }, t: 'd1' }], rows: IM.milestones.filter(function (m) { return m.key; }) },
      { t: 'Impact register', long: true, sub: 'isolated days are not additive', cols: [{ l: 'Line', k: 'id' }, { l: 'Source', k: function (r) { return P.hum(r.type, 'Source') + ' ' + r.ref; } }, { l: 'Contract', k: 'contract' }, { l: 'Milestone', k: 'milestone' }, { l: 'Days', k: 'days', t: 'int' }, { l: 'Bearer', k: 'bearer' }, { l: 'Class', k: 'cls' }, { l: 'USD Company', k: function (r) { return r.company ? r.usd : null; }, t: 'M' }, { l: 'In EAC?', k: 'in_eac' }], rows: IM.lines.concat(KMS.map(function (k) { return { id: 'Net slip', type: 'CPM', ref: k, contract: 'K1', milestone: k, days: IM.ms[k].net_slip, bearer: '', cls: '', in_eac: '' }; })) },
      { t: 'Delay damages – K1 scenarios', cols: [{ l: 'Scenario', k: 's' }, { l: 'Days', k: 'd', t: 'int' }, { l: 'USD M', k: 'v', t: 'M' }, { l: '% cap', k: 'p', t: 'pct' }], rows: [{ s: 'Worst (net slip − EOT determined)', d: LD.worst.days, v: LD.worst.ld, p: LD.worst.pctCap }, { s: 'Provisional (NE share)', d: LD.prov.days, v: LD.prov.ld, p: LD.prov.pctCap }, { s: 'Best (net slip − EOT claimed)', d: LD.best.days, v: LD.best.ld, p: LD.best.pctCap }], note: 'Rate USD ' + f.M(LD.rate, 3) + ' M/day; cap USD ' + f.M(LD.cap) + ' M (' + F.num(LD.cap_days, 0) + ' days). ' + LD.note },
      { t: 'Standby & knock-on', cols: [{ l: 'Item', k: 'id' }, { l: 'Contract', k: 'contract' }, { l: 'Ref', k: 'ref' }, { l: 'Milestone', k: 'milestone' }, { l: 'Days', k: 'days', t: 'int' }, { l: 'USD M', k: 'usd', t: 'M' }, { l: 'Recover from', k: 'recover' }, { l: 'In EAC?', k: 'in_eac' }], rows: IM.standby },
      { t: 'Recovery & acceleration', html: P.htable([{ l: 'Action', k: 'id' }, { l: 'Status', k: 'status' }, { l: 'Bearer', k: 'bearer' }, { l: 'Cost USD M', k: 'cost', n: 1, f: function (v) { return f.M(v, 2); } }, { l: 'Planned d', k: 'planned', n: 1, f: function (v) { return v == null ? '–' : F.num(v, 1); } }, { l: 'Achieved d', k: 'achieved', n: 1, f: function (v) { return v == null ? '–' : F.num(v, 1); } }], IM.recovery, { caption: 'Recovery actions' }) },
      { t: 'Bridge ' + f.d(IM.prev) + ' → ' + f.d(IM.asof), cols: [{ l: 'Milestone', k: 'label' }, { l: 'Forecast prev', k: 'fc_prev', t: 'date' }, { l: 'Forecast now', k: 'fc', t: 'date' }, { l: 'Net slip prev', k: 'net_slip_prev', t: 'days' }, { l: 'Net slip now', k: 'net_slip', t: 'days' }, { l: 'Δ', k: 'delta', t: 'days' }], rows: IM.milestones.filter(function (m) { return m.key; }), note: 'New items since the previous update: ' + (IM.bridge.new.join(', ') || 'none') + '; changed: ' + (IM.bridge.changed.join(', ') || 'none') + '.' },
      { t: 'Cumulative charts', chart: function (h) {
        h.innerHTML = '<div class="p7-r2"><div id="p7rcA"></div><div id="p7rcB"></div></div>';
        var srcs = Object.keys(IM.cum_src), mm = {}; srcs.forEach(function (s) { Object.keys(IM.cum_src[s]).forEach(function (m) { mm[m] = 1; }); });
        var ML = Object.keys(mm).sort(), run = {};
        CH.p7line(P.$('#p7rcA', h), { title: 'Cumulative Company USD by source', labels: ML, height: 210, series: srcs.map(function (s) { run[s] = 0; return { label: P.hum(s, 'Source'), cls: P.SRC_CLS[s] || 'c7', step: true, values: ML.map(function (m) { return (run[s] += IM.cum_src[s][m] || 0); }) }; }) });
        var dts = {}; KMS.forEach(function (k) { IM.ms[k].hist.forEach(function (x) { dts[x.dd] = 1; }); }); var DL = Object.keys(dts).sort().slice(-12);
        CH.p7line(P.$('#p7rcB', h), { title: 'Net slip per milestone (days)', labels: DL, height: 210, yFmt: function (v) { return F.num(v, 0); }, vFmt: function (v) { return F.num(v, 0) + ' d'; }, series: KMS.map(function (k, i) { var hh = {}; IM.ms[k].hist.forEach(function (x) { hh[x.dd] = x.net_slip; }); return { label: IM.ms[k].label || k, cls: 'c' + (i + 1), values: DL.map(function (d) { return hh[d] == null ? null : hh[d]; }) }; }) });
      } }] };
  });

  pack('p7-cash', 'Cash Flow Forecast', 'cashflow', 'Payments plan vs actual, IPC register, 24-month forecast by contract and payment-term assumptions – as of the cost cut-off.', function (M) {
    var CF = M.cf; if (!CF) return { kpis: [], secs: [{ t: 'Cash flow', html: '<p class="p7-note">Data not available – fact_ipc_payment / fact_cashflow.</p>' }] };
    var kp = [rk('Certified to date', f.M(CF.certified), 'neutral', 'USD M', 'K-CF-01'), rk('Paid to date', f.M(CF.paid), 'neutral', 'USD M', 'K-CF-02'), rk('Net pending', f.M(CF.net_pending), CF.net_pending > 0 ? 'warn' : 'ok', 'USD M', 'K-CF-05'), rk('Advance outstanding', f.M(CF.advance_outstanding), 'neutral', 'USD M', 'K-CF-03'),
      rk('Retention held', f.M(CF.retention_held), 'neutral', 'USD M', 'K-CF-04'), rk('Forecast 3 months', f.M(CF.fc3), 'neutral', 'USD M', 'K-CF-06'), rk('Forecast 24 months', f.M(CF.fc24), 'neutral', 'USD M', 'K-CF-07'), rk('IPC paid late', String(CF.late_ipcs), CF.late_ipcs ? 'warn' : 'ok', '', '14.7')];
    kp[0].key = 'cf.certified'; kp[0].raw = CF.certified; kp[6].key = 'cf.fc24'; kp[6].raw = CF.fc24;
    var cv = CF.curve;
    return { kpis: kp, secs: [
      { t: 'Plan vs actual', chart: function (h) { CH.cashflow(h, { title: 'Net payments', months: cv.map(function (x) { return x.month; }), plan_m: cv.map(function (x) { return x.plan_m; }), actual_m: cv.map(function (x) { return x.actual_m; }), plan_cum: cv.map(function (x) { return x.plan_cum; }), actual_cum: cv.map(function (x) { return x.actual_cum; }), forecast_cum: cv.map(function (x) { return x.forecast_cum; }), cutoff: M.meta.cost_cutoff, height: 240 }); },
        cols: [{ l: 'Month', k: 'month', t: 'date' }, { l: 'Plan', k: 'plan_m', t: 'M' }, { l: 'Actual', k: 'actual_m', t: 'M' }, { l: 'Plan cum', k: 'plan_cum', t: 'M' }, { l: 'Actual cum', k: 'actual_cum', t: 'M' }, { l: 'Forecast cum', k: 'forecast_cum', t: 'M' }], rows: cv.filter(function (x) { return x.month >= P.meAdd(M.meta.cost_cutoff, -11) && x.month <= P.meAdd(M.meta.cost_cutoff, 6); }) },
      { t: 'IPC register', long: true, cols: [{ l: 'IPC', k: 'ipc' }, { l: 'Contract', k: 'contract' }, { l: 'Period end', k: 'period_end', t: 'date' }, { l: 'Gross', k: 'gross', t: 'M2' }, { l: 'Advance', k: 'advance', t: 'M2' }, { l: 'Recovery', k: 'recovery', t: 'M2' }, { l: 'Retention', k: 'retention', t: 'M2' }, { l: 'Net', k: 'net', t: 'M2' }, { l: 'Certified', k: 'issued', t: 'date' }, { l: 'Paid', k: 'paid', t: 'date' }, { l: 'Days to pay', k: 'days_to_pay', t: 'int' }, { l: 'Late d', k: 'late_days', t: 'int' }], rows: CF.ipc.filter(function (o) { return o.in_cut && (o.gross || o.advance || o.retention || o.recovery); }) },
      { t: 'Forecast – 24 months', chart: function (h) { CH.p7stack(h, { title: 'Forecast payments by contract', labels: CF.forecast24.map(function (r) { return r.month; }), series: M.contracts.map(function (k) { return { label: k, cls: P.CON_CLS[k], values: CF.forecast24.map(function (r) { return r[k] || 0; }) }; }), cum: true, height: 230 }); },
        cols: [{ l: 'Month', k: 'month', t: 'date' }].concat(M.contracts.map(function (k) { return { l: k, k: k, t: 'M' }; }), [{ l: 'Total', k: 'total', t: 'M' }]), rows: CF.forecast24 },
      { t: 'Payment terms', sub: 'effective rates from the IPC register to the cost cut-off', cols: [{ l: 'Contract', k: 'k' }, { l: 'Form', k: 'form' }, { l: 'Advance % of ACA', k: 'adv', t: 'pct' }, { l: 'Retention % of gross', k: 'ret', t: 'pct' }, { l: 'Retention held', k: 'held', t: 'M' }, { l: 'Retention limit', k: 'lim', t: 'M' }], rows: P.terms(M),
        html: '<ul class="p7-sum"><li>Advance and advance recovery from the IPC lines; recovery by deduction once certified value passes the contract threshold (FIDIC 2017 14.2).</li><li>Retention released 50 % at Taking-Over and 50 % after the Defects Notification Period (14.9).</li><li>Payment due date per IPC certificate; late payment counted when the paid date is after the due date (14.7 / 14.8).</li><li>Forecast = fact_cashflow FORECAST (net payments).</li></ul>' }] };
  });

  pack('p7-mpw', 'Manpower & Productivity Update', 'manpower', 'Manpower histogram by location, peak and trend, POB offshore, PI, measured mile and lost productivity, MH EVM K1 and MH impact on EAC – as of the progress cut-off.', function (M) {
    var MP = M.mp, MM = M.mm, LC = M.lensC, PB = M.pob;
    var kp = [rk('Headcount vs plan', MP ? f.pct(MP.ratio) : '–', MP ? MP.rag : 'neutral', MP && MP.last ? F.int(MP.last.act) + ' / ' + F.int(MP.last.plan) : '', 'K-MPW-01'), rk('Peak headcount (52 wk)', MP ? F.int(MP.peak) : '–', 'neutral', MP ? 'week ending ' + f.d(MP.peak_week) : '', ''), rk('POB peak (52 wk)', PB ? F.int(PB.peak) : '–', 'neutral', '', 'K-MPW-04'), rk('PI cumulative K1', LC ? f.idx(LC.total.cpi) : '–', LC ? EVM.rag.idx(LC.total.cpi) : 'neutral', '= CPI (MH)', 'K-EVM-19'),
      rk('LoP (measured mile)', MM ? f.mh(MM.lop_mh) : '–', 'neutral', 'MH', 'K-PRD-07'), rk('SPI (MH) K1', LC ? f.idx(LC.total.spi) : '–', LC ? EVM.rag.idx(LC.total.spi) : 'neutral', '', 'K-EVM-20'), rk('EAC (MH) K1', LC ? f.mhM(LC.total.eac) : '–', 'neutral', LC ? f.spct(LC.total.overrun_pct) + ' vs BAC' : '', 'K-EVM-25'), rk('Company USD of MH overrun', '0', 'neutral', 'LSTK', '')];
    if (MM) { kp[4].key = 'mm.lop_mh'; kp[4].raw = MM.lop_mh; }
    if (LC) { kp[3].key = 'lensC.total.cpi'; kp[3].raw = LC.total.cpi; }
    var W = MP ? MP.weeks : [];
    return { kpis: kp, secs: [
      { t: 'Histogram', sub: 'headcount by location vs plan', chart: function (h) { if (!MP) return; CH.histogram(h, { title: 'Headcount by location', labels: W.map(function (x) { return x.week; }), series: MP.locations.map(function (l, i) { return { label: l, cls: 'c' + (i % 8 + 1), values: W.map(function (x) { return x.loc[l] || 0; }) }; }), plan: W.map(function (x) { return x.plan; }), planLabel: 'Plan', unit: 'heads', height: 230 }); } },
      { t: 'Peak & trend', cols: [{ l: 'Week ending', k: 'week', t: 'date' }, { l: 'Plan', k: 'plan', t: 'int' }, { l: 'Actual', k: 'actual', t: 'int' }, { l: 'Actual vs plan', k: function (r) { return r.plan ? r.actual / r.plan : null; }, t: 'pct' }], rows: W.slice(-8) },
      { t: 'POB offshore', chart: function (h) { if (!PB) return; CH.p7line(h, { title: 'POB – weekly peak', labels: PB.weeks.map(function (x) { return x.week; }), series: [{ label: 'POB', cls: 'c5', values: PB.weeks.map(function (x) { return x.pob; }) }], height: 190, yFmt: function (v) { return F.num(v, 0); }, vFmt: function (v) { return F.num(v, 0); } }); } },
      { t: 'PI', sub: '4-week blocks backward from the data date, K1', cols: [{ l: 'Block ending', k: 'to', t: 'date' }, { l: 'PI 4-wk', k: 'pi', t: 'idx' }], rows: M.pi4_blocks || [] },
      { t: 'Measured mile', html: MM ? P.mini([['Impacting event', esc(MM.event)], ['Impacted window', f.d(MM.impacted_from) + ' – ' + f.d(MM.impacted_to)], ['Least-impacted window', f.d(MM.unimpacted_from) + ' – ' + f.d(MM.unimpacted_to)], ['PI unimpacted', f.idx(MM.pi_u)], ['PI impacted', f.idx(MM.impacted.pi)], ['Expected MH', f.mh(MM.expected)]]) : '<p class="p7-note">No productivity event recorded.</p>' },
      { t: 'Lost productivity (LoP)', html: MM ? '<p>LoP = actual MH (impacted) − earned MH (impacted) ÷ PI (unimpacted) = <b>' + f.mh(MM.lop_mh) + ' MH</b>. ' + esc(MM.bearer) + '; Company USD 0 unless compensable.</p>' : '' },
      { t: 'MH EVM K1', cols: [{ l: 'Control account', k: 'ca' }, { l: 'BAC (MH)', k: 'bac', t: 'mh' }, { l: 'BCWS', k: 'bcws', t: 'mh' }, { l: 'BCWP', k: 'bcwp', t: 'mh' }, { l: 'ACWP', k: 'acwp', t: 'mh' }, { l: 'SPI (MH)', k: 'spi', t: 'idx' }, { l: 'CPI (MH)', k: 'cpi', t: 'idx' }, { l: 'EAC (MH)', k: 'eac', t: 'mh' }, { l: 'VAC (MH)', k: 'vac', t: 'mh' }], rows: LC ? LC.rows.concat([Object.assign({ ca: 'Total K1' }, LC.total)]) : [] },
      { t: 'MH impact on EAC', html: LC ? '<p>EAC (MH) ' + f.mh(LC.total.eac) + ' MH vs BAC (MH) ' + f.mh(LC.total.bac) + ' MH (' + f.spct(LC.total.overrun_pct) + '). Under the LSTK contract the overrun is contractor-borne and does not enter the Company EAC unless converted into a compensable claim or paid acceleration. Blended MH rates are applied only to Company-borne MH (Assumption).</p>' : '' }] };
  });

  /* ---------------- hook: register packs into the Reports page, extend Manpower / Productivity ---------------- */
  var lm0 = H.loadModule;
  H.loadModule = async function (name) {
    var m = await lm0.apply(this, arguments);
    if (!m || m.__p7) return m;
    if (name === 'reports' && Array.isArray(m.REPORTS)) { PACKS.forEach(function (pk) { if (!m.REPORTS.some(function (r) { return r.id === pk.id; })) m.REPORTS.push(pk.def); }); m.__p7 = 1; }
    if ((name === 'manpower' || name === 'productivity') && typeof m.render === 'function') {
      var r0 = m.render;
      m.render = async function (main, ctx) { await r0.call(m, main, ctx); if (ctx.isCurrent()) { try { await EXT[name](main, ctx); } catch (e) { (H.errors || []).push(e); } } };
      m.__p7 = 1;
    }
    return m;
  };

  var EXT = {
    manpower: async function (main, ctx) {
      var g = P.$('#xG', main) || P.$('.ui-grid', main); if (!g) return;
      var M = await P.model(); if (!ctx.isCurrent() || !M.ok) return;
      var MP = M.mp, PB = M.pob;
      var h = P.card(g, 'p7mH', 'Manpower by location – plan vs actual', '52 weeks to ' + f.d(M.meta.data_date) + ' · columns actual by location (fact_manpower.location_code), stepped plan line, peak marker · ' + P.prov('Derived', 'Location from fact_manpower.location_code.'), 's-12');
      if (!MP) P.need(h, M, ['fact_manpower']) && P.state(h, 'missing', 'fact_manpower');
      else CH.histogram(h, { title: 'Headcount by location', labels: MP.weeks.map(function (x) { return x.week; }), series: MP.locations.map(function (l, i) { return { label: l, cls: 'c' + (i % 8 + 1), values: MP.weeks.map(function (x) { return x.loc[l] || 0; }) }; }), plan: MP.weeks.map(function (x) { return x.plan; }), planLabel: 'Plan (all locations)', unit: 'heads', note: 'Peak ' + F.int(MP.peak) + ' in week ending ' + f.d(MP.peak_week) + '; latest ' + (MP.last ? F.int(MP.last.act) + ' vs plan ' + F.int(MP.last.plan) + ' (' + f.pct(MP.ratio) + ')' : '–') + '.' });
      var pb = P.card(g, 'p7mP', 'POB offshore – weekly peak', 'Σ POB across vessels per day, weekly maximum (fact_marine_ops) · separate chart', 's-12');
      if (!PB || !PB.weeks.length) P.need(pb, M, ['fact_marine_ops']) && (pb.innerHTML = '<p class="p7-note">No POB record in the last 52 weeks.</p>');
      else CH.p7line(pb, { title: 'POB offshore', labels: PB.weeks.map(function (x) { return x.week; }), series: [{ label: 'POB (weekly peak)', cls: 'c5', values: PB.weeks.map(function (x) { return x.pob; }) }], height: 200, yFmt: function (v) { return F.num(v, 0); }, vFmt: function (v) { return F.num(v, 0); }, xFmt: function (d) { return f.d(d); } });
    },
    productivity: async function (main, ctx) {
      var g = P.$('#xG', main) || P.$('.ui-grid', main); if (!g) return;
      var M = await P.model(); if (!ctx.isCurrent() || !M.ok) return;
      var MM = M.mm, LC = M.lensC, scope = ctx.scope;
      if (scope !== 'ALL' && scope !== 'K1') return;
      var mm = P.card(g, 'p7pM', 'Measured mile – K1', 'AACE 25R-03 · impacted window from the productivity event to the data date; least-impacted 4-week window before it · ' + P.prov('Derived', 'Unimpacted window = highest-PI 4-week block before the impacting event (least-impacted period); replace with record-based windows when the CAM defines them.'), 's-6');
      if (!MM) P.need(mm, M, ['fact_productivity']) && (mm.innerHTML = '<p class="p7-note">No K1 productivity event recorded.</p>');
      else mm.innerHTML = P.mini([['Impacting event', esc(MM.event)], ['Impacted window', f.d(MM.impacted_from) + ' – ' + f.d(MM.impacted_to)], ['Least-impacted window', f.d(MM.unimpacted_from) + ' – ' + f.d(MM.unimpacted_to)], ['PI unimpacted', f.idx(MM.pi_u)], ['PI impacted', f.idx(MM.impacted.pi)], ['Expected MH (impacted)', f.mh(MM.expected)], ['Actual MH (impacted)', f.mh(MM.impacted.actual)], ['Lost productivity', f.mh(MM.lop_mh) + '<small>MH</small>', MM.lop_mh > 0 ? 'warn' : 'ok', ['mm.lop_mh', MM.lop_mh]]]) +
        '<p class="p7-note">' + esc(MM.bearer) + '. Company USD 0 – the LoP is valued in USD only if a compensable claim is agreed (K-PRD-07).</p>';
      var pi = P.card(g, 'p7pB', 'PI – 4-week blocks (K1)', 'Non-overlapping 4-week blocks backward from ' + f.d(M.meta.data_date) + ' · 1.00 reference', 's-6');
      var B = M.pi4_blocks || [];
      if (B.length) CH.p7line(pi, { title: 'PI 4-week blocks', labels: B.map(function (x) { return x.to; }), bands: 'idx', series: [{ label: 'PI 4-wk', cls: 'ev', values: B.map(function (x) { return x.pi; }) }], height: 220, yFmt: function (v) { return F.num(v, 2); }, vFmt: function (v) { return F.num(v, 3); }, xFmt: function (d) { return f.d(d); } });
      var lc = P.card(g, 'p7pC', 'MH EVM – K1 by control account (lens c)', 'BAC (MH), BCWS, BCWP, ACWP at ' + f.d(M.meta.data_date) + ' · contractor-borne under LSTK · EAC (MH) = BAC (MH) ÷ CPI (MH)', 's-12');
      if (!LC) P.need(lc, M, ['fact_productivity', 'fact_pv_weekly']) && P.state(lc, 'missing', 'fact_productivity');
      else {
        A.table(lc, { caption: 'MH EVM K1', rows: LC.rows, totals: true, totalLabel: 'Total K1', compact: true, search: false, height: 400, exportName: 'ADH_MH_EVM_K1', sheetName: 'MH EVM K1',
          columns: [{ key: 'ca', label: 'Control account', mono: true, width: 140 }, { key: 'bac', label: 'BAC (MH)', type: 'int', sum: true }, { key: 'bcws', label: 'BCWS', type: 'int', sum: true }, { key: 'bcwp', label: 'BCWP', type: 'int', sum: true }, { key: 'acwp', label: 'ACWP', type: 'int', sum: true },
            { key: 'spi', label: 'SPI (MH)', type: 'idx', heat: function (v) { return EVM.rag.idx(v); }, fmt: function (v, r) { return P.v(r ? 'lensC.ca.' + r.ca + '.spi' : 'lensC.total.spi', v, f.idx(v)); }, agg: function (s) { return s.bcws ? s.bcwp / s.bcws : null; } },
            { key: 'cpi', label: 'CPI (MH)', type: 'idx', heat: function (v) { return EVM.rag.idx(v); }, fmt: function (v, r) { return P.v(r ? 'lensC.ca.' + r.ca + '.cpi' : 'lensC.total.cpi', v, f.idx(v)); }, agg: function (s) { return s.acwp ? s.bcwp / s.acwp : null; } },
            { key: 'eac', label: 'EAC (MH)', type: 'int', agg: function (s) { return s.acwp && s.bcwp ? s.bac / (s.bcwp / s.acwp) : null; } }, { key: 'vac', label: 'VAC (MH)', type: 'int', agg: function (s) { return s.acwp && s.bcwp ? s.bac - s.bac / (s.bcwp / s.acwp) : null; } },
            { key: 'var_required', label: 'Contractor VAR', fmt: function (v, r) { return r && v ? '<span class="p7-tag" data-rag="crit">' + esc(r.triggers.join(' / ')) + '</span>' : ''; }, xget: function (r) { return r.var_required ? r.triggers.join(' / ') : ''; } }] });
        lc.insertAdjacentHTML('beforeend', '<p class="p7-note">Forecast MH overrun ' + f.mh(LC.total.eac - LC.total.bac) + ' MH (' + f.spct(LC.total.overrun_pct) + '): borne by the contractor; it enters the Company EAC only through a compensable claim or paid acceleration. SV(t) ' + f.idx(LC.total.svt_wk, 1) + ' weeks (ES ' + f.idx(LC.total.es_wk, 1) + ' of ' + LC.total.at_wk + ').</p>');
      }
    }
  };
})();
