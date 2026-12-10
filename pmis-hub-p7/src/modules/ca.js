/* ADH PMIS Hub · Control account drill (#/ca/<id>) – not in navigation; opened from EVM, Cost summary, VAR and search */
const P = HUB.p7, f = P.f, esc = ADH.util.esc, I = ADH.icon, CH = ADH.charts;

HUB.register('ca', {
  async render(main, ctx) {
    const M = await P.model();
    if (!ctx.isCurrent()) return;
    const path = HUB.route().path, id = decodeURIComponent(path.split('/').slice(1).join('/') || '');
    const setHead = (title) => {
      const pt = document.getElementById('pageTitle'); if (pt) pt.textContent = title;
      const cr = document.getElementById('crumbs'); if (cr) cr.innerHTML = '<li><a href="#/executive">Arunika Deepwater Hub</a></li><li><a href="#/evm">EVM</a></li><li aria-current="page">' + esc(title) + '</li>';
      document.title = title + ' · Arunika Deepwater Hub';
    };
    let rid = id;
    if (!M.ok) { main.innerHTML = ''; P.state(main, 'missing', M.missing.join(', ')); return; }
    if (!M.rca[rid] && M.ca[id]) rid = (M.rca_meta[Object.keys(M.rca_meta).filter((r) => M.rca_meta[r].cas.indexOf(id) >= 0)[0]] || {}).id || id;
    const m = M.rca[rid], mt = M.rca_meta[rid];
    if (!m || !mt) {
      setHead('Control account');
      main.innerHTML = '<section class="ui-card"><div class="ui-state"><div class="ui-state__ico">' + I('search') + '</div><h3>Control account not found</h3><p>' + esc(id || '(none)') + ' is not a readable control account. Open one from the EVM page.</p><a class="ui-btn ui-btn--primary" href="#/evm">' + I('evm') + 'EVM</a></div></section>';
      return;
    }
    setHead('Control account ' + rid);
    const list = M.rca_ids.filter((r) => M.rca_meta[r].contract === mt.contract), pos = list.indexOf(rid), prev = list[pos - 1], next = list[pos + 1], rag = EVM.rag, lstk = M.lstk[mt.contract];
    const methods = Object.keys(mt.methods).map((k) => k + ' ' + mt.methods[k]).join(' · ');
    const pg = await P.page(main, {M: M, title: rid, sub: esc(mt.contract + ' · ' + (M.con[mt.contract].name || '') + ' · facility ' + mt.facility + ' · ' + mt.label), actions: [['p7x', 'download', 'Excel']]});
    if (!ctx.isCurrent()) return;
    setHead('Control account ' + rid);
    const hd = P.$('.ui-page-hd .ui-row', main);
    hd.insertAdjacentHTML('afterbegin', '<span class="p7-pn">' + (prev ? '<a class="ui-btn ui-btn--sm" href="#/ca/' + prev + '" aria-label="Previous control account">' + I('chevron-left', {cls: 'sm'}) + esc(prev.slice(3)) + '</a>' : '') + (next ? '<a class="ui-btn ui-btn--sm" href="#/ca/' + next + '" aria-label="Next control account">' + esc(next.slice(3)) + I('chevron-right', {cls: 'sm'}) + '</a>' : '') + '</span>');
    const ser = M.ser.r[rid], cut = M.meta.cost_cutoff;
    P.$('#p7x', main).onclick = () => P.book('ADH_CA_' + rid, [P.sheet('Monthly', rid + ' · monthly and cumulative USD M', [{l: 'Month', k: 'm', t: 'date'}, {l: 'PV month', k: 'pvm', n: 1, x: (v) => v / 1e6}, {l: 'EV month', k: 'evm', n: 1, x: (v) => v / 1e6}, {l: 'AC month', k: 'acm', n: 1, x: (v) => v / 1e6}, {l: 'PV cum', k: 'pv', n: 1, x: (v) => v / 1e6}, {l: 'EV cum', k: 'ev', n: 1, x: (v) => v / 1e6}, {l: 'AC cum', k: 'ac', n: 1, x: (v) => v / 1e6}, {l: 'SPI', k: 'spi', n: 1}, {l: 'CPI', k: 'cpi', n: 1}], monthly())], rid);
    function monthly() {
      return ser.months.filter((mm) => mm <= cut).map((mm, i) => { const j = ser.months.indexOf(mm), pv = ser.pv[j], ev = ser.ev[j], ac = ser.ac[j], pp = j ? ser.pv[j - 1] : 0, ep = j ? ser.ev[j - 1] : 0, ap = j ? ser.ac[j - 1] : 0; return {m: mm, pvm: pv - pp, evm: ev - ep, acm: ac - ap, pv: pv, ev: ev, ac: ac, spi: pv ? ev / pv : null, cpi: ac ? ev / ac : null}; });
    }
    const tc = m.tcpi_gap;
    P.kpi(pg.k, {label: 'SPI', value: f.idx(m.spi), rag: rag.idx(m.spi), ragLabel: P.RL[rag.idx(m.spi)], note: 'SV% ' + f.spct(m.svp) + ' · SPI(t) ' + f.idx(m.spit)}, 'SPI = EV ÷ PV (cumulative, cost cut-off).', 'rca.' + rid + '.spi', m.spi, 'cost');
    P.kpi(pg.k, {label: 'CPI', value: f.idx(m.cpi), rag: rag.idx(m.cpi), ragLabel: P.RL[rag.idx(m.cpi)], note: 'CV% ' + f.spct(m.cvp)}, lstk ? 'LSTK: AC = certified + accrual – CPI < 1 means over-certification, not inefficiency.' : 'CPI = EV ÷ AC (cost efficiency borne by Company).', 'rca.' + rid + '.cpi', m.cpi, 'cost');
    P.kpi(pg.k, {label: 'EAC vs range', value: f.M(m.eac), unit: 'USD M', rag: lstk ? 'neutral' : m.in_range ? 'ok' : m.optimistic ? 'crit' : 'warn', ragLabel: lstk ? 'Composition test' : m.in_range ? 'In range' : m.optimistic ? 'Optimistic' : 'Above EAC3', note: 'EAC1 ' + f.M(m.eac1) + ' · EAC3 ' + f.M(m.eac3)}, lstk ? 'LSTK: statistical range not used (AC = certified); EAC tested by composition (CV + pending VO + trends + claims) – see the waterfall residual.' : 'Range test: EAC1 ≤ EAC of record ≤ EAC3; below EAC1 = optimistic, needs justification.', 'rca.' + rid + '.eac', m.eac, 'cost');
    P.kpi(pg.k, {label: 'VAC · TCPI-EAC', value: f.sM(m.vac), unit: 'USD M', rag: lstk ? rag.vac(m.vacp) : EVM.RAGX.tcpi(tc), ragLabel: lstk ? P.RL[rag.vac(m.vacp)] : 'TCPI−CPI ' + f.idx(tc, 2), note: 'TCPI-EAC ' + f.idx(m.tcpi_eac) + ' · TCPI-BAC ' + f.idx(m.tcpi_bac)}, 'VAC = BAC − EAC; TCPI-EAC − CPI ≤ 0.05 ok, ≤ 0.10 amber, > 0.10 red (EAC not credible).', 'rca.' + rid + '.vac', m.vac, 'cost');
    const g = pg.g;
    const hdC = P.card(g, 'p7aH', 'Control account', 'PMB of record ' + esc(Object.keys(M.cam).filter((k) => M.cam[k].rca === rid).map((k) => M.cam[k].pmb).filter((v, i, a) => a.indexOf(v) === i).join(', ')), 's-4');
    hdC.innerHTML = '<dl class="p7-kv"><dt>Contract</dt><dd>' + esc(mt.contract) + '</dd><dt>Facility</dt><dd>' + esc(mt.facility) + '</dd><dt>Discipline group</dt><dd>' + esc(mt.label.split(' · ')[1] || mt.group) + '</dd><dt>CAM (OBS)</dt><dd>' + esc(Object.keys(mt.cams).join(', ')) + '</dd>' +
      '<dt>EV methods</dt><dd>' + esc(methods) + '</dd><dt>Work-package CAs</dt><dd>' + mt.cas.length + '</dd><dt>BAC</dt><dd>' + P.v('rca.' + rid + '.bac', m.bac, f.M(m.bac)) + '</dd><dt>EAC of record</dt><dd>' + f.M(m.eac) + '</dd><dt>ΔEAC vs ' + f.d(M.meta.prev_cutoff) + '</dt><dd>' + f.sM(m.d_eac) + '</dd><dt>% complete / spent</dt><dd>' + f.pct(m.pct_complete) + ' / ' + f.pct(m.pct_spent) + '</dd></dl><p class="p7-note">USD M · cost cut-off ' + f.d(cut) + '.</p>';
    const sc = P.card(g, 'p7aS', 'S-curve', 'Monthly PV / EV columns, cumulative PV / EV / AC and EAC projection', 's-8');
    const mm = ser.months, ic = mm.indexOf(cut), etc = m.eac - m.ac, rem = ser.pv[ser.pv.length - 1] - (ic >= 0 ? ser.pv[ic] : 0);
    const proj = mm.map((x, i) => (i < ic ? null : i === ic ? m.ac : m.ac + (rem ? etc * (ser.pv[i] - ser.pv[ic]) / rem : etc)));
    CH.p7dual(sc, {title: rid + ' S-curve', months: mm, cutoff: cut, height: 280,
      columns: [{label: 'PV month', key: 'pvsoft2', cls: 'f-pvsoft', values: mm.map((x, i) => ser.pv[i] - (i ? ser.pv[i - 1] : 0))}, {label: 'EV month', key: 'moss', cls: 'f-moss', values: mm.map((x, i) => (x <= cut ? ser.ev[i] - (i ? ser.ev[i - 1] : 0) : null))}],
      lines: [{label: 'PV cum', key: 'stone', cls: 's-pv', values: ser.pv}, {label: 'EV cum', key: 'moss', cls: 's-ev', values: ser.ev}, {label: 'AC cum', key: 'ac', cls: 's-ac', values: ser.ac}, {label: 'EAC projection', key: 'copper', cls: 's-eac', dash: true, values: proj}],
      refs: [{v: m.bac, label: 'BAC ' + f.M(m.bac)}]});
    const dr = P.card(g, 'p7aD', 'EAC of record vs statistical EACs', 'EAC1 = AC + (BAC − EV) · EAC2 = BAC ÷ CPI · EAC3 = AC + (BAC − EV) ÷ (CPI × SPI) · BAC marker', 's-8');
    CH.dotrange(dr, {rows: [{label: rid, eac1: m.eac1, eac2: m.eac2, eac3: m.eac3, official: m.eac, bac: m.bac}], note: lstk ? 'LSTK contract: the range test is informative only (AC = certified + accrual).' : 'Performance-based scope: EAC of record should sit inside the EAC1–EAC3 range.'});
    const es = P.card(g, 'p7aE', 'Earned Schedule', 'Months from the first PV month · IEAC(t) = PD ÷ SPI(t)', 's-4');
    const cpm = M.c[mt.contract];
    es.innerHTML = '<dl class="p7-kv"><dt>AT (months)</dt><dd>' + (m.at || '–') + '</dd><dt>ES (months)</dt><dd>' + f.idx(m.es, 2) + '</dd><dt>SV(t)</dt><dd>' + f.idx(m.svt, 2) + ' mo</dd><dt>SPI(t)</dt><dd>' + P.v('rca.' + rid + '.spit', m.spit, f.idx(m.spit)) + '</dd><dt>PD (months)</dt><dd>' + (m.pd || '–') + '</dd>' +
      '<dt>IEAC(t) finish</dt><dd>' + f.d(m.ieac_date) + '</dd><dt>CPM forecast (' + esc(cpm.cpm_ms || '') + ')</dt><dd>' + f.d(cpm.cpm_fc) + '</dd><dt>IEAC(t) − CPM (contract)</dt><dd>' + f.days(cpm.ieac_vs_cpm_days) + '</dd></dl>';
    const vr = M.var.filter((v) => v.ca === rid), vc = P.card(g, 'p7aV', 'VAR', m.var_required ? 'Outside thresholds: ' + m.triggers.join(' / ') : 'Inside thresholds – no VAR required', 's-12');
    vc.innerHTML = vr.length ? vr.map(P.varCard).join('') + '<p class="p7-note">The draft is regenerated from the data each month – export the VAR register to keep the issued version.</p>' : '<p class="p7-note">No VAR required for this control account at ' + f.d(cut) + '.</p>';
    const bc = P.card(g, 'p7aB', 'Baseline change (BCR) history', 'PMB versions and approved changes', 's-4');
    const vos = M.funnel.cut.items.filter((x) => x.type === 'VO' && M.cam[x.ca_id] && M.cam[x.ca_id].rca === rid);
    bc.innerHTML = '<p class="p7-note">Budget version: ' + esc(Object.keys(mt.cas.reduce((o, c) => { const pv = M.cam[c] && M.cam[c].pmb; if (pv) o[pv] = 1; return o; }, {})).join(', ') || '–') + '. ' + (vos.filter((v) => v.stage === 'vo_approved').length ? 'Approved VO cite ' + esc(vos.filter((v) => v.stage === 'vo_approved').map((v) => v.id + ' (' + (v.bcr || '–') + ')').join(', ')) + ' – held as UB until the BCR is posted.' : 'No approved VO on this control account.') + '</p>';
    const rel = P.card(g, 'p7aR', 'Related items', 'VO / trend on this control account · risks and impact lines of the contract', 's-8');
    const tr = M.funnel.cut.items.filter((x) => x.type === 'TREND' && M.cam[x.ca_id] && M.cam[x.ca_id].rca === rid);
    const rk = M.risk.risks.filter((r) => r.contract === mt.contract && r.open);
    const im = M.imp ? M.imp.lines.filter((l) => l.contract === mt.contract && l.company).slice(0, 8) : [];
    const rr = vos.map((x) => ({t: 'VO', id: x.id, title: x.title, st: x.status, v: x.value})).concat(tr.map((x) => ({t: 'Trend', id: x.id, title: x.title, st: x.stage.replace('_', ' '), v: x.value})), rk.map((x) => ({t: 'Risk', id: x.id, title: x.title, st: x.status, v: x.emv})), im.map((x) => ({t: 'Impact', id: x.id, title: x.ref + ' ' + x.title, st: x.in_eac, v: x.usd})));
    rel.innerHTML = rr.length ? P.htable([{l: 'Type', k: 't'}, {l: 'ID', k: 'id'}, {l: 'Title', k: 'title'}, {l: 'Status / stage', k: 'st'}, {l: 'USD M', k: 'v', n: 1, f: (v) => f.M(v)}], rr, {caption: 'Related items'}) : '<p class="p7-note">No related VO, trend, risk or impact item.</p>';
    const mo = P.card(g, 'p7aM', 'Monthly table', 'Month and cumulative · USD M', 's-12');
    const MR = monthly().slice(-24).reverse();
    ADH.table(mo, {caption: rid + ' monthly', rows: MR, compact: true, height: 360, search: false, exportName: 'ADH_CA_' + rid + '_monthly', sheetName: 'Monthly',
      columns: [{key: 'm', label: 'Month', fmt: (v) => f.mon(v)}, {key: 'pvm', label: 'PV month', type: 'usdM'}, {key: 'evm', label: 'EV month', type: 'usdM'}, {key: 'acm', label: 'AC month', type: 'usdM'}, {key: 'pv', label: 'PV cum', type: 'usdM'}, {key: 'ev', label: 'EV cum', type: 'usdM'}, {key: 'ac', label: 'AC cum', type: 'usdM'}, {key: 'spi', label: 'SPI', type: 'idx', fmt: (v) => f.idx(v)}, {key: 'cpi', label: 'CPI', type: 'idx', fmt: (v) => f.idx(v)}]});
  }
});
