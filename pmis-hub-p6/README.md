# ADH PMIS Hub – P6 design layer "Tideline"

Source of the design layer for the ADH PMIS Hub P6, the single-file front end of the project's Apps Script Web App.
The build applies this layer on top of the hub file and produces the release delivered to the project. The current release is **1.4**.

The layer adds the visual language, the landing page, the oil & gas construction-site illustrations, the Executive contract progress board and variance trend matrix, the S-curve, motion and the styled Excel exports. It reads the data the hub already loads. It does not write data or call the API itself.

The build checks that every original script equals the hub file plus 19 text-only patches. The data and KPI logic stay as they are.

> **Not in this repository, on purpose**
> - **The hub file** (`ADH_PMIS_Hub_P6.html`). Its settings block holds the Web App URL. The build reads it from `in/` and writes to `build/`, and `.gitignore` keeps both folders out of git.
> - **Test PINs** (`.p6_pins.json`). The mock Web App writes them at every run.
> - **The test data set and helper folders** the tests use (see *Work area*).

## Layout

| Path | Contents |
|---|---|
| `src/tokens_v2.py` | Design tokens: light, dark, paper and print. The only place with colour literals. |
| `src/v2.css` | Stylesheet, loaded after the kit (overrides and new components) |
| `src/landing.html` | Sign-in page markup (same element IDs as the hub) |
| `src/_v2a.js` | Header, release number, shared helpers, status-bar colour |
| `src/_scene.js` | The construction-site scene (SVG): cranes, process columns, pipe rack, LNG tank, flare, SPMT, pipeline works |
| `src/_v2b.js` | Scene pausing, landing status line, numerals, Executive "Project pulse" hero, navigation pane, top bar |
| `src/_v2c.js` | Executive KPI micro-charts |
| `src/_v2d.js` | Progress S-curve (columns and cumulative lines, two axes) |
| `src/_v2e.js` | Page entrance, tooltip timing, hover intent, theme switch, start-up |
| `src/_v2f.js` | Tidy page grids and illustrated fillers (scene framing per page) |
| `src/_v2g.js` | Executive contract progress board and variance trend matrix |
| `src/_v2h.js` | Styled Excel writer (replaces the kit's writer with the same signature; the kit's writer is kept as fallback) |
| `tools/rebuild.sh` | Name gate, assemble `src/v2.js`, build, write the localhost test copy |
| `tools/p6_design_build.py` | The build: tokens, CSS, landing, shell, text patches, design layer; asserts every guarantee |
| `tools/dupnames.py` | Build gate: no top-level name defined in two parts (they share one scope) |
| `tools/p6_v14_check.py` | Release 1.4 check suite (50 checks) |
| `tools/q_xlsx14.py`, `tools/q_xfall.py` | Export every table on a set of pages; writer fallback test |
| `tools/xl_lint.py`, `tools/xl_integrity.py`, `tools/xl_inspect.py`, `tools/xl_dump.py` | Excel structure lint, value integrity, summaries |
| `tools/p6_v14_shots.py`, `tools/compose_ba.py`, `tools/pack_v14.sh`, `tools/scene_sheet.py` | Screenshots, Excel before/after, video, release package, scene contact sheet |
| `tools/p6_common.py`, `tools/p6_lenient_mockapi.py` | Test helpers and the mock Web App |
| `docs/` | Release notes 1.1–1.4 (Indonesian) |

## Build

```bash
mkdir -p in && cp /path/to/ADH_PMIS_Hub_P6.html in/ADH_PMIS_Hub_P6.html.txt
bash tools/rebuild.sh
```

Output:
- `build/real/ADH_PMIS_Hub_P6.html` (+ `.html.txt`): the release file, with the `API_URL` line byte-identical to the input.
- `build/p6_v13_test.html`: a test copy whose `API_URL` points at the local mock (`localhost:8787`).

The build stops when any of these happens:
- a top-level name is defined in two parts;
- `node --check` fails;
- a script differs from the original plus the listed patches;
- a patch does not match its expected count;
- the `API_URL` line or the settings block changed;
- a token or element ID the hub needs is missing.

The last line of the output and `build/build_report.json` report three more checks. They do not stop the build, so read them before every release:
- size against the 1000 KB limit, which must read PASS;
- colour literals outside the token block, which must be 0;
- demo or phase wording left, which must be 0.

## Tests and release material

Use the Python that has Playwright, openpyxl and Pillow (`$PY` below).

```bash
$PY -I tools/p6_v14_check.py build/p6_v13_test.html tools/p6_lenient_mockapi.py <dataset> build/check_v14.json
$PY -I tools/q_xlsx14.py     build/p6_v13_test.html tools/p6_lenient_mockapi.py <dataset> build/q14xlsx
$PY -I tools/xl_lint.py build/q14xlsx && $PY -I tools/xl_integrity.py build/q14xlsx
$PY -I tools/p6_v14_shots.py build/p6_v13_test.html tools/p6_lenient_mockapi.py <dataset> build/shots_v14
bash tools/pack_v14.sh
```

`p6_v14_shots.py` needs LibreOffice (`soffice`) and `pdftoppm` to render the Excel files. `pack_v14.sh` needs `ffmpeg`. The release package is written to `deliver_v14/`, which stays out of git.

## Work area

The tools expect this folder next to a few work-area folders. Set `P6_WORK` when they live somewhere else.

| Work-area path | Used for |
|---|---|
| `venv/` | Python with Playwright, openpyxl, Pillow (`PY` in `rebuild.sh`) |
| `nodetools/node_modules/.bin/esbuild` | Minifier used by the build (override with `ESBUILD`) |
| `fixture/ADH_FPSO_Master_Dataset` | Test data set (dummy data) |
| `work/ADH_PMIS_P4/node_modules/@fontsource` | Inter and JetBrains Mono, served to the browser during tests |
| `work/ADH_PMIS_P5/tools/p5_mockapi.py` | Mock Web App that `p6_lenient_mockapi.py` extends |

## Releases

| Release | Highlights | Notes |
|---|---|---|
| 1.4 | Oil & gas construction-site illustrations (no ships), contract progress board, variance trend matrix, styled Excel exports | [docs/P6_v1.4_Tideline_Catatan_Rilis.md](docs/P6_v1.4_Tideline_Catatan_Rilis.md) |
| 1.3 | Landing clean-up, tidy grids with illustrated fillers, classic S-curve with a secondary axis | [docs/P6_v1.3_Tideline_Catatan_Rilis.md](docs/P6_v1.3_Tideline_Catatan_Rilis.md) |
| 1.2 | Release wording, navigation pane, earth-tone chart palette, KPI micro-charts, combined S-curve, page motion | [docs/P6_v1.2_Tideline_Catatan_Rilis.md](docs/P6_v1.2_Tideline_Catatan_Rilis.md) |
| 1.1 | "Tideline" visual language, landing page, motion | [docs/P6_v1.1_Tideline_Catatan_Desain.md](docs/P6_v1.1_Tideline_Catatan_Desain.md) |
