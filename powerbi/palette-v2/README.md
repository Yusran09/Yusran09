# PMIS palette v2

Colour-only update of the PMIS theme and 11 HTML measures. Each measure is named
`<original name> v2`, so the originals stay in the model for rollback.
`PMIS Cut-Off Date` has no colours and is unchanged.

## Colour roles

| Role | Colour | Replaces |
|---|---|---|
| Titles, brand, active state, **actual** in the S-curve | `#16324F` | `#1C3A5E`, `#243761`, `#EB666B` |
| Primary data, in progress, **plan** line and labels | `#0073A5` | `#56698F`, `#22A9D8` |
| Secondary bars and fills only: plan periodic, remaining forecast, IFR | `#70BBFF` | `#8AC1BD`, `#9FB0C4`, `#C9D2DE` |
| On plan, complete | `#0F8F78` | `#0F9B80` |
| Critical, behind plan | `#D94A4A` | `#D65365` |
| Watch, at risk | `#E39016` | unchanged |

- Do not use `#70BBFF` for text: contrast on white is 2.05:1.
- In the S-curve, red now means status only. It was also the actual line.
- Theme colour positions are kept, because visuals refer to theme colours by position.
  Positions 3 and 4 (`#56738F`, `#5FB3A3`) are supporting tints outside the core palette.

## Apply

1. Save a copy of the report.
2. View > Themes > Browse for themes > `PMIS_Theme.json`.
3. For each `.dax` file: New measure, paste the whole file, set the same home table
   and data category as the original.
4. In each HTML Content visual, replace the original measure with its `v2` version.
5. Check each page. Colours set by hand on a visual override the theme and need
   changing on that visual.

`before_after.png` uses sample data, not project data.
