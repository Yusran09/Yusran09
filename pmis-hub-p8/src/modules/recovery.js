/* ADH PMIS Hub · Recovery Plan (#/recovery[/<case>[/<wp>]], report view #/recovery/report/<case>) – productivity-norm recovery engine.
   Engine: window.P8E (fronts, levers, CPM re-forecast, combination) on window.RCV. */
const P = HUB.p7, P8 = HUB.p8, f = P.f, esc = ADH.util.esc, I = ADH.icon, CH = ADH.charts, R = window.RCV, E = window.P8E, NF = ADH.fmt.num;
const num = (v, dp) => (v == null || !isFinite(v) ? '–' : NF(v, dp == null ? 0 : dp));
const capw = (v) => (v ? String(v).toLowerCase().replace(/(^|[\s,/(])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : '–');
const nocode = (s) => String(s == null ? '' : s).replace(/ \((?:CR|CF)-\d\d\)/g, '');
const LTN = {'LT-NTC': 'Notice to Correct', 'LT-ROP': 'Rate of Progress'};
const dys = (v) => (v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + NF(v, Math.round(v) === v ? 0 : 1) + ' d');
const usd = (v) => (v == null || !isFinite(v) ? '–' : f.M(v, 2));
const FL = {CONGESTION: 'Congestion', WELDERS: 'Welder availability', GATING: 'IFC / material gate', WEATHER: 'Weather window', WEIGHT: 'Weight limit', POB: 'POB limit', HARM: 'Delays a later milestone', NA: 'Not applicable', RATE: 'No output'};
const TYPE = {ADD_CREWS: 'Add crews', EXTEND_HOURS: 'Overtime / hours', SECOND_SHIFT: 'Second shift', ADD_SUBCON: 'Add subcontractor', OFFLOAD_SCOPE: 'Carry-over to hull', CARRY_OVER_OFFSHORE: 'Carry-over offshore',
  RESEQUENCE: 'Resequence lift-in', VESSEL_SPREAD: 'Additional vessel', PARALLEL_WORK: 'Parallel pre-commissioning', EXPEDITE_SUPPLY: 'Material priority'};
const ST = {ON_TRACK: ['ok', 'On track'], AT_RISK: ['warn', 'At risk'], FAILED: ['crit', 'Failed'], NOT_STARTED: ['neutral', 'Not started']};
const chip = (rag, txt) => '<span class="ui-rag" data-rag="' + rag + '">' + esc(txt) + '</span>';
const flagChips = (fl) => {
  if (!fl || !fl.length) return chip('ok', 'Feasible');
  const g = {}; fl.forEach((x) => { const o = g[x.code] || (g[x.code] = {soft: true, t: []}); o.soft = o.soft && !!x.soft; if (o.t.indexOf(x.txt) < 0) o.t.push(x.txt); });
  return Object.keys(g).map((c) => '<span class="ui-rag" data-flag="' + c + '" data-rag="' + (g[c].soft ? 'warn' : 'crit') + '" data-tip="' + esc(nocode(g[c].t.join(' | '))) + '" tabindex="0">' + esc(FL[c] || c) + '</span>').join(' ');
};
const wpShort = (id) => String(id || '').replace('WP-C-F20-', '').replace('WP-H-F20-', 'H-');
const actName = (M, id) => (M.A[id] || {}).activity_name || id;
const LV = [['addCrews', 'Crews added per shift', 0, 8, 1, ''], ['subCrews', 'Subcontractor crews per shift', 0, 4, 1, ''], ['hours', 'Hours per shift', 10, 12, 1, ' h'],
  ['days', 'Working days per week', 6, 7, 1, ' d'], ['shifts', 'Shifts', 1, 2, 1, ''], ['carryHull', 'Carry-over to hull (KBY)', 0, 0.3, 0.05, '%'], ['carryOff', 'Carry-over offshore', 0, 0.3, 0.05, '%']];

function caseState(M, cid) {
  const st = P8.levers(M, cid);
  return st ? {levers: JSON.parse(JSON.stringify(st.levers || {})), cl: Object.assign({}, st.cl || {}), from: st.from || 'session'} : null;
}
function setState(cid, st) { P8.ui.levers[cid] = {levers: st.levers, cl: st.cl, from: st.from || 'session'}; P8.save(); }

HUB.register('recovery', {
  report(main, ctx, M, which) {
    if (!M.ok) { main.innerHTML = ''; P.state(main, (M.denied || []).length ? 'denied' : 'missing', (M.missing || M.denied || []).join(', ')); return; }
    return reportView(main, ctx, M, which);
  },
  async packData() {
    const M = await P8.model(), secs = [];
    if (!M.ok) return {kpis: [], sections: []};
    E.CASES.forEach((c) => { const d = caseData(M, c.id);
      secs.push({t: c.code + ' · Gap analysis', cols: GAPC.map((x) => ({l: x.l, k: x.k, t: x.n ? 'num' : undefined})), rows: d.fronts});
      secs.push({t: c.code + ' · Options', cols: OPTC.map((x) => ({l: x.l, k: x.k, t: x.n ? 'num' : undefined})), rows: d.opts});
      secs.push({t: c.code + ' · Recovery levers', cols: [{l: 'Lever', k: 'description'}, {l: 'Type', k: 'action_type'}, {l: 'Feasible', k: 'feasible'}, {l: 'Cost USD', k: 'cost_usd', t: 'num'}, {l: 'Finish', k: 'end_date'}], rows: d.rows.actions}); });
    return {kpis: [], sections: secs};
  },
  async render(main, ctx) {
    const [M] = await Promise.all([P8.model(), P8.who()]);
    if (!ctx.isCurrent()) return;
    if (!M.ok) { main.innerHTML = ''; P.state(main, (M.denied || []).length ? 'denied' : 'missing', (M.missing || M.denied || []).join(', ')); return; }
    const parts = HUB.route().path.split('/');
    if (parts[1] === 'report') return reportView(main, ctx, M, parts[2] || 'ALL');
    const cid = E.caseDef(parts[1]) ? parts[1] : (E.caseDef(P8.ui.case) ? P8.ui.case : 'E05'), C = E.caseDef(cid);
    P8.ui.case = cid; P8.save();
    let st = caseState(M, cid), opt = null;
    if (!st) { opt = E.optimise(M, cid); st = {levers: opt.state.levers, cl: opt.state.cl, from: 'engine'}; setState(cid, st); }
    const frontIds = C.fronts.map((x) => x[0]).filter((w) => E.frontOf(M, w));
    let fid = parts[2] && frontIds.indexOf(decodeURIComponent(parts[2])) >= 0 ? decodeURIComponent(parts[2]) : (P8.ui.front && frontIds.indexOf(P8.ui.front) >= 0 ? P8.ui.front : frontIds[0]);
    const anyEdit = Object.keys(P8.ui.normOver).length > 0;
    const pg = await P.page(main, {M: {partial: false}, title: 'Recovery Plan', sub: 'K1 · data date ' + f.D(M.dd) + ' · schedule update re-forecast (CPM) · norms ' + (anyEdit ? 'edited in this session' : 'indicative'),
      actions: [['p8x', 'download', 'Excel'], ['p8r', 'print', 'Report']], k2: false,
      chips: '<span class="p7-chip" id="p8normChip" tabindex="0" data-tip="Productivity norms are indicative until the company norm table is loaded. Every result on this page is tagged with the norm basis."><i class="dot" aria-hidden="true"></i>' + (anyEdit ? 'Norms edited' : 'Indicative norms') + '</span>' +
        P.prov('Derived', 'Gap analysis per front, lever simulation, cost model and CPM forward pass on the latest schedule update; parameters and assumptions in the Recovery methodology document.')});
    if (!ctx.isCurrent()) return;
    main.setAttribute('data-p8-case', cid);
    const tabs = document.createElement('nav'); tabs.className = 'p8-tabs'; tabs.setAttribute('aria-label', 'Recovery case');
    tabs.innerHTML = E.CASES.map((c) => '<a href="#/recovery/' + c.id + '"' + (c.id === cid ? ' aria-current="page"' : '') + '>' + I('recovery', {cls: 'sm'}) + esc(c.code) + '<small>' + esc(c.title.split('·')[1] || '') + '</small></a>').join('');
    pg.k.insertAdjacentElement('beforebegin', tabs);
    const g = pg.g;
    const S = {M: M, cid: cid, C: C, st: st, fid: fid, opt: opt, g: g, k: pg.k, ctx: ctx};
    paintAll(S);
    P.$('#p8x', main).onclick = () => excel(M, [cid]);
    P.$('#p8r', main).onclick = () => HUB.go('recovery/report/' + cid);
    HUB.out = HUB.out || {}; HUB.out.recovery = {case: cid, front: fid, fronts: frontIds.length};
  }
});

function paintAll(S) {
  const {M, cid, C} = S, chipEl = document.getElementById('p8normChip');
  if (chipEl) chipEl.lastChild.textContent = Object.keys(P8.ui.normOver).length ? 'Norms edited' : 'Indicative norms';
  S.res = E.evalCase(M, cid, {levers: S.st.levers, cl: S.st.cl});
  S.k.innerHTML = ''; S.g.innerHTML = '';
  kpis(S);
  P.$('#p8case', S.g) || S.g.insertAdjacentHTML('beforeend', '<p class="p8-case s-12" id="p8case"><b>' + esc(C.title) + '</b> – ' + esc(C.sub) + ' Route: <b>' + esc(S.res.route.label) + '</b>.</p>');
  frontsCard(S);
  gapCard(S); normCard(S);
  simCard(S);
  planCard(S); msCard(S);
  chartsCard(S);
  optionsCard(S);
  if (cid === 'E03E06') carryCard(S);
  trackingCard(S);
}

/* ---------------------------------------------------------------- KPIs */
function kpis(S) {
  const {M, cid, C, res} = S, need = R.sum(res.targetRows, (x) => (x.bl ? R.daysBetween(x.bl, x.before) : 0)) / Math.max(1, res.targetRows.length);
  const slipAfter = need - res.ms, plan0 = P8.plans(M, C.code).filter((p) => String(p.revision) === '0')[0];
  P.kpi(S.k, {label: 'Delayed fronts', value: num(M.detected.length), rag: M.detected.length ? 'crit' : 'ok', ragLabel: 'R-REC-03', note: M.msSlip.filter((m) => m.fired).length + ' key milestones > 14 d (R-REC-02)'},
    'Work packages with PI (4 weeks) < 0.85 for 4 consecutive weeks (R-REC-03) at the data date; key milestones slipping more than 14 days (R-REC-02).', 'rcv.fronts', M.detected.length);
  P.kpi(S.k, {label: 'Target slip – ' + (C.targetName || C.target), value: dys(need), rag: need > 30 ? 'crit' : need > 0 ? 'warn' : 'ok', note: 'after plan ' + dys(slipAfter)}, 'Forecast (schedule update) − baseline of the target; after plan = CPM re-forecast with the levers below.', 'rcv.' + cid + '.need', R.rd(need, 4));
  P.kpi(S.k, {label: 'Recovered', value: dys(res.ms), rag: res.ms >= need ? 'ok' : res.ms > 0 ? 'warn' : 'crit', ragLabel: res.feasible ? 'Feasible' : 'Not feasible', note: 'residual ' + dys(slipAfter)}, 'Days recovered on the target by the plan levers (CPM forward pass, calendar days).', 'rcv.' + cid + '.ms', R.rd(res.ms, 4));
  P.kpi(S.k, {label: 'Cost of recovery', value: usd(res.cost), unit: 'USD M', rag: 'neutral', note: res.bearer === 'CONTRACTOR' ? 'Contractor\'s cost (8.7) · EAC impact 0' : 'Employer – EAC impact ' + usd(res.eacImpact)}, 'Incremental cost of all levers: inefficiency MH, overtime premium, night allowance, mobilisation, WQT, camp, supervision, carry-over and vessel / material premiums.', 'rcv.' + cid + '.cost', Math.round(res.cost));
  P.kpi(S.k, {label: 'Delay damages avoided', value: usd(res.ddAvoided), unit: 'USD M', rag: res.ddAvoided > 0 ? 'ok' : 'neutral', note: res.ddRows.map((d) => d.section + ' ' + dys(d.late0 - d.late1)).join(' · ')}, 'Σ (days late before − after) × Section delay-damages rate (dim_section, 8.8), capped.', 'rcv.' + cid + '.dd', Math.round(res.ddAvoided));
  if (plan0) P.kpi(S.k, {label: 'Accepted plan ' + plan0.plan_id, value: (ST[plan0.tracking_status] || ['', plan0.tracking_status || '–'])[1], rag: (ST[plan0.tracking_status] || ['neutral'])[0], note: 'programme due ' + f.d(plan0.programme_due_date)},
    'Weekly tracking of the accepted recovery plan (R-REC-06: 2 consecutive weeks < 85 % of target) and revised-programme submission (R-REC-07: 14 days).', 'rcv.' + cid + '.track', plan0.tracking_status || '');
}

/* ---------------------------------------------------------------- delayed fronts */
function frontsCard(S) {
  const {M, C} = S, h = P.card(S.g, 'p8F', 'Delayed fronts', 'Triggers from the business rules; recovery at the Contractor\'s cost (8.7) only for delays not caused by an 8.5 event – excusable delays go to the EOT route. Click a row to analyse the front.', 's-12');
  const ids = C.fronts.map((x) => x[0]);
  M.detected.forEach((d) => { if (ids.indexOf(d.wp) < 0) ids.push(d.wp); });
  const rows = ids.map((id) => {
    const fr = E.frontOf(M, id); if (!fr) return null;
    const role = (C.fronts.filter((x) => x[0] === id)[0] || [null, 'D'])[1], g0 = fr.gapBase, late = fr.bf && fr.ef0 ? R.daysBetween(fr.bf, fr.ef0) : null;
    return {id: id, f: fr, role: role, late: late, rules: fr.rules.concat(fr.gate ? ['GATE'] : []), ev: fr.events.map((e) => e.event_id).join(' '), evTip: fr.events.map((e) => e.event_id + ' ' + e.title + ' (' + e.cause_ref + ', ' + e.excusability + ')').join(' | '), ex: fr.events.map((e) => e.excusability).filter((x, i, a) => a.indexOf(x) === i).join('/'),
      owner: fr.events.map((e) => e.responsible_party).filter((x, i, a) => a.indexOf(x) === i).join(', '), ratio: g0.ratio};
  }).filter(Boolean);
  h.innerHTML = P.htable([
    {l: 'Front', k: (r) => '<a href="#/recovery/' + S.cid + '/' + encodeURIComponent(r.id) + '" class="mono">' + esc(wpShort(r.id)) + '</a>' + (r.id === S.fid ? ' ' + chip('neutral', 'Selected') : ''), f: (v) => v},
    {l: 'Scope', k: (r) => r.f.title, f: (v) => esc(String(v).slice(0, 46))}, {l: 'Role', k: (r) => (r.role === 'E' ? 'Event front' : r.role === 'P' ? 'Path front' : 'Detected')},
    {l: 'Subcon', k: (r) => r.f.subcon || '–'}, {l: 'Trigger', k: (r) => r.rules.join(' ') || '–'}, {l: 'Cause (event)', k: (r) => (r.ev ? '<span data-tip="' + esc(r.evTip) + '" tabindex="0">' + esc(r.ev) + '</span>' : '–'), f: (v) => v}, {l: 'Excusability', k: 'ex'}, {l: 'Risk owner', k: 'owner', f: (v) => esc(capw(v))},
    {l: 'Route', k: (r) => r.f.route.code, f: (v) => chip(v === '8.7' ? 'warn' : v === 'EOT' ? 'neutral' : 'neutral', v === '8.7' ? '8.7 Contractor' : v === 'EOT' ? 'EOT route' : v)},
    {l: 'PI 4 wk', n: 1, k: (r) => r.f.pi4, f: (v) => f.idx(v, 2), rag: (v) => (v >= 0.95 ? 'ok' : v >= 0.85 ? 'warn' : 'crit'), key: (r) => 'front.' + r.id + '.pi4'},
    {l: 'Req ÷ actual rate', n: 1, k: 'ratio', f: (v) => f.idx(v, 2), rag: (v) => (v == null ? null : v > 1.25 ? 'crit' : v > 1 ? 'warn' : 'ok'), key: (r) => 'front.' + r.id + '.ratio'},
    {l: 'Late vs BL', n: 1, k: 'late', f: (v) => dys(v), key: (r) => 'front.' + r.id + '.late'}], rows, {h: 320, caption: 'Delayed fronts'});
}

/* ---------------------------------------------------------------- gap analysis + norm calculator */
function gapCard(S) {
  const {M} = S, fr = E.frontOf(M, S.fid), g0 = fr.gapBase, k = 'gap.' + fr.id + '.';
  const h = P.card(S.g, 'p8G', 'Gap analysis – ' + wpShort(fr.id), esc(fr.title) + ' · ' + esc(fr.calId) + ' (' + fr.shifts + ' shift' + (fr.shifts > 1 ? 's' : '') + ') · target = baseline finish ' + f.d(fr.bf) +
    (fr.piAssumed ? ' · not started: planned crews from the schedule, PI = K1 average ' + f.idx(fr.pi, 2) : ''), 's-7', '<span class="p7-tag">' + esc(fr.normStatus === 'INDICATIVE' ? 'Indicative norm' : 'Norm ' + String(fr.normStatus).toLowerCase()) + '</span>');
  const rag = (r) => (r == null ? 'neutral' : r > 1.25 ? 'crit' : r > 1 ? 'warn' : 'ok');
  h.innerHTML = P.mini([
    ['Remaining quantity', num(g0.R) + ' ' + esc(fr.uom || ''), null, [k + 'R', g0.R]], ['Norm ' + fr.normId, num(fr.u, 2) + ' MH/' + esc(fr.uom || 'uom') + ' · crew ' + esc(fr.nm.crew_id || '') + ' ' + fr.cs + ' × ' + fr.hpd + ' h', null, [k + 'u', fr.u]],
    ['Crew output (norm)', num(fr.co, 2) + ' /crew-day', null, [k + 'co', fr.co]], ['PI 4 wk · cumulative', f.idx(fr.pi4, 3) + ' · ' + f.idx(fr.piCum, 3), null, [k + 'pi', fr.pi]],
    ['PI used', f.idx(g0.piCorr, 3) + ' (' + (P8.ui.piBasis === 'cum' ? 'cumulative' : P8.ui.piBasis === 'norm' ? 'norm = 1.00' : '4-week') + ')', null, [k + 'piCorr', g0.piCorr]],
    ['Working days to target', num(g0.wd) + ' wd', null, [k + 'wd', g0.wd]], ['Required rate', num(g0.reqRateWk) + ' /wk', rag(g0.ratio), [k + 'reqRateWk', g0.reqRateWk]],
    ['Actual rate (last 4 wk)', num(g0.actRateWk) + ' /wk · ratio ' + f.idx(g0.ratio, 2), rag(g0.ratio), [k + 'actRateWk', g0.actRateWk]], ['Crew-days required', num(g0.crewDays), null, [k + 'crewDays', g0.crewDays]],
    ['Crews required', num(g0.crewsReq) + ' (' + num(g0.crewsReqShift) + ' per shift)', g0.feasibleCrews === false ? 'crit' : null, [k + 'crewsReq', g0.crewsReq]], ['Crews on site (equivalent)', num(g0.crewsOnSite, 1) + ' · gap ' + num(g0.crewsGap, 1), null, [k + 'crewsOnSite', g0.crewsOnSite]],
    ['Required MH', num(g0.mhReq) + ' MH · ' + num(g0.mhWkReq) + ' MH/wk', null, [k + 'mhReq', g0.mhReq]], ['Headcount', num(g0.hcReq) + ' required · ' + num(g0.hcNow) + ' now', null, [k + 'hcReq', g0.hcReq]],
    fr.wlp ? ['Welders (crew ' + fr.wlp + ' WLP)', num(g0.welderReq) + ' required · ' + num(g0.welderNow) + ' on site', g0.welderGap > 0 ? 'crit' : 'ok', [k + 'welderReq', g0.welderReq]] : ['Lead trade', esc(fr.nm.crew_id || '–')],
    ['Congestion cap', g0.capWorkersShift == null ? 'no work-area data' : num(g0.capWorkersShift) + ' workers / shift = ' + num(g0.capCrewsShift) + ' crews', g0.feasibleCrews === false ? 'crit' : 'ok', [k + 'cap', g0.capWorkersShift]],
    ['Finish at current rate', f.d(g0.finish0) + ' · schedule ' + f.d(fr.ef0), null, [k + 'finish0', g0.finish0]],
    ['IFC / material gate', fr.gate ? esc(nocode(fr.gate.txt)) : 'none open', fr.gate ? 'warn' : 'ok']
  ].filter(Boolean));
}
function normCard(S) {
  const {M} = S, fr = E.frontOf(M, S.fid), base = M.norm[fr.normId] || {}, ov = P8.ui.normOver[fr.normId] || {};
  const h = P.card(S.g, 'p8N', 'Norm calculator', 'Edit the norm of this front – every result on the page and in the report is recalculated. Company norms replace the indicative ones in dim_norm.', 's-5');
  const v = (k, d) => (ov[k] != null ? ov[k] : d);
  h.innerHTML = '<div class="p8-norm"><label>Basis<select id="p8nB"><option value="MH_PER_UOM">MH per unit</option><option value="UOM_PER_CREW_DAY">Units per crew-day</option><option value="UOM_PER_LEAD_DAY">Units per lead-trade-day (e.g. dia-in per welder-day)</option></select></label>' +
    '<label>Value<input id="p8nV" type="number" step="0.01" min="0.01" value="' + esc(v('value', base.unit_rate_mh_per_uom)) + '"></label>' +
    '<label>Crew size<input id="p8nC" type="number" step="1" min="1" value="' + esc(v('crew_size', base.crew_size)) + '"></label>' +
    '<label>Hours / day<input id="p8nH" type="number" step="0.5" min="1" value="' + esc(v('hours_per_day', base.hours_per_day)) + '"></label>' +
    '<label>Lead trade per crew<input id="p8nL" type="number" step="1" min="1" value="' + esc(v('lead_per_crew', fr.wlp || 1)) + '"></label>' +
    '<label>PI basis<select id="p8pi"><option value="pi4">4-week</option><option value="cum">Cumulative</option><option value="norm">Norm (PI = 1.00)</option></select></label></div>' +
    '<p class="p8-calc" id="p8nOut" aria-live="polite"></p><div class="ui-row">' + P.btn('p8nApply', 'check', 'Apply norm', 'ui-btn--primary') + P.btn('p8nReset', 'refresh', 'Reset norms') + '</div>';
  P.$('#p8nB', h).value = ov.basis || 'MH_PER_UOM'; P.$('#p8pi', h).value = P8.ui.piBasis;
  const calc = () => { const o = {basis: P.$('#p8nB', h).value, value: +P.$('#p8nV', h).value, crew_size: +P.$('#p8nC', h).value, hours_per_day: +P.$('#p8nH', h).value, lead_per_crew: +P.$('#p8nL', h).value};
    const nm = R.norm(Object.assign({unit_rate_mh_per_uom: o.basis === 'MH_PER_UOM' ? o.value : null}, o));
    P.$('#p8nOut', h).innerHTML = 'Unit rate <b data-k="norm.u" data-v="' + R.rd(nm.u, 6) + '">' + num(nm.u, 3) + ' MH/' + esc(fr.uom || 'uom') + '</b> · crew output <b data-k="norm.co" data-v="' + R.rd(nm.co, 6) + '">' + num(nm.co, 2) + '</b> per crew-day (crew size × hours ÷ unit rate)'; return o; };
  ['#p8nB', '#p8nV', '#p8nC', '#p8nH', '#p8nL'].forEach((s) => { P.$(s, h).oninput = calc; });
  calc();
  P.$('#p8nApply', h).onclick = () => { const o = calc(); if (!(o.value > 0) || !(o.crew_size > 0) || !(o.hours_per_day > 0)) return; o.unit_rate_mh_per_uom = R.norm(Object.assign({unit_rate_mh_per_uom: o.basis === 'MH_PER_UOM' ? o.value : null}, o)).u; o.status = 'EDITED'; P8.ui.normOver[fr.normId] = o; P8.save(); M.normOver = P8.ui.normOver; M.fronts = {}; paintAll(S); };
  P.$('#p8nReset', h).onclick = () => { delete P8.ui.normOver[fr.normId]; P8.save(); M.normOver = P8.ui.normOver; M.fronts = {}; paintAll(S); };
  P.$('#p8pi', h).onchange = async (e) => { P8.ui.piBasis = e.target.value; P8.save(); const M2 = await P8.model(); S.M = M2; paintAll(S); };
}

/* ---------------------------------------------------------------- simulation sliders for the selected front */
function simCard(S) {
  const {M, cid} = S, fr = E.frontOf(M, S.fid), L0 = Object.assign({}, S.st.levers[fr.id] || {});
  const h = P.card(S.g, 'p8S', 'Simulation – ' + wpShort(fr.id), 'Levers for this front on top of the other plan levers. Days are CPM re-forecasts of the front and the target; feasibility checks congestion, welder pool, gates, POB and later milestones.', 's-12');
  const val = (k) => (L0[k] != null ? L0[k] : k === 'hours' ? fr.hpd : k === 'days' ? fr.dpw : k === 'shifts' ? fr.shifts : 0);
  h.innerHTML = '<div class="p8-sim">' + LV.map((l) => '<label><span>' + esc(l[1]) + ' <b id="p8v-' + l[0] + '"></b></span><input type="range" id="p8s-' + l[0] + '" min="' + (l[0] === 'shifts' ? fr.shifts : l[0] === 'hours' ? fr.hpd : l[0] === 'days' ? fr.dpw : l[2]) + '" max="' + l[3] + '" step="' + l[4] + '" value="' + val(l[0]) + '" aria-label="' + esc(l[1]) + '"></label>').join('') +
    '</div><div class="p8-simout" id="p8simOut" aria-live="polite"></div><div class="ui-row">' + P.btn('p8sApply', 'check', 'Use in plan', 'ui-btn--primary') + P.btn('p8sReset', 'refresh', 'Clear front levers') + '</div>';
  const read = () => { const L = {}; LV.forEach((l) => { const v = +P.$('#p8s-' + l[0], h).value; const base = l[0] === 'hours' ? fr.hpd : l[0] === 'days' ? fr.dpw : l[0] === 'shifts' ? fr.shifts : 0; if (v !== base) L[l[0]] = v;
    P.$('#p8v-' + l[0], h).textContent = l[5] === '%' ? Math.round(v * 100) + '%' : v + l[5]; }); if (L0.repair) L.repair = L0.repair; return L; };
  const out = () => {
    const L = read(), lv = Object.assign({}, S.st.levers); lv[fr.id] = L;
    const r = E.evalCase(M, cid, {levers: lv, cl: S.st.cl}), sim = r.sims[fr.id], s0 = R.simulate(fr, {}, M.P);
    const fd = r.frontDays[fr.id] || 0, cst = sim ? sim.cost : 0;
    P.$('#p8simOut', h).innerHTML = P.mini([['Front finish (schedule → plan)', f.d(fr.ef0) + ' → ' + f.d(r.run.ef(fr.lastAct)), null, ['sim.finish', r.run.ef(fr.lastAct)]], ['Front days recovered', dys(fd), fd > 0 ? 'ok' : null, ['sim.days', fd]],
      ['Rate-based finish', f.d(s0.finish) + ' → ' + f.d(sim ? sim.sim.finish : s0.finish), null], ['Target days (case)', dys(r.ms), r.ms > S.res.ms ? 'ok' : null, ['sim.ms', R.rd(r.ms, 4)]],
      ['Cost of these levers', usd(cst) + ' USD M', null, ['sim.cost', Math.round(cst)]], ['Workers / shift · cap', sim ? num(sim.sim.workersShift) + ' · ' + (sim.sim.cap == null ? '–' : num(sim.sim.cap)) : num(fr.N0 / fr.shifts * fr.cs) + ' · ' + num(fr.gapBase.capWorkersShift)],
      ['Correction factors', sim ? Object.keys(sim.sim.cf).map((c) => c + ' ' + sim.sim.cf[c]).join(' · ') || 'none' : 'none'], ['Feasibility', flagChips((sim ? sim.flags : []).concat(r.flags.filter((x) => x.code === 'HARM'))), null, ['sim.feasible', sim ? (sim.feasible && r.feasible ? 1 : 0) : 1]]]);
    return L;
  };
  LV.forEach((l) => { P.$('#p8s-' + l[0], h).oninput = out; });
  out();
  P.$('#p8sApply', h).onclick = () => { const L = read(); S.st.levers[fr.id] = L; if (!Object.keys(L).length) delete S.st.levers[fr.id]; S.st.from = 'session'; setState(S.cid, S.st); paintAll(S); };
  P.$('#p8sReset', h).onclick = () => { delete S.st.levers[fr.id]; S.st.from = 'session'; setState(S.cid, S.st); paintAll(S); };
}

/* ---------------------------------------------------------------- plan: levers, combination, cost */
function planCard(S) {
  const {M, cid, res} = S, h = P.card(S.g, 'p8P', 'Recovery plan – levers', 'Recommended combination: greedy selection of feasible levers with the best days-per-USD on the driving path of the target. Source: ' +
    esc(S.st.from === 'engine' ? 'engine recommendation' : S.st.from === 'session' ? 'edited in this session' : 'stored plan ' + S.st.from) + '.', 's-6',
    '<div class="ui-row">' + P.btn('p8opt', 'recovery', 'Re-optimise') + (P8.canWrite('K1') ? P.btn('p8save', 'save', 'Save plan', 'ui-btn--primary') : '') + '</div>');
  const rows = [];
  Object.keys(S.st.levers).forEach((fid) => { const L = S.st.levers[fid], fr = E.frontOf(M, fid), sim = res.sims[fid];
    Object.keys(L).forEach((k) => rows.push({who: wpShort(fid), lever: k, v: L[k], txt: describe(fr, k, L[k]), cost: sim ? sim.sim.cost.total / Object.keys(L).length : 0, ok: sim ? sim.feasible : true, fl: sim ? sim.flags : []})); });
  res.caseLines.forEach((l) => rows.push({who: 'Case', lever: l.lever, v: 1, txt: l.txt, cost: l.cost, ok: !l.flags.some((x) => !x.soft), fl: l.flags}));
  h.innerHTML = (rows.length ? P.htable([{l: 'Front', k: 'who'}, {l: 'Lever', k: 'txt'}, {l: 'Cost USD M', n: 1, k: 'cost', f: (v) => usd(v)}, {l: 'Feasibility', k: 'fl', f: (v) => flagChips(v)}], rows, {h: 300, caption: 'Plan levers'}) :
    '<p class="p8-empty">No lever selected – the plan equals the current forecast.</p>') +
    P.mini([['Levers', num(rows.length)], ['Front levers cost', usd(res.costFronts) + ' USD M'], ['Case levers cost', usd(res.costCase) + ' USD M'], ['Total', usd(res.cost) + ' USD M', null, ['plan.' + cid + '.cost', Math.round(res.cost)]],
      ['Cost per day recovered', res.costPerDay == null ? '–' : usd(res.costPerDay) + ' USD M/d'], ['Cost bearer', res.bearer === 'CONTRACTOR' ? 'Contractor (8.7)' : 'Employer'], ['EAC impact (Company)', usd(res.eacImpact) + ' USD M', null, ['plan.' + cid + '.eac', Math.round(res.eacImpact)]]]);
  const card = h.closest('.ui-card');
  P.$('#p8opt', card).onclick = () => { const b = P.$('#p8opt', h); b.disabled = true; b.textContent = 'Optimising…'; setTimeout(() => { const o = E.optimise(M, cid); S.st = {levers: o.state.levers, cl: o.state.cl, from: 'engine'}; S.opt = o; setState(cid, S.st); paintAll(S); }, 30); };
  const sv = P.$('#p8save', card); if (sv) sv.onclick = () => savePlan(S, sv);
}
function describe(fr, k, v) {
  const w = wpShort(fr.id);
  return {addCrews: w + ': +' + v + ' crew/shift', subCrews: w + ': +' + v + ' subcon crew/shift', hours: w + ': ' + v + ' h shifts', days: w + ': ' + v + '-day week', shifts: w + ': ' + v + ' shifts',
    carryHull: w + ': ' + Math.round(v * 100) + '% to hull', carryOff: w + ': ' + Math.round(v * 100) + '% offshore', repair: w + ': DSS repair rate → ' + num(v * 100, 1) + '%'}[k] || k;
}

/* ---------------------------------------------------------------- milestones, delay damages, limiting path */
function msCard(S) {
  const {M, cid, res} = S, h = P.card(S.g, 'p8M', 'Milestones – before and after the plan', 'CPM forward pass on the schedule update (holds and mandatory dates preserved). Delay damages per Section (8.8).', 's-6');
  const rows = res.targetRows.map((t) => ({id: t.id, name: actName(M, t.id).replace(/F20-(M\d\d|PR) [^(]*\([^)]*\)/, '$1'), bl: t.bl, before: t.before, after: t.after, days: t.days, slip: t.slipAfter, tgt: 1}))
    .concat(res.milestones.map((m) => ({id: m.id, name: m.name, bl: m.bl, before: m.before, after: m.after, days: m.days, slip: m.slipAfter})));
  h.innerHTML = P.htable([{l: 'Milestone', k: (r) => (r.tgt ? '◆ ' : '') + r.name}, {l: 'Baseline', k: 'bl', f: (v) => f.d(v)}, {l: 'Forecast', k: 'before', f: (v) => f.d(v)},
    {l: 'After plan', k: 'after', f: (v) => f.d(v), key: (r) => 'ms.' + cid + '.' + r.id + '.after'}, {l: 'Recovered', n: 1, k: 'days', f: (v) => dys(v), rag: (v) => (v > 0 ? 'ok' : v < 0 ? 'crit' : null), key: (r) => 'ms.' + cid + '.' + r.id + '.days'},
    {l: 'Slip after', n: 1, k: 'slip', f: (v) => dys(v)}], rows, {caption: 'Milestones', id: 'p8msT'}) +
    (res.ddRows.length ? P.htable([{l: 'Section', k: 'section'}, {l: 'Days late before', n: 1, k: 'late0', f: (v) => dys(v)}, {l: 'After', n: 1, k: 'late1', f: (v) => dys(v)}, {l: 'Rate USD/d', n: 1, k: 'rate', f: (v) => num(v)},
      {l: 'Exposure avoided USD M', n: 1, k: 'avoided', f: (v) => usd(v), key: (r) => 'dd.' + cid + '.' + r.section}], res.ddRows, {caption: 'Delay damages'}) : '') +
    '<p class="p8-path"><b>Next limiting path after the plan:</b> ' + res.limit.slice(0, 6).map((id) => '<span class="p7-tag mono" data-tip="' + esc(actName(M, id)) + '" tabindex="0">' + esc(id) + '</span>').join(' ‹ ') + '</p>';
}

/* ---------------------------------------------------------------- charts: required vs actual rate, recovery curve, weekly targets */
function chartsCard(S) {
  const {M, cid} = S, fr = E.frontOf(M, S.fid), L = S.st.levers[fr.id] || {}, cv = E.curve(M, fr, L.repair ? Object.assign({}, L, E.repairLever(M, fr, L.repair)) : L);
  const c1 = P.card(S.g, 'p8C1', 'Required vs actual rate – ' + wpShort(fr.id), 'Weekly quantity: actual (earned ÷ baseline norm), required to meet the baseline finish and the plan rate.', 's-6');
  const c2 = P.card(S.g, 'p8C2', 'Recovery curve – ' + wpShort(fr.id), 'Cumulative quantity: actual to date, current forecast (rate today) and recovery target (plan levers).', 's-6');
  const hist = cv.hist, wk = cv.weeks.slice(0, 16), labs = hist.map((x) => x.week).concat(wk.map((x) => x.week)), req = fr.gapBase.reqRateWk;
  const planRate = wk.length ? R.sum(wk.slice(0, Math.min(8, wk.length)), (x) => x.tQty) / Math.min(8, wk.length) : null;
  const qf = (v) => NF(v, 0);
  CH.p7line(c1, {title: 'Weekly quantity (' + (fr.uom || 'units') + ')', labels: labs, min: 0, height: 230, yFmt: qf, vFmt: qf, xFmt: (d) => f.d(d), cutoff: M.dd,
    series: [{label: 'Actual', cls: 'actual', values: hist.map((x) => x.qty).concat(wk.map(() => null))}, {label: 'Plan target', cls: 'ev', values: hist.map(() => null).concat(wk.map((x) => x.tQty))},
      {label: 'Required', cls: 'eac', dash: true, values: labs.map(() => (req && isFinite(req) ? req : null))}, {label: 'Plan average', cls: 'pv', dash: true, values: labs.map((d) => (d > M.dd && planRate ? planRate : null))}]});
  let cum = cv.done - R.sum(hist, (x) => x.qty); const actCum = hist.map((x) => (cum += x.qty));
  const all = cv.weeks, labs2 = hist.map((x) => x.week).concat(all.map((x) => x.week));
  CH.p7line(c2, {title: 'Cumulative quantity (' + (fr.uom || 'units') + ')', labels: labs2, min: 0, height: 230, yFmt: qf, vFmt: qf, xFmt: (d) => f.d(d), cutoff: M.dd, refs: [{v: fr.basis, label: 'Scope ' + qf(fr.basis)}],
    series: [{label: 'Actual', cls: 'actual', values: actCum.concat(all.map(() => null))}, {label: 'Current forecast', cls: 'pv', dash: true, values: hist.map(() => null).concat(all.map((x) => x.base))},
      {label: 'Recovery target', cls: 'ev', values: hist.map(() => null).concat(all.map((x) => x.target))}]});
  const c3 = P.card(S.g, 'p8C3', 'Weekly targets – ' + wpShort(fr.id), 'Quantity, MH and headcount per week for the plan levers (first 16 weeks; the report and the Excel export carry all weeks).', 's-12');
  c3.innerHTML = P.htable([{l: 'Week ending', k: 'week', f: (v) => f.d(v)}, {l: 'Target qty', n: 1, k: 'tQty', f: (v) => num(v), key: (r) => 'wk.' + fr.id + '.' + r.week + '.qty'}, {l: 'Cumulative target', n: 1, k: 'target', f: (v) => num(v)},
    {l: 'Target MH', n: 1, k: 'tMh', f: (v) => num(v)}, {l: 'Headcount', n: 1, k: 'tHc', f: (v) => num(v)}, {l: 'Current-rate qty', n: 1, k: 'bQty', f: (v) => num(v)}], wk, {h: 300, caption: 'Weekly targets'});
}

/* ---------------------------------------------------------------- options table (each lever alone) */
function optionsCard(S) {
  const {M, cid} = S, h = P.card(S.g, 'p8O', 'Options & what-if', 'Each lever alone against the current forecast: days on the front and on the target, residual delay, cost, EAC and delay-damages effect, feasibility. Highlighted rows are in the plan.', 's-12');
  h.innerHTML = '<p class="p8-empty">Evaluating options…</p>';
  setTimeout(() => {
    if (!S.ctx.isCurrent()) return;
    const o = E.options(M, cid), inPlan = (r) => (r.front === 'Case' ? !!S.st.cl[r.key] : !!(S.st.levers[r.front] && S.st.levers[r.front][r.key]));
    h.innerHTML = P.htable([{l: 'Option', k: (r) => '<span data-tip="' + esc((TYPE[r.type] || r.type) + ' · risk: ' + r.risk) + '" tabindex="0">' + (inPlan(r) ? '★ ' : '') + esc((r.front === 'Case' ? '' : wpShort(r.front) + ' · ') + r.label) + '</span>', f: (v) => v},
      {l: 'Days front', n: 1, k: 'daysFront', f: (v) => dys(v), key: (r) => 'opt.' + cid + '.' + r.id + '.front'}, {l: 'Days target', n: 1, k: 'daysMs', f: (v) => dys(v), rag: (v) => (v > 0 ? 'ok' : null), key: (r) => 'opt.' + cid + '.' + r.id + '.ms'},
      {l: 'Lift-in · MC · RFSU', k: (r) => [r.lift, r.mc, r.rfsu], f: (v) => v.map((x) => dys(x)).join(' · '), rag: (v) => (v[2] < 0 ? 'crit' : null)},
      {l: 'Residual', n: 1, k: 'residual', f: (v) => dys(v)}, {l: 'Cost USD M', n: 1, k: 'cost', f: (v) => usd(v), key: (r) => 'opt.' + cid + '.' + r.id + '.cost'}, {l: 'EAC', n: 1, k: 'eac', f: (v) => usd(v)},
      {l: 'DD avoided', n: 1, k: 'dd', f: (v) => usd(v)}, {l: 'Feasibility', k: 'flags', f: (v, r) => (r.feasible ? flagChips(v) : flagChips(v.length ? v : [{code: 'NA', txt: 'not feasible'}]))}],
    o.rows, {h: 460, caption: 'Recovery options'});
    P.$$('tbody tr', h).forEach((tr, i) => { if (inPlan(o.rows[i])) tr.classList.add('p8-in'); if (!o.rows[i].feasible) tr.classList.add('p8-no'); });
    HUB.out.recoveryOptions = o.rows.length;
  }, 40);
}

/* ---------------------------------------------------------------- carry-over offshore impact (E03+E06) */
function carryCard(S) {
  const {M, cid} = S, h = P.card(S.g, 'p8CO', 'Carry-over offshore – impact', 'Yard scope moved offshore: offshore productivity factor 0.60, offshore rate (K1 hook-up & commissioning), ASV day rate, POB check and the effect on RFSU / first gas (Section 3).', 's-12');
  const st = {levers: {}, cl: {'CARRY_OVER_OFFSHORE:COM': true}}, r = E.evalCase(M, cid, st), l = r.caseLines[0] || {}, fr = E.frontOf(M, 'WP-C-F20-PIP-03'), st2 = {levers: {'WP-C-F20-PIP-03': {carryOff: 0.05}}, cl: {}}, r2 = E.evalCase(M, cid, st2), sm = r2.sims[fr.id];
  const rf = (rr, id) => (rr.milestones.filter((m) => m.id === id)[0] || {}).days;
  h.innerHTML = P.htable([{l: 'Case', k: 'c'}, {l: 'Yard MH moved', n: 1, k: 'y', f: (v) => num(v)}, {l: 'Offshore MH', n: 1, k: 'o', f: (v) => num(v)}, {l: 'Offshore days', n: 1, k: 'd', f: (v) => num(v)},
    {l: 'POB', n: 1, k: 'p', f: (v) => num(v)}, {l: 'Sail-away', n: 1, k: 'sa', f: (v) => dys(v)}, {l: 'RFSU', n: 1, k: 'rf', f: (v) => dys(v), rag: (v) => (v < 0 ? 'crit' : null), key: (x) => 'co.' + x.id + '.rfsu'},
    {l: 'Cost USD M', n: 1, k: 'cost', f: (v) => usd(v)}, {l: 'DD net USD M', n: 1, k: 'dd', f: (v) => usd(v), rag: (v) => (v < 0 ? 'crit' : 'ok')}, {l: 'Feasible', k: 'fl', f: (v) => flagChips(v)}], [
    {id: 'COM', c: Math.round(E.ASSUME.comCarry * 100) + '% of yard commissioning', y: l.mhYard, o: l.mhOff, d: l.offDays, p: l.pob, sa: rf(r, 'MS-K1-13'), rf: rf(r, 'MS-K1-17'), cost: r.cost, dd: r.ddAvoided, fl: r.flags},
    {id: 'PIP03', c: '5% of M03 piping', y: sm ? sm.sim.qOff * fr.u / fr.pi : null, o: sm ? sm.sim.mhOff : null, d: sm ? sm.sim.offDays : null, p: sm ? sm.sim.pobNeed : null, sa: rf(r2, 'MS-K1-13'), rf: rf(r2, 'MS-K1-17'), cost: r2.cost, dd: r2.ddAvoided, fl: r2.flags}], {caption: 'Carry-over offshore'});
}

/* ---------------------------------------------------------------- tracking of the accepted plan + letter triggers */
function trackingCard(S) {
  const {M, C} = S, plans = P8.plans(M, C.code), h = P.card(S.g, 'p8T', 'Tracking – weekly realisation vs recovery target', 'Recovery Achievement % = achieved ÷ target quantity (weekly and cumulative). Failed = 2 consecutive weeks below 85 % (rule R-REC-06); revised programme due 14 days after the instruction (rule R-REC-07). Both raise a letter draft for the Correspondence module.', 's-12',
    P8.canLetter('K1') ? P.btn('p8L', 'letter', 'Create letter draft', 'ui-btn--primary') : P.btn('p8L', 'letter', 'Letter draft (context)'));
  if (M.stored.plan == null) { h.innerHTML = '<div class="ui-state" data-state="missing"><div class="ui-state__ico">' + I('info') + '</div><h3>Data not available</h3><p>Data not available – recovery_plan.</p></div>'; P.$('#p8L', h.closest('.ui-card')).disabled = true; return; }
  const out = [], trig = [];
  plans.forEach((p) => {
    const trk = E.tracking(M, p.plan_id), pr = R.programmeDue(p.instruction_date, p.programme_received_date, M.dd, M.P.weekly.progDays);
    if (pr && pr.overdue) trig.push({plan: p.plan_id, rule: 'R-REC-07', txt: 'Revised programme due ' + f.d(pr.due) + ' – ' + pr.daysOver + ' d overdue'});
    Object.keys(trk).forEach((fid) => trk[fid].filter((x) => x.actual != null).forEach((x) => { out.push(Object.assign({plan: p.plan_id, fid: fid}, x)); if (x.trigger) trig.push({plan: p.plan_id, rule: x.trigger, txt: wpShort(fid) + ' ' + f.d(x.week) + ': ' + f.pct(x.wkPct, 0) + ' of target (2nd week < 85 %)'}); }));
  });
  h.innerHTML = P.htable([{l: 'Plan', k: (p) => p.plan_id}, {l: 'Source', k: 'source'}, {l: 'Status', k: 'status'}, {l: 'Tracking', k: 'tracking_status', f: (v) => (v ? chip((ST[v] || ['neutral'])[0], (ST[v] || ['', v])[1]) : '–')},
    {l: 'Planned d', n: 1, k: 'planned_recovery_d', f: (v) => num(v, 1)}, {l: 'Achieved d', n: 1, k: 'achieved_recovery_d', f: (v) => num(v, 1)}, {l: 'Achievement', n: 1, k: 'recovery_ach_pct', f: (v) => (v === '' || v == null ? '–' : f.pct(+v, 0))},
    {l: 'Instruction', k: (p) => (p.instruction_letter_type ? p.instruction_letter_type + ' ' + f.d(p.instruction_date) : '–')}, {l: 'Programme due', k: 'programme_due_date', f: (v) => f.d(v)}, {l: 'Received', k: 'programme_received_date', f: (v) => f.d(v)}], plans, {caption: 'Recovery plans'}) +
    (out.length ? P.htable([{l: 'Plan', k: 'plan'}, {l: 'Front', k: (r) => wpShort(r.fid)}, {l: 'Week', k: 'week', f: (v) => f.d(v)}, {l: 'Target', n: 1, k: 'target', f: (v) => num(v)}, {l: 'Achieved', n: 1, k: 'actual', f: (v) => num(v)},
      {l: 'Week %', n: 1, k: 'wkPct', f: (v) => f.pct(v, 0), rag: (v) => (v >= 0.95 ? 'ok' : v >= 0.85 ? 'warn' : 'crit')}, {l: 'Cumulative %', n: 1, k: 'cumPct', f: (v) => f.pct(v, 0)},
      {l: 'Status', k: 'status', f: (v) => chip((ST[v] || ['neutral'])[0], (ST[v] || ['', v])[1]), key: (r) => 'trk.' + r.plan + '.' + r.fid + '.' + r.week}, {l: 'Trigger', k: 'trigger', f: (v) => (v ? chip('crit', v) : '')}], out, {h: 320, caption: 'Weekly tracking'}) : '') +
    '<div class="p8-trig" id="p8trig">' + (trig.length ? trig.map((t) => '<p data-rule="' + t.rule + '">' + I('warning', {cls: 'sm'}) + ' <b>' + esc(t.rule) + '</b> · ' + esc(t.plan) + ' · ' + esc(t.txt) + '</p>').join('') : '<p>No letter trigger at the data date.</p>') + '</div>';
  HUB.out.recoveryTriggers = trig.map((t) => t.rule);
  P.$('#p8L', h.closest('.ui-card')).onclick = () => letterDraft(S, plans, trig);
}
async function letterDraft(S, plans, trig) {
  const {M, C} = S, p = plans.filter((x) => trig.some((t) => t.plan === x.plan_id))[0] || plans[plans.length - 1];
  if (!p) return;
  const trk = E.tracking(M, p.plan_id), ctx = E.letterCtx(M, p, trk), ruleTxt = trig.filter((t) => t.plan === p.plan_id).map((t) => t.rule + ': ' + t.txt);
  const subject = (ctx.letter_type === 'LT-NTC' ? 'Notice to Correct – ' : 'Rate of Progress – ') + p.plan_id + ' ' + C.code + ' recovery plan';
  const body = [subject, 'Contract ' + ctx.contract_id + ' · Sub-Clause ' + ctx.sub_clause + ' · data date ' + M.dd, 'Events: ' + (p.event_ids || '–'), 'Triggers: ' + (ruleTxt.join(' | ') || 'Engineer\'s instruction'),
    'Requested: ' + ctx.requested, 'Context (JSON): ' + JSON.stringify(ctx)].join('\n');
  const md = ADH.modal({title: 'Letter draft – ' + (LTN[ctx.letter_type] || ctx.letter_type) + ' (Sub-Clause ' + ctx.sub_clause + ')',
    body: '<p class="p8-calc">' + esc(subject) + '</p><textarea class="ui-textarea p8-ltr" readonly rows="9" id="p8Lbody" aria-label="Letter text">' + esc(body) + '</textarea><p id="p8Lmsg" class="p8-msg" aria-live="polite"></p>',
    footer: '<button type="button" class="ui-btn" id="p8Lclose">Close</button><button type="button" class="ui-btn" id="p8Lcopy">' + I('copy') + 'Copy</button>' +
      '<button type="button" class="ui-btn ui-btn--primary" id="p8Lsend"' + (P8.canLetter(C.k) ? '' : ' disabled title="Your role cannot create letters – copy the text instead"') + '>' + I('letter') + 'Create draft in Correspondence</button>'}), dlg = md.el;
  const msg = (t, tone) => { const m = P.$('#p8Lmsg', dlg); m.textContent = t; m.setAttribute('data-tone', tone || ''); };
  P.$('#p8Lclose', dlg).onclick = () => md.close();
  P.$('#p8Lcopy', dlg).onclick = () => { try { navigator.clipboard.writeText(body); msg('Copied.', 'ok'); } catch (e) { P.$('#p8Lbody', dlg).select(); } };
  try { const q = JSON.parse(sessionStorage.getItem('adh.letterQueue') || '[]'); q.push(ctx); sessionStorage.setItem('adh.letterQueue', JSON.stringify(q.slice(-20))); } catch (e) { /* ignore */ }
  P.$('#p8Lsend', dlg).onclick = async () => {
    try {
      const r = await HUB.api('letter.create', {contract_id: C.k, letter_type: ctx.letter_type, subject: subject, trigger_rule_id: (ctx.rule_ids[0] || ''), trigger_value: ruleTxt.join(' | ').slice(0, 250), event_id: (ctx.facts.events[0] || ''), body: body});
      ctx.letter_no = r.letter_no || r.letter_id;
      if (P8.canWrite(C.k)) { await HUB.api('write', {type: 'RECOVERY_PLAN', rows: [{plan_id: p.plan_id, letter_ctx_json: JSON.stringify(ctx)}], status: 'SUBMITTED'}); HUB.invalidate(['recovery_plan', 'fact_letter']); }
      msg('Draft ' + ctx.letter_no + ' created – open it in Correspondence.', 'ok'); HUB.out.letterDraft = ctx.letter_no;
    } catch (e) { msg((e && e.message) || 'Letter draft failed', 'crit'); }
  };
}

/* ---------------------------------------------------------------- save plan to the recovery tabs (Write API, MOD-16) */
async function savePlan(S, btn) {
  const {M, cid, C} = S, prev = P8.plans(M, C.code).map((p) => +p.revision), rev = prev.length ? Math.max.apply(null, prev) + 1 : 1;
  const rows = E.planRows(M, cid, {levers: S.st.levers, cl: S.st.cl}, {rev: rev, status: 'PROPOSED', source: 'ENGINE', notes: 'Saved from the hub – ' + new Date().toISOString().slice(0, 10)});
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    await HUB.api('write', {type: 'RECOVERY_PLAN', rows: [rows.plan], status: 'SUBMITTED'});
    if (rows.actions.length) await HUB.api('write', {type: 'RECOVERY_ACTION', rows: rows.actions, status: 'SUBMITTED'});
    for (let i = 0; i < rows.tracking.length; i += 400) await HUB.api('write', {type: 'RECOVERY_TRACKING', rows: rows.tracking.slice(i, i + 400), status: 'SUBMITTED'});
    HUB.invalidate(['recovery_plan', 'recovery_action', 'recovery_tracking']);
    btn.textContent = 'Saved ' + rows.plan.plan_id; HUB.out.savedPlan = rows.plan.plan_id;
  } catch (e) { btn.disabled = false; btn.textContent = 'Save failed – retry'; btn.title = (e && e.message) || 'Save failed'; HUB.out.saveError = btn.title; }
}

/* ---------------------------------------------------------------- Excel export and report view */
function caseData(M, cid) {
  const C = E.caseDef(cid), st = caseState(M, cid) || (() => { const o = E.optimise(M, cid); return {levers: o.state.levers, cl: o.state.cl}; })(), res = E.evalCase(M, cid, st);
  const pr = E.planRows(M, cid, st, {rev: 1});
  return {C: C, st: st, res: res, rows: pr, fronts: C.fronts.map((x) => E.frontOf(M, x[0])).filter(Boolean), opts: E.options(M, cid).rows};
}
const GAPC = [{l: 'Front', k: (fr) => fr.id}, {l: 'Norm', k: (fr) => fr.normId}, {l: 'Norm basis', k: (fr) => (fr.normStatus === 'INDICATIVE' ? 'Indicative' : P.hum(fr.normStatus, 'Status'))}, {l: 'UoM', k: (fr) => fr.uom}, {l: 'Remaining qty', n: 1, k: (fr) => fr.gapBase.R},
  {l: 'MH/uom', n: 1, dp: 2, k: (fr) => fr.u}, {l: 'Crew output/day', n: 1, dp: 1, k: (fr) => fr.co}, {l: 'PI used', n: 1, dp: 2, k: (fr) => fr.gapBase.piCorr}, {l: 'WD to target', n: 1, k: (fr) => fr.gapBase.wd}, {l: 'Crews req', n: 1, k: (fr) => fr.gapBase.crewsReq},
  {l: 'Crews on site', n: 1, dp: 1, k: (fr) => fr.gapBase.crewsOnSite}, {l: 'MH req', n: 1, k: (fr) => fr.gapBase.mhReq}, {l: 'Req rate/wk', n: 1, k: (fr) => fr.gapBase.reqRateWk}, {l: 'Actual rate/wk', n: 1, k: (fr) => fr.gapBase.actRateWk},
  {l: 'Ratio', n: 1, dp: 2, k: (fr) => fr.gapBase.ratio}, {l: 'Cap workers/shift', n: 1, k: (fr) => fr.gapBase.capWorkersShift}, {l: 'Finish at current rate', dt: 1, k: (fr) => fr.gapBase.finish0}, {l: 'Gate', k: (fr) => (fr.gate ? nocode(fr.gate.txt) : '')}];
const OPTC = [{l: 'Option', k: 'id'}, {l: 'Type', k: 'type'}, {l: 'Label', k: 'label'}, {l: 'Days front', n: 1, k: 'daysFront'}, {l: 'Days target', n: 1, k: 'daysMs'}, {l: 'Lift-in avg', n: 1, k: 'lift'}, {l: 'MC yard', n: 1, k: 'mc'},
  {l: 'RFSU', n: 1, k: 'rfsu'}, {l: 'Residual delay', n: 1, k: 'residual'}, {l: 'Cost USD', n: 1, k: 'cost'}, {l: 'EAC USD', n: 1, k: 'eac'}, {l: 'DD avoided USD', n: 1, k: 'dd'}, {l: 'Feasible', k: (r) => (r.feasible ? 'Yes' : 'No')},
  {l: 'Flags', k: (r) => r.flags.map((x) => (FL[x.code] || x.code) + ': ' + nocode(x.txt)).join('; ')}, {l: 'Risk', k: 'risk'}];
function excel(M, cids) {
  const sheets = [];
  cids.forEach((cid) => {
    const D = caseData(M, cid), p = D.rows.plan, sfx = cids.length > 1 ? ' ' + D.C.code : '';
    sheets.push(P.sheet('Summary' + sfx, D.C.title, [{l: 'Item', k: 0}, {l: 'Value', k: 1}], [].concat(Object.keys(p).filter((k) => k !== 'levers_json' && k !== 'letter_ctx_json').map((k) => [k, p[k]]))));
    sheets.push(P.sheet('Gap' + sfx, 'Gap analysis', GAPC, D.fronts));
    sheets.push(P.sheet('Options' + sfx, 'Options & what-if', OPTC, D.opts));
    sheets.push(P.sheet('Plan levers' + sfx, 'Recovery actions', ['action_key', 'front_id', 'action_type', 'lever_key', 'lever_value', 'description', 'feasible', 'infeasible_reason', 'cost_usd', 'cost_bearer', 'end_date'].map((k) => ({l: k, k: k, n: /cost|value/.test(k) ? 1 : 0})), D.rows.actions));
    sheets.push(P.sheet('Milestones' + sfx, 'Milestones before / after', [{l: 'Milestone', k: 'id'}, {l: 'Name', k: 'name'}, {l: 'Baseline', k: 'bl'}, {l: 'Forecast', k: 'before'}, {l: 'After plan', k: 'after'}, {l: 'Recovered d', n: 1, k: 'days'}, {l: 'Slip after d', n: 1, k: 'slipAfter'}],
      D.res.targetRows.map((t) => Object.assign({name: actName(M, t.id)}, t)).concat(D.res.milestones)));
    sheets.push(P.sheet('Weekly targets' + sfx, 'Weekly targets (qty, MH, headcount)', ['front_id', 'track_week', 'uom', 'target_qty_wk', 'target_qty_cum', 'target_mh_wk', 'target_hc'].map((k) => ({l: k, k: k, n: /target/.test(k) ? 1 : 0})), D.rows.tracking));
  });
  const trk = []; P8.plans(M).forEach((p) => { const t = E.tracking(M, p.plan_id); Object.keys(t).forEach((fid) => t[fid].forEach((x) => trk.push(Object.assign({plan: p.plan_id, front: fid}, x)))); });
  sheets.push(P.sheet('Tracking', 'Tracking of recovery plans', [{l: 'Plan', k: 'plan'}, {l: 'Front', k: 'front'}, {l: 'Week', k: 'week'}, {l: 'Target', n: 1, k: 'target'}, {l: 'Achieved', n: 1, k: 'actual'}, {l: 'Week %', k: 'wkPct', t: 'pct'}, {l: 'Cum %', k: 'cumPct', t: 'pct'}, {l: 'Status', k: 'status', x: (v) => (ST[v] ? ST[v][1] : v)}, {l: 'Trigger', k: 'trigger'}], trk));
  sheets.push(P.sheet('Assumptions', 'Parameters and correction factors', [{l: 'Parameter', k: 0}, {l: 'Value', k: 1}],
    [['Norm basis', Object.keys(P8.ui.normOver).length ? 'Norms edited in the calculator' : 'Indicative norms']].concat(Object.keys(M.P).filter((k) => typeof M.P[k] !== 'object').map((k) => [k, M.P[k]])).concat(Object.keys(M.P.cf).map((k) => [k, M.P.cf[k]])).concat(Object.keys(E.ASSUME).filter((k) => typeof E.ASSUME[k] !== 'object').map((k) => ['A-RCV ' + k, E.ASSUME[k]]))
      .concat(Object.keys(P8.ui.normOver).map((k) => ['Norm edited ' + k, JSON.stringify(P8.ui.normOver[k])]))));
  return P.book('ADH_Recovery_Plan_' + cids.join('_'), sheets, 'Recovery Plan Report · data date ' + M.dd);
}

async function reportView(main, ctx, M, which) {
  const cids = which === 'ALL' || !E.caseDef(which) ? E.CASES.map((c) => c.id) : [which], today = new Date().toISOString().slice(0, 10);
  const D = cids.map((cid) => caseData(M, cid));
  const kp = (l, v, rag, k, raw) => '<div><span>' + esc(l) + '</span><b data-rag="' + (rag || 'neutral') + '"' + (k ? ' data-k="' + esc(k) + '" data-v="' + raw + '"' : '') + '>' + esc(v) + '</b></div>';
  main.innerHTML = '<article class="p7-rpt" data-report="p8-recovery"><header class="p7-rhd"><div><h1>Recovery Plan Report</h1><p>Arunika Deepwater Hub · K1 · data date ' + f.D(M.dd) + ' · revision 0 · issued ' + f.D(today) + ' · norms ' +
    (Object.keys(P8.ui.normOver).length ? 'edited (session)' : 'indicative') + '</p></div><div class="ui-row x-noprint"><a class="ui-btn" href="#/recovery">' + I('recovery') + 'Recovery page</a>' +
    '<button type="button" class="ui-btn" id="p8rX">' + I('download') + 'Excel</button><button type="button" class="ui-btn ui-btn--primary" id="p8rP">' + I('print') + 'Print / PDF</button></div></header>' +
    '<section class="p7-sign" aria-label="Sign-off"><div><b>Prepared</b>Planning Engineer<span>Name · signature · date</span></div><div><b>Checked</b>Project Controls Manager<span>Name · signature · date</span></div><div><b>Approved</b>The Engineer (Project Manager)<span>Name · signature · date</span></div></section>' +
    D.map((d, i) => { const r = d.res, need = R.sum(r.targetRows, (x) => (x.bl ? R.daysBetween(x.bl, x.before) : 0)) / Math.max(1, r.targetRows.length);
      return '<section class="p7-rsec"><h2>' + (i * 7 + 1) + '. ' + esc(d.C.title) + '<small>' + esc(d.C.sub) + '</small></h2><div class="p7-rkpi">' +
        kp('Target', d.C.targetName || d.C.target) + kp('Slip before', dys(need), 'crit') + kp('Recovered', dys(r.ms), r.ms > 0 ? 'ok' : 'warn', 'rpt.' + d.C.id + '.ms', R.rd(r.ms, 4)) + kp('Residual', dys(need - r.ms), 'warn') +
        kp('Cost USD M', usd(r.cost), 'neutral', 'rpt.' + d.C.id + '.cost', Math.round(r.cost)) + kp('Bearer', r.bearer === 'CONTRACTOR' ? 'Contractor (8.7)' : 'Employer') + kp('EAC impact USD M', usd(r.eacImpact)) + kp('DD avoided USD M', usd(r.ddAvoided), r.ddAvoided > 0 ? 'ok' : 'neutral') + '</div></section>' +
        '<section class="p7-rsec"><h2>' + (i * 7 + 2) + '. Gap analysis<small>norm basis per front</small></h2>' + P.htable(GAPC.filter((c, j) => [0, 2, 4, 5, 7, 8, 9, 10, 11, 14, 15, 16].indexOf(j) >= 0).map((c) => Object.assign({}, c, {f: c.n ? (v) => (typeof v === 'number' ? num(v, c.dp || 0) : esc(v == null ? '–' : v)) : c.dt ? (v) => (v ? f.d(v) : '–') : (v) => esc(v == null || v === '' ? '–' : String(v).replace('WP-C-F20-', ''))})), d.fronts) + '</section>' +
        '<section class="p7-rsec"><h2>' + (i * 7 + 3) + '. Recovery levers<small>' + esc(d.rows.actions.length + ' actions · cost bearer ' + (r.bearer === 'CONTRACTOR' ? 'Contractor' : 'Employer')) + '</small></h2>' + P.htable([{l: 'Lever', k: 'description'}, {l: 'Type', k: 'action_type'}, {l: 'Feasible', k: 'feasible', f: (v) => (String(v).toUpperCase() === 'TRUE' ? 'Yes' : 'No')}, {l: 'Cost USD M', n: 1, k: 'cost_usd', f: (v) => usd(+v)}, {l: 'Finish', k: 'end_date', f: (v) => f.d(v)}], d.rows.actions) + '</section>' +
        '<section class="p7-rsec"><h2>' + (i * 7 + 4) + '. Options & feasibility</h2>' + P.htable([{l: 'Option', k: (o) => (o.front === 'Case' ? '' : wpShort(o.front) + ' · ') + o.label}, {l: 'Days target', n: 1, k: 'daysMs', f: (v) => dys(v)}, {l: 'Days front', n: 1, k: 'daysFront', f: (v) => dys(v)},
          {l: 'RFSU', n: 1, k: 'rfsu', f: (v) => dys(v)}, {l: 'Cost USD M', n: 1, k: 'cost', f: (v) => usd(v)}, {l: 'Feasibility', k: 'flags', f: (v, o) => (o.feasible && !v.length ? 'Feasible' : esc(v.map((x) => (FL[x.code] || x.code)).join(', ') || 'Not feasible'))}],
          d.opts.filter((o) => o.front === 'Case' || o.daysFront > 0 || !o.feasible).slice(0, 40)) + '</section>' +
        '<section class="p7-rsec"><h2>' + (i * 7 + 5) + '. Milestones and delay damages</h2>' + P.htable([{l: 'Milestone', k: (m) => m.name || actName(M, m.id)}, {l: 'Baseline', k: 'bl', f: (v) => f.d(v)}, {l: 'Forecast', k: 'before', f: (v) => f.d(v)}, {l: 'After plan', k: 'after', f: (v) => f.d(v)},
          {l: 'Recovered', n: 1, k: 'days', f: (v) => dys(v)}], r.targetRows.concat(r.milestones)) + '<p class="p8-path">Next limiting path: ' + esc(r.limit.slice(0, 5).join(' ‹ ')) + '</p></section>' +
        '<section class="p7-rsec"><h2>' + (i * 7 + 6) + '. Recovery curve<small>' + esc(wpShort(Object.keys(d.st.levers)[0] || d.C.fronts[0][0])) + '</small></h2><div id="p8rc' + i + '"></div></section>' +
        '<section class="p7-rsec"><h2>' + (i * 7 + 7) + '. Weekly targets (first 12 weeks)</h2>' + P.htable([{l: 'Front', k: (t) => wpShort(t.front_id)}, {l: 'Week', k: 'track_week', f: (v) => f.d(v)}, {l: 'Qty', n: 1, k: 'target_qty_wk', f: (v) => num(v)}, {l: 'MH', n: 1, k: 'target_mh_wk', f: (v) => num(v)}, {l: 'Headcount', n: 1, k: 'target_hc', f: (v) => num(v)}],
          d.rows.tracking.filter((t) => t.track_week <= R.addDays(M.dd, 84))) + '</section>';
    }).join('') +
    '<section class="p7-rsec"><h2>' + (D.length * 7 + 1) + '. Tracking of accepted plans and letter triggers</h2><div id="p8rT"></div></section>' +
    '<section class="p7-rsec"><h2>' + (D.length * 7 + 2) + '. Basis & assumptions</h2><p>Norms: indicative productivity norms unless edited in the norm calculator; correction factors from the recovery methodology; rates: labour all-in = BAC ÷ BAC MH of the control account (yard) and K1 hook-up & commissioning (offshore); vessels: vessel register; delay damages: contract sections. ' +
    'Formulas, parameters and assumptions: see the Recovery methodology document.</p></section></article>';
  document.body.classList.add('p7-printing', 'p8-printing');
  const off = () => { if (!/^#\/recovery\/report/.test(location.hash) && !/[?&]r=p8-/.test(location.hash)) { document.body.classList.remove('p7-printing', 'p8-printing'); window.removeEventListener('hashchange', off); } };
  window.addEventListener('hashchange', off);
  D.forEach((d, i) => { const fid = Object.keys(d.st.levers)[0] || d.C.fronts[0][0], fr = E.frontOf(M, fid), cv = E.curve(M, fr, d.st.levers[fid] || {}), qf = (v) => NF(v, 0);
    CH.p7line(P.$('#p8rc' + i, main), {title: 'Cumulative quantity – ' + wpShort(fid), labels: cv.weeks.map((x) => x.week), min: 0, height: 200, yFmt: qf, vFmt: qf, xFmt: (x) => f.d(x),
      series: [{label: 'Current forecast', cls: 'pv', dash: true, values: cv.weeks.map((x) => x.base)}, {label: 'Recovery target', cls: 'ev', values: cv.weeks.map((x) => x.target)}]}); });
  const T = P.$('#p8rT', main), rows = []; P8.plans(M).forEach((p) => { const t = E.tracking(M, p.plan_id); Object.keys(t).forEach((fid) => t[fid].filter((x) => x.actual != null).forEach((x) => rows.push(Object.assign({plan: p.plan_id, fid: fid}, x)))); });
  T.innerHTML = rows.length ? P.htable([{l: 'Plan', k: 'plan'}, {l: 'Front', k: (r) => wpShort(r.fid)}, {l: 'Week', k: 'week', f: (v) => f.d(v)}, {l: 'Target', n: 1, k: 'target', f: (v) => num(v)}, {l: 'Achieved', n: 1, k: 'actual', f: (v) => num(v)},
    {l: 'Week %', n: 1, k: 'wkPct', f: (v) => f.pct(v, 0)}, {l: 'Status', k: 'status'}, {l: 'Trigger', k: 'trigger'}], rows) : '<p>No tracking rows (recovery_tracking not installed).</p>';
  P.$('#p8rP', main).onclick = () => window.print();
  P.$('#p8rX', main).onclick = () => excel(M, cids);
  if (ctx.q.print === '1' && !navigator.webdriver) setTimeout(() => window.print(), 500);
  HUB.out = HUB.out || {}; HUB.out.p8report = {cases: cids, secs: P.$$('.p7-rsec', main).length};
}
