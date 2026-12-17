"""P8 screening fixes on the hub (after p8_p7fix.py): the Recovery plan page and report in the Tideline 1.4 / P7 style.
Only the three P8 blocks are edited (p8-css, the Recovery layer script, the recovery module); the recovery_calc library inside
the layer and every engine number stay as delivered. Each edit must match the expected number of times, or the run stops.
usage: python -I p8_fix.py <hub after p8_p7fix> <out>"""
import pathlib, sys

src, dst = sys.argv[1:3]
t = pathlib.Path(src).read_text(encoding='utf-8')
MARKS = {'css': ('<style id="p8-css">', '</style>'),
         'layer': ('<script>/* ADH PMIS Hub Recovery layer 1.6', '</script>'),
         'mod': ('<script type="text/x-adh-module" data-mod="recovery"', '</script>')}
N = 0


def span(blk):
    a, b = MARKS[blk]
    if t.count(a) != 1: raise SystemExit('BLOCK FAIL [%s]: %d openings' % (blk, t.count(a)))
    i = t.index(a); return i, t.index(b, i)


def rep(blk, old, new, count=1, tag=''):
    global t, N
    i, j = span(blk); body = t[i:j]; c = body.count(old)
    if c != count: raise SystemExit('PATCH FAIL [%s]: expected %d, found %d' % (tag or old[:50], count, c))
    t = t[:i] + body.replace(old, new) + t[j:]; N += 1


# ---------------------------------------------------------------- stylesheet: kit tokens only, kit control look, letter dialog on the kit modal
CSS = ('/* ADH PMIS Hub · Recovery layer 1.6 – Tideline tokens only */'
       '.p8-tabs{display:flex;gap:var(--sp-2);flex-wrap:wrap;margin:0 0 var(--sp-3)}'
       '.p8-tabs a{display:flex;align-items:center;gap:var(--sp-2);min-height:var(--tap);padding:var(--sp-2) var(--sp-3);border:1px solid var(--border);border-radius:var(--r-ctl);'
       'background:var(--surface);color:var(--text);text-decoration:none;font-weight:600;transition:border-color var(--dur) var(--ease),box-shadow var(--dur) var(--ease)}'
       '.p8-tabs a:hover{border-color:var(--text-2)}'
       '.p8-tabs a:focus-visible{outline:none;box-shadow:var(--focus-ring)}'
       '.p8-tabs a small{font-weight:400;color:var(--text-2);max-width:42ch;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
       '.p8-tabs a[aria-current="page"]{border-color:var(--accent);box-shadow:inset 0 -3px 0 var(--accent)}'
       '.p8-case{margin:0 0 var(--sp-2);color:var(--text-2);font-size:var(--fs-13);grid-column:1/-1}'
       '.p8-norm{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-2) var(--sp-3)}'
       '.p8-norm label,.p8-sim label{display:flex;flex-direction:column;gap:4px;font-size:var(--fs-13);color:var(--text-2)}'
       '.p8-norm input,.p8-norm select{width:100%;min-width:0;min-height:var(--ctl-h);padding:0 var(--sp-3);border:1px solid var(--border);border-radius:var(--r-ctl);background:var(--surface);color:var(--text);font:inherit;font-variant-numeric:tabular-nums}'
       '.p8-norm input:hover,.p8-norm select:hover{border-color:var(--text-2)}'
       '.p8-norm input:focus,.p8-norm select:focus{outline:none;border-color:var(--primary);box-shadow:var(--focus-ring)}'
       '.p8-calc{margin:var(--sp-2) 0;font-size:var(--fs-13)}'
       '.p8-sim{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:var(--sp-3);margin-bottom:var(--sp-3)}'
       '.p8-sim label span{display:flex;justify-content:space-between;gap:var(--sp-2)}'
       '.p8-sim input[type=range]{width:100%;accent-color:var(--accent)}'
       '.p8-simout .p7-mini{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}'
       '.p8-empty{color:var(--text-2);font-size:var(--fs-13)}'
       '.p8-path{margin:var(--sp-2) 0 0;font-size:var(--fs-13);line-height:1.9}'
       '.p8-trig p{margin:4px 0;font-size:var(--fs-13)}'
       '.p8-trig p[data-rule]{color:var(--crit)}'
       '#p8msT td,#p8O td{white-space:nowrap}#p8O td:first-child{white-space:normal;min-width:260px}'
       'tr.p8-in td{background:color-mix(in srgb,var(--accent) 9%,transparent)}'
       'tr.p8-no td{color:var(--text-2)}'
       '.ui-textarea.p8-ltr{min-height:200px;padding:var(--sp-2) var(--sp-3);font:var(--fs-12)/1.45 var(--font-mono);resize:vertical}'
       '.p8-msg{margin:var(--sp-2) 0 0;font-size:var(--fs-13)}.p8-msg:empty{display:none}'
       '.p8-msg[data-tone=ok]{color:var(--ok)}.p8-msg[data-tone=crit]{color:var(--crit)}'
       '@media (max-width:720px){.p8-norm{grid-template-columns:minmax(0,1fr)}.p8-tabs a small{display:none}}'
       '@media print{.p8-tabs,.p8-sim,.p8-norm .ui-row{display:none!important}}'
       '@page p8{size:A4 landscape;margin:12mm 10mm 14mm;@bottom-left{content:"Arunika Deepwater Hub · Recovery Plan report";font:8pt sans-serif}'
       '@bottom-right{content:"Page " counter(page) " of " counter(pages);font:8pt sans-serif}}'
       '@media print{body.p8-printing,body.p8-printing .p7-rpt{page:p8}}')
i, j = span('css'); t = t[:i] + MARKS['css'][0] + CSS + t[j:]; N += 1

# ---------------------------------------------------------------- layer (core + engine wording; recovery_calc untouched)
rep('layer', """      if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND/.test(c)) { P8.missing[t] = 1; return null; }
      throw e;
    });
  }""", """      var msg = String((e && e.message) || '');
      if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND/.test(c) || (/VALIDATION/.test(c) && /unknown table|no such table|not found/i.test(msg))) { P8.missing[t] = 1; return null; }
      if (/VALIDATION/.test(c) && /unknown column/i.test(msg)) {
        if (!q || !q.select || / in where/i.test(msg)) { P8.missing[t] = 1; return null; }
        var q2 = {}; Object.keys(q).forEach(function (x) { if (x !== 'select') q2[x] = q[x]; });   // read the columns the table has; absent ones stay empty
        return H.read(t, q2).catch(function (e2) {
          var c2 = (e2 && e2.code) || '';
          if (/^FORBIDDEN/.test(c2)) { P8.denied[t] = 1; return []; }
          if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND|VALIDATION/.test(c2)) { P8.missing[t] = 1; return null; }
          throw e2;
        });
      }
      throw e;
    });
  }""", tag='loader')
rep('layer', "' MH offshore (CF-07 ' + cf7 + '), +'", "' MH offshore (factor ' + cf7 + '), +'", tag='cf07-note')
for old in ("'Fatigue (CF-06), HSE exposure'", "'Night productivity (CF-05), lighting, QA cover'", "'Mobilisation lead, interface, learning (CF-09)'",
            "'Re-access after lift-in (CF-12), integration congestion'", "'Offshore productivity (CF-07), POB, weather, RFSU slip'"):
    rep('layer', old, old.replace(' (CF-06)', '').replace(' (CF-05)', '').replace(' (CF-09)', '').replace(' (CF-12)', '').replace(' (CF-07)', ''), tag='risk-notes')
rep('layer', 'norms indicative (P1) unless edited.', 'norms indicative unless edited.', tag='pack-desc')

# header comments: no demo wording in the delivered file (the recovery_calc header stays as in the package)
rep('layer', "(Node).  DUMMY DATA – FOR DEMONSTRATION ONLY */", "(Node). */", tag='cmt-engine')
rep('layer', "runs in the browser.\n   DUMMY DATA – FOR DEMONSTRATION ONLY */", "runs in the browser. */", tag='cmt-core')
rep('mod', "on window.RCV (CR-01…CR-13). DUMMY DATA – FOR DEMONSTRATION ONLY */", "on window.RCV. */", tag='cmt-mod')

# ---------------------------------------------------------------- module: helpers
rep('mod', "const num = (v, dp) => (v == null || !isFinite(v) ? '–' : NF(v, dp == null ? 0 : dp));",
    "const num = (v, dp) => (v == null || !isFinite(v) ? '–' : NF(v, dp == null ? 0 : dp));\n"
    "const capw = (v) => (v ? String(v).toLowerCase().replace(/(^|[\\s,/(])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : '–');\n"
    "const nocode = (s) => String(s == null ? '' : s).replace(/ \\((?:CR|CF)-\\d\\d\\)/g, '');\n"
    "const LTN = {'LT-NTC': 'Notice to Correct', 'LT-ROP': 'Rate of Progress'};", tag='helpers')
rep('mod', "CONGESTION: 'Congestion (CR-08)'", "CONGESTION: 'Congestion'", tag='fl-cong')
rep('mod', "POB: 'POB (CR-12)'", "POB: 'POB limit'", tag='fl-pob')
rep('mod', """'<span class="p7-tag" data-flag="' + c + '" data-rag="' + (g[c].soft ? 'warn' : 'crit') + '" data-tip="' + esc(g[c].t.join(' | ')) + '" tabindex="0">'""",
    """'<span class="ui-rag" data-flag="' + c + '" data-rag="' + (g[c].soft ? 'warn' : 'crit') + '" data-tip="' + esc(nocode(g[c].t.join(' | '))) + '" tabindex="0">'""", tag='flag-chip')

# ---------------------------------------------------------------- module: page header, chips, provenance
rep('mod', "'Norms EDITED in the calculator' : 'Indicative norms (P1)'", "'Norms edited in the calculator' : 'Indicative norms'", tag='xl-normbasis')
rep('mod', "[['Data status', 'DUMMY DATA – FOR DEMONSTRATION ONLY'], ['Norm basis',", "[['Norm basis',", tag='xl-dummy2')
rep('mod', "'indicative (P1)'", "'indicative'", count=2, tag='sub-p1')
rep('mod', "'Indicative norms (P1)'", "'Indicative norms'", count=2, tag='chip-p1')
rep('mod', 'data-tip="Productivity norms from dim_norm (P1 template, status INDICATIVE) until the company norm table is loaded.',
    'data-tip="Productivity norms are indicative until the company norm table is loaded.', tag='chip-tip')
rep('mod', "P.prov('Derived', 'Gap analysis CR-03…CR-11 (P1 Calc_Rules), lever simulation,", "P.prov('Derived', 'Gap analysis per front, lever simulation,", tag='prov')
rep('mod', "ragLabel: res.feasible ? 'feasible' : 'infeasible'", "ragLabel: res.feasible ? 'Feasible' : 'Not feasible'", tag='kpi-rag')

# ---------------------------------------------------------------- module: delayed fronts, gap analysis, norm calculator
rep('mod', "'Triggers from the P1 business rules; recovery", "'Triggers from the business rules; recovery", tag='fronts-sub')
rep('mod', "chip('neutral', 'selected')", "chip('neutral', 'Selected')", tag='selected')
rep('mod', "{l: 'Risk owner', k: 'owner'}", "{l: 'Risk owner', k: 'owner', f: (v) => esc(capw(v))}", tag='owner')
rep('mod', "esc(fr.normStatus === 'INDICATIVE' ? 'Indicative norm (P1)' : 'Norm ' + fr.normStatus)",
    "esc(fr.normStatus === 'INDICATIVE' ? 'Indicative norm' : 'Norm ' + String(fr.normStatus).toLowerCase())", tag='norm-tag')
for old, new in (("'PI used (CR-03)'", "'PI used'"), ("' wd (CR-05)'", "' wd'"), ("'Crew-days required (CR-04)'", "'Crew-days required'"),
                 ("'Crews required (CR-05)'", "'Crews required'"), ("'Required MH (CR-10)'", "'Required MH'"), ("'Headcount (CR-11)'", "'Headcount'"),
                 ("'Congestion cap (CR-08)'", "'Congestion cap'")):
    rep('mod', old, new, tag='kv ' + old)
rep('mod', "fr.gate ? esc(fr.gate.txt) : 'none open'", "fr.gate ? esc(nocode(fr.gate.txt)) : 'none open'", tag='gate')
rep('mod', "'Edit the norm of this front (P1 template format) – every result", "'Edit the norm of this front – every result", tag='norm-sub')
rep('mod', '<option value="pi4">4-week (CR-03)</option>', '<option value="pi4">4-week</option>', tag='pi-opt')
rep('mod', "'Reset to P1'", "'Reset norms'", tag='reset')
rep('mod', "per crew-day (P1 identity: crew size × hours ÷ unit rate)", "per crew-day (crew size × hours ÷ unit rate)", tag='identity')

# ---------------------------------------------------------------- module: levers, charts, carry-over, tracking, letter
rep('mod', "on the driving path of the target (A-RCV-07). Source: ", "on the driving path of the target. Source: ", tag='levers-sub')
rep('mod', "required to meet the baseline finish (CR-07) and the plan rate.", "required to meet the baseline finish and the plan rate.", tag='rate-sub')
rep('mod', "label: 'Required (CR-07)'", "label: 'Required'", tag='rate-legend')
rep('mod', "'Yard scope moved offshore: productivity CF-07 (0.60), offshore rate (K1 hook-up & commissioning), ASV day rate, POB check (CR-12) and",
    "'Yard scope moved offshore: offshore productivity factor 0.60, offshore rate (K1 hook-up & commissioning), ASV day rate, POB check and", tag='co-sub')
rep('mod', "{l: 'Offshore MH (÷ CF-07)'", "{l: 'Offshore MH'", tag='co-col')
rep('mod', "FAILED = 2 consecutive weeks < 85 % (R-REC-06); revised programme due 14 days after the instruction (R-REC-07).",
    "Failed = 2 consecutive weeks below 85 % (rule R-REC-06); revised programme due 14 days after the instruction (rule R-REC-07).", tag='trk-sub')
rep('mod', "<h3>Data not available – recovery_plan</h3><p>Data not available – recovery_plan. Run setupRecovery() in Apps Script (guide S2).</p>",
    "<h3>Data not available</h3><p>Data not available – recovery_plan.</p>", tag='trk-state')
rep('mod', "{l: 'CR-13', n: 1, k: 'recovery_ach_pct'", "{l: 'Achievement', n: 1, k: 'recovery_ach_pct'", tag='trk-col')
rep('mod', """  const dlg = document.createElement('div'); dlg.className = 'p8-dlg'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', 'Letter draft');
  dlg.innerHTML = '<div class="p8-dlg__box"><h3>' + I('letter') + ' Letter draft – ' + esc(ctx.letter_type) + ' (' + esc(ctx.sub_clause) + ')</h3><p class="p8-calc">' + esc(subject) + '</p><textarea readonly rows="9" id="p8Lbody">' + esc(body) + '</textarea><p id="p8Lmsg" aria-live="polite"></p>' +
    '<div class="ui-row"><button type="button" class="ui-btn ui-btn--primary" id="p8Lsend"' + (P8.canLetter(C.k) ? '' : ' disabled title="Your role cannot create letters (MOD-17) – copy the context instead"') + '>' + I('letter') + 'Create draft in Correspondence</button>' +
    '<button type="button" class="ui-btn" id="p8Lcopy">' + I('copy') + 'Copy</button><button type="button" class="ui-btn" id="p8Lclose">Close</button></div></div>';
  document.body.appendChild(dlg);
""", """  const md = ADH.modal({title: 'Letter draft – ' + (LTN[ctx.letter_type] || ctx.letter_type) + ' (Sub-Clause ' + ctx.sub_clause + ')',
    body: '<p class="p8-calc">' + esc(subject) + '</p><textarea class="ui-textarea p8-ltr" readonly rows="9" id="p8Lbody" aria-label="Letter text">' + esc(body) + '</textarea><p id="p8Lmsg" class="p8-msg" aria-live="polite"></p>',
    footer: '<button type="button" class="ui-btn" id="p8Lclose">Close</button><button type="button" class="ui-btn" id="p8Lcopy">' + I('copy') + 'Copy</button>' +
      '<button type="button" class="ui-btn ui-btn--primary" id="p8Lsend"' + (P8.canLetter(C.k) ? '' : ' disabled title="Your role cannot create letters – copy the text instead"') + '>' + I('letter') + 'Create draft in Correspondence</button>'}), dlg = md.el;
""", tag='letter-modal')
rep('mod', "P.$('#p8Lclose', dlg).onclick = () => dlg.remove();", "P.$('#p8Lclose', dlg).onclick = () => md.close();", tag='letter-close')
rep('mod', "ctx.letter_no = r.letter_no;", "ctx.letter_no = r.letter_no || r.letter_id;", tag='letter-no')
rep('mod', "msg('Draft ' + r.letter_no + ' created (status DRAFT) – open it in Correspondence.', 'ok'); HUB.out.letterDraft = r.letter_no;",
    "msg('Draft ' + ctx.letter_no + ' created – open it in Correspondence.', 'ok'); HUB.out.letterDraft = ctx.letter_no;", tag='letter-msg')

# ---------------------------------------------------------------- module: report, Excel and report pack
rep('mod', "report(main, ctx, M, which) { return reportView(main, ctx, M, which); },",
    "report(main, ctx, M, which) {\n    if (!M.ok) { main.innerHTML = ''; P.state(main, (M.denied || []).length ? 'denied' : 'missing', (M.missing || M.denied || []).join(', ')); return; }\n    return reportView(main, ctx, M, which);\n  },", tag='rpt-guard')
rep('mod', "const M = await P8.model(), secs = [];", "const M = await P8.model(), secs = [];\n    if (!M.ok) return {kpis: [], sections: []};", tag='pack-guard')
rep('mod', """cols: ['description', 'action_type', 'feasible', 'cost_usd', 'end_date'].map((k) => ({l: k, k: k}))""",
    """cols: [{l: 'Lever', k: 'description'}, {l: 'Type', k: 'action_type'}, {l: 'Feasible', k: 'feasible'}, {l: 'Cost USD', k: 'cost_usd', t: 'num'}, {l: 'Finish', k: 'end_date'}]""", tag='pack-cols')
rep('mod', "[['data_status_note', 'DUMMY DATA – FOR DEMONSTRATION ONLY']].concat(", "[].concat(", tag='xl-dummy1')
rep('mod', "'Gap analysis (CR-03…CR-11)'", "'Gap analysis'", tag='xl-gap')
rep('mod', "'Parameters (editable in the methodology) and correction factors (P1)'", "'Parameters and correction factors'", tag='xl-assume')
rep('mod', "{l: 'Status', k: 'status'}, {l: 'Trigger', k: 'trigger'}], trk));", "{l: 'Status', k: 'status', x: (v) => (ST[v] ? ST[v][1] : v)}, {l: 'Trigger', k: 'trigger'}], trk));", tag='xl-status')
rep('mod', "{l: 'Norm basis', k: (fr) => fr.normStatus}", "{l: 'Norm basis', k: (fr) => (fr.normStatus === 'INDICATIVE' ? 'Indicative' : P.hum(fr.normStatus, 'Status'))}", tag='gapc-basis')
for old, new in (("{l: 'MH/uom', n: 1,", "{l: 'MH/uom', n: 1, dp: 2,"), ("{l: 'Crew output/day', n: 1,", "{l: 'Crew output/day', n: 1, dp: 1,"),
                 ("{l: 'PI used', n: 1,", "{l: 'PI used', n: 1, dp: 2,"), ("{l: 'Crews on site', n: 1,", "{l: 'Crews on site', n: 1, dp: 1,"),
                 ("{l: 'Ratio', n: 1,", "{l: 'Ratio', n: 1, dp: 2,"), ("{l: 'Finish at current rate', k: (fr) => fr.gapBase.finish0}", "{l: 'Finish at current rate', dt: 1, k: (fr) => fr.gapBase.finish0}")):
    rep('mod', old, new, tag='gapc ' + old)
rep('mod', "{l: 'Gate', k: (fr) => (fr.gate ? fr.gate.txt : '')}", "{l: 'Gate', k: (fr) => (fr.gate ? nocode(fr.gate.txt) : '')}", tag='gapc-gate')
rep('mod', "{l: 'Feasible', k: (r) => (r.feasible ? 'YES' : 'NO')}", "{l: 'Feasible', k: (r) => (r.feasible ? 'Yes' : 'No')}", tag='optc-feas')
rep('mod', "{l: 'Flags', k: (r) => r.flags.map((x) => x.code + ': ' + x.txt).join('; ')}", "{l: 'Flags', k: (r) => r.flags.map((x) => (FL[x.code] || x.code) + ': ' + nocode(x.txt)).join('; ')}", tag='optc-flags')
rep('mod', """'</p><p class="p7-banner">DUMMY DATA – FOR DEMONSTRATION ONLY</p></div>""", """'</p></div>""", tag='rpt-banner')
rep('mod', "' actions · cost bearer ' + r.bearer)", "' actions · cost bearer ' + (r.bearer === 'CONTRACTOR' ? 'Contractor' : 'Employer'))", tag='rpt-bearer2')
rep('mod', "kp('Bearer', r.bearer)", "kp('Bearer', r.bearer === 'CONTRACTOR' ? 'Contractor (8.7)' : 'Employer')", tag='rpt-bearer')
rep('mod', "'. Gap analysis<small>CR-03…CR-11 · norm basis per front</small></h2>'", "'. Gap analysis<small>norm basis per front</small></h2>'", tag='rpt-gap-h')
rep('mod', """{f: c.n ? (v) => (typeof v === 'number' ? (Math.abs(v) < 10 ? num(v, 2) : num(v)) : esc(v == null ? '–' : v)) : (v) => esc(v == null ? '–' : String(v).replace('WP-C-F20-', ''))}""",
    """{f: c.n ? (v) => (typeof v === 'number' ? num(v, c.dp || 0) : esc(v == null ? '–' : v)) : c.dt ? (v) => (v ? f.d(v) : '–') : (v) => esc(v == null || v === '' ? '–' : String(v).replace('WP-C-F20-', ''))}""", tag='rpt-gap-fmt')
rep('mod', "{l: 'Feasible', k: 'feasible'}, {l: 'Cost USD M', n: 1, k: 'cost_usd', f: (v) => usd(+v)}",
    "{l: 'Feasible', k: 'feasible', f: (v) => (String(v).toUpperCase() === 'TRUE' ? 'Yes' : 'No')}, {l: 'Cost USD M', n: 1, k: 'cost_usd', f: (v) => usd(+v)}", tag='rpt-feas')
rep('mod', """<p>Norms: dim_norm (P1 template, INDICATIVE) unless edited; correction factors P1 CF-01…CF-13; rates: labour all-in = BAC ÷ BAC MH of the CA (yard) and K1 hook-up & commissioning (offshore); vessels: dim_vessel; delay damages: dim_section. ' +
    'Formulas, parameters and assumptions A-RCV-01…: see the Recovery methodology document.</p>""",
    """<p>Norms: indicative productivity norms unless edited in the norm calculator; correction factors from the recovery methodology; rates: labour all-in = BAC ÷ BAC MH of the control account (yard) and K1 hook-up & commissioning (offshore); vessels: vessel register; delay damages: contract sections. ' +
    'Formulas, parameters and assumptions: see the Recovery methodology document.</p>""", tag='rpt-basis')

pathlib.Path(dst).write_text(t, encoding='utf-8')
print('P8 fixes applied: %d edits -> %s %d bytes' % (N, pathlib.Path(dst).name, len(t.encode('utf-8'))))
