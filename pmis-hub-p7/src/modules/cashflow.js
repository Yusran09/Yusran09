/* ADH PMIS Hub · Cash flow – IPC certification & payment, plan vs actual, 24-month forecast (cost cut-off) */
const P = HUB.p7, f = P.f, esc = ADH.util.esc, I = ADH.icon, CH = ADH.charts;

HUB.register('cashflow', {
  async render(main, ctx) {
    const M = await P.model();
    if (!ctx.isCurrent()) return;
    if (!M.ok) { main.innerHTML = ''; P.state(main, 'missing', M.missing.join(', ')); return; }
    const scope = ctx.scope, ks = P.scopeK(M, scope), one = ks.length === 1 && scope !== 'ALL' ? ks[0] : null, CF = M.cf;
    const pg = await P.page(main, {M: M, title: 'Cash Flow', sub: (one || 'Project') + ' · IPC certification and payment (K1–K4), owner and services payments (K0, K5) · USD M', actions: [['p7x', 'download', 'Excel']], k2: true,
      chips: P.prov('Derived', 'IPC lines from fact_ipc_payment (gross = MILESTONE + ADJUSTMENT; advance, advance recovery and retention lines); plan / actual / forecast from fact_cashflow (BL / ACTUAL / FORECAST). Payment terms: effective advance and retention rates from the IPC register.')});
    if (!ctx.isCurrent()) return;
    if (!CF) { P.need(pg.g, M, ['fact_ipc_payment', 'fact_cashflow']) && P.state(pg.g, 'missing', 'fact_ipc_payment'); return; }
    const IP = CF.ipc.filter((o) => P.inScope(scope, o.contract)), inC = IP.filter((o) => o.in_cut);
    const S = one ? {certified: P.sumF(inC, 'gross'), paid: null, adv: P.sumF(inC, (o) => o.advance + o.recovery), ret: -P.sumF(inC, 'retention'), pend: P.sumF(inC.filter((o) => !o.paid_by_cut), 'net')} :
      {certified: CF.certified, paid: CF.paid, adv: CF.advance_outstanding, ret: CF.retention_held, pend: CF.net_pending};
    const fcR = CF.forecast24, fc = (n) => fcR.slice(0, n).reduce((a, r) => a + (one ? r[one] || 0 : r.total), 0);
    if (one) S.paid = M.lstk[one] ? P.sumF(IP.filter((o) => o.paid_by_cut), 'net') : null;
    const kk = (k) => (one ? null : k);
    P.kpi(pg.k, {label: 'Certified to date', value: f.M(S.certified), unit: 'USD M', rag: 'neutral', note: inC.length + ' IPC to ' + f.d(M.meta.cost_cutoff)}, 'K-CF-01 Σ IPC gross certified (MILESTONE + ADJUSTMENT lines), period end ≤ cost cut-off. Equals fact_evm_monthly.certified_usd_cum.', kk('cf.certified'), S.certified, 'cost');
    P.kpi(pg.k, {label: 'Paid to date', value: S.paid == null ? '–' : f.M(S.paid), unit: 'USD M', rag: 'neutral', note: one ? (M.lstk[one] ? 'IPC net paid' : 'see plan vs actual') : 'IPC ' + f.M(CF.paid_ipc) + ' + owner / services ' + f.M(CF.paid_owner_services)}, 'K-CF-02 Σ net IPC amounts with paid date ≤ cost cut-off (incl. advance, recovery and retention lines) + K0 / K5 actual net payments (fact_cashflow ACTUAL).', kk('cf.paid'), S.paid, 'cost');
    P.kpi(pg.k, {label: 'Net pending payment', value: f.M(S.pend), unit: 'USD M', rag: S.pend > 0 ? 'warn' : 'ok', ragLabel: S.pend > 0 ? 'Due' : 'None', note: 'certified, not paid at cut-off'}, 'K-CF-05 net IPC amounts with period end ≤ cut-off and no paid date ≤ cut-off.', kk('cf.net_pending'), S.pend, 'cost');
    P.kpi(pg.k, {label: 'Advance outstanding', value: f.M(S.adv), unit: 'USD M', rag: 'neutral', note: 'advance − recovery'}, 'K-CF-03 Σ ADVANCE + Σ ADVANCE_RECOVERY lines (recovery negative). FIDIC 2017 14.2: recovery by percentage deduction once certified exceeds the threshold.', kk('cf.advance_outstanding'), S.adv, 'cost');
    P.kpi(pg.k2, {label: 'Retention held', value: f.M(S.ret), unit: 'USD M', rag: 'neutral', note: 'released 50 % at TOC, 50 % after DNP'}, 'K-CF-04 − Σ RETENTION lines (14.9 – limit per dim_contract.retention_limit_usd).', kk('cf.retention_held'), S.ret, 'cost');
    P.kpi(pg.k2, {label: 'Forecast next 3 months', value: f.M(fc(3)), unit: 'USD M', rag: 'neutral', note: f.mon(fcR[0].month) + ' – ' + f.mon(fcR[2].month)}, 'K-CF-06 Σ fact_cashflow FORECAST net payments, months 1–3 after the cost cut-off.', kk('cf.fc3'), fc(3), 'cost');
    P.kpi(pg.k2, {label: 'Forecast 24 months', value: f.M(fc(24)), unit: 'USD M', rag: 'neutral', note: f.mon(fcR[0].month) + ' – ' + f.mon(fcR[23].month)}, 'K-CF-07 Σ fact_cashflow FORECAST net payments, months 1–24 after the cost cut-off.', kk('cf.fc24'), fc(24), 'cost');
    const late = IP.filter((o) => o.late_days > 0);
    P.kpi(pg.k2, {label: 'IPC paid late', value: String(late.length), rag: late.length ? 'warn' : 'ok', ragLabel: late.length ? 'Late' : 'On time', note: 'of ' + IP.filter((o) => o.paid).length + ' paid IPC'}, 'Paid date after payment due date (FIDIC 2017 14.7 – financing charges under 14.8).', null, late.length, 'cost');
    const g = pg.g;
    const cv = CF.curve;
    const sc = P.card(g, 'p7fS', 'Payments – plan vs actual', (one ? 'Project-level series (fact_cashflow) · ' : '') + 'monthly plan (BL) and actual net payments, cumulative plan / actual / forecast', 's-8');
    CH.cashflow(sc, {title: 'Net payments', months: cv.map((x) => x.month), plan_m: cv.map((x) => x.plan_m), actual_m: cv.map((x) => x.actual_m), plan_cum: cv.map((x) => x.plan_cum), actual_cum: cv.map((x) => x.actual_cum), forecast_cum: cv.map((x) => x.forecast_cum), cutoff: M.meta.cost_cutoff,
      note: 'Actual cumulative ' + f.M(CF.actual_cum) + ' vs plan ' + f.M(CF.plan_cum_at_cut) + ' at cut-off (' + f.spct(CF.plan_cum_at_cut ? CF.actual_cum / CF.plan_cum_at_cut - 1 : null) + ').'});
    const tm = P.card(g, 'p7fT', 'Payment terms', 'Effective rates from the IPC register to the cost cut-off · LSTK contracts', 's-4');
    const PT = P.terms(M).filter((r) => P.inScope(scope, r.k));
    tm.innerHTML = P.htable([{l: 'Contract', k: 'k'}, {l: 'Advance', k: 'adv', n: 1, f: (v) => f.pct(v, 1)}, {l: 'Retention', k: 'ret', n: 1, f: (v) => f.pct(v, 1)}, {l: 'Retention limit', k: 'lim', n: 1, f: (v) => f.M(v)}], PT, {caption: 'Payment terms'}) +
      (PT.some((r) => r.form) ? '<p class="p7-note">' + PT.filter((r) => r.form).map((r) => '<b>' + esc(r.k) + '</b> ' + esc(r.form)).join(' · ') + '</p>' : '') +
      '<p class="p7-note">Advance = Σ advance lines ÷ ACA; retention = Σ retention ÷ Σ gross certified. Payment due date per IPC certificate. Advance recovery starts once certified value exceeds the contract threshold; retention released 50 % at Taking-Over and 50 % after the Defects Notification Period (14.9).</p>';
    const f24 = P.card(g, 'p7fF', 'Forecast – next 24 months', 'Net payments by contract (stacked) and cumulative · fact_cashflow FORECAST', 's-12');
    const kks = M.contracts.filter((k) => P.inScope(scope, k));
    CH.p7stack(f24, {title: 'Forecast payments', labels: fcR.map((r) => r.month), series: kks.map((k) => ({label: k, cls: P.CON_CLS[k], values: fcR.map((r) => r[k] || 0)})), cum: true, cumLabel: 'Cumulative forecast', height: 280});
    const cs = P.card(g, 'p7fC', 'Cost S-curve', (one || 'Project') + ' · incurred (AC) vs PMB vs forecast to EAC · USD M', 's-12');
    const Sx = one ? M.ser.c[one] : M.ser.p, Pr = one ? M.proj.c[one] : M.proj.p, cut = M.meta.cost_cutoff, pj = {}; Pr.months.forEach((x) => { pj[x.month] = x.ac_fc_cum; });
    const labs = Sx.months.concat(Pr.months.map((x) => x.month).filter((m) => Sx.months.indexOf(m) < 0)).sort().filter((m) => m >= P.meAdd(cut, -24));
    const at = (a, m) => { const i = Sx.months.indexOf(m); return i < 0 ? null : a[i]; };
    CH.p7line(cs, {title: 'Incurred vs PMB vs forecast', labels: labs, cutoff: cut, height: 260, min: 0, series: [{label: 'PMB (PV)', cls: 'pv', values: labs.map((m) => at(Sx.pv, m))}, {label: 'Incurred (AC)', cls: 'ac', values: labs.map((m) => (m <= cut ? at(Sx.ac, m) : null))}, {label: 'Forecast to EAC', cls: 'eac', dash: true, hollow: true, values: labs.map((m) => (m === cut ? at(Sx.ac, m) : pj[m] != null ? pj[m] : null))}], refs: [{v: (one ? M.c[one] : M.p).eac, label: 'EAC ' + f.M((one ? M.c[one] : M.p).eac)}]});
    const it = P.card(g, 'p7fI', 'IPC register', 'Gross, advance recovery, retention, net · certified (issue) and paid dates · days to pay vs term', 's-12');
    ADH.table(it, {caption: 'IPC register', rows: IP.slice().reverse(), compact: true, height: 420, exportName: 'ADH_IPC_register', sheetName: 'IPC',
      columns: [{key: 'ipc', label: 'IPC', mono: true, width: 110}, {key: 'contract', label: 'Contract'}, {key: 'period_end', label: 'Period end', fmt: (v) => f.d(v)},
        {key: 'gross', label: 'Gross', type: 'usdM', dp: 2}, {key: 'advance', label: 'Advance', type: 'usdM', dp: 2}, {key: 'recovery', label: 'Adv. recovery', type: 'usdM', dp: 2}, {key: 'retention', label: 'Retention', type: 'usdM', dp: 2}, {key: 'net', label: 'Net', type: 'usdM', dp: 2},
        {key: 'issued', label: 'Certified', fmt: (v) => f.d(v)}, {key: 'due', label: 'Due', fmt: (v) => f.d(v)}, {key: 'paid', label: 'Paid', fmt: (v) => f.d(v)},
        {key: 'term_days', label: 'Term d', type: 'int'}, {key: 'days_to_pay', label: 'Days to pay', type: 'int'}, {key: 'late_days', label: 'Late d', type: 'int', heat: (v) => (v > 0 ? 'warn' : null)}]});
  }
});
P.sumF = P.sumF || function (a, k) { return a.reduce(function (s, x) { var v = typeof k === 'function' ? k(x) : x[k]; return s + (v || 0); }, 0); };
