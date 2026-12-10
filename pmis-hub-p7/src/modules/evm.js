/* ADH PMIS Hub · EVM – three lenses side by side (a AFE · b contract value USD · c MH K1), curves, index trend, CA tree */
const P = HUB.p7, f = P.f, esc = ADH.util.esc, I = ADH.icon, CH = ADH.charts;
const mcol = (key, label, o) => Object.assign({key: key, label: label, type: 'usdM', dp: 1, width: 84, sum: true,
  fmt: (v, r) => P.v(r ? (r._ub ? 'ub.' + r.contract : 'rca.' + r.id + '.' + key) : 'tot.' + key, v, v == null ? '–' : f.M(v)), xget: (r) => (r[key] == null ? '' : r[key] / 1e6)}, o || {});
const noUB = (lst) => lst.filter((r) => !r._ub);
const sumK = (lst, k) => lst.reduce((a, r) => a + (r[k] || 0), 0);

const lensB = P.lensB;

async function excel(M, scope) {
  const ks = P.scopeK(M, scope), R = M.rca_ids.filter((r) => ks.indexOf(M.rca_meta[r].contract) >= 0).map((r) => Object.assign({id: r, contract: M.rca_meta[r].contract, label: M.rca_meta[r].label, cam: Object.keys(M.rca_meta[r].cams).join(', ')}, M.rca[r]));
  const m = (v) => v / 1e6;
  const cols = [{l: 'Control account', k: 'id', w: 18}, {l: 'Contract', k: 'contract'}, {l: 'Scope', k: 'label', w: 30}, {l: 'CAM', k: 'cam'}, {l: 'BAC', k: 'bac', n: 1, x: m}, {l: 'PV', k: 'pv', n: 1, x: m}, {l: 'EV', k: 'ev', n: 1, x: m}, {l: 'AC', k: 'ac', n: 1, x: m},
    {l: 'SV', k: 'sv', n: 1, x: m}, {l: 'SV%', k: 'svp', t: 'pct'}, {l: 'CV', k: 'cv', n: 1, x: m}, {l: 'CV%', k: 'cvp', t: 'pct'}, {l: 'SPI', k: 'spi', n: 1}, {l: 'CPI', k: 'cpi', n: 1}, {l: 'SPI(t)', k: 'spit', n: 1},
    {l: 'EAC official', k: 'eac', n: 1, x: m}, {l: 'EAC1', k: 'eac1', n: 1, x: m}, {l: 'EAC2', k: 'eac2', n: 1, x: m}, {l: 'EAC3', k: 'eac3', n: 1, x: m}, {l: 'VAC', k: 'vac', n: 1, x: m}, {l: 'TCPI-EAC', k: 'tcpi_eac', n: 1}, {l: 'TCPI-EAC − CPI', k: 'tcpi_gap', n: 1},
    {l: 'VAR', k: (r) => (r.var_required ? 'Required – ' + r.triggers.join(' / ') : '–'), w: 26}];
  const LB = M.contracts.filter((k) => M.lensB[k] && M.lensB[k].kind === 'contract').map((k) => Object.assign({k: k}, M.lensB[k]));
  const sheets = [P.sheet('CA EVM', 'Control accounts · USD M · cost cut-off ' + M.meta.cost_cutoff, cols, R),
    P.sheet('Lens b contract value', 'Contract value EVM (USD) · LSTK', [{l: 'Contract', k: 'k'}, {l: 'ACA', k: 'aca', n: 1, x: m}, {l: 'Approved VO', k: 'vo_approved', n: 1, x: m}, {l: 'CV', k: 'cv', n: 1, x: m}, {l: 'UB', k: 'ub', n: 1, x: m}, {l: 'PV_b', k: 'pv_b', n: 1, x: m}, {l: 'EV_b', k: 'ev_b', n: 1, x: m}, {l: 'SPI_b', k: 'spi_b', n: 1}, {l: 'Certified', k: 'certified', n: 1, x: m}, {l: 'Accrual', k: 'accrual', n: 1, x: m}, {l: 'AC_b', k: 'ac_b', n: 1, x: m}, {l: 'CPI_b (certification index)', k: 'cpi_b', n: 1}, {l: 'Certification gap', k: 'gap', n: 1, x: m}, {l: 'Gap % CV', k: 'gap_pct', t: 'pct'}], LB)];
  if (M.lensC) sheets.push(P.sheet('Lens c MH K1', 'Performance EVM (MH) K1 · progress cut-off ' + M.meta.data_date, [{l: 'Control account', k: 'ca'}, {l: 'BAC (MH)', k: 'bac', t: 'int'}, {l: 'BCWS', k: 'bcws', t: 'int'}, {l: 'BCWP', k: 'bcwp', t: 'int'}, {l: 'ACWP', k: 'acwp', t: 'int'}, {l: 'SV (MH)', k: 'sv', t: 'int'}, {l: 'CV (MH)', k: 'cv', t: 'int'}, {l: 'SPI (MH)', k: 'spi', n: 1}, {l: 'CPI (MH) (PI)', k: 'cpi', n: 1}, {l: 'EAC (MH)', k: 'eac', t: 'int'}, {l: 'VAC (MH)', k: 'vac', t: 'int'}, {l: 'TCPI-BAC (MH)', k: 'tcpi_bac', n: 1}], M.lensC.rows.concat([Object.assign({ca: 'Total K1'}, M.lensC.total)])));
  sheets.push(P.sheet('VAR register', 'VAR drafts (USD, cost cut-off) – complete cause / action / due date', [{l: 'VAR ID', k: 'var_id'}, {l: 'CA', k: 'ca'}, {l: 'Lens', k: 'lens'}, {l: 'Triggers', k: (r) => r.triggers.join(' / ')}, {l: 'SV%', k: (r) => r.cum.svp, t: 'pct'}, {l: 'CV%', k: (r) => r.cum.cvp, t: 'pct'}, {l: 'SPI', k: (r) => r.cum.spi, n: 1}, {l: 'CPI', k: (r) => r.cum.cpi, n: 1}, {l: 'ΔEAC USD M', k: 'd_eac', n: 1, x: m}, {l: 'VAC USD M', k: 'vac', n: 1, x: m}, {l: 'Cause', k: 'cause', w: 40}, {l: 'Related', k: (r) => r.related.join(', '), w: 30}, {l: 'Corrective action', k: 'corrective_action', w: 30}, {l: 'Owner', k: 'owner'}, {l: 'Due', k: 'due'}, {l: 'Status', k: 'status'}], M.var));
  sheets.push(P.sheet('Index trend', 'SPI / CPI / SPI(t) – 24 months (project)', [{l: 'Month', k: 'month', t: 'date'}, {l: 'SPI', k: 'spi', n: 1}, {l: 'CPI', k: 'cpi', n: 1}, {l: 'SPI(t)', k: 'spit', n: 1}], M.index_trend));
  P.book('ADH_EVM_' + (scope || 'ALL'), sheets, 'EVM');
}

HUB.register('evm', {
  excel: excel, lensB: lensB,
  async render(main, ctx) {
    const M = await P.model();
    if (!ctx.isCurrent()) return;
    if (!M.ok) { main.innerHTML = ''; P.state(main, 'missing', M.missing.join(', ')); return; }
    const scope = ctx.scope, ks = P.scopeK(M, scope), one = ks.length === 1 && scope !== 'ALL' ? ks[0] : null, S = one ? M.c[one] : M.p, A = one ? M.lensA.c[one] : M.lensA.p, rag = EVM.rag;
    const pg = await P.page(main, {M: M, title: 'Earned Value (EVM)', sub: (one ? one + ' · ' + esc(M.con[one].name) : 'Project · K0–K5') + ' · three lenses side by side – never mixed (unit, cut-off and meaning differ)', actions: [['p7x', 'download', 'Excel']]});
    if (!ctx.isCurrent()) return;
    P.$('#p7x', main).onclick = () => excel(M, scope);
    P.kpi(pg.k, {label: 'SPI (cost)', value: f.idx(S.spi), rag: rag.idx(S.spi), ragLabel: P.RL[rag.idx(S.spi)], note: 'SV ' + f.sM(S.sv) + ' M (' + f.spct(S.svp) + ')'}, 'K-EVM-09 SPI = Σ EV ÷ Σ PV (fact_evm_monthly, cost cut-off).', one ? 'c.' + one + '.spi' : 'p.spi', S.spi, 'cost');
    P.kpi(pg.k, {label: 'CPI', value: f.idx(S.cpi), rag: rag.idx(S.cpi), ragLabel: P.RL[rag.idx(S.cpi)], note: 'CV ' + f.sM(S.cv) + ' M (' + f.spct(S.cvp) + ')'}, 'K-EVM-08 CPI = Σ EV ÷ Σ AC (same value as Executive at the same cut-off). On LSTK contracts AC = certified + accrual: a CPI below 1 there signals over-certification, not inefficiency.', one ? 'c.' + one + '.cpi' : 'p.cpi', S.cpi, 'cost');
    P.kpi(pg.k, {label: 'SPI(t)', value: f.idx(S.spit), rag: rag.idx(S.spit), ragLabel: P.RL[rag.idx(S.spit)], note: 'ES ' + f.idx(S.es, 1) + ' of AT ' + S.at + ' months · SV(t) ' + f.idx(S.svt, 1) + ' mo'}, 'K-EVM-22 Earned Schedule: ES = C + (EV − PV_C) ÷ (PV_C+1 − PV_C) on the rolled-up monthly PMB (history fact_evm_monthly + future PMB). SPI(t) = ES ÷ AT.', one ? 'c.' + one + '.spit' : 'p.spit', S.spit, 'cost');
    P.kpi(pg.k, {label: 'VAC (PMB)', value: f.sM(S.vac), unit: 'USD M', rag: rag.vac(S.vacp), ragLabel: P.RL[rag.vac(S.vacp)], note: f.spct(S.vacp) + ' of BAC · TCPI-EAC ' + f.idx(S.tcpi_eac)}, 'K-EVM-16 VAC = BAC − EAC of record; rag.vac on VAC ÷ BAC.', one ? 'c.' + one + '.vac' : 'p.vac', S.vac, 'cost');

    /* three lens panels */
    const g = pg.g;
    g.insertAdjacentHTML('beforeend', '<section class="s-12 p7-lenswrap" aria-label="EVM lenses"><div class="p7-tabs" role="tablist" aria-label="Lens"></div><div class="p7-lens" id="p7L"></div></section>');
    const L = P.$('#p7L', g), lb = lensB(M, ks), LC = M.lensC, showC = !one || one === 'K1';
    const panel = (id, title, chips, q, body) => '<section class="ui-card" id="' + id + '" aria-labelledby="' + id + '-h"><div class="ui-card__hd"><div><h2 id="' + id + '-h">' + esc(title) + '</h2></div></div><div class="ui-card__bd"><div class="p7-lenshd">' + chips + '</div><p class="p7-q">' + esc(q) + '</p>' + body + '</div></section>';
    L.insertAdjacentHTML('beforeend', panel('p7La', 'a · Project cost (AFE)', '<span class="p7-tag">USD</span><span class="p7-tag">Cost cut-off ' + f.d(M.meta.cost_cutoff) + '</span>' + P.prov('Derived', 'CB = AFE + drawdown; incurred = certified + accrual; EAC of record.'), 'Does the project stay within AFE? Company view, including contingency.',
      P.mini([['AFE', f.M(A.afe), null, ['lensA.' + (one ? 'c.' + one : 'p') + '.afe', A.afe]], ['Current budget', f.M(A.cb)], ['Commitment', f.M(A.commitment)], ['Incurred', f.M(A.incurred)], ['ETC', f.M(A.etc)], ['EAC (official)', f.M(A.eac), null, ['lensA.' + (one ? 'c.' + one : 'p') + '.eac', A.eac]],
        ['EAC vs AFE', f.spct(A.eac_vs_afe), rag.afe(A.eac_vs_afe)], ['Headroom', f.sM(A.headroom), A.headroom < 0 ? 'crit' : 'ok'], ['Unfunded overrun', f.M(A.unfunded)], ['Contingency remaining', one ? 'project level' : f.M(M.cont.rc)]]) + '<p class="p7-note">USD M. Drawdown is a transfer from contingency to a contract budget, not a cost.</p>'));
    let bBody;
    if (lb) bBody = P.mini([['Contract value (ACA + VO)', f.M(lb.cv)], ['UB (approved VO not in PMB)', f.M(lb.ub), lb.ub > 0 ? 'warn' : null, ['lensB.ub', lb.ub]], ['PV_b', f.M(lb.pv_b)], ['EV_b', f.M(lb.ev_b)], ['SPI_b', f.idx(lb.spi_b), rag.idx(lb.spi_b), ['lensB.spi_b', lb.spi_b]],
      ['Certified', f.M(lb.certified)], ['Accrual', f.M(lb.accrual)], ['AC_b', f.M(lb.ac_b)], ['CPI_b (certification index)', f.idx(lb.cpi_b), null, ['lensB.cpi_b', lb.cpi_b]], ['Certification gap', f.sM(lb.gap) + '<small>' + f.spct(lb.gap_pct) + ' CV</small>', lb.gap > 0 ? 'warn' : null, ['lensB.gap', lb.gap]]]) +
      '<p class="p7-note">' + (lb.n > 1 ? 'LSTK K1–K4 summed, indices from sums. ' : '') + 'Gap = certified − EV_b: &gt; 0 paid ahead of progress (check advance &amp; retention); &lt; 0 under-certified (accrued). CPI_b is a certification index, not contractor efficiency.</p>';
    else bBody = P.mini([['PV', f.M(S.pv)], ['EV', f.M(S.ev)], ['AC', f.M(S.ac)], ['CPI (cost efficiency)', f.idx(S.cpi), rag.idx(S.cpi)], ['SPI', f.idx(S.spi), rag.idx(S.spi)], ['EAC (official)', f.M(S.eac)]]) + '<p class="p7-note">' + esc(one) + ' is owner / reimbursable scope: no fixed contract value – EVM here measures performance, CPI is cost efficiency borne by Company.</p>';
    L.insertAdjacentHTML('beforeend', panel('p7Lb', 'b · Contract value EVM', '<span class="p7-tag">USD</span><span class="p7-tag">Cost cut-off ' + f.d(M.meta.cost_cutoff) + '</span>' + P.prov('Derived', 'CV(t) = ACA + approved VO with status date ≤ cut-off; PV_b = baseline % × CV; EV_b = physical % × CV (EV of record); certified = Σ IPC (MILESTONE + ADJUSTMENT lines); accrual = max(0, EV_b − certified).'), 'How do progress and certification compare at contract value?', bBody));
    let cBody;
    if (!showC) cBody = '<p class="p7-note">Lens c covers K1 only (contractor manhours). Switch the contract filter to K1 or All.</p>';
    else if (!LC) { cBody = '<div id="p7Lcs"></div>'; }
    else {
      const t = LC.total;
      cBody = P.mini([['BAC (MH)', f.mhM(t.bac)], ['BCWS', f.mhM(t.bcws)], ['BCWP', f.mhM(t.bcwp)], ['ACWP', f.mhM(t.acwp)], ['SPI (MH)', f.idx(t.spi), rag.idx(t.spi), ['lensC.total.spi', t.spi]], ['CPI (MH) (= PI)', f.idx(t.cpi), rag.idx(t.cpi), ['lensC.total.cpi', t.cpi]],
        ['EAC (MH)', f.mhM(t.eac), null, ['lensC.total.eac', t.eac]], ['VAC (MH)', f.mhM(t.vac) + '<small>' + f.spct(t.vacp) + '</small>', rag.vac(t.vacp)], ['TCPI-BAC (MH)', f.idx(t.tcpi_bac)], ['SV(t)', f.idx(t.svt_wk, 1) + '<small>weeks</small>', rag.idx(t.spit)]]) +
        '<p class="p7-note">Manhours are contractor-borne under LSTK: an MH overrun does not enter the Company EAC unless it becomes a compensable claim or paid acceleration. Company USD impact 0.</p>';
    }
    L.insertAdjacentHTML('beforeend', panel('p7Lc', 'c · Performance EVM (MH)', '<span class="p7-tag">MH</span><span class="p7-tag">K1</span><span class="p7-tag">Progress cut-off ' + f.d(M.meta.data_date) + '</span>' + P.prov('Derived', 'BAC (MH) = Σ dim_control_account.bac_mh; BCWS = Σ fact_pv_weekly.pv_mh_wk ≤ data date; BCWP / ACWP = fact_productivity earned / actual MH cumulative at the data date (WP → CA).'), 'How efficiently does K1 use manhours?', cBody));
    if (showC && !LC) P.need(P.$('#p7Lcs', L), M, ['fact_productivity', 'fact_pv_weekly']) && P.state(P.$('#p7Lcs', L), 'missing', 'fact_productivity');
    P.lensTabs(P.$('.p7-lenswrap', g), ['a · AFE', 'b · Contract', 'c · MH K1']);

    /* curves */
    const Sx = one ? M.ser.c[one] : M.ser.p, Pr = one ? M.proj.c[one] : M.proj.p, cut = M.meta.cost_cutoff;
    const labs = Sx.months.slice(), proj = {}; Pr.months.forEach((x) => { proj[x.month] = x.ac_fc_cum; });
    Pr.months.forEach((x) => { if (labs.indexOf(x.month) < 0) labs.push(x.month); }); labs.sort();
    const at = (arr, m) => { const i = Sx.months.indexOf(m); return i < 0 ? null : arr[i]; };
    const u = P.card(g, 'p7eU', 'USD S-curve with EAC projection', (one || 'Project') + ' · cumulative PV / EV / AC to cost cut-off, PMB to completion, EAC projection to the CPM forecast finish (' + f.d(Pr.finish) + ') · ' + P.prov('Derived', 'ETC = EAC − AC phased over the remaining PMB profile, stretched linearly to the CPM forecast finish of the completion milestone (schedule update at or before the cost cut-off).'), 's-8');
    CH.p7line(u, {title: 'Cumulative USD', labels: labs, cutoff: cut, height: 300, min: 0,
      series: [{label: 'PV (PMB)', cls: 'pv', values: labs.map((m) => at(Sx.pv, m))}, {label: 'EV', cls: 'ev', values: labs.map((m) => (m <= cut ? at(Sx.ev, m) : null))}, {label: 'AC', cls: 'ac', values: labs.map((m) => (m <= cut ? at(Sx.ac, m) : null))},
        {label: 'EAC projection', cls: 'eac', dash: true, hollow: true, values: labs.map((m) => (m === cut ? S.ac : proj[m] != null ? proj[m] : null))}],
      refs: [{v: S.bac, label: 'BAC ' + f.M(S.bac)}, {v: S.eac, label: 'EAC ' + f.M(S.eac)}]});
    const ix = P.card(g, 'p7eI', 'Index trend – 24 months', 'SPI / CPI ' + (one ? one : 'and SPI(t), project') + ' · 1.00 reference, faint RAG bands', 's-4');
    const IT = M.index_trend;
    CH.p7line(ix, {title: 'Performance indices', labels: IT.map((r) => r.month), bands: 'idx', height: 300, yFmt: (v) => ADH.fmt.num(v, 2), vFmt: (v) => ADH.fmt.num(v, 3),
      series: one ? [{label: 'SPI', cls: 'pv', values: IT.map((r) => r['spi_' + one])}, {label: 'CPI', cls: 'ac', values: IT.map((r) => r['cpi_' + one])}] :
        [{label: 'SPI', cls: 'pv', values: IT.map((r) => r.spi)}, {label: 'CPI', cls: 'ac', values: IT.map((r) => r.cpi)}, {label: 'SPI(t)', cls: 'ev', values: IT.map((r) => r.spit)}]});
    if (showC && LC) {
      const mc = P.card(g, 'p7eM', 'MH S-curve – K1', 'BCWS / BCWP / ACWP weekly cumulative · <span class="p7-tag">MH</span> separate chart, never on a USD axis', 's-12');
      const C2 = LC.curve.filter((x, i) => i % 2 === 0 || i === LC.curve.length - 1);
      CH.p7line(mc, {title: 'K1 cumulative manhours', labels: C2.map((x) => x.week), height: 260, min: 0, yFmt: (v) => ADH.fmt.num(v / 1e6, 0) + ' M', vFmt: (v) => ADH.fmt.num(v, 0) + ' MH', xFmt: (d) => f.d(d),
        series: [{label: 'BCWS', cls: 'pv', values: C2.map((x) => x.bcws)}, {label: 'BCWP', cls: 'ev', values: C2.map((x) => x.bcwp)}, {label: 'ACWP', cls: 'ac', values: C2.map((x) => x.acwp)}],
        refs: [{v: LC.total.bac, label: 'BAC (MH) ' + f.mhM(LC.total.bac)}, {v: LC.total.eac, label: 'EAC (MH) ' + f.mhM(LC.total.eac)}]});
    }

    /* tree table Contract → Facility → CA (+ UB row) */
    const tt = P.card(g, 'p7eT', 'Control accounts – Contract → Facility → CA', 'PMB per CA plus an UB row per LSTK contract (bridge to contract value) · click a row to open the control account · SPI / CPI: ≥ 0.95 on track, 0.90–0.95 at risk, < 0.90 critical · diverging heat on SV% / CV%', 's-12');
    const rows = [];
    M.rca_ids.filter((r) => ks.indexOf(M.rca_meta[r].contract) >= 0).forEach((r) => { const mt = M.rca_meta[r]; rows.push(Object.assign({id: r, contract: mt.contract, cname: mt.contract + ' · ' + (M.con[mt.contract].name || ''), fname: mt.facility, label: mt.label}, M.rca[r])); });
    ks.forEach((k) => { const b = M.lensB[k]; if (b && b.kind === 'contract' && b.ub) rows.push({id: 'UB-' + k, _ub: true, contract: k, cname: k + ' · ' + (M.con[k].name || ''), fname: 'Undistributed budget', label: 'Approved VO not yet in PMB (BCR pending)', bac: b.ub}); });
    const dv = (v) => (v == null ? null : v <= -0.1 ? 'crit' : v <= -0.05 ? 'warn' : v >= 0.05 ? 'ok' : null);
    ADH.table(tt, {caption: 'Control account EVM', rows: rows, groupBy: ['cname', 'fname'], expandLevel: 2, compact: true, height: 520, exportName: 'ADH_EVM_control_accounts', sheetName: 'CA EVM',
      searchKeys: ['id', 'label', 'cname'], onRow: (r) => { if (!r._ub) HUB.go('ca/' + r.id); },
      columns: [{key: 'cname', label: 'Contract', xonly: true}, {key: 'fname', label: 'Facility', xonly: true}, {key: 'id', label: 'Control account', width: 150, fmt: (v, r) => (r && r._ub ? '<span class="p7-tag" data-rag="warn">UB</span> ' + esc(r.label) : '<b class="mono">' + esc(v) + '</b><br><span class="p7-note">' + esc(r ? r.label : '') + '</span>')},
        mcol('bac', 'BAC'), mcol('pv', 'PV'), mcol('ev', 'EV'), mcol('ac', 'AC'),
        mcol('sv', 'SV', {sum: false, agg: (s) => s.ev - s.pv}), {key: 'svp', label: 'SV%', type: 'pct', heat: (v) => dv(v), fmt: (v) => f.spct(v), agg: (s) => (s.pv ? (s.ev - s.pv) / s.pv : null)},
        mcol('cv', 'CV', {sum: false, agg: (s) => s.ev - s.ac}), {key: 'cvp', label: 'CV%', type: 'pct', heat: (v) => dv(v), fmt: (v) => f.spct(v), agg: (s) => (s.ev ? (s.ev - s.ac) / s.ev : null)},
        {key: 'spi', label: 'SPI', type: 'idx', heat: (v) => (v == null ? null : rag.idx(v)), fmt: (v, r) => P.v(r ? 'rca.' + r.id + '.spi' : 'tot.spi', v, f.idx(v)), agg: (s) => (s.pv ? s.ev / s.pv : null)},
        {key: 'cpi', label: 'CPI', type: 'idx', heat: (v) => (v == null ? null : rag.idx(v)), fmt: (v, r) => P.v(r ? 'rca.' + r.id + '.cpi' : 'tot.cpi', v, f.idx(v)), agg: (s) => (s.ac ? s.ev / s.ac : null)},
        {key: 'spit', label: 'SPI(t)', type: 'idx', heat: (v) => (v == null ? null : rag.idx(v)), fmt: (v) => f.idx(v)},
        mcol('eac', 'EAC official'), {key: 'range_lo', label: 'EAC1–EAC3', width: 110, fmt: (v, r) => (!r || r._ub || r.range_lo == null ? '–' : f.M(r.range_lo, 0) + '–' + f.M(r.range_hi, 0) + (M.lstk[r.contract] ? '' : r.in_range ? ' ✓' : ' ✕')), xget: (r) => (r.range_lo == null ? '' : f.M(r.range_lo, 1) + '–' + f.M(r.range_hi, 1))},
        mcol('vac', 'VAC', {sum: false, agg: (s, lst) => sumK(noUB(lst), 'bac') - sumK(noUB(lst), 'eac')}),
        {key: 'tcpi_eac', label: 'TCPI-EAC', type: 'idx', heat: (v, r) => (r && !r._ub && r.tcpi_gap != null ? EVM.RAGX.tcpi(r.tcpi_gap) : null), fmt: (v) => f.idx(v)},
        {key: 'var_required', label: 'VAR', width: 96, fmt: (v, r) => (!r || r._ub ? '' : v ? '<span class="p7-tag" data-rag="crit">Required · Draft</span>' : '–'), xget: (r) => (r.var_required ? 'Required – Draft' : '')}]});

    /* VAR cards */
    const vr = M.var.filter((v) => ks.indexOf(v.contract) >= 0);
    const vc = P.card(g, 'p7eV', 'Variance analysis reports (VAR)', vr.length + ' of ' + rows.filter((r) => r.var_required).length + ' control accounts outside thresholds have a draft · VAR compliance ' + f.pct(M.kpi['K-EVM-26'], 0), 's-12', P.btn('p7xv', 'download', 'Export VAR register'));
    vc.innerHTML = vr.length ? P.varTable(vr) + '<p class="p7-note">Thresholds (cumulative): |CV%| or |SV%| &gt; 5 %, SPI or CPI &lt; 0.95. Drafts come from the data; the CAM completes cause, corrective action and due date.</p>' +
      '<details class="p7-more"><summary>Show ' + vr.length + ' VAR draft' + (vr.length > 1 ? 's' : '') + '</summary>' + vr.map(P.varCard).join('') + '</details>' : '<p class="p7-note">No control account outside the thresholds.</p>';
    P.$('#p7xv', g).onclick = () => P.book('ADH_VAR_register_' + (scope || 'ALL'), [P.sheet('VAR register', 'VAR drafts · cost cut-off ' + M.meta.cost_cutoff, [{l: 'VAR ID', k: 'var_id'}, {l: 'CA', k: 'ca'}, {l: 'Triggers', k: (r) => r.triggers.join(' / ')}, {l: 'Cause', k: 'cause', w: 50}, {l: 'Related records', k: (r) => r.related.join(', '), w: 30}, {l: 'Corrective action', k: 'corrective_action', w: 30}, {l: 'Owner (CAM)', k: 'owner'}, {l: 'Due date', k: 'due'}, {l: 'Status', k: 'status'}], vr)], 'VAR register');
    HUB.out = HUB.out || {}; HUB.out.evm = {scope: scope, spi: S.spi, cpi: S.cpi, spit: S.spit, vac: S.vac, var: vr.length};
  }
});
