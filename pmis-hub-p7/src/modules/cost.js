/* ADH PMIS Hub · Cost summary (lens a · Project cost Company vs AFE) – cost cut-off */
const P = HUB.p7, f = P.f, esc = ADH.util.esc, I = ADH.icon, CH = ADH.charts;
const colM = (key, label, kf, o) => Object.assign({key: key, label: label, type: 'usdM', dp: 1, width: 72,
  fmt: (v, r) => P.v(kf(r, key), v, v == null ? '–' : f.M(v)), xget: (r) => (r[key] == null ? '' : r[key] / 1e6)}, o || {});

function rows(M) {
  const A = M.lensA, out = M.contracts.map((k) => Object.assign({k: k, name: k + ' · ' + (M.con[k].name || ''), kind: M.lstk[k] ? 'LSTK' : k === 'K0' ? 'Owner' : 'Services'}, A.c[k]));
  out.push({k: 'CONT', name: 'Contingency (unallocated)', kind: 'Reserve', afe: A.p.contingency_initial, cb: A.p.rc, commitment: null, incurred: null, etc: null, eac: null, headroom: null, drawdown: -A.p.drawdown, _cont: true});
  return out;
}
const key = (r, k) => 'lensA.' + (r ? (r._cont ? 'p.cont_' + k : 'c.' + r.k + '.' + k) : 'p.tot_' + k);

async function excel(M, scope) {
  const A = M.lensA, R = rows(M), W = M.wf, cols = [{l: 'Contract', k: 'name', w: 34}, {l: 'Type', k: 'kind'}, {l: 'AFE USD M', k: 'afe', n: 1, x: (v) => v / 1e6},
    {l: 'CB / RC USD M', k: 'cb', n: 1, x: (v) => v / 1e6}, {l: 'Commitment USD M', k: 'commitment', n: 1, x: (v) => v / 1e6}, {l: '% committed', k: 'pct_committed', t: 'pct'},
    {l: 'Incurred USD M', k: 'incurred', n: 1, x: (v) => v / 1e6}, {l: 'Certified USD M', k: 'certified', n: 1, x: (v) => v / 1e6}, {l: 'Accrual USD M', k: 'accrual', n: 1, x: (v) => v / 1e6},
    {l: '% incurred of EAC', k: 'pct_incurred', t: 'pct'}, {l: 'ETC USD M', k: 'etc', n: 1, x: (v) => v / 1e6}, {l: 'EAC USD M', k: 'eac', n: 1, x: (v) => v / 1e6},
    {l: 'EAC vs AFE', k: 'eac_vs_afe', t: 'pct'}, {l: 'Headroom USD M', k: 'headroom', n: 1, x: (v) => v / 1e6}, {l: 'Drawdown USD M', k: 'drawdown', n: 1, x: (v) => v / 1e6}];
  const tot = Object.assign({name: 'Total project', kind: ''}, A.p, {cb: A.p.cb + A.p.rc, drawdown: null});
  const wcols = [{l: 'Step', k: 'label', w: 34}, {l: 'Value USD M', k: 'value', n: 1, x: (v) => v / 1e6}, {l: 'Running total USD M', k: 'end', n: 1, x: (v) => v / 1e6}];
  const wf = (w) => w.bars.map((b) => ({label: b.label, value: b.value, end: b.end}));
  const sheets = [P.sheet('Cost summary', 'Cost summary per contract · USD M', cols, R.concat([tot]))];
  sheets.push(P.sheet('Waterfall', 'AFE → EAC waterfall (Company-borne, as of cost cut-off)', wcols, wf(scope && scope !== 'ALL' && W.c[scope] ? W.c[scope] : W.p)));
  sheets.push(P.sheet('Contingency ledger', 'Contingency ledger (fact_contingency)', [{l: 'Txn', k: 'id'}, {l: 'Date', k: 'date', t: 'date'}, {l: 'Type', k: 'type'}, {l: 'Contract', k: 'contract'}, {l: 'Amount USD M', k: 'amount', n: 1, x: (v) => v / 1e6}, {l: 'Balance USD M', k: 'balance', n: 1, x: (v) => v / 1e6}, {l: 'Source', k: 'ref', w: 40}, {l: 'After cost cut-off', k: (r) => (r.after ? 'Yes' : 'No')}], M.cont.timeline));
  sheets.push(P.sheet('EAC trend', 'EAC of record by month · USD M', [{l: 'Month', k: 'month', t: 'date'}].concat(M.contracts.map((k) => ({l: k, k: k, n: 1, x: (v) => v / 1e6})), [{l: 'Total', k: 'total', n: 1, x: (v) => v / 1e6}]), M.eac_trend));
  sheets.push(P.sheet('EAC bridge', 'EAC movement ' + M.bridge.from + ' → ' + M.bridge.to + ' · USD M', [{l: 'Driver', k: 'driver', w: 46}].concat(M.contracts.map((k) => ({l: k, k: k, n: 1, x: (v) => v / 1e6})), [{l: 'Total', k: 'total', n: 1, x: (v) => v / 1e6}]), M.bridge.rows));
  P.book('ADH_Cost_Summary_' + (scope || 'ALL'), sheets, 'Cost summary');
}

HUB.register('cost', {
  excel: excel,
  async render(main, ctx) {
    const M = await P.model();
    if (!ctx.isCurrent()) return;
    if (!M.ok) { main.innerHTML = ''; P.state(main, 'missing', M.missing.join(', ')); return; }
    const scope = ctx.scope, A = M.lensA, ks = P.scopeK(M, scope), one = ks.length === 1 && scope !== 'ALL' ? ks[0] : null, S = one ? A.c[one] : A.p, CT = M.cont;
    const pg = await P.page(main, {M: M, title: 'Cost Summary', sub: (one ? one + ' · ' + esc(M.con[one].name) : 'Project · K0–K5 + contingency') + ' · lens a: Company cost vs AFE · USD M', actions: [['p7x', 'download', 'Excel']], k2: true,
      chips: P.prov('Derived', 'Commitment LSTK = ACA + approved VO; incurred = certified + accrual (fact_evm_monthly AC); EAC of record from fact_eac_monthly.')});
    if (!ctx.isCurrent()) return;
    P.$('#p7x', main).onclick = () => excel(M, scope);
    const rag = EVM.rag, afe = S.afe, eva = S.eac_vs_afe;
    P.kpi(pg.k, {label: 'AFE', value: f.M(afe), unit: 'USD M', rag: 'neutral', note: one ? 'Contract AFE (excl. contingency)' : 'Σ contract AFE ' + f.M(A.p.afe_contracts) + ' + contingency ' + f.M(A.p.contingency_initial)}, 'Authorised budget. Project AFE = Σ dim_contract.afe_usd + contingency INITIAL.', one ? 'lensA.c.' + one + '.afe' : 'lensA.p.afe', afe, 'cost');
    P.kpi(pg.k, {label: 'Commitment', value: f.M(S.commitment), unit: 'USD M', rag: 'neutral', note: f.pct(S.pct_committed) + ' of AFE'}, 'LSTK: ACA + approved VO at cut-off. Owner / services: fact_commitment (PO / service orders).', one ? 'lensA.c.' + one + '.commitment' : 'lensA.p.commitment', S.commitment, 'cost');
    P.kpi(pg.k, {label: 'Incurred', value: f.M(S.incurred), unit: 'USD M', rag: 'neutral', note: 'certified ' + f.M(S.certified) + ' + accrual ' + f.M(S.accrual)}, 'Incurred = certified + accrual = Σ fact_evm_monthly.ac_usd_cum at cost cut-off (K-EVM-03).', one ? 'lensA.c.' + one + '.incurred' : 'lensA.p.incurred', S.incurred, 'cost');
    P.kpi(pg.k, {label: 'EAC (official)', value: f.M(S.eac), unit: 'USD M', rag: 'neutral', note: 'Δ vs ' + f.d(M.meta.prev_cutoff) + ' ' + f.sM(S.d_eac)}, 'K-EVM-11 · EAC of record = Σ fact_eac_monthly.eac_usd_official at cost cut-off (CAM EAC, rolled up). Statistical EACs are reasonableness tests only.', one ? 'lensA.c.' + one + '.eac' : 'lensA.p.eac', S.eac, 'cost');
    P.kpi(pg.k2, {label: 'EAC vs AFE', value: f.spct(eva, 2), rag: rag.afe(eva), ragLabel: P.RL[rag.afe(eva)], note: 'EAC − AFE ' + f.sM(S.eac - afe)}, 'K-CST-07 = (EAC − AFE) ÷ AFE. Green ≤ 0 · amber ≤ +5 % · red > +5 %.', one ? 'lensA.c.' + one + '.eac_vs_afe' : 'lensA.p.eac_vs_afe', eva, 'cost');
    P.kpi(pg.k2, {label: 'Headroom', value: f.sM(S.headroom), unit: 'USD M', rag: S.headroom < 0 ? 'crit' : 'ok', ragLabel: S.headroom < 0 ? 'AFE exceeded' : 'Within AFE', note: 'Unfunded overrun ' + f.M(S.unfunded)}, 'K-CST-08 Headroom = AFE − EAC. K-CST-09 Unfunded overrun = EAC − CB (needs a drawdown request). EAC + remaining contingency is never reported as final cost (double count).', one ? 'lensA.c.' + one + '.headroom' : 'lensA.p.headroom', S.headroom, 'cost');
    P.kpi(pg.k2, {label: 'Contingency remaining', value: f.M(CT.rc), unit: 'USD M', rag: CT.rag_cont, ragLabel: P.RL[CT.rag_cont], note: 'drawn ' + f.pct(CT.drawdownPct) + ' vs progress ' + f.pct(CT.progress)}, 'K-CST-10 ledger balance at cost cut-off; K-CST-03 drawdown (DRAWDOWN txns ÷ initial) vs physical progress (EV ÷ BAC at cost cut-off) with rag.cont: ok ≤ progress + 10 pp, amber ≤ + 20 pp.' + (CT.after.length ? ' Movement after cut-off: ' + CT.after.length + ' txn.' : ' No movement after cost cut-off.'), 'cont.rc', CT.rc, 'cost');
    P.kpi(pg.k2, {label: 'Adequacy @P80', value: f.idx(CT.adequacy, 2), rag: CT.adequacyRag, ragLabel: P.RL[CT.adequacyRag], note: 'P80 ' + f.M(CT.p80) + ' · supplement ' + f.M(CT.supplement)}, 'K-CST-11 = headroom ÷ P80 of open exposure not in EAC (Monte Carlo 10,000, seed 20261031). Ok ≥ 1.0 · amber ≥ 0.8 · red < 0.8 (Assumption). FFC @P80 = EAC + P80; AFE supplement = max(0, FFC − AFE) = K-CST-12.', 'cont.adequacy', CT.adequacy, 'cost');

    /* contract table */
    const t = P.card(pg.g, 'p7cT', 'Cost by contract and owner cost', 'Lens a · USD M at cost cut-off · CB = AFE + drawdown; the contingency row shows the remaining reserve (CB + RC = AFE)', 's-12');
    const R = rows(M).filter((r) => r._cont || P.inScope(scope, r.k));
    ADH.table(t, {caption: 'Cost by contract', rows: R, totals: !one, totalLabel: 'Total project', compact: true, height: 360, exportName: 'ADH_cost_by_contract', sheetName: 'Cost by contract', search: false,
      columns: [{key: 'name', label: 'Contract', width: 220, wrap: true, fmt: (v, r) => esc(v) + (r && r.kind ? ' <span class="p7-tag">' + esc(r.kind) + '</span>' : '')},
        colM('afe', 'AFE', key, {sum: true}), colM('cb', 'CB / RC', key, {sum: true}), colM('commitment', 'Commitment', key, {sum: true}),
        {key: 'pct_committed', label: '% committed', type: 'pct', fmt: (v) => f.pct(v), agg: (s) => (s.afe ? s.commitment / (s.afe) : null)},
        colM('incurred', 'Incurred', key, {sum: true}), {key: 'pct_incurred', label: '% of EAC', type: 'pct', fmt: (v) => f.pct(v), agg: (s) => (s.eac ? s.incurred / s.eac : null)},
        colM('etc', 'ETC', key, {sum: true}), colM('eac', 'EAC', key, {sum: true}),
        {key: 'eac_vs_afe', label: 'EAC vs AFE', type: 'pct', heat: (v, r) => (r && r._cont ? null : rag.afe(v)), fmt: (v, r) => P.v(key(r, 'eac_vs_afe'), v, f.spct(v, 1)), agg: (s) => (s.afe ? (s.eac - s.afe) / s.afe : null)},
        colM('headroom', 'Headroom', key, {agg: (s) => s.afe - s.eac, heat: (v) => (v == null ? null : v < 0 ? 'crit' : 'ok')}), colM('drawdown', 'Drawdown', key, {sum: true})]});

    /* waterfall | contingency */
    const W = one ? M.wf.c[one] : M.wf.p;
    const w = P.card(pg.g, 'p7cW', 'AFE → EAC waterfall', (one ? one : 'Project') + ' · Company-borne items as of cost cut-off · drawdown is a transfer, not a cost step · ' + P.prov('Derived', 'Steps from the funnel: VO approved / pending (claimed × 1.0), trends p ≥ 0.5, claims AGREED/DETERMINED, realised risk not linked to a trend/VO/claim/event, productivity loss (K0/K5: BAC ÷ CPI − BAC), forex (fact_forex). Residual = Other / unallocated.'), 's-8');
    CH.waterfall(w, {bars: W.bars, contingency: one ? 0 : A.p.contingency_initial, afe: one ? M.con[one].afe : A.p.afe, close: W.close, title: 'AFE to EAC', note: 'Other / unallocated ' + f.sM(W.residual) + ' M (' + f.spct(W.residualPct, 2) + ' of EAC, ' + ({ok: 'within 1 %', warn: '> 1 % – explain', crit: '> 3 % – governance finding'}[W.residualRag]) + '). Closing difference ' + W.close + '.'});
    P.tag(w, (one ? 'wf.c.' + one : 'wf.p') + '.residual', W.residual);
    const c = P.card(pg.g, 'p7cC', 'Contingency', 'Project reserve · ledger at cost cut-off · drawdown vs physical progress', 's-4');
    c.innerHTML = '<div id="p7cD"></div>' + P.mini([['Initial', f.M(CT.initial), null, ['cont.initial', CT.initial]], ['Drawn (gross)', f.M(CT.drawdownGross) + '<small>' + f.pct(CT.drawdownPct) + '</small>', CT.rag_cont, ['cont.drawdownGross', CT.drawdownGross]],
      ['Returned', f.M(CT.returns)], ['Remaining (RC)', f.M(CT.rc), null, ['cont.rc', CT.rc]], ['CB (Σ contracts)', f.M(CT.cb), null, ['cont.cb', CT.cb]], ['CB + RC − AFE', f.M(CT.identity, 2), CT.identity === 0 ? 'ok' : 'crit', ['cont.identity', CT.identity]],
      ['P50 / P80 exposure', f.M(CT.p50) + ' / ' + f.M(CT.p80), null, ['cont.p80', CT.p80]], ['FFC @P80', f.M(CT.ffc), null, ['cont.ffc', CT.ffc]]]) +
      '<div id="p7cL" style="margin-top:12px"></div><p class="p7-note">Data-date balance ' + f.M(CT.balance_dd) + ' (' + f.d(M.meta.data_date) + '): ' + (CT.after_cutoff_movement ? 'movement after cost cut-off ' + f.sM(CT.after_cutoff_movement) : 'no movement after cost cut-off') + '.</p>';
    CH.contDonut(P.$('#p7cD', c), {initial: CT.initial, drawdownPct: CT.drawdownPct, progress: CT.progress, rc: CT.rc});
    CH.p7line(P.$('#p7cL', c), {title: 'Ledger balance', labels: CT.timeline.map((x) => x.date), series: [{label: 'Balance', cls: 'actual', values: CT.timeline.map((x) => x.balance), step: true}], height: 150, xFmt: (d) => f.d(d)});

    /* EAC trend 12 months + small multiples */
    const et = P.card(pg.g, 'p7cE', 'EAC trend – 12 months', 'EAC of record (fact_eac_monthly) against AFE and base budget · USD M', 's-8');
    const ser = one ? [{label: one + ' EAC', cls: P.CON_CLS[one], values: M.eac_trend.map((x) => x[one])}] : [{label: 'Project EAC', cls: 'actual', values: M.eac_trend.map((x) => x.total)}];
    CH.p7line(et, {title: 'EAC of record', labels: M.eac_trend.map((x) => x.month), series: ser, refs: [{v: one ? M.con[one].afe : A.p.afe, label: 'AFE ' + f.M(one ? M.con[one].afe : A.p.afe)}].concat(one ? [] : [{v: A.p.afe_contracts, label: 'Base ' + f.M(A.p.afe_contracts)}]), height: 240});
    const sm = P.card(pg.g, 'p7cS', 'EAC by contract', 'Small multiples · last 12 months · USD M', 's-4');
    sm.innerHTML = '<div class="p7-sm">' + M.contracts.map((k) => '<div class="p7-smc"><h5>' + k + '<span>' + f.M(M.c[k].eac) + '</span></h5><div id="p7sm' + k + '"></div></div>').join('') + '</div>';
    M.contracts.forEach((k) => CH.sparkline(P.$('#p7sm' + k, sm), M.eac_trend.map((x) => [x.month, x[k] / 1e6]), {label: k + ' EAC USD M', fmt: (v) => ADH.fmt.num(v, 1), height: 34}));

    /* after cut-off + EAC bridge */
    const ac = P.card(pg.g, 'p7cA', 'After cost cut-off', 'Records dated after ' + f.D(M.meta.cost_cutoff) + ' – reported here, not in the cost figures', 's-4');
    const aft = M.chg.after.filter((x) => P.inScope(scope, x.contract)).map((x) => ({id: x.id, type: x.type, contract: x.contract, date: x.submission || x.raised || x.noc || x.status_date || '', value: x.value}))
      .concat(CT.after.map((x) => ({id: x.cont_txn_id, type: 'CONTINGENCY', contract: '', date: x.txn_date, value: x.amount_usd})));
    ac.innerHTML = aft.length ? P.htable([{l: 'Record', k: 'id', f: (v, r) => esc(v) + '<small>' + esc(P.hum(r.type, 'Type')) + '</small>'}, {l: 'Contract', k: 'contract'}, {l: 'Date', k: 'date', f: (v) => f.d(v)}, {l: 'USD M', k: 'value', n: 1, f: (v) => f.M(v)}], aft, {caption: 'Records after cost cut-off'}) :
      '<p class="p7-note">No VO, trend, claim or contingency record after the cost cut-off.</p>';
    const br = P.card(pg.g, 'p7cB', 'EAC movement bridge', f.mon(M.bridge.from) + ' → ' + f.mon(M.bridge.to) + ' · change in recorded drivers vs change in EAC of record · USD M', 's-8');
    const bcols = [{key: 'driver', label: 'Driver', width: 220, wrap: true}].concat(M.contracts.filter((k) => P.inScope(scope, k)).map((k) => colM(k, k, (r) => 'bridge.' + r.key + '.' + k, {width: 64})), one ? [] : [colM('total', 'Total', (r) => 'bridge.' + r.key + '.total', {width: 64})]);
    ADH.table(br, {caption: 'EAC movement bridge', rows: M.bridge.rows, compact: true, search: false, height: 300, exportName: 'ADH_EAC_bridge', sheetName: 'EAC bridge', columns: bcols});
    HUB.out = HUB.out || {}; HUB.out.cost = {scope: scope, eac: S.eac, afe: afe, headroom: S.headroom, rc: CT.rc, adequacy: CT.adequacy, residual: W.residual};
  }
});
