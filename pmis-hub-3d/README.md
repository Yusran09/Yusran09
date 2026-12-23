# ADH PMIS Hub – 3D model, section buttons and look

Source of the 1.8 layer of the ADH PMIS Hub, the single-file front end of the project's Apps Script Web App. It adds three things to the screened P8 hub:

1. **3D model** (menu: Overview › 3D model): the FPSO with its subsea field and the onshore facilities, generated from the project data and connected to it both ways. Click an object and its progress appears; choose a record in a table and the camera flies to the object.
2. **Section buttons** on every page: one button per section instead of one long scroll. 21 pages, 93 sections. The first section of a page holds its figures and its main chart and fits one screen.
3. **The look**: colours, corners, tiles and plain words for the whole hub, see *Colours and look*.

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
| `src/palette.css` | Colour values and corner sizes, light and dark. The build writes them into every token block of the hub |
| `src/look.css` | Menu, bars, buttons, tabs and indicator tiles |
| `src/words.txt` | Wording: `text in the hub ⇒ text shown`, one per line, each must match exactly once |
| `src/model.css` | Styles of the 3D page |
| `src/m3/render.js` | Draws the picture on the processor: surfaces, sun shadow, soft corner shading, transparent parts, lines, outline, picking. No WebGL, no external library |
| `src/m3/engine.js` | Camera, object states, pointer and keyboard, picture size and quality, helpers (web workers) |
| `src/m3/geom.js`, `math.js` | Mesh builder and vector functions |
| `src/m3/fpso.js` | Hull, living quarters, turret, topsides modules, equipment and piping |
| `src/m3/field.js` | Mooring, risers, subsea field, wells, export pipeline, onshore facility, LNG train |
| `src/m3/bind.js` | Project data → model: progress, dates, float, blocks, purchase orders, weights, lifts |
| `src/m3/page.js`, `theme.js` | The page: panel, colour modes, colour key, names, direction cube, schedule strip, views, layers, print, saved picture |
| `tools/build.sh` | The build with all checks |
| `tools/d3_build.py` | Adds the layer to a hub file (text in, text out) |
| `tools/d3_gates.py` | Release gates |
| `tools/d3_testdata.py` | Test data with the project coding |
| `tools/d3_sections.py`, `d3_act_sections.py`, `d3_act_model.py`, `d3_compare.py`, `d3_common.py` | Browser tests |
| `docs/3D_Section_Catatan.md` | Notes (Indonesian) |

## Colours and look

The colours follow the paint schedule of a vessel, so each one has one job:

| Colour | Used for |
|---|---|
| Primer grey, white | Page and cards |
| Graphite | Text, menu, main buttons, "actual" in every chart |
| Crane yellow | "You are here" and "selected", nothing else |
| Red, amber, green | Status, always with a symbol and a word or figure |
| Eight chart colours in a fixed order | Phases, disciplines, contracts |

To change a colour, edit its value in `src/palette.css` and build again. The build measures the contrast of both themes and stops when a text or status colour gets too weak. The chart colours were checked for colour-blind readers in both themes.

Table names and rule numbers stay in the explanations of the figures (hover or tap an indicator); headings and buttons use plain words.

## Print and PDF

The print button of a page prints all of its sections, on A4 landscape, whatever section is open. `sections.js` opens the sections, draws the rows of long tables that are normally drawn while scrolling, and puts everything back afterwards. A table prints its first 60 rows (`ROWS`) and says how many there are; the Excel export holds all of them. A table that is wider than the paper is scaled down.

## How the 3D page is laid out

- **Top**: what the colours mean (Construction, Progress, SPI, Delay, Float, Weight, Discipline) and the tools.
- **Scene**: solid = built, red hatch = should be built by now, outline = to come. Names carry the figure of the chosen mode. The cube turns the view to a side.
- **Colour key** below the scene: figures per class; a click shows only that class.
- **Panel** at the right: areas with actual against plan, sorted by area or by the figure of the mode; a click opens the area.
- **Schedule strip** at the bottom: drag the yellow handle to see the vessel on another date, forecast or baseline.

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

## How the picture is drawn

Release 1.7 drew the model with WebGL. When the graphics process of a browser stops, Chrome restores a WebGL scene once and then blocks 3D for the whole site, so the scene stayed white. Since 1.7.1 the model does not use the graphics card at all:

- `render.js` computes every pixel on the processor and puts the finished picture into a normal 2D canvas.
- While something moves, the picture is only as large as the device can draw smoothly. When it stands still, it is drawn at full size, gets its soft corner shading, and eight slightly shifted pictures are averaged for smooth edges. After that nothing runs until something changes.
- Helpers (web workers) each draw one strip of the picture. They only make it faster. The first pictures, saved and printed pictures, and every picture of a browser that refuses helpers are drawn by the page itself. A helper that has an error or does not answer within some seconds is dropped, and the page goes on without helpers.
- `HUB.out.model.E.info()` in the browser console tells how the pictures are made: number of helpers, time per strip, picture size.

## Build

```bash
cp /path/to/ADH_PMIS_Hub_P8.html.txt in/         # the released P8 hub, or build it in ../pmis-hub-p8
PY=python3 NODE=node ESBUILD=esbuild bash tools/build.sh
```

The build stops at the first failure. Gates: size under 1000 KB; `API_URL` line and settings block identical to the input; all page modules kept; both calculation libraries byte for byte; new styles use defined tokens only (the five steps of the progress colour scale are the one documented exception); contrast of both themes; headings without table names or rule numbers; no phase references, rule IDs or demo wording in new strings; no outside address; the 3D module unpacks, is valid and uses no WebGL; every page has buttons and every card in the map exists. Then the P7 and P8 gates and the 66 unit tests of `recovery_calc`.

To stay under the size limit the 3D module is gzip-packed inside the file and unpacked on the first visit, and the readable layers of P7 and P8 are minified. Their calculation libraries are left as they are.

## Tests

The browser tests run without a graphics card and with WebGL switched off; only `crash` starts a graphics process, to stop it. The tools sign in to a local mock Web App on port 8788; the hub test copy points at localhost only. `P6_WORK` is the work area described in `../pmis-hub-p6/README.md`.

```bash
python3 -I tools/d3_testdata.py <P8 test data set> <new folder>/ADH_FPSO_Master_Dataset
export P6_WORK=<work area> D3_DS=<new folder>/ADH_FPSO_Master_Dataset
H=build/ADH_PMIS_Hub_3D.html
D3_SIZE=1536x730 python3 -I tools/d3_sections.py $H build/test/shots d-light "executive;progress;schedule"   # ▲ = taller than the window
python3 -I tools/d3_act_model.py $H mouse          # also: touch, read, state, keys, print
python3 -I tools/d3_act_model.py $H crash          # the graphics process stops five times; also: refused, silent, broken, stopped (helpers), frame, csp (nested frames as in Apps Script)
python3 -I tools/d3_act_sections.py $H nav         # also: filter, print, phone
D3_SIZE=1920x917 python3 -I tools/d3_act_sections.py $H fit   # every section fits the window, with real scroll bars
python3 -I tools/d3_compare.py ../pmis-hub-p8/build/real/ADH_PMIS_Hub_P8.html $H "executive;cost;recovery"
python3 -I tools/d3_common.py                      # stops the mock
```

The test data are synthetic. They check layout, wording and behaviour, not project figures.
