"""Summarise styled exports: title/context, header, per-column number formats, fills used, freeze, filter, merges, names."""
import sys, pathlib, warnings, datetime, collections
from openpyxl import load_workbook
for f in sorted(pathlib.Path(sys.argv[1]).glob('*.xlsx')):
    with warnings.catch_warnings(record=True) as w:
        warnings.simplefilter('always')
        wb = load_workbook(f)
    print('=' * 100); print(f.name, '| sheets:', wb.sheetnames, '| warnings:', [str(x.message)[:80] for x in w])
    dn = []
    for ws in wb.worksheets:
        for k, v in ws.defined_names.items(): dn.append((ws.title, k, v.attr_text))
    if dn: print('  names:', dn[:6])
    for ws in wb.worksheets[: int(sys.argv[2]) if len(sys.argv) > 2 else 3]:
        print('  --', ws.title, '| dims', ws.dimensions, '| freeze', ws.freeze_panes, '| filter', ws.auto_filter.ref, '| merges', [str(m) for m in ws.merged_cells.ranges][:4], '| print titles', ws.print_title_rows)
        print('     A1:', ws['A1'].value, '| fill', ws['A1'].fill.fgColor.rgb, '| font', ws['A1'].font.color.rgb if ws['A1'].font.color else None, ws['A1'].font.sz)
        print('     A2:', ws['A2'].value)
        hdr = [c.value for c in ws[3]]
        print('     hdr:', hdr, '| fill', ws['A3'].fill.fgColor.rgb)
        fmts = []
        for j, c in enumerate(ws[4] if ws.max_row >= 4 else []):
            fmts.append((hdr[j] if j < len(hdr) else j, c.number_format, type(c.value).__name__))
        print('     row4 fmts:', fmts)
        fills = collections.Counter(); fonts = collections.Counter(); dates = 0
        for row in ws.iter_rows(min_row=4, max_row=ws.max_row):
            for c in row:
                if c.fill and c.fill.fill_type == 'solid': fills[c.fill.fgColor.rgb] += 1
                if c.font and c.font.color is not None and c.font.b: fonts[c.font.color.rgb] += 1
                if isinstance(c.value, datetime.datetime): dates += 1
        print('     fills:', dict(fills.most_common(12)), '| bold font colours:', dict(fonts.most_common(6)), '| date cells:', dates)
        last = ws.max_row
        print('     last row', last, ':', str(ws.cell(last, 1).value)[:220])
        print('     widths:', {k: round(v.width, 1) for k, v in list(ws.column_dimensions.items())[:12]})
