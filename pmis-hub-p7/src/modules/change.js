/* ADH PMIS Hub · Change & trend – funnel risk → trend → VO pending → VO approved → in EAC (single counting), VO log, aging, claims & EOT */
const P = HUB.p7, f = P.f, esc = ADH.util.esc, I = ADH.icon, CH = ADH.charts;
const STG = {vo_approved: 'VO approved', vo_pending: 'VO pending', trend_in_eac: 'Trend in EAC (p ≥ 0.5)', trend_exposure: 'Trend exposure (p < 0.5)', converted: 'Converted to VO', rejected: 'Rejected / withdrawn', closed: 'Closed – no impact', after: 'After cost cut-off', claim_in_eac: 'Claim in EAC', claim_exposure: 'Claim exposure', lapsed: 'Lapsed'};

HUB.register('change', {
  async render(main, ctx) {
    const M = await P.model();
    if (!ctx.isCurrent()) return;
    if (!M.ok) { main.innerHTML = ''; P.state(main, 'missing', M.missing.join(', ')); return; }
    const scope = ctx.scope, C = M.chg, dd = M.meta.data_date, cut = M.meta.cost_cutoff, inS = (x) => P.inScope(scope, x.contract);
    const pg = await P.page(main, {M: M, title: 'Change & Trend', sub: P.scopeLbl(scope) + ' · funnel at cost cut-off, statuses as of the cut-off date rules (VO: last status if status date ≤ cut-off, else pending if submitted) · USD M', actions: [['p7x', 'download', 'Excel']],
      chips: P.prov('Assumption', 'Pending VO valued at claimed × 1.0 (replace with Company estimate when agreed); trends with p ≥ 0.5 counted in full in EAC, p < 0.5 as risk exposure; claims AGREED / DETERMINED in EAC, NOD / PARTICULARS / CONSULTATION as exposure, LAPSED out.')});
    if (!ctx.isCurrent()) return;
    if (!P.need(pg.g, M, ['fact_vo', 'fact_trend'])) return;
    const items = C.items.filter(inS), pend = items.filter((x) => x.type === 'VO' && x.stage === 'vo_pending'), pv = pend.reduce((a, x) => a + x.value, 0);
    const afe = scope === 'ALL' ? M.lensA.p.afe : (M.con[scope] || {}).afe;
    P.kpi(pg.k, {label: 'Pending VO value', value: f.M(pv), unit: 'USD M', rag: 'neutral', note: f.pct(afe ? pv / afe : null, 2) + ' of AFE · ' + pend.length + ' VO'}, 'K-CHG-04 Σ claimed_usd × 1.0 of VO pending at cost cut-off (PENDING / PROPOSED, or submitted before and decided after the cut-off). % of AFE ' + (scope === 'ALL' ? '6,200' : '') + '.', scope === 'ALL' ? 'chg.pending_usd' : null, pv, 'cost');
    const g90 = pend.filter((x) => x.age > 90);
    P.kpi(pg.k, {label: 'VO aging > 90 d', value: String(g90.length), rag: g90.length ? 'warn' : 'ok', ragLabel: g90.length ? 'Escalate' : 'None', note: f.M(g90.reduce((a, x) => a + x.value, 0)) + ' USD M'}, 'K-CHG-05 pending VO older than 90 days at the cost cut-off (age from submission date).', scope === 'ALL' ? 'chg.aged_gt90' : null, g90.length, 'cost');
    const ap = items.filter((x) => x.type === 'VO' && x.stage === 'vo_approved' && x.approval && x.submission).map((x) => P.daysBetween(x.approval, x.submission)).sort((a, b) => a - b);
    const med = ap.length ? (ap.length % 2 ? ap[ap.length >> 1] : (ap[ap.length / 2 - 1] + ap[ap.length / 2]) / 2) : null;
    P.kpi(pg.k, {label: 'Median approval cycle', value: med == null ? '–' : ADH.fmt.num(med, 0), unit: 'days', rag: med == null ? 'neutral' : med <= 60 ? 'ok' : med <= 90 ? 'warn' : 'crit', ragLabel: med == null ? '' : med <= 60 ? '≤ 60 d' : med <= 90 ? '61–90 d' : '> 90 d', note: ap.length + ' approved VO'}, 'K-CHG-07 median (approval date − submission date) of approved VO. Bands 60 / 90 days (Assumption).', scope === 'ALL' ? 'chg.median_cycle_days' : null, med, 'cost');
    const tr = items.filter((x) => x.type === 'TREND' && x.raised && x.raised <= cut), conv = tr.filter((x) => x.stage === 'converted');
    P.kpi(pg.k, {label: 'Trend conversion', value: f.pct(tr.length ? conv.length / tr.length : null, 0), rag: 'neutral', note: conv.length + ' of ' + tr.length + ' trends became VO'}, 'K-CHG-06 trends converted to VO ÷ trends raised up to the cost cut-off.', scope === 'ALL' ? 'chg.trend_conversion' : null, tr.length ? conv.length / tr.length : null, 'cost');

    const g = pg.g;
    const fu = P.card(g, 'p7gF', 'Change funnel at cost cut-off', 'Each item counted once at its furthest stage; linked items (trend → VO, risk → trend) leave the earlier stage · rejected shown apart', 's-12');
    const risks = M.risk.risks.filter((r) => r.open && !r.link && inS(r)), trn = items.filter((x) => x.type === 'TREND' && /^trend_/.test(x.stage)), app = items.filter((x) => x.stage === 'vo_approved');
    const inE = items.filter((x) => /vo_approved|vo_pending|trend_in_eac|claim_in_eac/.test(x.stage)), rej = items.filter((x) => x.stage === 'rejected');
    const st = [['Risk (open)', risks.length, risks.reduce((a, r) => a + r.emv, 0), 'EMV', 'risk'], ['Trend', trn.length, trn.reduce((a, x) => a + x.value, 0), 'estimate', 'trend'], ['VO pending', pend.length, pv, 'claimed × 1.0', 'vo_pending'], ['VO approved', app.length, app.reduce((a, x) => a + x.value, 0), 'approved', 'vo_approved'], ['In EAC', inE.length, inE.reduce((a, x) => a + x.value, 0), 'waterfall steps', 'in_eac']];
    fu.innerHTML = '<div class="p7-funnel">' + st.map((s, i) => '<div class="p7-fstep"' + (i === 4 ? ' data-in="1"' : '') + (scope === 'ALL' ? ' data-k="chg.funnel.' + i + '.usd" data-v="' + s[2] + '"' : '') + '><h4>' + esc(s[0]) + '</h4><div class="v">' + f.M(s[2]) + '</div><div class="n">' + s[1] + ' item' + (s[1] === 1 ? '' : 's') + ' · ' + esc(s[3]) + '</div></div>').join('') + '</div>' +
      '<p class="p7-note">Rejected / withdrawn: ' + rej.length + ' item(s), USD ' + f.M(rej.reduce((a, x) => a + (x.claimed != null ? x.claimed : x.value), 0)) + ' M claimed – excluded. In EAC = VO approved + VO pending + trends p ≥ 0.5 + claims agreed / determined.</p>';
    const ag = P.card(g, 'p7gA', 'Pending VO aging', 'At cost cut-off · age from submission · USD M by contract', 's-4');
    const byK = {}; pend.forEach((x) => { const b = x.age <= 30 ? 0 : x.age <= 60 ? 1 : x.age <= 90 ? 2 : 3; (byK[x.contract] = byK[x.contract] || [0, 0, 0, 0])[b] += x.value / 1e6; });
    const ar = Object.keys(byK).sort().map((k) => ({label: k, b: byK[k]}));
    if (ar.length) CH.aging(ag, {title: 'Pending VO aging (USD M)', rows: ar, dp: 1, unitLabel: 'USD M'}); else ag.innerHTML = '<p class="p7-note">No pending VO at the cost cut-off.</p>';
    const cl = items.filter((x) => x.type === 'CLAIM'), clc = P.card(g, 'p7gC', 'Claims & EOT', 'FIDIC 2017 20.2 / 3.7 · deadlines from the claim register · flag when a deadline falls within 14 days of the data date ' + f.d(dd) + ' or has passed', 's-8');
    const nx = (x) => { if (x.status === 'LAPSED') return {t: 'Time-barred', rag: 'crit'}; if (x.determination) return null; const ag = x.agree_deadline && x.agree_deadline >= dd, dl = ag ? x.agree_deadline : x.determ_deadline; if (!dl) return null; const n = P.daysBetween(dl, dd); return {dl: dl, kind: ag ? 'Agree' : 'Determine', t: n < 0 ? 'Passed' : n <= 14 ? 'Due in ' + n + ' d' : '', rag: n < 0 ? 'crit' : n <= 14 ? 'warn' : null}; };
    clc.innerHTML = P.htable([{l: 'Claim', k: 'id', f: (v, r) => esc(v) + (r.milestone ? '<small>' + esc(r.milestone) + '</small>' : '')}, {l: 'Status', k: 'status', f: (v, r) => esc(P.hum(v == null ? '–' : v, 'Status')) + '<small>' + esc(STG[r.stage] || r.stage || '') + '</small>'},
      {l: 'EOT claimed d', k: 'eot_claimed', n: 1, f: (v) => f.int(v)}, {l: 'EOT determined d', k: 'eot_determined', n: 1, f: (v) => f.int(v)}, {l: 'Cost claimed USD M', k: 'cost_claimed', n: 1, f: (v) => f.M(v)}, {l: 'Cost determined USD M', k: 'cost_determined', n: 1, f: (v) => f.M(v)},
      {l: 'Next deadline', k: nx, f: (v) => (!v ? '–' : v.dl ? (v.t ? esc(v.t) : f.d(v.dl)) + '<small>' + v.kind + ' by' + (v.t ? ' ' + f.d(v.dl) : '') + '</small>' : esc(v.t)), rag: (v) => (v && v.rag) || null}], cl, {caption: 'Claims and EOT'});
    const vo = P.card(g, 'p7gV', 'VO log', 'Stage at cost cut-off and status at the data date · claimed vs approved · days · links', 's-12');
    const vrows = items.filter((x) => x.type === 'VO').map((x) => Object.assign({}, x, {now: (M.funnel.dd.items.filter((y) => y.type === 'VO' && y.id === x.id)[0] || {}).stage}));
    ADH.table(vo, {caption: 'VO log', rows: vrows, compact: true, height: 420, exportName: 'ADH_VO_log', sheetName: 'VO log',
      columns: [{key: 'id', label: 'VO', mono: true, width: 100}, {key: 'contract', label: 'Contract'}, {key: 'title', label: 'Title', wrap: true, width: 240}, {key: 'stage', label: 'At cut-off', fmt: (v) => esc(STG[v] || v), xget: (r) => STG[r.stage] || r.stage},
        {key: 'now', label: 'At data date', fmt: (v) => esc(STG[v] || v || '–'), xget: (r) => STG[r.now] || r.now}, {key: 'claimed', label: 'Claimed', type: 'usdM'}, {key: 'approved', label: 'Approved', type: 'usdM'},
        {key: 'days_claimed', label: 'Days claimed', type: 'int'}, {key: 'days_approved', label: 'Days approved', type: 'int'}, {key: 'submission', label: 'Submitted', fmt: (v) => f.d(v)}, {key: 'approval', label: 'Approved on', fmt: (v) => f.d(v)},
        {key: 'age', label: 'Age d', type: 'int', heat: (v) => (v > 90 ? 'warn' : null)}, {key: 'event', label: 'Event', mono: true}, {key: 'trend', label: 'Trend', mono: true}, {key: 'milestone', label: 'Milestone', mono: true}]});
    const tt = P.card(g, 'p7gT', 'Trend register', 'Raised up to the data date · probability p · stage at cost cut-off', 's-12');
    ADH.table(tt, {caption: 'Trend register', rows: items.filter((x) => x.type === 'TREND'), compact: true, height: 420, exportName: 'ADH_trend_register', sheetName: 'Trends',
      columns: [{key: 'id', label: 'Trend', mono: true, width: 100}, {key: 'contract', label: 'Contract'}, {key: 'title', label: 'Title', wrap: true, width: 240}, {key: 'trend_type', label: 'Type', fmt: (v) => (v == null ? '' : esc(P.hum(v, 'Type')))}, {key: 'status', label: 'Status', fmt: (v) => (v == null ? '' : esc(P.hum(v, 'Status')))},
        {key: 'stage', label: 'Stage at cut-off', fmt: (v) => esc(STG[v] || v), xget: (r) => STG[r.stage] || r.stage}, {key: 'raised', label: 'Raised', fmt: (v) => f.d(v)}, {key: 'value', label: 'Estimate', type: 'usdM'},
        {key: 'p', label: 'p', type: 'pct', fmt: (v) => f.pct(v, 0)}, {key: 'vo', label: 'VO', mono: true}, {key: 'risk', label: 'Risk', mono: true}, {key: 'event', label: 'Event', mono: true}]});
    P.$('#p7x', main).onclick = () => P.book('ADH_Change_Trend_' + (scope || 'ALL'), [
      P.sheet('Funnel', 'Change funnel at cost cut-off · USD M', [{l: 'Stage', k: 0}, {l: 'Items', k: 1, t: 'int'}, {l: 'USD M', k: 2, n: 1, x: (v) => v / 1e6}, {l: 'Basis', k: 3}], st),
      P.sheet('VO log', 'VO log', [{l: 'VO', k: 'id'}, {l: 'Contract', k: 'contract'}, {l: 'Title', k: 'title', w: 40}, {l: 'At cut-off', k: (r) => STG[r.stage] || r.stage}, {l: 'At data date', k: (r) => STG[r.now] || r.now}, {l: 'Claimed USD M', k: 'claimed', n: 1, x: (v) => v / 1e6}, {l: 'Approved USD M', k: 'approved', n: 1, x: (v) => v / 1e6}, {l: 'Submitted', k: 'submission', t: 'date'}, {l: 'Approved on', k: 'approval', t: 'date'}, {l: 'Age d', k: 'age', t: 'int'}], vrows),
      P.sheet('Trends', 'Trend register', [{l: 'Trend', k: 'id'}, {l: 'Contract', k: 'contract'}, {l: 'Title', k: 'title', w: 40}, {l: 'Stage', k: (r) => STG[r.stage] || r.stage}, {l: 'Estimate USD M', k: 'value', n: 1, x: (v) => v / 1e6}, {l: 'p', k: 'p', t: 'pct'}], items.filter((x) => x.type === 'TREND')),
      P.sheet('Claims', 'Claims & EOT', [{l: 'Claim', k: 'id'}, {l: 'Status', k: 'status'}, {l: 'EOT claimed', k: 'eot_claimed', t: 'int'}, {l: 'EOT determined', k: 'eot_determined', t: 'int'}, {l: 'Cost claimed USD M', k: 'cost_claimed', n: 1, x: (v) => v / 1e6}, {l: 'Cost determined USD M', k: 'cost_determined', n: 1, x: (v) => v / 1e6}, {l: 'Agree by', k: 'agree_deadline', t: 'date'}, {l: 'Determine by', k: 'determ_deadline', t: 'date'}, {l: 'Flag', k: fl}], cl)], 'Change & trend');
  }
});
