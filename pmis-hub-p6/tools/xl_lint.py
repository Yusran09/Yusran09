"""Structural OOXML lint for the styled exports (the things Excel repairs or refuses): part list and content types,
worksheet child order, style indices and counts, row/cell order, merges, defined names, sheet names, footer length."""
import sys, zipfile, re, pathlib
import xml.etree.ElementTree as ET
N = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
ORDER = ['sheetPr', 'dimension', 'sheetViews', 'sheetFormatPr', 'cols', 'sheetData', 'sheetCalcPr', 'sheetProtection', 'protectedRanges', 'scenarios',
         'autoFilter', 'sortState', 'dataConsolidate', 'customSheetViews', 'mergeCells', 'phoneticPr', 'conditionalFormatting', 'dataValidations',
         'hyperlinks', 'printOptions', 'pageMargins', 'pageSetup', 'headerFooter']
def col2n(c):
    n = 0
    for ch in c: n = n * 26 + ord(ch) - 64
    return n
def cell(ref):
    m = re.match(r'^([A-Z]+)(\d+)$', ref); return col2n(m.group(1)), int(m.group(2))
bad = 0
for f in sorted(pathlib.Path(sys.argv[1]).glob('*.xlsx')):
    errs = []
    z = zipfile.ZipFile(f); names = z.namelist()
    ct = z.read('[Content_Types].xml').decode()
    for need in ['_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml']:
        if need not in names: errs.append('missing ' + need)
    st = ET.fromstring(z.read('xl/styles.xml'))
    cnt = {}
    for tag in ['numFmts', 'fonts', 'fills', 'borders', 'cellXfs', 'cellStyleXfs']:
        el = st.find(N + tag)
        if el is None: continue
        k = len(list(el)); cnt[tag] = k
        if int(el.get('count', k)) != k: errs.append('%s count %s != %d' % (tag, el.get('count'), k))
    nf = {int(x.get('numFmtId')) for x in (st.find(N + 'numFmts') if st.find(N + 'numFmts') is not None else [])}
    for i, xf in enumerate(st.find(N + 'cellXfs')):
        if int(xf.get('fontId')) >= cnt['fonts'] or int(xf.get('fillId')) >= cnt['fills'] or int(xf.get('borderId')) >= cnt['borders']: errs.append('xf %d index out of range' % i)
        n = int(xf.get('numFmtId'))
        if n >= 164 and n not in nf: errs.append('xf %d numFmt %d undefined' % (i, n))
        al = xf.find(N + 'alignment')
        if al is not None and al.get('indent') and al.get('horizontal') not in ('left', 'right', 'distributed'): errs.append('xf %d indent without left/right' % i)
    wb = ET.fromstring(z.read('xl/workbook.xml'))
    sheets = wb.find(N + 'sheets')
    sn = [s.get('name') for s in sheets]
    for s in sn:
        if len(s) > 31 or re.search(r'[\\/?*\[\]:]', s) or s != s.strip() or s.startswith("'"): errs.append('bad sheet name %r' % s)
    if len({s.lower() for s in sn}) != len(sn): errs.append('duplicate sheet names')
    order_wb = [c.tag.replace(N, '') for c in wb]
    if order_wb != sorted(order_wb, key=lambda t: ['fileVersion', 'workbookPr', 'bookViews', 'sheets', 'definedNames', 'calcPr'].index(t)): errs.append('workbook order %s' % order_wb)
    for i, s in enumerate(sn):
        p = 'xl/worksheets/sheet%d.xml' % (i + 1)
        if p not in names or ('/' + p) not in ct: errs.append('sheet part/content type missing ' + p); continue
        ws = ET.fromstring(z.read(p))
        kids = [c.tag.replace(N, '') for c in ws]
        if [k for k in kids if k not in ORDER] or kids != sorted(kids, key=ORDER.index): errs.append('%s child order %s' % (s, kids))
        prev_r = 0
        for row in ws.find(N + 'sheetData'):
            r = int(row.get('r'))
            if r <= prev_r: errs.append('%s row order %d' % (s, r))
            prev_r = r; prev_c = 0
            for c in row:
                cc, rr = cell(c.get('r'))
                if rr != r or cc <= prev_c: errs.append('%s cell order %s' % (s, c.get('r')))
                prev_c = cc
                if int(c.get('s', 0)) >= cnt['cellXfs']: errs.append('%s style index %s' % (s, c.get('r')))
                v = c.find(N + 'v')
                if v is not None and c.get('t') is None:
                    try: float(v.text)
                    except Exception: errs.append('%s non-numeric v %s' % (s, c.get('r')))
        mc = ws.find(N + 'mergeCells')
        if mc is not None:
            if int(mc.get('count')) != len(list(mc)): errs.append('%s merge count' % s)
            seen = set()
            for m in mc:
                a, b = m.get('ref').split(':'); (c1, r1), (c2, r2) = cell(a), cell(b)
                for rr in range(r1, r2 + 1):
                    for cc in range(c1, c2 + 1):
                        if (rr, cc) in seen: errs.append('%s merge overlap' % s)
                        seen.add((rr, cc))
        hf = ws.find(N + 'headerFooter')
        if hf is not None:
            for x in hf:
                if len(x.text or '') > 255: errs.append('%s footer > 255' % s)
    for d in (wb.find(N + 'definedNames') if wb.find(N + 'definedNames') is not None else []):
        if not re.match(r"^'.+'!\$[A-Z]+\$\d+:\$[A-Z]+\$\d+$|^'.+'!\$\d+:\$\d+$", d.text or ''): errs.append('defined name %s %r' % (d.get('name'), d.text))
    print('%-58s %s' % (f.name, 'OK' if not errs else 'FAIL ' + '; '.join(errs[:4])))
    bad += bool(errs)
print('files with problems:', bad)
