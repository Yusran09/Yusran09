# ADH PMIS Hub – P7 cost & EVM layer

Source of the P7 layer of the ADH PMIS Hub, the single-file front end of the project's Apps Script Web App.
The layer adds seven pages: cost summary, earned value (EVM), control account, cash flow, change & trend, risk (cost view) and impact summary. It also adds their report packs and the manpower and productivity extensions. The hub core moves to **1.5**.

The layer was generated in chat from the P7 prompt (`docs/`). It was then screened against the P6 design layer "Tideline" 1.4 and the P7 standards. The release is the chat hub plus the screening fixes in `tools/p7_fix.py`: 110 text edits, each checked against an expected match count. The data and KPI logic of the P6 pages stay as they are.

> **Not in this repository, on purpose**
> - **The hub file** (`ADH_PMIS_Hub_P7.html`). Its settings block holds the Web App URL. The build reads it from `in/` and writes to `build/`, and `.gitignore` keeps both folders out of git.
> - **Test PINs** (`.p6_pins.json`). The mock Web App writes them at every run.
> - **The test data set and the work-area folders** the tests use (see *Work area*).

## Layout

| Path | Contents |
|---|---|
| `src/p7.css` | P7 stylesheet (`<style id="p7-css">`). It uses hub tokens only. |
| `src/p7_layer.js` | P7 layer script, which holds four parts: (1) the EVM calculation (`EVM`); (2) the engine (`P7E`); (3) the UI namespace `HUB.p7`, with the loader, tables and charts; (4) the report packs and the manpower and productivity extensions. |
| `src/modules/*.js` | Page modules: `cost`, `evm`, `ca`, `cashflow`, `change`, `risk`, `impact` |
| `tools/build.sh` | The build: fixes, syntax check, release gates, then refresh `src/` |
| `tools/p7_fix.py` | The screening fixes. Each edit must find its text the expected number of times, and the `API_URL` line must stay unchanged. |
| `tools/syncheck.py` | `node --check` on every script block and page module |
| `tools/p7_gates.py` | Release gates (see *Build*) |
| `tools/p7_split.py` | Writes `src/` from a hub file. It never writes the settings block. |
| `tools/static_p7.py` | Static screening report: tokens, colour literals, wording, module sizes |
| `tools/p7_testdata.py` | Test data: adds the tables and columns P7 reads to the P5/P6 test data set |
| `tools/run_engine.js` | Runs the P7 engine in Node on a data set and writes the model as JSON |
| `tools/p7_run.py` | Every route in light, dark and phone modes: console errors, overflow, stray text, screenshots |
| `tools/p7_clip.py` | Tables that need horizontal scroll at a given width; raw upper-case codes in cells and legends |
| `tools/p7_probe.py` | Short probe: KPI tiles that overflow, state panels, console errors |
| `tools/p7_common.py` | Shared helpers for the three browser tools (they reuse `../pmis-hub-p6/tools/p6_common.py`) |
| `tools/p5_mockapi.py` | Strict mock Web App: an unknown table or column is an error, as on the Web App |
| `docs/` | The P7 prompt and the screening notes (Indonesian) |

`src/` is generated. Change `tools/p7_fix.py` and rebuild; do not edit `src/` by hand.
Commit `115db52` holds `src/` as generated in chat. Run `git diff 115db52 -- pmis-hub-p7/src` to see every screening change in readable form.

## Build

```bash
mkdir -p in && cp /path/to/ADH_PMIS_Hub_P7.html in/ADH_PMIS_Hub_P7.html.txt    # the hub as generated in chat
bash tools/build.sh
```

The input is the hub as generated in chat. The fixes expect that exact file. Set `PY` for another Python and `NODE` for another Node.

The build writes three outputs:
- `build/real/ADH_PMIS_Hub_P7.html` (+ `.html.txt`): the release file, with the `API_URL` line byte-identical to the input;
- `build/syncheck/`: every script block as a file, checked with `node --check`;
- `src/`: refreshed from the release file.

The build stops at the first failure. These checks can stop it:
- an edit does not find its text the expected number of times;
- a script block fails `node --check`;
- a release gate fails:
  - the `API_URL` line or the settings block changed;
  - the file is 1000 KB or larger;
  - one of the seven page modules is missing;
  - P7 code uses a token the hub stylesheet does not define;
  - P7 code holds a colour literal;
  - P7 strings hold a rule ID (`D-01`, `X-10`, `§`, `Appendix`), with code comments excluded;
  - P7 strings hold demo or development wording.

## Data the layer reads

The layer reads these tables through the Web App:
- `dim_contract`, `dim_control_account`, `dim_milestone`, `dim_risk`, `dim_snapshot`
- `fact_evm_monthly`, `fact_eac_monthly`, `fact_budget_timephased`, `fact_pv_weekly`, `fact_productivity`
- `fact_contingency`, `fact_commitment`, `fact_forex`, `fact_ipc_payment`, `fact_cashflow`
- `fact_vo`, `fact_trend`, `fact_claim_eot`, `fact_event`, `fact_recovery_action`, `fact_impact`
- `fact_risk`, `fact_qra`, `fact_manpower`, `fact_marine_ops`
- `fact_schedule_snapshot`, for the milestone activities only

Some tables or columns may be missing on the Web App. The loader then marks only those tables missing, and their cards show "Data not available". The rest of the page still renders.

A column that is missing from the `select` list makes the loader read the table again without the list. Columns the table lacks stay empty.

## Tests

Use the Python that has Playwright (`$PY` below) and set `P6_WORK` to the work area.

```bash
export P6_WORK=/path/to/work-area
DS=build/testdata/ADH_FPSO_Master_Dataset
$PY -I tools/p7_testdata.py $P6_WORK/fixture/ADH_FPSO_Master_Dataset $DS
node tools/run_engine.js src/p7_layer.js $DS build/model.json
$PY -I tools/p7_run.py   build/real/ADH_PMIS_Hub_P7.html $DS build/run
$PY -I tools/p7_clip.py  build/real/ADH_PMIS_Hub_P7.html $DS build/clip lenient 1440 'cost;change;impact'
$PY -I tools/p7_probe.py build/real/ADH_PMIS_Hub_P7.html $P6_WORK/fixture/ADH_FPSO_Master_Dataset build/strict strict 'cost;evm;cashflow;change;risk;impact;executive'
```

How the tools run:
- Each browser tool writes a test copy of the hub into its output folder. The copy's `API_URL` points at the local mock on `localhost:8787`, so the real URL never leaves the release file.
- `p7_run.py` runs every route in three modes: desktop light, desktop dark and phone light.
  - `P7_ROUTES='cost;evm'` limits it to the listed routes.
  - `P7_MOCK=strict` makes it use the strict mock.
- The last line (strict mock with the P5/P6 data set) shows how the pages behave on a Web App that does not have the P7 tables yet.

## Work area

The browser tools reuse the P6 test helpers in `../pmis-hub-p6/tools`. They expect these work-area folders under `P6_WORK`:

| Work-area path | Used for |
|---|---|
| `venv/` | Python with Playwright |
| `fixture/ADH_FPSO_Master_Dataset` | P5/P6 test data set. It is the base for `p7_testdata.py` and the "no P7 tables" case for the strict mock. |
| `work/ADH_PMIS_P4/node_modules/@fontsource` | Inter and JetBrains Mono, served to the browser during tests |
| `work/ADH_PMIS_P5/tools/p5_mockapi.py` | The P5 mock that the P6 lenient mock extends |

The mock writes the test PINs to `../pmis-hub-p6/.p6_pins.json`, and git ignores that file.

## Releases

| Release | Highlights | Notes |
|---|---|---|
| P7 (core 1.5) | Seven cost and contract pages, report packs, manpower and productivity extensions; screened against Tideline 1.4 | [docs/P7_Screening_Catatan.md](docs/P7_Screening_Catatan.md) |
