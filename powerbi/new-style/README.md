# PMIS new style

HTML measures for the executive summary page, on Power BI's standard 16:9 canvas (1280 × 720).
Each file is one measure.

| Block | Measure | File | X | Y | Width | Height |
|---|---|---|---|---|---|---|
| Page navigator | your existing one | `Page_Navigator.dax` | 0 | 0 | 176 | 720 |
| Page header | your existing one | `Page_Header.dax` | 176 | 0 | 1104 | 52 |
| Overall progress | `Overall Progress HTML` | `Overall_Progress.dax` | 188 | 64 | 216 | 184 |
| Performance index | `EVM Status HTML` | `EVM_Status.dax` | 416 | 64 | 216 | 184 |
| Cost status index | `Cost Forecast HTML` | `Cost_Status_Index.dax` | 644 | 64 | 216 | 184 |
| Delay notice | `Delay Notice HTML` | `Delay_Notice.dax` | 872 | 64 | 216 | 184 |
| Facility animation | `Facility_Panel_HTML` | `Facility_Panel.dax` | 1100 | 64 | 168 | 184 |
| S-curve | `Engineering S-Curve Trend` | `S_Curve.dax` | 188 | 260 | 1080 | 448 |

Width check: menu 176 + 12 + four cards 864 + facility 168 + four gaps 48 + 12 = 1280.

The content of every block follows the size of its visual. For another 16:9 canvas, multiply every
number in the table: by 1.25 for 1600 × 900, by 1.5 for 1920 × 1080.

`canvas_reference.png` has the size and position of every block, and three ways to add more blocks
next to the S-curve. `preview.png` shows the page with sample data. `cards_animation.gif` shows the
four cards: opening, discipline tab, Summary side and hover. `facility_animation.gif` shows the
movement of the facility panel.

## Apply

1. Format page > Canvas settings > Type: 16:9. That is 1280 × 720.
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

## How to read the pictures

| Card | Picture |
|---|---|
| Overall progress | Ring: earned. Dark mark: plan. Coloured part of the ring: the gap between the two, red when behind, teal when ahead. The icon follows the tab: checklist, engineering drawing, material, site helmet |
| Performance index | CPI and SPI matrix. The crossing is 1.00. Up is better cost, right is better schedule. The edge is 0.20 away, values beyond it stay on the edge |
| Cost status index | BAC and EAC as columns on one scale from zero. Dashed line: BAC. Red: the part of EAC above BAC. Green: what is left below BAC |
| Delay notice | Schedule. Dark dashed line: planned finish. Red dashed line: 30 days later, the critical limit in the status rules. The milestone sits at the critical path delay in between |

The pictures use the same measures as the figures next to them. The blue bars in the schedule are
drawing only and show no value.

## Notes

- Motion: the figures are right from the first frame. The pictures build up once, in about one second,
  when the page opens or the visual refreshes. After that only one point per card pulses slowly, and
  only when the status needs attention. A card with a good status stands still. On the cards with a
  Summary side the picture plays once more when the pointer is on the card. In print, and when
  animation effects are turned off in Windows, nothing moves.
- Cards: status limits and summary texts are the same as in the original measures. The Summary side
  no longer repeats the figures that are already on the front.
- S-curve: the calculation is the same. The period bars have their own strip below the curve, on the
  same time axis. The cut-off point pulses slowly when progress is behind plan. For procurement or
  construction, change `_Title`, the two measures and the date table.
- Navigator: for another page, copy the measure and change `_Active`. HTML cannot switch pages,
  so page buttons still go on top. Their positions are in the comment at the top of the file.
- Header: "Current page" is now the title. Room is left for two slicers, positions in the comment.
- The S-curve needs the HTML Content visual that runs scripts. The Summary links and the discipline
  tabs need the version that allows form controls. In the lite version the front of each card still shows.

Tested in the HTML Content visual (four builds), with Arial in place of Segoe UI, and with a
visual padding of 0 to 10 px. The cards were compared with the original measures on 3,771 sets of
values, their pictures with the figures on 629 points, the S-curve on 16 data situations. At
1280 × 720, 1600 × 900, 1920 × 1080 and several other visual sizes, no text is cut or touches a picture.

All blocks together keep the browser's main thread about 0.1% busy. Measured in Chromium.

Not tested in Power BI Desktop.
