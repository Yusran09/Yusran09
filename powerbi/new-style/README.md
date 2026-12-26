# PMIS new style

HTML measures for the executive summary page, on a 1600 × 900 canvas. Each file is one
self-contained measure: it uses no table and no other measure.

| Block | File | X | Y | Width | Height |
|---|---|---|---|---|---|
| Page navigator | `Page_Navigator.dax` | 0 | 0 | 200 | 900 |
| Page header | `Page_Header.dax` | 200 | 0 | 1400 | 64 |
| Facility panel, onshore oil and gas | `Facility_Panel.dax` | 1081 | 244 | 503 | 640 |

`canvas_reference.png` has the size and position of every block, and three other arrangements.
`preview.png` shows the page. Everything except the navigator and the header is sample data.

## Apply

1. Format page > Canvas settings > Custom: width 1600, height 900.
   Canvas background: `#F2F5F8`, transparency 0.
2. Navigator and header: open the existing measure, delete all of it, paste the whole file.
   Facility panel: New measure, paste the whole file, put it in an HTML Content visual.
3. Format visual > General > Properties: enter the size and position from the table, padding 0.
   Under General, turn off the title and the background.

## Notes

- Navigator: for another page, copy the measure and change `_Active`. HTML cannot switch pages,
  so page buttons still go on top. Their positions are in the comment at the top of the file.
- Header: "Current page" is now the title. Room is left for two slicers, positions in the comment.
- Facility panel: replace the sample numbers at the top with your own measures (0 to 100).

Tested in the HTML Content visual (four builds), with Arial in place of Segoe UI, and with a
visual padding of 0 to 10 px.
Not tested in Power BI Desktop.
