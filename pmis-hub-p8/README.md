# ADH PMIS Hub – P8 Recovery plan

Source of the P8 layer of the ADH PMIS Hub, the single-file front end of the project's Apps Script Web App.
The layer adds the **Recovery plan** page (menu: Resources › Recovery plan) and the **Recovery Plan Report** pack in Reports. The hub core moves to **1.6**.

| Route | Page |
|---|---|
| `#/recovery`, `#/recovery/<E05\|E03E06>` | Recovery plan per case: delayed fronts, gap analysis, norm calculator, lever simulation, recommended plan, milestones and delay damages, charts, weekly targets, options, tracking and letter drafts |
| `#/recovery/<case>/<front>` | Same page with the front selected |
| `#/recovery/report/<case\|ALL>` | Recovery Plan Report (print / PDF, A4 landscape) |

The hub was generated in chat on top of the **original** chat P7. The release rebuilds it on the screened P7 and then applies the P8 screening fixes:

1. `tools/p8_p7fix.py` sets the three P8 blocks aside, runs `../pmis-hub-p7/tools/p7_fix.py` (110 edits) and puts the P8 blocks back unchanged.
2. `tools/p8_fix.py` applies 75 text edits to the P8 blocks only. Each edit must find its text the expected number of times.

The calculation library `recovery_calc` 1.0.0 inside the hub stays byte-identical to `package/lib/recovery_calc.js`, and the engine numbers are unchanged.

> **Not in this repository, on purpose**
> - **The hub file** (`ADH_PMIS_Hub_P8.html`). Its settings block holds the Web App URL. The build reads it from `in/` and writes to `build/`; `.gitignore` keeps both folders out of git.
> - **Test PINs**, written by the mock Web App at every run.
> - **The test data set** the browser tools use (see *Tests*).

## Layout

| Path | Contents |
|---|---|
| `src/p8.css` | P8 stylesheet (`<style id="p8-css">`), hub tokens only |
| `src/p8_layer.js` | Recovery layer: `recovery_calc` library (`window.RCV`), engine (`window.P8E`), core `HUB.p8` (loader, model cache, UI state, permissions, report pack) |
| `src/modules/recovery.js` | Page module `recovery` (page, report view, Excel export, letter draft, save plan) |
| `package/` | `recovery_calc.js` and its 66 unit tests, from the P8 Recovery package |
| `tools/build.sh` | The build: P7 fixes, P8 fixes, syntax check, release gates, then refresh `src/` |
| `tools/p8_p7fix.py` | Re-applies the P7 screening fixes with the P8 blocks set aside |
| `tools/p8_fix.py` | The P8 screening fixes |
| `tools/p8_gates.py` | P8 release gates (see *Build*) |
| `tools/p8_split.py` | Writes `src/` from a hub file. It never writes the settings block. |
| `tools/blockcmp.py` | Compares the blocks of two hub files (same / changed / new / gone) |
| `tools/static_p8.py` | Static screening report: tokens, colour literals, wording that reaches the screen |
| `tools/p8_testdata.py` | Test data: a logic-linked K1 topsides network with the IDs the engine expects, calendars, norms, productivity, NDT, lifts, events and the recovery seed tables, added to the P7 test data set |
| `tools/p8_mockapi.py` | Mock Web App for P8 (P5 mock + boolean filters, lenient reads, `whoami` permissions, `write`, `letter.create`) |
| `tools/p8_run.py` | Recovery routes in light, dark and phone modes: console errors, overflow, stray text, screenshots |
| `tools/p8_probe.py` | Runs a JavaScript check on one route after sign-in |
| `docs/P8_Screening_Catatan.md` | Screening notes (Indonesian) |

`src/` is generated. Change `tools/p8_fix.py` and rebuild; do not edit `src/` by hand.
Commit `4f4f4f2` holds `src/` as generated in chat. Run `git diff 4f4f4f2 -- pmis-hub-p8/src` to see every screening change in readable form.

## Build

```bash
cp /path/to/ADH_PMIS_Hub_P8.html.txt in/         # the hub from chat
PY=python3 NODE=node bash tools/build.sh
```

The build stops at the first failure. Gates: `API_URL` line and settings block identical to the input; size under 1000 KB; P7 gates; Recovery page wired; P8 code uses defined tokens only, with no fallback values, colour literals or fixed radius / font sizes; no phase references, calculation-rule IDs or demo wording in P8 strings and comments; `recovery_calc` identical to the package and its 66 unit tests pass on the copy taken from the hub.

## Tests

The browser tools sign in to a local mock Web App on port 8787; the hub test copy points at localhost only.

```bash
python3 -I tools/p8_testdata.py <P7 test data set> <out>/ADH_FPSO_Master_Dataset <P8_Recovery>/data/seed
P6_WORK=<work area> python3 -I tools/p8_run.py build/real/ADH_PMIS_Hub_P8.html <out>/ADH_FPSO_Master_Dataset <shots> d-light,d-dark,m-light
```

The test data are synthetic. They check layout, wording and behaviour, not the golden numbers of the package (those come from the project data set).
