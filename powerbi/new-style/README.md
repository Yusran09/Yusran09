# PMIS new style

HTML measures for the executive summary page, on a 1600 × 900 canvas. Each file is one measure.

| Block | Measure | File | X | Y | Width | Height |
|---|---|---|---|---|---|---|
| Page navigator | your existing one | `Page_Navigator.dax` | 0 | 0 | 200 | 900 |
| Page header | your existing one | `Page_Header.dax` | 200 | 0 | 1400 | 64 |
| Overall progress | `Overall Progress HTML` | `Overall_Progress.dax` | 216 | 80 | 261 | 230 |
| Performance index | `EVM Status HTML` | `EVM_Status.dax` | 493 | 80 | 261 | 230 |
| Cost status index | `Cost Forecast HTML` | `Cost_Status_Index.dax` | 770 | 80 | 261 | 230 |
| Delay notice | `Delay Notice HTML` | `Delay_Notice.dax` | 1047 | 80 | 261 | 230 |
| Facility animation | `Facility_Panel_HTML` | `Facility_Panel.dax` | 1324 | 80 | 260 | 230 |
| S-curve | `Engineering S-Curve Trend` | `S_Curve.dax` | 216 | 326 | 1368 | 558 |

`canvas_reference.png` has the size and position of every block, and three ways to add more blocks
next to the S-curve. `preview.png` shows the page with sample data. `facility_animation.gif` shows
the movement of the facility panel.

## Apply

1. Format page > Canvas settings > Custom: width 1600, height 900.
   Canvas background: `#F2F5F8`, transparency 0.
2. Open the existing measure, delete all of it, paste the whole file. The measure names are the same.
   If you do not have `Facility_Panel_HTML` yet: New measure, paste, put it in an HTML Content visual.
3. Format visual > General > Properties: enter the size and position from the table, padding 0.
   Under General, turn off the title and the background.

## What each block reads

| Block | Measures and columns |
|---|---|
| Overall progress | `[Overall Earned %]` `[Overall Planned %]` `[Engineering Earned %]` `[Procurement Earned %]` `[Construction Earned %]` |
| Performance index | `[CPI.]` `[SPI.]` `[CV%]` `[SV%]` |
| Cost status index | `[BAC]` `[EAC]` `[VAC]` `[TCPI]`, shown in billions |
| Delay notice | `[Critical Path Delay Days]` `[Open Delay Events]` `[Total Cost Impact Delay]` `[Total Delay Days]` |
| S-curve | `[PMIS Cut-Off Date]` `[ENG Periodic Plan]` `[ENG Periodic Actual]` `'S-Curve Engineering'[Date]` |

The navigator, the header and the facility animation read no table and no measure.

## Notes

- Cards: status limits and summary texts are the same as in the original measures. The Summary side
  no longer repeats the figures that are already on the front.
- S-curve: the calculation is the same. The period bars have their own strip below the curve, on the
  same time axis. For procurement or construction, change `_Title`, the two measures and the date table.
- Navigator: for another page, copy the measure and change `_Active`. HTML cannot switch pages,
  so page buttons still go on top. Their positions are in the comment at the top of the file.
- Header: "Current page" is now the title. Room is left for two slicers, positions in the comment.
- The S-curve needs the HTML Content visual that runs scripts. The Summary links and the discipline
  tabs need the version that allows form controls. In the lite version the front of each card still shows.

Tested in the HTML Content visual (four builds), with Arial in place of Segoe UI, and with a
visual padding of 0 to 10 px. The cards were compared with the original measures on 3,771 sets of
values, the S-curve on 16 data situations.
Not tested in Power BI Desktop.
