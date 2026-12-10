/* ADH PMIS Hub · Risk (cost view) – EMV, Monte Carlo P50 / P80, tornado, EMV trend, 5 × 5 matrix, contingency adequacy */
const P = HUB.p7, f = P.f, esc = ADH.util.esc, I = ADH.icon, CH = ADH.charts;

HUB.register('risk', {
  async render(main, ctx) {
    const M = await P.model();
    if (!ctx.isCurrent()) return;
    if (!M.ok) { main.innerHTML = ''; P.state(main, 'missing', M.missing.join(', ')); return; }
    const scope = ctx.scope, R = M.risk, CT = M.cont, mc = R.mc;
    const pg = await P.page(main, {M: M, title: 'Risk – Cost View', sub: P.scopeLbl(scope) + ' · risk register month ' + f.d(R.month) + ' · exposure not yet in the EAC of record · USD M', actions: [['p7x', 'download', 'Excel']], k2: true,
      chips: P.prov('Assumption', 'p = probability_pct from the register (it reproduces the register EMV = p × ML; 0.2 × p_score does not – see DQ log). Monte Carlo ' + mc.n.toLocaleString('en-US') + ' iterations, Bernoulli(p) × Triangular(min, ML, max), correlation 0, seed ' + mc.seed + ' (mulberry32).')});
    if (!ctx.isCurrent()) return;
    if (!P.need(pg.g, M, ['fact_risk'])) return;
    const rs = R.risks.filter((r) => P.inScope(scope, r.contract)), open = rs.filter((r) => r.open), emv = open.reduce((a, r) => a + r.emv, 0), all = scope === 'ALL';
    P.kpi(pg.k, {label: 'Open risks', value: String(open.length), rag: 'neutral', note: open.filter((r) => r.link).length + ' already promoted to trend / event'}, 'K-RSK-04 risks with status OPEN or MITIGATING at the cost cut-off month.', all ? 'risk.open_count' : null, open.length, 'cost');
    P.kpi(pg.k, {label: 'EMV (open)', value: f.M(emv), unit: 'USD M', rag: 'neutral', note: 'not yet in EAC ' + f.M(open.filter((r) => r.in_mc).reduce((a, r) => a + r.emv, 0))}, 'K-RSK-05 Σ p × ML over open risks (= register emv_usd).', all ? 'risk.emv_open' : null, emv, 'cost');
    P.kpi(pg.k, {label: 'P50 exposure', value: f.M(mc.p50), unit: 'USD M', rag: 'neutral', note: 'mean ' + f.M(mc.mean)}, 'K-RSK-06 50th percentile of the Monte Carlo total (open risks not in EAC + trends with p < 0.5). Project level.', 'risk.mc.p50', mc.p50, 'cost');
    P.kpi(pg.k, {label: 'P80 exposure', value: f.M(mc.p80), unit: 'USD M', rag: 'neutral', note: 'required contingency'}, 'K-RSK-07 80th percentile = required contingency (§ contingency adequacy). Project level.', 'risk.mc.p80', mc.p80, 'cost');
    P.kpi(pg.k2, {label: 'Headroom', value: f.sM(CT.headroom), unit: 'USD M', rag: CT.headroom < 0 ? 'crit' : 'ok', ragLabel: CT.headroom < 0 ? 'AFE exceeded' : 'Within AFE', note: 'AFE − EAC'}, 'K-CST-08 Headroom = AFE − EAC of record (project).', 'cont.headroom', CT.headroom, 'cost');
    P.kpi(pg.k2, {label: 'Adequacy @P80', value: f.idx(CT.adequacy, 2), rag: CT.adequacyRag, ragLabel: P.RL[CT.adequacyRag], note: 'headroom ÷ P80'}, 'K-CST-11 adequacy = headroom ÷ P80 (ok ≥ 1.0, amber ≥ 0.8, red < 0.8 – Assumption). A negative value means the AFE is already exceeded before any open exposure.', 'cont.adequacy', CT.adequacy, 'cost');
    P.kpi(pg.k2, {label: 'Shortfall @P80', value: f.M(CT.shortfall), unit: 'USD M', rag: CT.shortfall > 0 ? 'crit' : 'ok', note: 'P80 − headroom'}, 'K-RSK-08 shortfall = max(0, P80 − headroom).', 'cont.shortfall', CT.shortfall, 'cost');
    P.kpi(pg.k2, {label: 'AFE supplement @P80', value: f.M(CT.supplement), unit: 'USD M', rag: CT.supplement > 0 ? 'crit' : 'ok', note: 'FFC @P80 ' + f.M(CT.ffc)}, 'K-CST-12 AFE supplement = max(0, EAC + P80 − AFE).', 'cont.supplement', CT.supplement, 'cost');
    const g = pg.g;
    const tn = P.card(g, 'p7rT', 'Tornado – top 10 swing', 'Swing_i = [Σ EMV − EMV_i + p_i·min_i, Σ EMV − EMV_i + p_i·max_i] over the Monte Carlo set · project level', 's-6');
    CH.tornado(tn, {items: R.tornado.map((x) => ({id: x.id, title: x.title, lo: x.lo, hi: x.hi, emv: x.emv})), center: R.emv_mc, title: 'Risk swing (USD M)'});
    const md = P.card(g, 'p7rM', 'Monte Carlo distribution', mc.n.toLocaleString('en-US') + ' iterations · ' + mc.items.length + ' items (' + mc.items.filter((x) => x.kind === 'RISK').length + ' risks + ' + mc.items.filter((x) => x.kind === 'TREND').length + ' trend exposure) · histogram and cumulative probability', 's-6');
    CH.mcdist(md, {hist: R.hist, p50: mc.p50, p80: mc.p80, mean: mc.mean, n: mc.n, seed: mc.seed, note: 'Mean ' + f.M(mc.mean) + ' vs analytic Σ p(min + ML + max)/3 ' + f.M(mc.mean_analytic) + ' (' + f.spct(mc.mean_analytic ? mc.mean / mc.mean_analytic - 1 : null, 2) + '). Claims exposure under consultation not modelled: USD ' + f.M(R.claims_exposure) + ' M.'});
    const et = P.card(g, 'p7rE', 'EMV trend – 12 months', 'Σ p × ML of open risks per register month · USD M', 's-6');
    CH.p7line(et, {title: 'EMV of open risks', labels: R.emv_trend.map((x) => x.month), series: [{label: 'EMV (open)', cls: 'c3', values: R.emv_trend.map((x) => x.emv)}], height: 230});
    const mx = P.card(g, 'p7rX', 'Risk matrix 5 × 5', 'Open risks · probability score (rows) × impact score (columns) · count per cell', 's-6');
    mx.innerHTML = '<div class="p7-mx" role="table" aria-label="Risk matrix probability by impact">' + [5, 4, 3, 2, 1].map((p) => '<div class="ax" role="rowheader">P' + p + '</div>' + [1, 2, 3, 4, 5].map((i) => { const c = R.matrix.filter((x) => x.p === p && x.i === i)[0] || {n: 0, ids: []}, ids = c.ids.filter((id) => rs.some((r) => r.id === id)); return '<div role="cell" data-n="' + Math.min(4, ids.length) + '" tabindex="0" data-tip="' + esc('P' + p + ' × I' + i + ': ' + (ids.join(', ') || 'none')) + '"><b>' + (ids.length || '') + '</b><small>' + esc(ids.join(' ')) + '</small></div>'; }).join('')).join('') +
      '<div class="ax"></div>' + [1, 2, 3, 4, 5].map((i) => '<div class="ax">I' + i + '</div>').join('') + '</div>' + (R.qra ? '<p class="p7-note">QRA of record ' + esc(R.qra.run) + ' (' + f.d(R.qra.date) + '): project cost P50 ' + f.M(R.qra.cost_p50) + ' · P80 ' + f.M(R.qra.cost_p80) + ' USD M; RFSU P50 ' + f.d(R.qra.rfsu_p50) + ' · P80 ' + f.d(R.qra.rfsu_p80) + ' – reference only (different model and date).</p>' : '');
    const tb = P.card(g, 'p7rR', 'Risk register – cost view', 'Probability p, min / ML / max, EMV, status and whether the exposure is already in the EAC (funnel)', 's-12');
    ADH.table(tb, {caption: 'Risk register', rows: rs, compact: true, height: 460, exportName: 'ADH_risk_cost_view', sheetName: 'Risks',
      columns: [{key: 'id', label: 'Risk', mono: true, width: 90}, {key: 'contract', label: 'Contract'}, {key: 'title', label: 'Title', wrap: true, width: 260}, {key: 'status', label: 'Status', fmt: (v) => (v == null ? '' : esc(P.hum(v, 'Status')))},
        {key: 'p', label: 'p', type: 'pct', fmt: (v) => f.pct(v, 0)}, {key: 'p_score', label: 'P', type: 'int'}, {key: 'i_score', label: 'I', type: 'int'}, {key: 'min', label: 'Min', type: 'usdM'}, {key: 'ml', label: 'ML', type: 'usdM'}, {key: 'max', label: 'Max', type: 'usdM'},
        {key: 'emv', label: 'EMV', type: 'usdM', dp: 2, fmt: (v, r) => P.v(r ? 'risk.emv.' + r.id : 'risk.emv', v, f.M(v, 2))}, {key: 'in_eac', label: 'In EAC?', wrap: true, width: 200}, {key: 'in_mc', label: 'In MC', fmt: (v) => (v ? 'Yes' : '–'), xget: (r) => (r.in_mc ? 'Yes' : 'No')}]});
    P.$('#p7x', main).onclick = () => P.book('ADH_Risk_cost_view_' + (scope || 'ALL'), [
      P.sheet('Risks', 'Risk register (cost view) · month ' + R.month, [{l: 'Risk', k: 'id'}, {l: 'Contract', k: 'contract'}, {l: 'Title', k: 'title', w: 40}, {l: 'Status', k: 'status'}, {l: 'p', k: 'p', t: 'pct'}, {l: 'Min USD M', k: 'min', n: 1, x: (v) => v / 1e6}, {l: 'ML USD M', k: 'ml', n: 1, x: (v) => v / 1e6}, {l: 'Max USD M', k: 'max', n: 1, x: (v) => v / 1e6}, {l: 'EMV USD M', k: 'emv', n: 1, x: (v) => v / 1e6}, {l: 'In EAC?', k: 'in_eac', w: 30}, {l: 'In MC', k: (r) => (r.in_mc ? 'Yes' : 'No')}], rs),
      P.sheet('Monte Carlo', 'Monte Carlo set and results · seed ' + mc.seed + ' · ' + mc.n + ' iterations', [{l: 'Item', k: 'id'}, {l: 'Kind', k: 'kind'}, {l: 'p', k: 'p', t: 'pct'}, {l: 'Min USD M', k: 'min', n: 1, x: (v) => v / 1e6}, {l: 'ML USD M', k: 'ml', n: 1, x: (v) => v / 1e6}, {l: 'Max USD M', k: 'max', n: 1, x: (v) => v / 1e6}], mc.items.concat([{id: 'P50', kind: 'result', min: mc.p50}, {id: 'P80', kind: 'result', min: mc.p80}, {id: 'Mean', kind: 'result', min: mc.mean}])),
      P.sheet('Tornado', 'Top 10 swing', [{l: 'Risk', k: 'id'}, {l: 'Low USD M', k: 'lo', n: 1, x: (v) => v / 1e6}, {l: 'High USD M', k: 'hi', n: 1, x: (v) => v / 1e6}], R.tornado),
      P.sheet('EMV trend', 'EMV of open risks', [{l: 'Month', k: 'month', t: 'date'}, {l: 'Open risks', k: 'count', t: 'int'}, {l: 'EMV USD M', k: 'emv', n: 1, x: (v) => v / 1e6}], R.emv_trend)], 'Risk');
  }
});
