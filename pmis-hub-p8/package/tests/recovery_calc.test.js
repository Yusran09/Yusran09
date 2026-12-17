/* Unit tests – recovery_calc.js (node P8_Recovery/tests/recovery_calc.test.js)
   P1 worked examples (Calc_Rules CR-01…CR-13) + lever simulation, CPM pass, optimiser and tracking.  DUMMY DATA – FOR DEMONSTRATION ONLY */
'use strict';
const R = require('../lib/recovery_calc.js');
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };
const near = (a, b, tol) => a != null && Math.abs(a - b) <= (tol == null ? 1e-6 : tol);

/* ---- W1 · P1 calculation rules (worked examples in ADH_Productivity_Norms_Template › Calc_Rules) */
ok('CR-01 earned MH', near(R.CR.earnedMh(1200, 0.25, 3.2), 960));
ok('CR-02 PI', near(R.CR.pi(3950, 4810), 0.8212, 1e-4));
ok('CR-03 PI corrected', near(R.CR.piCorr(0.86, [0.85, 0.88]), 0.64328, 1e-5));
ok('CR-04 crew-days', near(R.CR.crewDays(7300, 31.25, 0.77), 303.38, 0.01));
ok('CR-05 crews (ceil)', R.CR.crews(303, 48) === 7);
ok('CR-05 exact multiple', R.CR.crews(96, 48) === 2);
ok('CR-06 vessel-days', near(R.CR.vesselDays(12, 2.7, 0.18), 39.512, 0.001));
const r7 = R.CR.rates(7300, 3.5, 6600);
ok('CR-07 required', near(r7.required, 2085.71, 0.01)); ok('CR-07 actual', near(r7.actual, 1650)); ok('CR-07 ratio RED', near(r7.ratio, 1.264, 0.001) && r7.rag === 'crit');
ok('CR-08 cap', R.CR.capWorkers(2448, 12, 1) === 204 && R.CR.capWorkers(2448, 12, 2) === 408);
ok('CR-09 lost MH', near(R.CR.lostMh(18750, 16100, 1.02), 2965.69, 0.01));
ok('CR-10 ETC MH', near(R.CR.etcMh(50000, 0.86), 58139.53, 0.01));
ok('CR-11 headcount', near(R.CR.headcount(48000, 10, 6, 0.92), 869.57, 0.01));
ok('CR-12 POB', R.CR.pob(22, 6, 2, 70) === 334);
ok('CR-13 recovery achievement', near(R.CR.recAch(9, 21), 0.428571, 1e-6));
ok('div by zero → null', R.div(5, 0) === null && R.CR.pi(1, 0) === null);

/* ---- W2 · norms (P1 identity and the user's formats) */
const n1 = R.norm({ norm_id: 'NRM-PIP-001', unit_rate_mh_per_uom: 3.2, crew_size: 10, hours_per_day: 10 });
ok('norm crew output 31.25', near(n1.co, 31.25));
const n2 = R.norm({ norm_id: 'X', basis: 'UOM_PER_LEAD_DAY', value: 15, crew_size: 10, hours_per_day: 10, lead_per_crew: 2 });
ok('dia-inch per welder-day → MH/uom', near(n2.u, 100 / 30) && near(n2.co, 30));
const n3 = R.norm({ basis: 'UOM_PER_CREW_DAY', value: 40, crew_size: 8, hours_per_day: 10 });
ok('m2 per crew-day → MH/uom', near(n3.u, 2) && near(n3.co, 40));

/* ---- W3 · calendars */
const days = []; for (let d = '2026-11-02'; d <= '2027-03-31'; d = R.addDays(d, 1)) { if (R.dow(d) !== 0) days.push(d); }   // Mon–Sat
const cal = R.Cal('T6', days);
ok('cal next', cal.next('2026-11-21') === '2026-11-23');           // Sat → Mon (Sunday off)
ok('cal onAfter', cal.onAfter('2026-11-22') === '2026-11-23' && cal.onAfter('2026-11-23') === '2026-11-23');
ok('cal add', cal.add('2026-11-23', 6) === '2026-11-30');
ok('cal count', cal.count('2026-11-20', '2026-11-28') === 7);
ok('friday', R.friday('2026-11-23') === '2026-11-27' && R.friday('2026-11-20') === '2026-11-20');
ok('daysBetween', R.daysBetween('2026-11-20', '2027-01-01') === 42);

/* ---- W4 · gap analysis and lever simulation */
const front = { R: 6000, u: 3.2, cs: 10, hpd: 10, co: 31.25, pi: 0.8, cal: cal, calId: 'T6', shifts: 1, dpw: 6, N0: 4, area: 1200, wlp: 2, qty4: 2400, mhWk4: 2400,
  dd: '2026-11-20', target: '2026-12-31', rate: 40, rateOff: 80, welderPool: 20, subPool: 10 };
const g = R.gap(front);
ok('gap wd to target', g.wd === 35, g.wd);
ok('gap crew-days', near(g.crewDays, 240));
ok('gap crews', g.crewsReq === 7 && near(g.crewsGap, 3));
ok('gap MH', near(g.mhReq, 24000));
ok('gap cap', g.capWorkersShift === 100 && g.capCrewsShift === 10);
ok('gap finish0', g.finish0 === cal.add(cal.next('2026-11-20'), 59), g.finish0);
const s0 = R.simulate(front, {});
ok('sim base finish = gap finish0', s0.finish === g.finish0, [s0.finish, g.finish0]);
ok('sim base MH', near(s0.mhYard, 24000, 1));
ok('sim base cost 0', near(s0.cost.total, 0, 1));
const s1 = R.simulate(front, { addCrews: 2 });
ok('crews → earlier', s1.finish < s0.finish && s1.feasible);
ok('learning (CF-09) used', s1.cf['CF-09'] === 0.9);
const sc = R.simulate(front, { addCrews: 7 });
ok('congestion flag', sc.flags.some((x) => x.code === 'CONGESTION') && !sc.feasible);
const sw = R.simulate(front, { addCrews: 6 });
ok('welder pool flag (12 > 20? no) / near cap CF-04', sw.cf['CF-04'] === 0.85 && !sw.flags.some((x) => x.code === 'WELDERS'));
const sw2 = R.simulate(Object.assign({}, front, { welderPool: 4 }), { addCrews: 3 });
ok('welder pool exceeded', sw2.flags.some((x) => x.code === 'WELDERS'));
const so = R.simulate(front, { hours: 12 });
ok('OT 72 h → CF-06', so.cf['CF-06'] === 0.9 && so.cost.ot > 0 && so.finish < s0.finish);
const sh = R.simulate(front, { shifts: 2 });
ok('second shift → CF-05 + night allowance', sh.cf['CF-05'] === 0.88 && sh.cost.night > 0 && sh.finish < s0.finish);
const sh2 = R.simulate(Object.assign({}, front, { shifts: 2 }), { shifts: 2 });
ok('second shift n/a on 2-shift calendar', sh2.flags.some((x) => x.code === 'NA'));
const sx = R.simulate(front, { carryOff: 0.1 });
ok('carry-over offshore: yard scope 90%', near(sx.Ryard, 5400) && sx.offDays > 0 && sx.cost.off > 0 && sx.cost.asv > 0);
ok('carry-over offshore MH = q·u/(PI·CF-07)', near(sx.mhOff, 600 * 3.2 / (0.8 * 0.6)));
const sp = R.simulate(front, { carryOff: 0.1 }, R.params({ pobBase: 455 }));
ok('POB headroom exhausted', sp.flags.some((x) => x.code === 'POB'));
const sg = R.simulate(Object.assign({}, front, { gate: { bound: '2027-03-01', txt: 'PO' } }), { addCrews: 3 });
ok('gate caps finish', sg.finish === '2027-03-01' && sg.gated);
const ev = R.evaluate(front, { addCrews: 2 });
ok('evaluate scale < 1 and days > 0', ev.scale < 1 && ev.days > 0);
ok('evaluate cost components ≥ 0', ['mob', 'camp', 'sup', 'wqt'].every((k) => ev.sim.cost[k] >= 0) && ev.cost > 0);

/* ---- W5 · CPM forward pass (bound-preserving) on a small network */
const cal7 = R.Cal('T7', (() => { const a = []; for (let d = '2026-11-01'; d <= '2027-06-30'; d = R.addDays(d, 1)) a.push(d); return a; })());
const acts = [{ id: 'A', type: 'TASK', cal: 'T7' }, { id: 'B', type: 'TASK', cal: 'T7' }, { id: 'C', type: 'TASK', cal: 'T7' }, { id: 'H', type: 'TASK', cal: 'T7' }, { id: 'M', type: 'FINISH_MS', cal: 'T7' }, { id: 'X', type: 'TASK', cal: 'T7' }];
const rels = [['A', 'B', 'FS'], ['B', 'M', 'FS'], ['C', 'M', 'FS'], ['A', 'H', 'SS'], ['H', 'M', 'FS']];
const snap = { A: { es: '2026-11-10', ef: '2026-11-30', as: '2026-11-10' }, B: { es: '2026-12-01', ef: '2026-12-10' }, C: { es: '2026-12-05', ef: '2026-12-08' },
  H: { es: '2026-12-01', ef: '2026-12-03' }, M: { es: '2026-12-10', ef: '2026-12-10' }, X: { es: '2026-11-01', ef: '2026-11-05', as: '2026-11-01', af: '2026-11-05' } };
const b = R.cpmPrepare(acts, rels, snap, { T7: cal7, _: cal7 }, '2026-11-20');
ok('cpm reproduces snapshot', R.cpmCheck(b).length === 0, R.cpmCheck(b));
ok('cpm status', b.stId.A === 'P' && b.stId.X === 'D' && b.stId.B === 'N');
ok('cpm hold (C held by constraint)', b.hold[b.idx.C] > 0 && b.hold[b.idx.H] > 0);
const r1 = R.cpmRun(b, { rd: { A: 5 } });
ok('in-progress shortened → successors earlier', r1.ef('A') === '2026-11-25' && r1.es('B') === '2026-11-26' && r1.ef('B') === '2026-12-05', [r1.ef('A'), r1.es('B'), r1.ef('B')]);
ok('milestone limited by held C', r1.ef('M') === '2026-12-08', r1.ef('M'));
const r2 = R.cpmRun(b, { rd: { A: 5 }, del: [['C', 'M']] });
ok('logic delete releases milestone', r2.ef('M') === '2026-12-05', r2.ef('M'));
const r3 = R.cpmRun(b, { add: [['M', 'C', 'FS']], del: [['C', 'M']] });
ok('logic add re-sequences', r3.es('C') === '2026-12-11', r3.es('C'));
ok('driving chain', R.driving(b, R.cpmRun(b), 'M').join('>') === 'M>B>A');
let loop = false; try { R.cpmRun(b, { add: [['M', 'A', 'FS']] }); } catch (e) { loop = /loop/.test(e.message); }
ok('logic loop detected', loop);

/* ---- W6 · greedy combination */
const cands = [{ id: 'a', apply: (s) => (s.a ? null : Object.assign({}, s, { a: 1 })) }, { id: 'b', apply: (s) => (s.b ? null : Object.assign({}, s, { b: 1 })) }, { id: 'c', apply: (s) => (s.c ? null : Object.assign({}, s, { c: 1 })) }];
const score = (s) => ({ ms: (s.a ? 5 : 0) + (s.b ? 3 : 0) + (s.c ? 4 : 0), fronts: 0, cost: (s.a ? 100 : 0) + (s.b ? 10 : 0) + (s.c ? 1e6 : 0), feasible: !s.c });
const gr = R.greedy({}, cands, score, { target: 8 });
ok('greedy picks best value per USD, skips infeasible', gr.steps.map((x) => x.id).join('') === 'ba' && gr.result.ms === 8, gr.steps);

/* ---- W7 · tracking rules R-REC-06 / R-REC-07 and delay damages */
const tr = R.track([{ week: 'w1', target: 100, actual: 96 }, { week: 'w2', target: 100, actual: 80 }, { week: 'w3', target: 100, actual: 70 }, { week: 'w4', target: 100, actual: null }]);
ok('track ON_TRACK', tr[0].status === 'ON_TRACK' && near(tr[0].wkPct, 0.96));
ok('track AT_RISK after one week < 85%', tr[1].status === 'AT_RISK');
ok('track FAILED after two weeks < 85% (R-REC-06)', tr[2].status === 'FAILED' && tr[2].trigger === 'R-REC-06');
ok('track cumulative', near(tr[2].cumPct, 246 / 300) && tr[3].status === 'NOT_STARTED');
const pd = R.programmeDue('2026-11-02', null, '2026-11-20', 14);
ok('revised programme overdue (R-REC-07)', pd.due === '2026-11-16' && pd.overdue && pd.daysOver === 4 && pd.trigger === 'R-REC-07');
ok('programme received → no trigger', !R.programmeDue('2026-11-02', '2026-11-12', '2026-11-20', 14).overdue);
ok('delay damages capped', R.ddExposure(250, 1325000, 265000000) === 265000000 && R.ddExposure(10, 397500) === 3975000 && R.ddExposure(-5, 1) === 0);

console.log(`recovery_calc ${R.VERSION}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
