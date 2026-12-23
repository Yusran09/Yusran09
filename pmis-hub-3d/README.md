# ADH PMIS Hub – 3D model and section buttons

Source of the 1.7 layer of the ADH PMIS Hub, the single-file front end of the project's Apps Script Web App. It adds two things to the screened P8 hub:

1. **3D model** (menu: Overview › 3D model): the FPSO with its subsea field and the onshore facilities, generated from the project data and connected to it both ways. Click an object and its progress appears; choose a record in a table and the camera flies to the object.
2. **Section buttons** on every page: one button per section instead of one long scroll. 21 pages, 104 sections.

| Route | Page |
|---|---|
| `#/model` | Whole vessel |
| `#/model/<area>` | One area, e.g. `F20-M03` (module) or `F10-Z03` (hull zone) |
| `#/model/<area>?tag=…` · `?block=…` · `?part=…` | One equipment tag, hull block or part of that area |
| `#/model?mode=…` | Colour by `built`, `prog`, `spi`, `delay`, `float`, `weight` or `disc` |
| `#/model?view=…` | Start view, e.g. `field` (subsea) or `shore` (onshore) |
| `#/<page>?s=<section>` | Any page with the asked section open, e.g. `#/progress?s=variance-table` |

> **Not in this repository, on purpose**
> - **The hub file** (`ADH_PMIS_Hub_3D.html`). Its settings block holds the Web App URL. The build reads it from `in/` and writes to `build/`; `.gitignore` keeps both folders out of git.
> - **Test PINs**, written by the mock Web App at every run.
> - **The test data set** the browser tools use (see *Tests*).

## Layout

| Path | Contents |
|---|---|
| `src/sections.js`, `sections.css` | Section buttons. `MAP` says which cards belong to which button; a card that is not in the map gets a button with its own title. The layer sets classes only and never moves a card. |
| `src/links.js` | The cube in table rows and "View in 3D" in the detail drawer |
| `src/model.css` | Styles of the 3D page |
| `src/m3/engine.js`, `math.js`, `geom.js` | WebGL 2 engine and mesh builder, no external library |
| `src/m3/fpso.js` | Hull, living quarters, turret, topsides modules, equipment and piping |
| `src/m3/field.js` | Mooring, risers, subsea field, wells, export pipeline, onshore facility, LNG train |
| `src/m3/bind.js` | Project data → model: progress, dates, float, blocks, purchase orders, weights, lifts |
| `src/m3/page.js`, `theme.js` | The page: panel, colour modes, timeline, views, layers, print, saved picture |
| `tools/build.sh` | The build with all checks |
| `tools/d3_build.py` | Adds the layer to a hub file (text in, text out) |
| `tools/d3_gates.py` | Release gates |
| `tools/d3_testdata.py` | Test data with the project coding |
| `tools/d3_sections.py`, `d3_act_sections.py`, `d3_act_model.py`, `d3_compare.py`, `d3_common.py` | Browser tests |
| `docs/3D_Section_Catatan.md` | Notes (Indonesian) |

## How the model gets its data

There is no 3D file to maintain. The model is generated when the page opens, from the tables the hub already reads:

| Object | Comes from | Recognised by |
|---|---|---|
| Hull zones and blocks | areas of `F10`, block list | area name (cargo, engine room, turret, living quarters …), erection sequence |
| Topsides modules | module list, else areas `F20-M..` and `F20-PR` | module name (compression, separation, power …) decides the equipment type |
| Equipment | tag list | letter in the tag number (`K` compressor, `V` vessel, `E` exchanger, `P` pump …) |
| Mooring legs, risers, manifolds, trees, wells | tag list, by tag type | `ML`, `RSR`, `MF`, `XT`, `WEL`; the project numbers (12, 8, 3, 16) when the list has none |
| Progress, SPI, delay, float | same progress engine as the Progress page | area, discipline, tag and block of each activity |
| Weight, lift-in, purchase orders, installation | Weight, Yard, Procurement and Marine pages | module, tag and purchase order number |

Because every figure comes from the engine of the existing pages, a number in the 3D page equals the number in the tables.
The shape follows typical general arrangement drawings. It is a schematic model for progress analysis, not a survey or design model.

## Build

```bash
cp /path/to/ADH_PMIS_Hub_P8.html.txt in/         # the released P8 hub, or build it in ../pmis-hub-p8
PY=python3 NODE=node ESBUILD=esbuild bash tools/build.sh
```

The build stops at the first failure. Gates: size under 1000 KB; `API_URL` line and settings block identical to the input; all page modules kept; both calculation libraries byte for byte; new styles use defined tokens only (the five steps of the progress colour scale are the one documented exception); no phase references, rule IDs or demo wording in new strings; no outside address; the 3D module unpacks and is valid; every page has buttons and every card in the map exists. Then the P7 and P8 gates and the 66 unit tests of `recovery_calc`.

To stay under the size limit the 3D module is gzip-packed inside the file and unpacked on the first visit, and the readable layers of P7 and P8 are minified. Their calculation libraries are left as they are.

## Tests

The browser tools sign in to a local mock Web App on port 8788; the hub test copy points at localhost only. `P6_WORK` is the work area described in `../pmis-hub-p6/README.md`.

```bash
python3 -I tools/d3_testdata.py <P8 test data set> <new folder>/ADH_FPSO_Master_Dataset
export P6_WORK=<work area> D3_DS=<new folder>/ADH_FPSO_Master_Dataset
H=build/ADH_PMIS_Hub_3D.html
D3_SIZE=1536x730 python3 -I tools/d3_sections.py $H build/test/shots d-light "executive;progress;schedule"   # ▲ = taller than the window
python3 -I tools/d3_act_model.py $H mouse          # also: touch, state, keys, print, nogl
python3 -I tools/d3_act_sections.py $H nav         # also: filter, print, phone
python3 -I tools/d3_compare.py ../pmis-hub-p8/build/real/ADH_PMIS_Hub_P8.html $H "executive;cost;recovery"
python3 -I tools/d3_common.py                      # stops the mock
```

The test data are synthetic. They check layout, wording and behaviour, not project figures.
