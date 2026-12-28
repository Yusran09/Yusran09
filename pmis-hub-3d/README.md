# ADH PMIS Hub – ask the project, 3D model, section buttons and look

Source of the 1.14 layer of the ADH PMIS Hub, the single-file front end of the project's Apps Script Web App. It adds eight things to the screened P8 hub:

1. **Ask the project**: a microphone on every page. Say, type or choose one of 36 locked questions, in Indonesian or English. The answer appears at once, with figures from the project tables, and is read aloud. Ten commands work the 3D model by voice. See *Ask the project*.
2. **3D model** (menu: Overview › 3D model): the FPSO with its subsea field and the onshore facilities, generated from the project data and connected to it both ways. Click an object and its progress appears; choose a record in a table and the camera flies to the object. Open an area to see it in full detail, list what it holds, cut through it or walk around inside. Ten statistics colour the model and rank the areas, the work of the next four weeks among them. One click on Exposure shows every section, area, block and equipment item that is late, and flies to the worst ones. A briefing reads the status of the project, a section, an area or one tag aloud while the model shows it.
3. **The site as it stands**, a second model beside the design: only what is built, installed or delivered at the data date, and where it stands, with the status in figures and a register of findings. See *The site as it stands*.
4. **Delay analysis by phase**: every late area is held by engineering, procurement, construction, installation or commissioning, shown on the model, in the panel and in a **detailed report** of as many pages as it takes, one sheet for each block, module and area. See *Late, and because of what* and *Print and PDF*.
5. **Tools on the model**, as in a design review: measure, walk through it as a person, sections, quantities of what is clicked, a clash test tied to the schedule, and animations of the construction sequence and the lifts. See *Tools at the edge of the scene*.
6. **The weekly review** on the model: what changed since the last report, a recovery simulation that runs through the schedule logic to first gas, the decisions with owner and due date, and a one-page PDF of all of it. See *Weekly review*.
7. **Section buttons** on every page: one button per section instead of one long scroll. 21 pages, 93 sections. The first section of a page holds its figures and its main chart and fits one screen.
8. **The look**: colours, corners, tiles and plain words for the whole hub, see *Colours and look*.

| Route | Page |
|---|---|
| `#/model` | Whole vessel |
| `#/model/<area>` | One area, e.g. `F20-M03` (module) or `F10-Z03` (hull zone) |
| `#/model/<area>?tag=…` · `?block=…` · `?part=…` | One equipment tag, hull block or part of that area |
| `#/model/<area>?inside=1` | Standing inside that area |
| `#/model?mode=…` | `model` (design model, the default), or colour by `built`, `prog`, `spi`, `delay`, `cause`, `float`, `weight` or `disc` |
| `#/model?view=…` | Start view, e.g. `field` (subsea) or `shore` (onshore) |
| `#/model?show=site` · `#/model/<area>?show=site` | The site as it stands at the data date |
| `#/model?show=exposure` | Everything that is late |
| `#/model?show=changes` · `recovery` · `decisions` | The other views of the exposure panel |
| `#/model?show=review` | Starts the guided weekly review |
| `#/model?show=clashes` · `quantities`, also with an area | The panel of that tool |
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
| `src/move.js`, `move.css` | Small motions on every page: icons (table icon → strokes → movement), press, gliding tab mark, tick after a saved file, bell, rolling digits. The build splits every icon into its strokes and writes its name on it (`data-ic`). Nothing moves with "reduce motion" or on keys. Test: `tools/d3_act_motion.py` |
| `src/words.txt` | Wording: `text in the hub ⇒ text shown`, one per line, each must match exactly once |
| `src/model.css` | Styles of the 3D page |
| `src/m3/render.js` | Draws the picture on the processor: visible surfaces, materials with their grain, light of sun and sky per pixel, transparent parts, lines, outline, picking. No external library |
| `src/m3/gpu.js`, `src/m3/split.js` | The same picture drawn by the graphics card; the mesh cut into chunks for both |
| `src/m3/engine.js` | Camera, object states, pointer and keyboard, picture size and quality, helpers (web workers) |
| `src/m3/geom.js`, `math.js` | Mesh builder and vector functions |
| `src/m3/fpso.js` | The whole vessel in a light drawing: hull, living quarters, turret, topsides modules, equipment and piping |
| `src/m3/area.js`, `plant.js`, `hull.js` | One area in full detail: topsides module; equipment, pipework, electrical and safety; tanks, engine room, bow, living quarters, turret, pipe rack, flare |
| `src/m3/kit.js` | Parts seen from close by: rolled steel, gratings, handrails, flanged pipework, valves by type, instruments, cable ladders, tag boards |
| `src/m3/walk.js` | Floors and obstacles of an area, taken from the drawn triangles, and the best place to stand |
| `src/m3/dense.js` | The whole vessel with the plant of all areas in it, made in a thread of its own; it takes the place of the light drawing while the page is in use |
| `src/m3/gear.js` | What the site needs besides the modules: scaffolding, people, trailers, crane barge |
| `src/m3/person.js`, `me.js` | The person who walks: figure, gait, camera behind the shoulder |
| `src/m3/tools.js`, `measure.js` | Tools at the edge of the scene; distance, chain, area, clearance |
| `src/m3/takeoff.js`, `survey.js`, `quantity.js` | Quantities taken off the drawing, per part and per area, and their panel and workbooks |
| `src/m3/clash.js`, `conflict.js`, `report.js` | The clash test, its panel sorted by the schedule, and the reader for Navisworks clash reports (XML) |
| `src/m3/motion.js` | Animations: construction sequence, assembly of an area, lift-in, turn |
| `src/m3/ahead.js`, `ready.js`, `cert.js` | Work of the next four weeks, readiness for a lift-in, systems and certificates |
| `src/m3/field.js` | Mooring, risers, subsea field, wells, export pipeline, onshore facility, LNG train |
| `src/m3/bind.js` | Project data → model: progress, dates, float, blocks, purchase orders, weights, lifts |
| `src/m3/page.js`, `theme.js` | The page: panel, colour modes, colour key, names, direction cube, schedule strip, views, layers, section, print, saved picture |
| `src/m3/contents.js` | Contents of an area: levels, groups, items, record of an item |
| `src/m3/inside.js` | Going inside: walking, looking, stairs, plan, touch pad |
| `src/m3/stats.js` | The ten statistics |
| `src/m3/expo.js` | Exposure: the panel with its four views, the four lists of what is late, the frame around one of them, the round, the workbook |
| `src/m3/cause.js` | Late, and because of what: the phases of an area, the phase that holds it, by discipline and by item |
| `src/m3/site.js`, `yard.js` | The site as it stands: what is there on a day and where, status, findings, workbook; the quay with its slots, laydown strips and block storage |
| `src/m3/book.js` | The print dialog and the detailed report |
| `src/m3/change.js` | View Changes: gained against planned in 1, 4 or 12 weeks, finished items, moved milestones |
| `src/m3/logic.js` | Schedule logic of all contracts: activities, relations, float, the chain to a key milestone, what a pull does to it. No drawing, tested on its own |
| `src/m3/recover.js` | View Recovery: slider, chain that decides the date, what every step can win, measures and cost |
| `src/m3/todo.js` | View Decisions: proposals from the figures, owner, due date, shared list or list of the device |
| `src/m3/review.js`, `command.js` | The guided weekly review, and the commands by voice |
| `src/m3/paper.js`, `pdf.js` | The one-page report, and the small PDF writer behind both reports (text stays text) |
| `src/m3/brief.js`, `say.js` | Status of a place in sentences, and the strip that reads them with the model |
| `src/mic.js` | The microphone button in the header; loads the question panel on the first click |
| `src/talk/ask.js`, `src/ask.css` | The question panel: listening, typing, list of questions, answer |
| `src/talk/match.js` | The locked questions, the words that lead to them, contracts, areas and tags |
| `src/talk/answers.js` | One answer per question, computed by the modules of the pages |
| `src/talk/listen.js`, `speech.js`, `voice.js`, `words.js` | Speech to text, reading aloud, voice settings, numbers and abbreviations the way they are said |
| `src/talk/studio.js` | The studio voice: asks the Web App for the sound, evens out loudness and pauses, plays without gaps |
| `src/links.css` | Styles of the cube in tables and of the link to the model |
| `apps_script/Hub.gs` | Optional file for the Web App: shared decisions and the studio voice. Set-up in `docs/Hub_Panduan.md` |
| `src/unzip.js` | Unpacks the page modules on the first visit |
| `tools/build.sh` | The build with all checks |
| `tools/d3_build.py` | Adds the layer to a hub file (text in, text out) |
| `tools/d3_pack.py` | Packs page modules into the file |
| `tools/d3_gates.py` | Release gates |
| `tools/d3_testdata.py`, `d3_teststats.py`, `d3_ontime.py`, `d3_sparse.py` | Test data with the project coding, the tables of the statistics, a copy in which nothing is late, and one in which the site records are still empty |
| `tools/d3_sections.py`, `d3_act_sections.py`, `d3_act_model.py`, `d3_act_detail.py`, `d3_compare.py`, `d3_common.py` | Browser tests |
| `tools/d3_act_voice.py`, `d3_speech.js`, `d3_questions.txt` | Tests of the questions and the voice, with a simulated microphone and simulated voices |
| `tools/d3_act_expo.py`, `d3_late.py` | Test of the exposure against a count from the tables that uses no code of the hub |
| `tools/d3_cause.py`, `d3_act_site.py`, `d3_act_book.py` | Cause, site condition and findings counted from the tables without any code of the hub, and the tests that compare the page and the detailed report with it |
| `tools/d3_act_review.py`, `d3_testlogic.py`, `d3_logic.js` | Tests of changes, recovery, decisions, report, review and commands; schedule relations for the test data; the schedule logic on its own |
| `tools/d3_act_tools.py` | Tests of the tools: figures of the next four weeks, take-off against the steel formula, clash classes against the schedule, measuring, walking, animations, phone |
| `tools/d3_act_studio.py`, `d3_mock_hub.py`, `d3_hub_gs.js`, `d3_terms.mjs` | Tests of the studio voice and of `Hub.gs` with stand-ins for the Google services; dictated decisions |
| `docs/Daftar_Pertanyaan.md` | The locked questions with their figures, source tables and rules, and the commands (Indonesian) |
| `docs/Hub_Panduan.md` | Set-up of `Hub.gs` (Indonesian) |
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
- A command does what its button does, on the 3D model, from any page: start the weekly review, make the weekly page, print the detailed report or one sheet ("cetak lembar M04"), show the delays of one phase or what holds each area, show the site as it stands, pull a place forward ("percepat M03 dua minggu"), show the changes of a period, note a decision with owner and due date, show the decisions, clear the simulation. No command changes progress, schedule or cost.

The questions, their parameters, source tables and the rules behind the highlights are in `docs/Daftar_Pertanyaan.md`. The build stops when a question has no answer, a command has no function, or one of them is missing in that list.

**Speech.** Every sentence has two forms: the one on the screen is exact and in the words of a report, the one that is read is worded the way a colleague would say it, with rounded figures. The voice gets several sentences in one breath, so it reads on without gaps; the caption follows by the word marks of the voice, or by the pace measured with its first sentence. Reading aloud uses a voice of the device by default, the most natural one it has. Voices that send the text to a service of the browser are marked and used only when somebody chooses one; when such a voice sounds clearly more natural, the hub offers it once per language. With `Hub.gs` in the Web App and a key of the project owner, the hub reads with a studio voice instead, the same one on every device. Its text goes through the Web App to the speech service of Google, and the voice settings say so. The hub plays that sound itself: even loudness, pauses that fit the sentence, the next part ready before the last one ends. When the service does not answer or its daily limit is reached, the voice of the device reads on. Listening uses the speech recognition of the browser: Chrome and Edge have it, and send the recorded speech to their own service to turn it into text. The panel says so before the first use. Where a browser has no recognition or the microphone is blocked, typing and the list work the same way.

## Colours and look

The colours follow the paint schedule of a vessel, so each one has one job:

| Colour | Used for |
|---|---|
| Primer grey, white | Page and cards |
| Graphite | Text, menu, main buttons, "actual" in every chart |
| Crane yellow | "You are here" and "selected", nothing else |
| Red, amber, green | Status, always with a symbol and a word or figure |
| Eight chart colours in a fixed order | Phases, disciplines, contracts |
| Yellow, orange, red, violet | How late, on the model and in the reports: up to 14 d, 30 d, 60 d, and more. Green = on time |
| Teal, yellow, red, purple, brown | What holds a place: engineering, procurement, construction, installation, commissioning. Always with its letter E, P, C, I, K |
| Sand, yellow, green, dark green | Progress in five steps |

To change a colour, edit its value in `src/palette.css` and build again. The build measures the contrast of both themes and stops when a text or status colour gets too weak. The chart colours were checked for colour-blind readers in both themes, and so were the classes of delay, the phases and the steps of progress: neighbouring steps differ in hue and in lightness, and a figure or a letter stands beside each of them.

Table names and rule numbers stay in the explanations of the figures (hover or tap an indicator); headings and buttons use plain words.

## Print and PDF

### On the 3D page

The print button opens a choice:

| Choice | What comes out |
|---|---|
| This view | The model as it is on the screen, with the list beside it |
| Weekly exposure report | One page, see *Weekly review* |
| Detailed delay report | A4 landscape, as many pages as needed. Areas are chosen by group (late, held by engineering, procurement or construction, more than 60 d, all) or one by one |

The detailed report has two parts:

- **Before the sheets**, each of them optional: summary with contents, how late (picture by class of delay), because of what (picture by phase), area by phase as a matrix, the late items of engineering, procurement, construction, installation and commissioning, the site condition with a picture of the second model, and the register of findings.
- **One sheet for each block, module and area**: its picture cut free from the rest and coloured by what holds each discipline, with tags of the late items; delay by phase and by discipline; the late items with number, baseline, forecast and float; what stands on site and what was found there; the built share over time against the plan.

The last page explains terms, classes and sources. The contents and the bookmarks lead to every page, the text can be searched and copied. The hub writes the file itself: 2 to 3 seconds for a page, about 5 MB for 50 pages. The dialog counts the pages before it starts and can stop half way; afterwards the model stands as before. From an opened area the dialog offers the sheet of that area alone, with all of its late items.

### On the other pages

The print button of a page prints all of its sections, on A4 landscape, whatever section is open. `sections.js` opens the sections, draws the rows of long tables that are normally drawn while scrolling, and puts everything back afterwards. A table prints its first 60 rows (`ROWS`) and says how many there are; the Excel export holds all of them. A table that is wider than the paper is scaled down.

## How the 3D page is laid out

- **Top**: what the model shows (Model, Construction, Progress, SPI, Delay, Cause, Float, Weight, Discipline), the button Exposure, briefing, views, layers, whole vessel and panel.
- **Scene**: the design model in its discipline colours. In the mode Construction: solid = built, red hatch = should be built by now, outline = to come. Names carry the figure of the chosen mode. The cube turns the view to a side.
- **Tools**, at the right edge of the scene: Measure, Walk, Section, Open hull, Quantity, Clashes, Animate. On a phone they stand behind one button.
- **Design or Site**, at the upper left of the scene: the model as it is designed, or what stands there at the data date.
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
| Walk | A person walks the decks with W A S D or the arrow keys, drag to look, double-click to send them to a place, arrows in the bar for the next deck, a small plan with the place. On a phone a touch pad. Walls and equipment stop them, stairs take them up. With the figure switched off you see through their eyes |
| Section | A cut along one of three directions, moved with a slider, from either side, for the whole model or the opened area |

### Tools at the edge of the scene

| Tool | What it does |
|---|---|
| Measure | Distance (also split into along, across and height), chain, area, and the clearance between two parts. The pointer catches corners |
| Quantity | A click on a pipe, beam, cable ladder, valve or item shows its size, length, weight, surface and welds and takes it into a list. The panel sums them per area; two workbooks: the areas, and one area part by part |
| Clashes | Pipework, steel, cable ladders, equipment and the headroom over stairs against each other, area by area |
| Animate | Construction sequence by the dates of the schedule, assembly of one area, lift-in of each module with a crane barge, a turn around the model |

**Quantities** come from the drawing and say so; the scope and the installed quantity of the project tables stand below them and are never mixed with them. Pipe has the standard wall of ASME B36.10M. Welds: two at a bend and at a flanged joint, one every 12 m.

**Clashes** are sorted by the day on which the part that gives way is installed. That is the first day on which the built share of its trade in the area reaches the place of the part in the order of assembly.

| Class | Meaning |
|---|---|
| Installed | The part is in place. A change means taking it out and welding again |
| Within 60 d | It will be installed within 60 days |
| Later | There is time to solve it on paper |
| No date | The schedule has no date for this work |

Tests: overlap from 25 mm (cable ladder to pipe also below 100 mm of free space). What touches by design is left out: branches, nozzles, supports, lines through a deck. The card of a clash names both parts, its place on the vessel, the work it touches with start and float, the welds and manhours to move the line, and makes a decision with owner and date out of it. **Read a report** takes a clash report of Navisworks (Clash Detective, Write report, XML) in place of the own test and sorts it in the same way; the file is read on the device and sent nowhere.

### The site as it stands

The switch at the upper left of the scene changes from the design to the site at the data date. Nothing has to be drawn or uploaded for it: when the progress records, the block and lift registers, the orders and the installation records change, the model changes with them.

| On the model | Rule |
|---|---|
| Hull | Erected blocks stand in their place. Blocks in work and not erected wait in the block storage on the quay |
| Modules | On their slot of the quay from the first steel until the lift-in is recorded, then on board |
| Structure, piping, cables | As far as they are built. What is still to come is left out |
| Equipment | In its module when its installation has started, in the laydown strip when it is delivered and waits, not drawn without a delivery |
| Mooring, risers, subsea, onshore | As far as they are installed |
| Scaffolding | Around a module while its steel is built and its work is not complete |
| People | At their area, one figure for several people: direct hours of the last four weeks at 60 h a week |
| Trailers | Under the module that is lifted next, from 45 days before the lift |

The order in which steel, deck, equipment, piping and cables appear inside a module is the usual order of assembly, not a survey. The panel says how much is built in figures, so nothing has to be read off the picture.

- **Status**: built share against plan, hull blocks, modules lifted in, equipment (installed, being installed, on site and not started, not delivered), marine items that have a record, and the other sections (subsea, wells, pipeline, onshore) by their built share, for wells drilling and completion. A row opens its list by section, area or item; a marine item without any record is not reported as missing.
- **Findings**: lift-ins behind the baseline, hull blocks not erected, orders after their need date, delivered items that wait, construction or drilling behind plan, marine work behind the baseline, weld rejects, punch items past their date, weights near their limit, and installation that is booked on an item without a delivery. Each has a level, the function that follows it up and its place on the model. High: more than 30 d, 10 points or a limit exceeded. Medium: 15 to 30 d, 5 to 10 points, or close to a limit. Low: up to 14 d.
- The schedule strip works here too: play it to see the vessel grow on the quay, or drag the handle to the day you need. Findings belong to the data date.
- Every colour mode, the briefing, Exposure, sections and walking inside work in both models. Excel holds status, equipment and findings; Detailed report opens the print dialog.

### Late, and because of what

The mode **Cause** colours each area by the phase that holds it, and in an opened area each discipline and each item with work of its own. The tab Schedule lists the delay by phase, with the late items behind each of them.

- An open activity, a document that is not issued for construction, an order that is not delivered, a hull block that is not erected or a module that is not lifted in is late when its forecast is after its baseline. An order also counts when it comes after the date it is needed.
- **Delay of a phase**: that of its late item that finishes last.
- **What holds a place**: engineering or procurement as long as one of them has late open work there, the one that finishes later. After that the first late phase of construction, installation and commissioning. The same rule is used for a discipline and for a tagged item.
- The cause follows from forecast and baseline dates. It does not say who is responsible for a delay under a contract.

In Exposure five buttons keep only what is late in one phase, and each row carries the letter of the phase that holds it.

### Exposure

The panel has four views: Late now, Changes, Recovery and Decisions. The buttons below it make the report (PDF), the workbook and a picture.

**Late now.** One click on Exposure keeps the colours only where open work is forecast after its baseline; all else becomes a shadow. The panel lists it, longest delay first, and a spoken round flies to the worst ones while a frame closes around each of them. A second click, or Escape, brings back the view, colours and date from before.

| List | Late means | Days |
|---|---|---|
| Sections, areas | Work is still open and the forecast finish is after the baseline finish | Forecast finish minus baseline finish |
| Blocks | A module that is not lifted in, a hull block that is not erected | Planned lift-in or forecast erection minus baseline |
| Equipment | Installation of a tag is forecast after its baseline; else its order is delivered late, or after the date it is needed | Installation, else delivery. Valves and instruments: one row per order |

- A row, a name tag or a click on the model puts one of them into the frame, with its record: dates, float, main driver, purchase order.
- The colour key counts the four delay classes; a click on one shows only that class. The five phase buttons keep only the late work of engineering, procurement, construction, installation or commissioning, in the lists and on the model.
- The head shows the slip of the key milestone and, for a role with cost data, the delay damages exposure of the contract sections.
- Excel writes the view that is open: the four lists as four sheets, the changes, the simulation, or the decisions. The simulation has a sheet with every shortened activity, its ID and both durations, ready for the update in Primavera P6. Picture keeps the model as it is shown.
- The round: the worst area of the three worst sections, the worst lift, the blocks, three equipment items in other areas, then what it means for the project.

**Changes.** What happened in the last week, 4 or 12 weeks: gained against planned per area, a bar from the middle for the points won or lost, the items that were finished, the milestones that moved between two schedule updates. Green on the model is work that gained on the plan, red is work that lost on it.

**Recovery.** Choose a place and pull its hand-over forward with the slider. The view shows what first gas and the other key milestones do, the delay damages that are avoided for a role with cost data, the measures from the library of the Recovery page with their cost, and what the place waits for when it cannot come any earlier.

- The calculation runs through the schedule relations of all contracts, forward and backward, also when one contract is chosen in the filter. Finished work does not move, an activity loses at most half of its remaining duration, and a planned start date stays unless it is released. The hand-over lands on the wanted day, or on the last workday before it.
- The chain that decides the date is listed step by step with the days each of them can win. A place with float is shown as such: pulling it does not help.
- It is a simulation. It is never written to the project tables, and one button takes it back.

**Decisions.** What was agreed, with owner and due date, attached to a place of the model. The list proposes decisions from the figures: the largest setback, the most urgent order, the step that wins the most, the recovery that was simulated. Decisions are shared through the Web App when `Hub.gs` is installed; without it they stay on the device, and the view says so.

### Weekly review

A guided meeting on the model, up to nine steps: position, the last week, largest setback, largest delay, module lift-in, most urgent order, what decides the date, a way to recover, decisions. Every step moves the camera, reads two or three sentences and waits. A decision can be noted at any step, by keyboard or by voice. The last step makes the report. A step without data is left out.

The report is one A4 page: status figures, the model with its delays, S-curve, changes of the week, what is late, recovery, decisions. It is written by the hub itself, so it needs no print dialog, looks the same on every device, and its text can be searched and copied.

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
| Next 4 weeks | current schedule, 28 days from the data date | yes |
| Installed quantities | Yard fabrication | yes |
| Manhours and productivity | Productivity | yes |
| Inspection records | Completion & handover | |
| Systems and certificates | Completion & handover | |
| Punch items | Completion & handover | |
| Welding | weekly weld tests | |
| Documents | Engineering | yes |
| Purchase orders | Procurement & long-lead | |
| Items and weight | tag register | |

A click on a statistic colours the model by it, breaks it down and ranks the areas, worst first. It works for the project, a facility, an area and a contract. A table that is not in the workbook is named as missing; nothing is estimated in its place.

**Next 4 weeks** shows what the schedule expects to be built in that time: points, activities that start and finish, critical ones, lift-ins and hull blocks. On the model it is violet. For the area that is open in full detail it also counts the metres of pipe, tonnes of steel and metres of cable ladder of these weeks, in the order of assembly.

The Weight tab of a module that is still to be lifted answers whether it is ready: yard work done by the day of the lift, manhours that go on board as carry-over, items that are not delivered by then, open punch items A.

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
The shape follows typical general arrangement drawings. It is a schematic model for progress analysis, not a survey or design model: names, numbers and figures come from the records, positions and shapes do not. Measurements, quantities and clashes therefore hold for this drawing, and their panels say so; contract quantities are those of the tables, and the clash list of the real design is read from its Navisworks report. A valve or an instrument is not reported as installed just because it is drawn.

## How the picture is drawn

The first picture always comes from the processor. Behind it the graphics card gets ready (`gpu.js`, WebGL2, no library): programs, mesh and lights are sent in small steps, a trial picture is compared with the one of the processor and its time is measured. Only when it is right and fast does the card take over; then the model is drawn at full size, also while it moves. If the card is lost, slow, wrong or missing, the processor goes on at once, so the scene never stays empty (release 1.7 had that problem). The page remembers a failed card for some days; the View menu has a switch for it. Both ways use the same light: a low warm sun from the side the viewer looks from, a cooler sky, a thin rim of light and a neutral background.

The processor:

- `render.js` computes every pixel on the processor and puts the finished picture into a normal 2D canvas.
- While something moves, the picture is as large as the device can draw smoothly; neighbours on one surface share a colour and parts behind others are left out. When it stands still, the pictures melt into each other: it is drawn at full size and in real light: each pixel looks up how much of the sky it sees in 32 stored directions and how much of the sun, with the colour, roughness and grain of its material. 16 slightly shifted pictures are averaged for smooth edges and soft shadows. After that nothing runs until something changes. Pictures for a report take 8, and leave out what nobody sees in between.
- A change of colour or a move to the site takes the same time on a slow device, in fewer pictures.
- The background is a plain neutral grey. There is no water, sky or scenery.
- Helpers (web workers) each draw one strip of the picture. They only make it faster. The first pictures, saved and printed pictures, and every picture of a browser that refuses helpers are drawn by the page itself. A helper that has an error or does not answer within some seconds is dropped, and the page goes on without helpers.
- The page starts with a light drawing of the vessel. A thread then makes the dense one, with the plant of every area, and exchanges it while the page is in use. An area is drawn in full detail (up to 250,000 triangles) when it is opened from close by, when its contents are listed or when somebody goes inside. The last three areas stay ready. Parts smaller than a pixel are left out, so bolts and handrails cost nothing from afar.
- A phone and a device with fewer than four processor cores get a lighter drawing with the same items.
- The name tags (`callouts()` in `page.js`) never lie on each other and no leader line runs through a tag. Where the scene is too small for all of them, the tags that say most stay: most days late, most serious findings, furthest behind plan.
- On a phone the tools stand behind one button. The panel goes down when a tool needs the scene. Every menu ends above the bottom bar and scrolls.
- `HUB.out.model.E.info()` in the browser console tells how the pictures are made: number of helpers, time per strip, picture size.

## Build

```bash
cp /path/to/ADH_PMIS_Hub_P8.html.txt in/         # the released P8 hub, or build it in ../pmis-hub-p8
PY=python3 NODE=node ESBUILD=esbuild bash tools/build.sh
```

With `zopfli` in the Python environment (`pip install zopfli`) the file is about 10 KB smaller. It is optional.

The build stops at the first failure. Gates: size under 2000 KB; `API_URL` line and settings block identical to the input; all page modules kept; both calculation libraries byte for byte; new styles use defined tokens only (the five steps of the progress colour scale are the one documented exception); contrast of both themes; headings without table names or rule numbers; no phase references, rule IDs or demo wording in new strings; no outside address; every packed module unpacks to exactly its source and is valid; the 3D page uses no WebGL; every page has buttons and every card in the map exists; every locked question has a page, an answer and a line in the list; every command has a function and a line in the list. Then the P7 and P8 gates and the 66 unit tests of `recovery_calc`.

All page modules are stored compressed inside the file, `HUB.unzip("…")`, and unpacked on the first visit. The small unpacker needs no feature of the browser. The readable layers of P7 and P8 are minified; their calculation libraries are left as they are. `d3_build.py … --no-pack` writes a readable file.

## Tests

The browser tests run without a graphics card and with WebGL switched off; only `crash` starts a graphics process, to stop it. The tools sign in to a local mock Web App on port 8788; the hub test copy points at localhost only. `P6_WORK` is the work area described in `../pmis-hub-p6/README.md`.

```bash
python3 -I tools/d3_testdata.py <P8 test data set> <folder 1>/ADH_FPSO_Master_Dataset
python3 -I tools/d3_teststats.py <folder 1>/ADH_FPSO_Master_Dataset <folder 2>/ADH_FPSO_Master_Dataset
python3 -I tools/d3_testlogic.py <folder 2>/ADH_FPSO_Master_Dataset <folder 3>/ADH_FPSO_Master_Dataset     # schedule relations and earlier updates
export P6_WORK=<work area> D3_DS=<folder 3>/ADH_FPSO_Master_Dataset
H=build/ADH_PMIS_Hub_3D.html
D3_SIZE=1536x730 python3 -I tools/d3_sections.py $H build/test/shots d-light "executive;progress;schedule"   # ▲ = taller than the window
python3 -I tools/d3_act_model.py $H mouse          # also: touch, read, state, keys, print
python3 -I tools/d3_act_model.py $H crash          # the graphics process stops five times; also: refused, silent, broken, stopped (helpers), frame, csp (nested frames as in Apps Script)
python3 -I tools/d3_act_detail.py $H areas:1/3     # every area in full detail, every item drawn once; also: contents, walk, pad, section; areas with D3_DEV=mobile for the phone
D3_SCOPE=K1 python3 -I tools/d3_act_detail.py $H stats      # every statistic against the page that owns the figure; also without D3_SCOPE, and: empty (data set of folder 1)
python3 -I tools/d3_act_voice.py $H match          # 238 sentences lead to the right question or command; also: answers, then first (every question as the first one), panel, states, flow (the voice itself), strip, rounds, phone
D3_SCOPE=K1 python3 -I tools/d3_act_voice.py $H answers     # every answer in both languages for one contract
python3 -I tools/d3_act_expo.py $H lists           # exposure: every row against the tables; also: round, back, leave, link, phone, and none (needs the data of d3_ontime.py); D3_SCOPE for one contract
python3 -I tools/d3_act_site.py $H cause            # what holds each area, delay by phase and discipline, against d3_cause.py; also: site (status, findings, workbook, places), back, phone, tags and small (name tags at six screen sizes), low (tools and menus on low phone screens)
python3 -I tools/d3_act_book.py $H book            # the detailed report against d3_cause.py: figures, margins, links, pictures; also: stop, modes, dark, phone, and whole (every late area, about two minutes)
python3 -I tools/d3_act_review.py $H change        # against a count from the tables; also: recover, decide, share, report, review, command, phone; D3_SCOPE for one contract
python3 -I tools/d3_act_tools.py $H weeks          # the tools; also: take, item, clash, rule, walk, move, phone; D3_SCOPE for one contract
python3 -I tools/d3_act_studio.py $H marks         # the studio voice with a simulated service; also: play, away, round
node tools/d3_logic.js build/readable.html $D3_DS  # the schedule logic against an own calculation (readable.html: d3_build.py … --no-pack)
node tools/d3_hub_gs.js                            # Hub.gs with stand-ins for Sheets, Drive, cache and the speech services
node tools/d3_terms.mjs                            # dictated decisions: text, owner, date
python3 -I tools/d3_act_sections.py $H nav         # also: filter, print, phone
D3_SIZE=1920x917 python3 -I tools/d3_act_sections.py $H fit   # every section fits the window, with real scroll bars
python3 -I tools/d3_compare.py ../pmis-hub-p8/build/real/ADH_PMIS_Hub_P8.html $H "executive;cost;recovery"
python3 -I tools/d3_common.py                      # stops the mock
```

The test data are synthetic. They check layout, wording and behaviour, not project figures. The microphone and the voices are simulated in the tests; how well a browser understands a real voice has to be tried on the device.
