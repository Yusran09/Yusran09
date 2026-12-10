// P7 screening: run the embedded P7 engine (evm_calc + P7E) in Node on the test dataset, print a compact model digest.
// usage: node run_engine.js <p7_layer.js> <dataset folder> [out.json]
const fs = require('fs'), path = require('path'), vm = require('vm');
const [layerPath, ds, outJson] = process.argv.slice(2);
const src = fs.readFileSync(layerPath, 'utf8').split('\n');
const endI = src.findIndex((l) => l.indexOf("namespace, loader, shared UI") >= 0); const code = src.slice(1, endI).join("\n");
const ctx = { self: {}, console, Math, Date, JSON };
ctx.self = ctx; vm.createContext(ctx); vm.runInContext(code, ctx);
const EVM = ctx.EVM, P7E = ctx.P7E;
function parseCSV(t) {
  const rows = []; let i = 0, f = '', r = [], q = false;
  while (i < t.length) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { r.push(f); f = ''; } else if (c === '\n') { r.push(f); rows.push(r); r = []; f = ''; } else if (c !== '\r') f += c;
    i++; }
  if (f || r.length) { r.push(f); rows.push(r); }
  const h = rows.shift(); return rows.filter((x) => x.length > 1).map((x) => { const o = {}; h.forEach((k, j) => { const v = x[j]; o[k] = /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(v || '') && !/(_id|_no|_code)$/.test(k) && !['week_ending', 'month_end'].includes(k) ? +v : v; }); return o; });
}
const T = {};
for (const fo of ['MASTER', 'SCHEDULE', 'EXECUTION', 'COST', 'CONTRACT']) {
  for (const fn of fs.readdirSync(path.join(ds, fo))) { if (!fn.endsWith('.csv')) continue; const name = fn.slice(0, -4).split('__')[0]; T[name] = (T[name] || []).concat(parseCSV(fs.readFileSync(path.join(ds, fo, fn), 'utf8'))); }
}
const CUT = '2026-10-31', DD = '2026-11-20';
const meAdd = (me, k) => { let y = +me.slice(0, 4), m = +me.slice(5, 7) + k; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const addDays = (d, k) => { const t = new Date(Date.parse(d + 'T00:00:00Z')); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
const c12 = meAdd(CUT, -12);
T.fact_evm_monthly = T.fact_evm_monthly.filter((r) => r.month_end <= CUT);
T.fact_eac_monthly = T.fact_eac_monthly.filter((r) => r.month_end > c12 && r.month_end <= CUT);
T.fact_budget_timephased = (T.fact_budget_timephased || []).filter((r) => r.month_end > CUT);
T.fact_impact = T.fact_impact.filter((r) => r.as_of_date <= DD);
T.fact_risk = T.fact_risk.filter((r) => r.month_end > c12 && r.month_end <= CUT);
T.fact_pv_weekly = T.fact_pv_weekly.filter((r) => r.contract_id === 'K1' && r.budget_version === 'PMB-0');
T.fact_productivity = T.fact_productivity.filter((r) => r.contract_id === 'K1' && r.week_ending <= DD);
T.fact_manpower = T.fact_manpower.filter((r) => r.week_ending > addDays(DD, -364) && r.week_ending <= DD);
T.fact_marine_ops = (T.fact_marine_ops || []).filter((r) => r.op_date > addDays(DD, -371) && r.op_date <= DD);
const acts = new Set(T.dim_milestone.map((m) => m.activity_id));
T.fact_schedule_snapshot = T.fact_schedule_snapshot.filter((r) => acts.has(r.activity_id));
const t0 = Date.now();
const M = P7E.run(T, { cost_cutoff: CUT, data_date: DD }, {});
const ms = Date.now() - t0;
const f = (v) => v == null ? null : Math.round(v / 1e5) / 10;
const p = M.p, A = M.lensA.p, C = M.cont;
console.log('engine ok', M.ok, 'missing', M.missing, ms + ' ms', 'contracts', M.contracts.join(','));
console.log('PROJECT BAC', f(p.bac), 'PV', f(p.pv), 'EV', f(p.ev), 'AC', f(p.ac), 'EAC', f(p.eac), 'SPI', p.spi && p.spi.toFixed(3), 'CPI', p.cpi && p.cpi.toFixed(3), 'SPI(t)', p.spit && p.spit.toFixed(3), 'ES', p.es && p.es.toFixed(2), 'AT', p.at, 'IEAC(t)', p.ieac_date, 'CPM', p.cpm_fc);
console.log('lens A: AFE', f(A.afe), 'CB', f(A.cb), 'RC', f(C.rc), 'EAC', f(A.eac), 'headroom', f(A.headroom), 'unfunded', f(A.unfunded), 'identity', C.identity, 'P50', f(C.p50), 'P80', f(C.p80), 'adequacy', C.adequacy && C.adequacy.toFixed(2));
console.log('waterfall residual', f(M.wf.p.residual), (M.wf.p.residualPct * 100).toFixed(2) + '%', 'close', M.wf.p.close, M.wf.p.bars.map((b) => b.key + ':' + f(b.value)).join(' '));
M.contracts.forEach((k) => { const c = M.c[k], lb = M.lensB[k]; console.log(' ', k, 'BAC', f(c.bac), 'EAC', f(c.eac), 'SPI', c.spi && c.spi.toFixed(3), 'CPI', c.cpi && c.cpi.toFixed(3), 'SPI(t)', c.spit && c.spit.toFixed(3), 'IEAC', c.ieac_date, 'CPM', c.cpm_fc, lb.kind, lb.kind === 'contract' ? 'CV ' + f(lb.cv) + ' gap ' + f(lb.gap) + ' cpi_b ' + (lb.cpi_b && lb.cpi_b.toFixed(3)) : '', 'residual', (M.wf.c[k].residualPct * 100).toFixed(1) + '%'); });
console.log('lens C', M.lensC ? ['BAC_MH', Math.round(M.lensC.total.bac), 'BCWS', Math.round(M.lensC.total.bcws), 'BCWP', Math.round(M.lensC.total.bcwp), 'ACWP', Math.round(M.lensC.total.acwp), 'SPI', M.lensC.total.spi.toFixed(3), 'CPI', M.lensC.total.cpi.toFixed(3), 'rows', M.lensC.rows.length].join(' ') : null);
console.log('MM', M.mm ? [M.mm.event, M.mm.impacted_from, M.mm.impacted_to, 'PIu', M.mm.pi_u.toFixed(3), 'PIi', M.mm.impacted.pi.toFixed(3), 'LoP', Math.round(M.mm.lop_mh)].join(' ') : null, 'pi4', (M.pi4_blocks || []).length);
console.log('MP', M.mp ? [M.mp.weeks.length, 'wks', M.mp.locations.join('/'), 'peak', M.mp.peak, M.mp.peak_week, 'ratio', M.mp.ratio && M.mp.ratio.toFixed(2)].join(' ') : null, 'POB', M.pob ? M.pob.weeks.length + ' wks peak ' + M.pob.peak : null);
console.log('CF', M.cf ? ['cert', f(M.cf.certified), 'paid', f(M.cf.paid), 'adv', f(M.cf.advance_outstanding), 'ret', f(M.cf.retention_held), 'pending', f(M.cf.net_pending), 'fc3', f(M.cf.fc3), 'fc24', f(M.cf.fc24), 'late', M.cf.late_ipcs, 'curve', M.cf.curve.length].join(' ') : null);
console.log('CHG', M.chg.funnel.map((s) => s.stage + ' ' + s.count + '/' + f(s.usd)).join(' | '), 'aged>90', M.chg.aged_gt90, 'median', M.chg.median_cycle_days, 'conv', M.chg.trend_conversion);
console.log('RISK open', M.risk.open_count, 'EMV', f(M.risk.emv_open), 'MC P50/P80', f(M.risk.mc.p50), f(M.risk.mc.p80), 'QRA', JSON.stringify(M.risk.qra), 'tornado', M.risk.tornado.length);
console.log('IMP', M.imp ? ['asof', M.imp.asof, 'prev', M.imp.prev, 'lines', M.imp.lines.length, 'company', f(M.imp.company_total), 'in', f(M.imp.company_in_eac), 'out', f(M.imp.company_out_eac), 'LD w/p/b', f(M.imp.ld.worst.ld), f(M.imp.ld.prov.ld), f(M.imp.ld.best.ld), 'fg slip', M.imp.ms['MS-K1-18'].net_slip].join(' ') : null);
if (M.imp) M.imp.summary.forEach((s) => console.log('   •', s));
console.log('VAR', M.var.length, 'of', M.var_required, 'rca', M.rca_ids.length, 'D03', JSON.stringify(M.d03));
console.log('DQ', JSON.stringify(M.dq).slice(0, 600));
if (outJson) fs.writeFileSync(outJson, JSON.stringify(M, (k, v) => (k === 'sorted' || k === 'samples' ? undefined : v)));
