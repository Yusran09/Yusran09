# ADH PMIS Hub – ask the project, 3D model, section buttons and look

Source of the 1.11 layer of the ADH PMIS Hub, the single-file front end of the project's Apps Script Web App. It adds four things to the screened P8 hub:

1. **Ask the project**: a microphone on every page. Say, type or choose one of 36 locked questions, in Indonesian or English. The answer appears at once, with figures from the project tables, and is read aloud. See *Ask the project*.
2. **3D model** (menu: Overview › 3D model): the FPSO with its subsea field and the onshore facilities, generated from the project data and connected to it both ways. Click an object and its progress appears; choose a record in a table and the camera flies to the object. Open an area to see it in full detail, list what it holds, cut through it or walk around inside. Eight statistics colour the model and rank the areas. One click on Exposure shows every section, area, block and equipment item that is late, and flies to the worst ones. A briefing reads the status of the project, a section, an area or one tag aloud while the model shows it.
3. **Section buttons** on every page: one button per section instead of one long scroll. 21 pages, 93 sections. The first section of a page holds its figures and its main chart and fits one screen.
4. **The look**: colours, corners, tiles and plain words for the whole hub, see *Colours and look*.

| Route | Page |
|---|---|
| `#/model` | Whole vessel |
| `#/model/<area>` | One area, e.g. `F20-M03` (module) or `F10-Z03` (hull zone) |
| `#/model/<area>?tag=…` · `?block=…` · `?part=…` | One equipment tag, hull block or part of that area |
| `#/model/<area>?inside=1` | Standing inside that area |
| `#/model?mode=…` | `model` (design model, the default), or colour by `built`, `prog`, `spi`, `delay`, `float`, `weight` or `disc` |
| `#/model?view=…` | Start view, e.g. `field` (subsea) or `shore` (onshore) |
| `#/model?show=exposure` | Everything that is late |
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
| `src/m3/fpso.js` | The whole vessel in a light drawing: hull, living quarters, turret, topsides modules, equipment and piping |
| `src/m3/area.js`, `plant.js`, `hull.js` | One area in full detail: topsides module; equipment, pipework, electrical and safety; tanks, engine room, bow, living quarters, turret, pipe rack, flare |
| `src/m3/kit.js` | Parts seen from close by: rolled steel, gratings, handrails, flanged pipework, valves by type, instruments, cable ladders, tag boards |
| `src/m3/walk.js` | Floors and obstacles of an area, taken from the drawn triangles, and the best place to stand |
| `src/m3/field.js` | Mooring, risers, subsea field, wells, export pipeline, onshore facility, LNG train |
| `src/m3/bind.js` | Project data → model: progress, dates, float, blocks, purchase orders, weights, lifts |
| `src/m3/page.js`, `theme.js` | The page: panel, colour modes, colour key, names, direction cube, schedule strip, views, layers, section, print, saved picture |
| `src/m3/contents.js` | Contents of an area: levels, groups, items, record of an item |
| `src/m3/inside.js` | Going inside: walking, looking, stairs, plan, touch pad |
| `src/m3/stats.js` | The eight statistics |
| `src/m3/expo.js` | Exposure: the four lists of what is late, the frame around one of them, the round, the workbook |
| `src/m3/brief.js`, `say.js` | Status of a place in sentences, and the strip that reads them with the model |
| `src/mic.js` | The microphone button in the header; loads the question panel on the first click |
| `src/talk/ask.js`, `src/ask.css` | The question panel: listening, typing, list of questions, answer |
| `src/talk/match.js` | The locked questions, the words that lead to them, contracts, areas and tags |
| `src/talk/answers.js` | One answer per question, computed by the modules of the pages |
| `src/talk/listen.js`, `speech.js`, `voice.js`, `words.js` | Speech to text, reading aloud, voice settings, numbers and abbreviations the way they are said |
| `src/unzip.js` | Unpacks the page modules on the first visit |
| `tools/build.sh` | The build with all checks |
| `tools/d3_build.py` | Adds the layer to a hub file (text in, text out) |
| `tools/d3_pack.py` | Packs page modules into the file |
| `tools/d3_gates.py` | Release gates |
| `tools/d3_testdata.py`, `d3_teststats.py` | Test data with the project coding, and the tables of the statistics |
| `tools/d3_sections.py`, `d3_act_sections.py`, `d3_act_model.py`, `d3_act_detail.py`, `d3_compare.py`, `d3_common.py` | Browser tests |
| `tools/d3_act_voice.py`, `d3_speech.js`, `d3_questions.txt` | Tests of the questions and the voice, with a simulated microphone and simulated voices |
| `tools/d3_act_expo.py`, `d3_late.py` | Test of the exposure against a count from the tables that uses no code of the hub |
| `docs/Daftar_Pertanyaan.md` | The locked questions with their figures, source tables and rules (Indonesian) |
| `docs/3D_Section_Catatan.md` | Notes (Indonesian) |

## Ask the project

| Step | What happens |
|---|---|
| Click the microphone | The panel opens beside the page and listens. On the first use it asks before it listens |
| Say, type or choose | Words lead to one of the locked questions. Without a clear winner the three closest ones are offered; nothing is guessed |
| Answer | Indicators, sentences, a list with bars, and a chart where it helps. The sentences are read aloud unless the speaker is off |
| Open the page | Goes to the page that owns the figures |

- The contract filter applies. A contract named in the question wins over the filter.
- A module, a section, an area or a tag number can be asked for by name, also when spelled ("ka dua satu nol satu a"). If several match, the panel shows the choice.
- An answer uses the same calculation as its page. Where a page weighs its items in its own way, the answer names the basis, so 98.9% by purchase order value and 80.6% on the S-curve do not sound like a contradiction. A list that does not hold all contracts is named as such.
- A role without cost data gets no amounts, in any answer.

The questions, their parameters, source tables and the rules behind the highlights are in `docs/Daftar_Pertanyaan.md`. The build stops when a question has no answer or is missing in that list.

**Speech.** Every sentence has two forms: the one on the screen is exact and in the words of a report, the one that is read is worded the way a colleague would say it, with rounded figures. The voice gets several sentences in one breath, so it reads on without gaps; the caption follows by the word marks of the voice, or by the pace measured with its first sentence. Reading aloud uses a voice of the device by default, the most natural one it has. Voices that send the text to a service of the browser are marked and used only when somebody chooses one; when such a voice sounds clearly more natural, the hub offers it once per language. Listening uses the speech recognition of the browser: Chrome and Edge have it, and send the recorded speech to their own service to turn it into text. The panel says so before the first use. Where a browser has no recognition or the microphone is blocked, typing and the list work the same way.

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

- **Top**: what the model shows (Model, Construction, Progress, SPI, Delay, Float, Weight, Discipline), the button Exposure, and the tools: views, layers, open hull, section, go inside, whole vessel, panel.
- **Scene**: the design model in its discipline colours. In the mode Construction: solid = built, red hatch = should be built by now, outline = to come. Names carry the figure of the chosen mode. The cube turns the view to a side.
- **Colour key** below the scene: figures per class; a click shows only that class.
- **Panel** at the right: areas with actual against plan, sorted by area or by the figure of the mode; statistics; the record of the opened area.
- **Schedule strip** at the bottom: drag the yellow handle to see the vessel on another date, forecast or baseline.

### Going into the model

| Step | What happens |
|---|---|
| Vessel › area | A click on the model, a name or a row opens the area. Its light drawing is replaced by the detailed one |
| Area › level | Tab Contents: a level cuts the area open above it |
| Level › group › item | Equipment, piping, electrical and instruments, structure, safety; every item of the tag register has its own object and its own record: supply, installation, activities, inspection |
| Item | Zoom, show only, hide. Parts in front of the item are cut away |
| Go inside | Walk with W A S D or the arrow keys, drag to look, double-click to go to a place, arrows in the bar for the next deck, a small plan with your place. On a phone a touch pad. Walls and equipment stop you, stairs take you up |
| Section | A cut along one of three directions, moved with a slider, from either side, for the whole model or the opened area |

### Exposure

One click on Exposure keeps the colours only where open work is forecast after its baseline; all else becomes a shadow. The panel lists it, longest delay first, and a spoken round flies to the worst ones while a frame closes around each of them. A second click, or Escape, brings back the view, colours and date from before.

| List | Late means | Days |
|---|---|---|
| Sections, areas | Work is still open and the forecast finish is after the baseline finish | Forecast finish minus baseline finish |
| Blocks | A module that is not lifted in, a hull block that is not erected | Planned lift-in or forecast erection minus baseline |
| Equipment | Installation of a tag is forecast after its baseline; else its order is delivered late, or after the date it is needed | Installation, else delivery. Valves and instruments: one row per order |

- A row, a name tag or a click on the model puts one of them into the frame, with its record: dates, float, main driver, purchase order.
- The colour key counts the four delay classes; a click on one shows only that class.
- The head shows the slip of the key milestone and, for a role with cost data, the delay damages exposure of the contract sections.
- Export to Excel writes the four lists as four sheets. Save picture keeps the model as it is shown.
- The round: the worst area of the three worst sections, the worst lift, the blocks, three equipment items in other areas, then what it means for the project.

### Briefing

The button Briefing in the toolbar, or the speaker in the panel, reads the status aloud, sentence by sentence, in a strip below the model. The model takes the colours of the sentence that is read: progress, delay, float, the disciplines behind plan. At the end everything is as it was before.

| Choice | What is read |
|---|---|
| Status of this place | What is open now: project, section, area, group or tag |
| Areas that need attention | A round: the camera goes to each of them, the largest gap first. A click on the model ends it |
| All sections, one by one · All areas of a section | The same as a round through the project or one section |
| Speak when I select something | Every selection is read |
| Copy the text | The status as text, for a report or a message |

Space pauses and goes on, Escape ends. The buttons of the strip go one sentence, or one area in a round, back or forward.

### Statistics

| Statistic | Same figure as the page | By discipline |
|---|---|---|
| Installed quantities | Yard fabrication | yes |
| Manhours and productivity | Productivity | yes |
| Inspection records | Completion & handover | |
| Punch items | Completion & handover | |
| Welding | weekly weld tests | |
| Documents | Engineering | yes |
| Purchase orders | Procurement & long-lead | |
| Items and weight | tag register | |

A click on a statistic colours the model by it, breaks it down and ranks the areas, worst first. It works for the project, a facility, an area and a contract. A table that is not in the workbook is named as missing; nothing is estimated in its place.

## How the model gets its data

There is no 3D file to maintain. The model is generated when the page opens, from the tables the hub already reads:

| Object | Comes from | Recognised by |
|---|---|---|
| Hull zones and blocks | areas of `F10`, block list | area name (cargo, engine room, turret, living quarters …), erection sequence |
| Topsides modules | module list, else areas `F20-M..` and `F20-PR` | module name (compression, separation, power …) decides the equipment type |
| Equipment | tag list | letter in the tag number (`K` compressor, `V` vessel, `E` exchanger, `P` pump …). Equipment without a place in the standard arrangement of its module gets a free place on a deck |
| Valves and instruments | tag list, by tag type | type code (`PSV`, `XV`, `LCV`, `PT` …) decides the shape; drawn at a line or a vessel where one of that type belongs |
| Mooring legs, risers, manifolds, trees, wells | tag list, by tag type | `ML`, `RSR`, `MF`, `XT`, `WEL`; the project numbers (12, 8, 3, 16) when the list has none |
| Progress, SPI, delay, float | same progress engine as the Progress page | area, discipline, tag and block of each activity |
| Weight, lift-in, purchase orders, installation | Weight, Yard, Procurement and Marine pages | module, tag and purchase order number |

Because every figure comes from the engine of the existing pages, a number in the 3D page equals the number in the tables.
The shape follows typical general arrangement drawings. It is a schematic model for progress analysis, not a survey or design model: names, numbers and figures come from the records, positions and shapes do not. That is why the page has no measuring tool, and why a valve or an instrument is not reported as installed just because it is drawn.

## How the picture is drawn

Release 1.7 drew the model with WebGL. When the graphics process of a browser stops, Chrome restores a WebGL scene once and then blocks 3D for the whole site, so the scene stayed white. Since 1.7.1 the model does not use the graphics card at all:

- `render.js` computes every pixel on the processor and puts the finished picture into a normal 2D canvas.
- While something moves, the picture is only as large as the device can draw smoothly. When it stands still, it is drawn at full size, gets its soft corner shading, and eight slightly shifted pictures are averaged for smooth edges. After that nothing runs until something changes.
- Helpers (web workers) each draw one strip of the picture. They only make it faster. The first pictures, saved and printed pictures, and every picture of a browser that refuses helpers are drawn by the page itself. A helper that has an error or does not answer within some seconds is dropped, and the page goes on without helpers.
- The whole vessel is a light drawing. An area is drawn in full detail (up to 240,000 triangles) when it is opened from close by, when its contents are listed or when somebody goes inside. The last three areas stay ready. Parts smaller than a pixel are left out, so bolts and handrails cost nothing from afar.
- A phone and a device with fewer than four processor cores get a lighter drawing with the same items.
- `HUB.out.model.E.info()` in the browser console tells how the pictures are made: number of helpers, time per strip, picture size.

## Build

```bash
cp /path/to/ADH_PMIS_Hub_P8.html.txt in/         # the released P8 hub, or build it in ../pmis-hub-p8
PY=python3 NODE=node ESBUILD=esbuild bash tools/build.sh
```

With `zopfli` in the Python environment (`pip install zopfli`) the file is about 10 KB smaller. It is optional: the file also stays under the size limit without it.

The build stops at the first failure. Gates: size under 1000 KB; `API_URL` line and settings block identical to the input; all page modules kept; both calculation libraries byte for byte; new styles use defined tokens only (the five steps of the progress colour scale are the one documented exception); contrast of both themes; headings without table names or rule numbers; no phase references, rule IDs or demo wording in new strings; no outside address; every packed module unpacks to exactly its source and is valid; the 3D page uses no WebGL; every page has buttons and every card in the map exists; every locked question has a page, an answer and a line in the list. Then the P7 and P8 gates and the 66 unit tests of `recovery_calc`.

To stay under the size limit all page modules are stored compressed inside the file, `HUB.unzip("…")`, and unpacked on the first visit. The small unpacker needs no feature of the browser. The readable layers of P7 and P8 are minified; their calculation libraries are left as they are. `d3_build.py … --no-pack` writes a readable file.

## Tests

The browser tests run without a graphics card and with WebGL switched off; only `crash` starts a graphics process, to stop it. The tools sign in to a local mock Web App on port 8788; the hub test copy points at localhost only. `P6_WORK` is the work area described in `../pmis-hub-p6/README.md`.

```bash
python3 -I tools/d3_testdata.py <P8 test data set> <folder 1>/ADH_FPSO_Master_Dataset
python3 -I tools/d3_teststats.py <folder 1>/ADH_FPSO_Master_Dataset <folder 2>/ADH_FPSO_Master_Dataset
export P6_WORK=<work area> D3_DS=<folder 2>/ADH_FPSO_Master_Dataset
H=build/ADH_PMIS_Hub_3D.html
D3_SIZE=1536x730 python3 -I tools/d3_sections.py $H build/test/shots d-light "executive;progress;schedule"   # ▲ = taller than the window
python3 -I tools/d3_act_model.py $H mouse          # also: touch, read, state, keys, print
python3 -I tools/d3_act_model.py $H crash          # the graphics process stops five times; also: refused, silent, broken, stopped (helpers), frame, csp (nested frames as in Apps Script)
python3 -I tools/d3_act_detail.py $H areas:1/3     # every area in full detail, every item drawn once; also: contents, walk, pad, section; areas with D3_DEV=mobile for the phone
D3_SCOPE=K1 python3 -I tools/d3_act_detail.py $H stats      # every statistic against the page that owns the figure; also without D3_SCOPE, and: empty (data set of folder 1)
python3 -I tools/d3_act_voice.py $H match          # 147 sentences lead to the right question; also: answers, then first (every question as the first one), panel, states, flow (the voice itself), strip, rounds, phone
D3_SCOPE=K1 python3 -I tools/d3_act_voice.py $H answers     # every answer in both languages for one contract
python3 -I tools/d3_act_expo.py $H lists           # exposure: every row against the tables; also: round, back, leave, link, phone; D3_SCOPE for one contract
python3 -I tools/d3_act_sections.py $H nav         # also: filter, print, phone
D3_SIZE=1920x917 python3 -I tools/d3_act_sections.py $H fit   # every section fits the window, with real scroll bars
python3 -I tools/d3_compare.py ../pmis-hub-p8/build/real/ADH_PMIS_Hub_P8.html $H "executive;cost;recovery"
python3 -I tools/d3_common.py                      # stops the mock
```

The test data are synthetic. They check layout, wording and behaviour, not project figures. The microphone and the voices are simulated in the tests; how well a browser understands a real voice has to be tried on the device.
