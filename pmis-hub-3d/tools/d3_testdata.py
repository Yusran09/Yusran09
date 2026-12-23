"""Synthetic test data with the project coding (areas F10-Z01..Z08, F20-M01..M12, F20-PR, F30-A.., tags, blocks, POs).
Built from the existing synthetic data set: same activities and numbers, other area codes, plus the tables the 3D page reads.
usage: python3 -I d3_testdata.py <source dataset> <target dataset>"""
import csv, datetime as dt, pathlib, random, shutil, sys

SRC, DST = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); R = random.Random(2026); DD = dt.date(2026, 11, 20)
if DST.exists(): sys.exit('the target folder exists already: choose a new one')
shutil.copytree(SRC, DST)


def rd(p):
    with open(DST / p, encoding='utf-8', newline='') as f: return list(csv.DictReader(f))


def wr(p, rows, cols=None):
    cols = cols or list(rows[0].keys())
    with open(DST / p, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, cols, extrasaction='ignore', lineterminator='\n'); w.writeheader(); w.writerows(rows)


D = lambda s: dt.date.fromisoformat(s[:10])
A = lambda d, n: (d + dt.timedelta(days=n)).isoformat()

AREA = [('F00-A00', 'Project-wide', 'F00')] + [('F10-Z%02d' % (i + 1), n, 'F10') for i, n in enumerate(['Aft / Engine Room', 'Cargo Tanks 1', 'Cargo Tanks 2', 'Cargo Tanks 3', 'Cargo Tanks 4', 'Forward', 'Turret Zone', 'Living Quarters'])] + \
    [('F20-M%02d' % (i + 1), n, 'F20') for i, n in enumerate(['Inlet & Separation', 'Condensate Stabilisation', 'Gas Compression A', 'Gas Compression B', 'Gas Dehydration (TEG)', 'Dew Point Control', 'MEG Regeneration & Reclamation', 'Export Compression', 'Power Generation', 'Utilities', 'Flare', 'E-House/LER'])] + \
    [('F20-PR', 'Pipe Rack', 'F20'), ('F30-A01', 'Turret & Swivel', 'F30'), ('F30-A02', 'Mooring System', 'F30'), ('F40-A01', 'Risers', 'F40'), ('F40-A02', 'Flowlines & Jumpers', 'F40'), ('F40-A03', 'Umbilicals', 'F40'), ('F50-A01', 'Manifolds & PLET', 'F50'), ('F50-A02', 'Subsea Trees Lintang Utara', 'F50'), ('F50-A03', 'Subsea Trees Seruni', 'F50'),
     ('F60-A01', 'Lintang Utara Wells', 'F60'), ('F60-A02', 'Seruni Wells', 'F60'), ('F70-KP000', 'Offshore section KP 0-40', 'F70'), ('F70-KP040', 'Offshore section KP 40-84', 'F70'), ('F70-KP084', 'Shore approach KP 84-92', 'F70'), ('F80-A01', 'ORF Process Area', 'F80'), ('F80-A02', 'ORF Utilities & Buildings', 'F80'), ('F90-A01', 'Train C Process', 'F90'), ('F90-A02', 'Train C Refrigeration', 'F90'), ('F90-A03', 'Train C Tie-ins', 'F90')]
MAP = {'F10-Z01': ['F10-Z06', 'F10-Z07', 'F10-Z08'], 'F10-Z02': ['F10-Z02'], 'F10-Z03': ['F10-Z03'], 'F10-Z04': ['F10-Z04'], 'F10-Z05': ['F10-Z01'], 'F10-Z06': ['F10-Z05'],
       'F20-M01': ['F20-M01'], 'F20-M02': ['F20-M02'], 'F20-M03': ['F20-M05'], 'F20-M04': ['F20-M07'], 'F20-M05': ['F20-M03'], 'F20-M06': ['F20-M04'], 'F20-M07': ['F20-M09'], 'F20-M08': ['F20-M08'], 'F20-M09': ['F20-M10'], 'F20-M10': ['F20-M12'], 'F20-M11': ['F20-M11'], 'F20-M12': ['F20-PR', 'F20-M06']}
old = rd('MASTER/dim_area.csv'); fac_new = {}
for a, n, f in AREA: fac_new.setdefault(f, []).append(a)
seq = {}
for o in old:
    if o['area_code'] in MAP or o['facility_code'] in ('F00',): continue
    L = fac_new.get(o['facility_code']) or [o['area_code']]; i = seq.get(o['facility_code'], 0); seq[o['facility_code']] = i + 1; MAP[o['area_code']] = [L[i % len(L)]]
wr('MASTER/dim_area.csv', [{'area_code': a, 'area_name': n, 'facility_code': f, 'work_area_m2': 620 if f == 'F20' else ''} for a, n, f in AREA])
names = {a: n for a, n, _ in AREA}; oldn = {o['area_code']: o['area_name'] for o in old}; cnt = {}


def ar(a):
    L = MAP.get(a)
    if not L: return a
    cnt[a] = cnt.get(a, 0) + 1; return L[(cnt[a] - 1) % len(L)]


wps = rd('MASTER/dim_wp.csv')
for w in wps: w['area_code'] = (MAP.get(w['area_code']) or [w['area_code']])[0]
wr('MASTER/dim_wp.csv', wps)
D2 = {'MEC': ['MEC-S', 'MEC-R']}; acts = rd('SCHEDULE/dim_activity.csv')
for a in acts:
    n = ar(a['area_code']); a['activity_name'] = a['activity_name'].replace(oldn.get(a['area_code'], '\0'), names.get(n, '')); a['area_code'] = n; a['module_no'] = n[4:] if n.startswith('F20-') else ''; a['tag_no'] = a['block_no'] = a['system_code'] = ''

# contract per facility
CON = {'F00': 'K0', 'F10': 'K1', 'F20': 'K1', 'F30': 'K1', 'F40': 'K2', 'F50': 'K2', 'F60': 'K5', 'F70': 'K3', 'F80': 'K3', 'F90': 'K4'}
wr('MASTER/dim_facility.csv', [dict(f, contract_id=CON.get(f['facility_code'], '')) for f in rd('MASTER/dim_facility.csv')])

# modules
MOD = {'M01': 3100, 'M02': 2900, 'M03': 3700, 'M04': 3700, 'M05': 3300, 'M06': 2700, 'M07': 3500, 'M08': 3900, 'M09': 3600, 'M10': 2900, 'M11': 1500, 'M12': 2600, 'PR': 3100}
ORDER = ['PR', 'M12', 'M09', 'M10', 'M01', 'M02', 'M05', 'M06', 'M07', 'M08', 'M03', 'M04', 'M11']
mods = [{'module_no': m, 'module_name': names['F20-' + m], 'facility_code': 'F20', 'area_code': 'F20-' + m, 'nte_weight_t': w, 'dry_weight_bl_t': round(w * .93), 'lift_seq': ORDER.index(m) + 1, 'bl_liftin_date': A(dt.date(2026, 11, 6), 11 * ORDER.index(m)), 'cog_x_m': 0, 'cog_y_m': 0, 'cog_z_m': 9, 'cog_env_x_m': 1.5, 'cog_env_y_m': 1.5, 'cog_env_z_m': 2} for m, w in MOD.items()]
wr('MASTER/dim_module.csv', mods)
lift = []
for i, m in enumerate(ORDER):
    bl = dt.date(2026, 11, 6) + dt.timedelta(days=11 * i); late = 0 if i < 2 else 12 + i * 4 + (30 if m in ('M03', 'M04') else 0); done = i < 2
    lift.append({'lift_id': 'LFT-' + m, 'lift_object': names['F20-' + m], 'module_no': m, 'tag_no': '', 'vessel_id': 'VS01', 'bl_date': bl.isoformat(), 'plan_date': A(bl, late), 'actual_date': A(bl, 3) if done else '', 'lift_weight_t': round(MOD[m] * .96), 'crane_capacity_t': 6000, 'utilisation_pct': round(MOD[m] * .96 / 6000, 3), 'status': 'DONE' if done else 'PLANNED', 'weighed_t': round(MOD[m] * .955) if done else ''})
wr('EXECUTION/fact_lift.csv', lift)
wt = []
for k, d in enumerate([dt.date(2026, m, 28) for m in range(1, 11)]):
    for m, w in MOD.items(): wt.append({'weight_report_no': 'WR-2026-%02d' % (k + 1), 'report_date': d.isoformat(), 'module_no': m, 'predicted_weight_t': round(w * (.90 + .008 * k + (.02 if m == 'M07' else 0) - (.02 if m == 'M12' else 0)), 1), 'net_weight_t': round(w * (.88 + .006 * k), 1), 'weight_class': 'CLASS_B', 'weight_maturity': ['ESTIMATED', 'CALCULATED', 'WEIGHED'][k % 3], 'mom_x_tm': 100, 'mom_y_tm': 60, 'mom_z_tm': w * 8.9})
wr('EXECUTION/fact_weight_report.csv', wt)

# rules of credit, blocks, module status
STEP = {'HULBLK': [('Cutting & fabrication', .25), ('Block assembly', .25), ('Pre-outfitting', .15), ('Blasting & painting', .1), ('Block erection', .2), ('Erection joints & NDT', .05)], 'TOPMOD': [('Structure', .3), ('Equipment installation', .2), ('Piping', .28), ('Electrical & instruments', .14), ('Mechanical completion', .08)],
        'MOORLEG': [('Suction pile', .3), ('Ground chain', .15), ('Polyester', .15), ('Hook-up', .25), ('Tensioning', .15)], 'RISER': [('Lay', .5), ('Pull-in', .3), ('Hang-off & test', .2)]}
roc = [{'roc_step_id': '%s-%02d' % (s, i + 1), 'roc_set': s, 'step_name': n, 'weight_pct': w} for s, L in STEP.items() for i, (n, w) in enumerate(L)]; wr('MASTER/dim_roc_step.csv', roc)
NB = {'Z01': 30, 'Z02': 29, 'Z03': 29, 'Z04': 29, 'Z05': 29, 'Z06': 24, 'Z07': 20, 'Z08': 30}; blk, bst = [], []
for z, n in NB.items():
    st = {'Z08': dt.date(2026, 6, 1)}.get(z, dt.date(2025, 7, 15) + dt.timedelta(days=25 * list(NB).index(z)))
    for i in range(n):
        b = '%s-B%03d' % (z, i + 1); e = st + dt.timedelta(days=6 * i); fc = e + dt.timedelta(days=20 if z == 'Z08' else 6); t = round(62000 / 220 * R.uniform(.7, 1.3), 1)
        blk.append({'block_no': b, 'area_code': 'F10-' + z, 'block_type': ['Double bottom', 'Double bottom', 'Bulkhead', 'Bulkhead', 'Side shell', 'Side shell', 'Deck', 'Deck'][i % 8] if z != 'Z08' else 'Accommodation', 'grand_block': '%s-G%02d' % (z, i // 4 + 1), 'erection_seq': i + 1, 'steel_weight_t': t, 'bl_erection_date': e.isoformat(), 'subcon_id': 'SC01'})
        for k, r in enumerate(x for x in roc if x['roc_set'] == 'HULBLK'):
            d = fc + dt.timedelta(days=[-150, -90, -55, -25, 0, 18][k]); bst.append({'block_no': b, 'roc_step_id': r['roc_step_id'], 'actual_date': d.isoformat() if d <= DD else '', 'forecast_date': d.isoformat(), 'earned_t': t if d <= DD else 0})
wr('MASTER/dim_block.csv', blk); wr('EXECUTION/fact_block_status.csv', bst)
PCT = {'M01': .52, 'M02': .47, 'M03': .31, 'M04': .28, 'M05': .5, 'M06': .44, 'M07': .36, 'M08': .33, 'M09': .58, 'M10': .55, 'M11': .4, 'M12': .66, 'PR': .74}; PLAN = {m: min(.95, v + .12 + (.12 if m in ('M03', 'M04', 'M08', 'M07') else 0)) for m, v in PCT.items()}; ms = []
for m, v in PCT.items():
    left = v
    for r in (x for x in roc if x['roc_set'] == 'TOPMOD'): w = float(r['weight_pct']); s = max(0, min(1, left / w)); left -= w * s; ms.append({'module_no': m, 'week_ending': DD.isoformat(), 'roc_step_id': r['roc_step_id'], 'pct_complete_step': round(s, 3), 'pct_complete_module': v, 'plan_pct_module': round(PLAN[m], 3)})
wr('EXECUTION/fact_module_status.csv', ms)

# tags: equipment, valves, instruments; purchase orders
EQ = {'M01': [('V-1101A', 'Inlet separator A'), ('V-1101B', 'Inlet separator B'), ('V-1102', 'Test separator'), ('E-1101', 'Inlet heater'), ('V-1103', 'MP separator'), ('P-1101A', 'Condensate transfer pump A'), ('P-1101B', 'Condensate transfer pump B'), ('X-1101', 'Desander package'), ('V-1104', 'Test gas scrubber')],
      'M02': [('C-1201', 'Condensate stabiliser column'), ('E-1201', 'Stabiliser reboiler'), ('V-1201', 'Feed flash drum'), ('E-1202', 'Feed/bottoms exchanger'), ('E-1203', 'Overhead condenser'), ('V-1202', 'Reflux drum'), ('P-1201A', 'Reflux pump A'), ('P-1202A', 'Condensate export pump A'), ('P-1202B', 'Condensate export pump B'), ('K-1201', 'Flash gas compressor')],
      'M03': [('K-2101A', 'Gas compressor train A'), ('K-2101B', 'Gas compressor train B'), ('V-2101', '1st stage suction scrubber'), ('V-2102', '2nd stage suction scrubber'), ('V-2103', '3rd stage suction scrubber'), ('V-2104', 'Discharge scrubber'), ('E-2101', '1st stage intercooler'), ('E-2102', '2nd stage intercooler'), ('E-2103', 'After cooler'), ('X-2101', 'Seal gas and lube oil skid')],
      'M04': [('K-2201A', 'Gas compressor train C'), ('K-2201B', 'Gas compressor train D'), ('V-2201', '1st stage suction scrubber'), ('V-2202', '2nd stage suction scrubber'), ('V-2203', '3rd stage suction scrubber'), ('V-2204', 'Discharge scrubber'), ('E-2201', '1st stage intercooler'), ('E-2202', '2nd stage intercooler'), ('E-2203', 'After cooler'), ('X-2201', 'Seal gas and lube oil skid')],
      'M05': [('C-2301A', 'TEG contactor A'), ('C-2301B', 'TEG contactor B'), ('F-2301A', 'Inlet filter separator A'), ('F-2301B', 'Inlet filter separator B'), ('E-2301', 'Glycol reboiler'), ('C-2302', 'Still column'), ('V-2301', 'Glycol flash drum'), ('P-2301A', 'Lean glycol pump A'), ('P-2301B', 'Lean glycol pump B'), ('E-2302', 'Lean/rich glycol exchanger')],
      'M06': [('E-2401A', 'Gas/gas exchanger A'), ('E-2401B', 'Gas/gas exchanger B'), ('V-2401', 'Low temperature separator'), ('V-2402', 'Expander inlet scrubber'), ('K-2401A', 'Turbo expander A'), ('K-2401B', 'Turbo expander B'), ('V-2403', 'Condensate drum'), ('P-2401', 'Condensate return pump')],
      'M07': [('T-3101', 'Rich MEG tank'), ('T-3102', 'Lean MEG tank'), ('C-3101', 'MEG regeneration column'), ('V-3101', 'Reclaimer flash separator'), ('T-3103', 'Salt slurry drum'), ('E-3101', 'Reclaimer heater'), ('E-3102', 'Lean/rich MEG exchanger'), ('X-3101', 'Centrifuge package'), ('P-3101A', 'MEG injection pump A'), ('P-3101B', 'MEG injection pump B'), ('P-3102', 'Reclaimer circulation pump')],
      'M08': [('K-2501A', 'Export compressor A'), ('K-2501B', 'Export compressor B'), ('K-2501C', 'Export compressor C'), ('V-2501A', 'Export scrubber A'), ('V-2501B', 'Export scrubber B'), ('V-2501C', 'Export scrubber C'), ('E-2501A', 'Export gas cooler A'), ('E-2501B', 'Export gas cooler B'), ('E-2501C', 'Export gas cooler C')],
      'M09': [('G-8001A', 'Gas turbine generator A'), ('G-8001B', 'Gas turbine generator B'), ('G-8001C', 'Gas turbine generator C'), ('H-8001', 'Waste heat recovery unit'), ('F-8001', 'Fuel gas skid'), ('V-8001', 'Fuel gas scrubber'), ('G-8002', 'Black start generator')],
      'M10': [('K-6001A', 'Instrument air compressor A'), ('K-6001B', 'Instrument air compressor B'), ('V-6001', 'Air receiver'), ('X-6001', 'Nitrogen unit'), ('T-6001', 'Fresh water tank'), ('E-6001A', 'Cooling medium exchanger A'), ('E-6001B', 'Cooling medium exchanger B'), ('P-6001A', 'Cooling medium pump A'), ('P-6001B', 'Cooling medium pump B'), ('H-6001', 'Hot oil heater'), ('X-6002', 'Water maker'), ('V-6002', 'Expansion vessel')],
      'M11': [('F-7001', 'HP and LP flare tips'), ('V-7001', 'HP flare KO drum'), ('V-7002', 'LP flare KO drum')], 'M12': [('X-9001', 'E-house building'), ('TX-9001A', 'Main transformer A'), ('TX-9001B', 'Main transformer B'), ('TX-9001C', 'Main transformer C'), ('H-9001', 'HVAC units'), ('X-9002', 'UPS and battery system')]}
LLI = {'K-21': 70, 'K-22': 70, 'K-25': 21, 'G-80': 0, 'C-31': 38, 'X-31': 38}; tags, pos, prc, sysd = [], [], [], {}
T0 = lambda no, desc, ty, a, d, **k: dict({'tag_no': no, 'tag_desc': desc, 'tag_type': ty, 'system_code': '', 'area_code': a, 'module_no': a[4:] if a.startswith('F20') else '', 'disc_code': d, 'contract_id': 'K1', 'po_no': '', 'dry_weight_t': '', 'itr_a_req': R.randint(2, 9), 'itr_b_req': R.randint(1, 5), 'criticality': 'A' if ty == 'EQUIPMENT' else 'C'}, **k)
PSTEP = [('PO_AWARD', .1), ('VDR_APPROVED', .15), ('MAT_RECEIVED', .1), ('FABRICATION', .35), ('FAT', .1), ('SHIPPED', .1), ('DELIVERED', .1)]
n = 0
for m, L in EQ.items():
    for t, desc in L:
        n += 1; k = t.split('-')[0]; po = 'PO-K1-%03d' % n; sc = 'F20-S%s' % t.split('-')[1][:2]; sysd[sc] = names['F20-' + m]; slip = next((v for p, v in LLI.items() if t.startswith(p)), R.choice([0, 0, -5, 6, 12]))
        tags.append(T0('F20-%s-%s' % (m, t), desc, 'EQUIPMENT', 'F20-' + m, 'MEC-R' if k in ('K', 'P', 'G') else 'ELE' if k in ('TX',) else 'MEC-S', po_no=po, system_code=sc, dry_weight_t=round(R.uniform(8, 190) if k != 'P' else R.uniform(2, 9), 1)))
        bl = dt.date(2026, 3, 1) + dt.timedelta(days=R.randint(0, 260)); lli = any(t.startswith(p) for p in LLI)
        if lli: bl = dt.date(2026, 10, 10) + dt.timedelta(days=R.randint(0, 30))
        pos.append({'po_no': po, 'po_title': desc, 'contract_id': 'K1', 'wp_id': 'WP-P-F20-MEC-01', 'vendor_id': 'V%02d' % R.randint(1, 12), 'disc_code': 'MEC-R', 'po_value_usd': R.randint(4, 420) * 100000, 'is_lli': 'TRUE' if lli else 'FALSE', 'ros_date': A(bl, 21), 'bl_award_date': A(bl, -420), 'bl_delivery_date': bl.isoformat(), 'expediting_level': 'E2'})
        for i, (s, w) in enumerate(PSTEP):
            b = bl + dt.timedelta(days=[-420, -330, -210, -60, -40, -20, 0][i]); f = b + dt.timedelta(days=round(slip * (i + 1) / 7)); ok = f <= DD
            prc.append({'po_no': po, 'contract_id': 'K1', 'proc_step': s, 'step_weight_pct': w, 'bl_date': b.isoformat(), 'forecast_date': f.isoformat(), 'actual_date': f.isoformat() if ok else '', 'pct_complete_step': 1 if ok else 0, 'status': 'DONE' if ok else 'OPEN', 'remarks': ''})
    for i in range(26): p = R.choice(['PT', 'TT', 'LT', 'FT', 'XV', 'PSV', 'LV', 'HV', 'JB']); tags.append(T0('F20-%s-%s-%s%03d' % (m, p, m[1:], i + 1), 'Instrument / valve', 'INSTRUMENT' if p in ('PT', 'TT', 'LT', 'FT') else 'VALVE', 'F20-' + m, 'INS' if p in ('PT', 'TT', 'LT', 'FT', 'JB') else 'PIP'))
inst = []
def itag(no, desc, ty, a, d, k, steps, base):
    tags.append(T0(no, desc, ty, a, d, contract_id=k))
    for i, r in enumerate(x for x in roc if x['roc_set'] == steps): f = base + dt.timedelta(days=12 * i); inst.append({'tag_no': no, 'contract_id': k, 'roc_step_id': r['roc_step_id'], 'bl_date': A(f, -14), 'forecast_date': f.isoformat(), 'actual_date': f.isoformat() if f <= DD else '', 'qty_done': 1 if f <= DD else 0, 'qty_total': 1, 'uom': 'nos', 'vessel_id': 'VS01'})
for i in range(12): itag('F30-ML-%02d' % (i + 1), 'Mooring leg %d' % (i + 1), 'ML', 'F30-A02', 'MOR', 'K1', 'MOORLEG', dt.date(2026, 10, 1) + dt.timedelta(days=9 * i))
tags.append(T0('F30-TRT-01', 'Turret assembly', 'TRT', 'F30-A01', 'MEC-S'))
for i in range(8): itag('F40-RSR-%02d' % (i + 1), 'Gas export riser' if i == 7 else 'Production riser %d' % (i + 1), 'RSR', 'F40-A01', 'SUB', 'K2', 'RISER', dt.date(2028, 2, 1) + dt.timedelta(days=8 * i))
for i in range(3): tags.append(T0('F50-MF-%02d' % (i + 1), 'Manifold %d' % (i + 1), 'MF', 'F50-A01', 'SUB', contract_id='K2')); tags.append(T0('F40-UMB-%02d' % (i + 1), 'Umbilical %d' % (i + 1), 'UMB', 'F40-A03', 'SUB', contract_id='K2'))
for i in range(16): tags.append(T0('F50-XT-%02d' % (i + 1), 'Subsea tree %d' % (i + 1), 'XT', 'F50-A02' if i < 12 else 'F50-A03', 'SUB', contract_id='K2')); tags.append(T0('F60-W-%02d' % (i + 1), 'Well LU-%02d' % (i + 1) if i < 12 else 'Well SR-%02d' % (i - 11), 'WEL', 'F60-A01' if i < 12 else 'F60-A02', 'SUB', contract_id='K5'))
wr('MASTER/dim_tag.csv', tags); wr('EXECUTION/fact_installation.csv', inst); wr('EXECUTION/dim_po.csv', pos); wr('EXECUTION/fact_procurement.csv', prc); wr('MASTER/dim_system.csv', [{'system_code': s, 'system_name': n, 'facility_code': 'F20'} for s, n in sorted(sysd.items())])

# activities: link mechanical ones to tags, hull ones to blocks
bym, byz, im = {}, {}, {}
for t in tags:
    if t['tag_type'] == 'EQUIPMENT': bym.setdefault(t['area_code'], []).append(t)
for b in blk: byz.setdefault(b['area_code'], []).append(b)
for a in acts:
    k = a['area_code']
    if a['disc_code'] == 'MEC':
        if k in bym and a['phase_code'] in ('P', 'C'): L = bym[k]; key = (k, a['phase_code']); im[key] = im.get(key, -1) + 1; t = L[im[key] % len(L)]; a['tag_no'] = t['tag_no']; a['po_no'] = t['po_no']; a['system_code'] = t['system_code']
    elif a['disc_code'] in ('HUL', 'STR') and k in byz and a['phase_code'] == 'C': L = byz[k]; im[k] = im.get(k, -1) + 1; a['block_no'] = L[im[k] % len(L)]['block_no']
# engineering documents (one per second engineering activity) with their four steps
docs, eng = [], []; STEP = [('IFR', .2), ('IFA', .3), ('IFC', .4), ('AB', .1)]
for i, a in enumerate(x for x in acts if x['phase_code'] == 'E'):
    if i % 2: continue
    no = '%s-%s-%s-%04d' % (a['contract_id'], a['facility_code'], a['disc_code'], i // 2 + 1); lli = i % 14 == 0
    docs.append({'doc_no': no, 'doc_title': a['activity_name'].split(' – ')[-1].capitalize(), 'contract_id': a['contract_id'], 'facility_code': a['facility_code'], 'disc_code': a['disc_code'], 'doc_type': R.choice(['DWG', 'CAL', 'SPC', 'DTS']), 'wp_id': a['wp_id'],
                 'activity_id': a['activity_id'], 'vendor_id': 'V%02d' % R.randint(1, 12) if lli else '', 'po_no': R.choice([x for x in pos if x['is_lli'] == 'TRUE'])['po_no'] if lli and a['contract_id'] == 'K1' else '', 'review_class': R.choice(['A', 'B', 'C']), 'budget_mh': R.randint(40, 420)})
    b0 = D(a['bl_start']); span = max(20, (D(a['bl_finish']) - b0).days); late = R.choice([0, 0, 0, 5, 9, 16, 28])
    for j, (s, w) in enumerate(STEP):
        b = b0 + dt.timedelta(days=round(span * [.35, .6, 1, 3.4][j])); f = b + dt.timedelta(days=late); ok = f <= DD; due = f + dt.timedelta(days=14); ret = due + dt.timedelta(days=R.choice([-4, -2, 0, 3, 8]))
        eng.append({'doc_no': no, 'contract_id': a['contract_id'], 'eng_step': s, 'step_weight_pct': w, 'bl_date': b.isoformat(), 'forecast_date': f.isoformat(), 'actual_date': f.isoformat() if ok else '', 'rev_no': 'ABC0'[j], 'review_code': R.choice(['1', '2', '3']) if ok and ret <= DD else '',
                    'review_due_date': due.isoformat() if ok and s in ('IFR', 'IFA') else '', 'review_return_date': ret.isoformat() if ok and s in ('IFR', 'IFA') and ret <= DD else ''})
wr('EXECUTION/dim_doc.csv', docs); wr('EXECUTION/fact_eng_deliverable.csv', eng)

# onshore: brownfield work orders with their stages, tie-ins and shutdown windows
rs = rd('MASTER/dim_roc_step.csv') + [{'roc_step_id': 'BFD-%02d' % (i + 1), 'roc_set': 'BFD', 'step_name': n, 'weight_pct': w} for i, (n, w) in enumerate([('Permit & isolation', .15), ('Removal', .25), ('Installation', .35), ('Leak test & reinstatement', .25)])]
wr('MASTER/dim_roc_step.csv', rs); k4 = k3 = 0
for a in acts:
    a['roc_set'] = ''
    if a['contract_id'] == 'K4' and a['phase_code'] == 'C': k4 += 1; a['roc_set'] = 'BFD'; a['system_code'] = 'F90-S%02d' % (k4 % 6 + 1); a['area_code'] = 'F90-A05' if k4 % 9 == 0 else a['area_code']
    if a['facility_code'] == 'F80' and a['phase_code'] in ('C', 'K'): k3 += 1; a['area_code'] = 'F80-A04' if k3 % 5 == 0 else a['area_code']
ar0 = rd('MASTER/dim_area.csv'); wr('MASTER/dim_area.csv', ar0 + [{'area_code': 'F80-A04', 'area_name': 'Tie-in to domestic network', 'facility_code': 'F80'}, {'area_code': 'F90-A05', 'area_name': 'Tie-ins to operating trains', 'facility_code': 'F90'}])
cal = [dict(x, sdw_id='') for x in rd('MASTER/dim_calendar_day.csv')]
for w, (a0, n) in {'SDW-01': ('2026-08-10', 14), 'SDW-02': ('2027-03-08', 21), 'SDW-03': ('2027-11-01', 28)}.items(): cal += [{'calendar_id': 'CAL-LNG', 'date_key': A(dt.date.fromisoformat(a0), i), 'is_workday': 'TRUE', 'sdw_id': w} for i in range(n)]
wr('MASTER/dim_calendar_day.csv', cal)
wr('SCHEDULE/dim_activity.csv', acts)
print('documents', len(docs), 'steps', len(eng))
print('areas', len(AREA), 'activities', len(acts), 'tags', len(tags), 'blocks', len(blk), 'POs', len(pos), 'installation', len(inst))
