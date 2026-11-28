# 🔗 Power BI Agentic

**Understand any Power BI model in your browser — no install, nothing uploaded.**

## 👉 Open the app: **https://maruthisivaprasadvm.github.io/PowerBI-Agentic/**

Pick your Power BI project and explore reports on your model's **lineage**,
**unused fields**, and **best‑practice issues**. Everything runs inside your own browser —
your data never leaves your computer.

---

## How to use it — 3 steps

1. **Open the app** → [maruthisivaprasadvm.github.io/PowerBI-Agentic](https://maruthisivaprasadvm.github.io/PowerBI-Agentic/) *(Chrome or Edge work best).*
2. **Choose your model** → click **📂 Choose PBIP folder…** and select your **Power BI Project (`.pbip`)** folder — or drag‑and‑drop a `.zip` of it.
3. **Run an agent** → select an agent card, then click **Run selected agent**. This button becomes available after choosing a project. Results open in the same page. Use the fixed left menu to switch between **Home**, **Data Lineage**, **Unused Artifacts**, and **Best Practice Analyzer** without reloading.

Home starts with no agent selected. **Run selected agent** requires both a PBIP folder and an explicit agent choice. The left menu initially opens prebuilt **Contoso — Sample data** reports without an upload or Python runtime. Use the **Contoso sample / Your project** switch above a report to compare contexts. Uploading a folder switches to Your project; browsing examples never selects a Home agent or discards uploaded files.

Home retains the selected PBIP folder and completed results. Sample and personal reports each keep their own views and filters while switching contexts or agents. Use **Project settings** to return to folder selection, **Run again** to refresh a personal result, or **Clear project** to discard the upload and its results. Selecting another folder clears only personal results. Project files and results remain in memory for the current browser session; reloading starts a new session.

`assets/samples/` contains independently loaded reports built exclusively from the bundled `samples/Contoso.SemanticModel` and synthetic PBIR metadata (six pages, 48 visuals and four bookmarks). They contain no uploaded data and share the application's cached fonts. `python tools/build_web.py` rebuilds both the Python bundle and these public examples; `python tools/build_samples.py` rebuilds just the examples. Viewing samples needs no Python runtime, backend, API key or account.

> 💡 No `.pbip` yet? In **Power BI Desktop → File → Save as → Power BI Project (.pbip)**.
> The first uploaded-project run loads the bundled Pyodide runtime from this static site (about 13.8 MB of raw runtime files). Analysis runs in a background worker. Later agents reuse the runtime and copied project metadata; their duration depends on model size and browser resources.

---

## What you get

| Agent | What it tells you |
|---|---|
| 🔗 **Data Lineage** | How everything connects — source → table → column → measure → visual → page. Plus the **data model** (relationships & cross‑filter), a **DAX** browser, and security roles (RLS). |
| 🧹 **Unused Artifacts** | Measures, columns, tables and relationships that **nothing uses** — your safe‑to‑delete list. |
| ✓ **Best Practice Analyzer** | Your model graded against industry **best‑practice rules** — naming, DAX, relationships, formatting, performance. |

Reports display in the main workspace. The browser interface has no report-download or lineage JSON export controls.

---

## 🔒 Your data stays private

**Nothing is uploaded.** Your Power BI files are read and analysed **entirely inside your browser**.
There is no server and no network call with your data — close the tab and nothing remains.

---

## Screenshots — a quick walkthrough

Actual browser captures of the current light-theme workspace. Agent screens use the built-in **Contoso — Sample data** reports, with six synthetic report pages, 48 visuals and four bookmarks. No personal project data is shown.

### 1 · Open the app — pick your model & run an agent

Choose the parent PBIP folder, select an agent, then use **Run selected agent**. No agent is selected by default. The left menu also opens Contoso examples without selecting a folder.

![Home — PBIP folder selection and three unselected analysis agents](docs/screenshot-home.jpg)

### 2 · 🔗 Data Lineage

A full map of how your model fits together. The report opens with several linked views:

**Tables & Columns** — vertically stacked table sections with column types, measures, calculation groups and field parameters.

![Data Lineage — vertically stacked Tables & Columns workspace](docs/screenshot-lineage.jpg)

**Data Model** — all relationships, with cardinality, cross‑filter direction, and filter flow.

![Data Lineage — Data Model relationship table](docs/screenshot-lineage-datamodel.jpg)

**Visual Lineage** — trace sources through tables and measures to report visuals. Use the contained canvas, trace views, Fit and zoom controls to explore larger graphs.

![Data Lineage — Visual Lineage canvas and trace controls](docs/screenshot-lineage-visual.jpg)

**DAX** — browse measures & calculated columns and read the exact expression behind each.

![Data Lineage — DAX library and selected measure expression](docs/screenshot-lineage-dax.jpg)

**Visuals & Fields** — browse report pages and expand a visual to inspect its measures, columns, roles and source tables.

![Data Lineage — expanded Visuals & Fields details](docs/screenshot-lineage-fields.jpg)

**Dependency Explorer** — pick any object and trace what it depends on and what it impacts.

![Data Lineage — Dependency Explorer graph, object details and tree](docs/screenshot-lineage-explorer.jpg)

Large reports stay within the portal: Visual Lineage diagrams and Dependency Explorer graphs scroll in both directions when needed; the Explorer tree and Visuals & Fields list have bounded scrolling. On narrow screens, visual field tables can scroll horizontally inside their cards.

Data Lineage uses a canvas workspace with the existing embedded iA Writer fonts, a compact navigation rail, light/dark themes, and collapsible object/details panels. Both lineage canvases offer Fit, zoom and background drag-to-pan controls. The dedicated **Bookmarks** tab replaces the former Visual Lineage bookmark subtab and supports search and group filtering, target pages, affected visual IDs, captured visibility and available options. Missing display state is labelled **not captured**. Report bookmarks require PBIP/PBIR metadata; personal service bookmarks and legacy binary PBIX bookmark extraction are unavailable. Metadata follows the [Microsoft bookmark schema](https://developer.microsoft.com/json-schemas/fabric/item/report/definition/bookmark/1.3.0/schema.json).

All three reports place the author, LinkedIn and Support links immediately before the theme button in a responsive header. Data Lineage artifact markers, graph outlines and section labels use the same theme-aware colour tokens as its legend. A stable page scrollbar gutter keeps the content aligned when switching tabs of different lengths.

Unused Artifacts follows the same workspace design and embedded fonts, opening in light theme. **Artifact Explorer** combines collapsible search/type/status filters, a bounded results table with sortable headers, and a selected-artifact evidence panel. **Usage Overview** shows the existing unused/used totals by type; choosing a type returns to its filtered results. Artifact dots match the type legend in both themes, while red/green badges represent usage status. The redesign preserves the existing usage analysis and self-contained HTML output. The preview helper also generates `unused-preview.html`, `unused-stress.html` (1,200 artifacts), and `unused-empty.html` under `output/ui-review/`.

Best Practice Analyzer shares this workspace style and light-theme default. **Rule Explorer** provides search, outcome/category/severity filters, sorting, collapsible panels, and full rule descriptions and captured offending objects. **Evaluation Overview** separates pass, fail, N/A and not-evaluated category totals and offers category/severity drilldowns. Extended N/A and not-evaluated status messages are grouped correctly, while full evaluation text remains in rule details. Passed counts and pass rate include N/A outcomes, as labelled. Severity colours match the legend in both themes. Rule evaluation itself is unchanged. The preview helper generates `bpa-preview.html`, `bpa-stress.html` (1,200 rules and a 200-object example), and `bpa-empty.html`.

For local design review, `python tools/preview_lineage.py` generates self-contained sample reports under the ignored `output/ui-review/` directory, including 48 visuals, four bookmarks, empty bookmarks and a wide/deep graph. This optional developer helper adds no runtime requirement to the browser application. Rebuild the static browser bundle after template/parser changes with `python tools/build_web.py`.

**Security (RLS)** — row‑level security roles and the filters each one applies.

![Data Lineage — Security roles and RLS expressions](docs/screenshot-lineage-security.jpg)

**Bookmarks** — vertically stacked report bookmark cards with a group filter, bookmark/page/visual search, available options and captured visual visibility. Missing display state is shown as **not captured**.

![Data Lineage — report bookmarks and captured visibility states](docs/screenshot-lineage-bookmarks.jpg)

### 3 · 🧹 Unused Artifacts

**Artifact Explorer** — review detected unused candidates with search, usage/type filters, a results table and selected-object evidence. Confirm the evidence before removing an artifact.

![Unused Artifacts — Artifact Explorer filters, results and evidence panel](docs/screenshot-unused.jpg)

**Usage Overview** — compare unused and scanned counts by artifact type, then drill into the corresponding results.

![Unused Artifacts — Usage Overview by artifact type](docs/screenshot-unused-overview.jpg)

### 4 · ✓ Best Practice Analyzer

**Rule Explorer** — filter by outcome, category and severity, then inspect rule details, remediation guidance and captured offending objects. Passed, N/A and not-evaluated outcomes remain distinct.

![Best Practice Analyzer — Rule Explorer and selected rule details](docs/screenshot-bpa.jpg)

**Evaluation Overview** — compare category outcomes in separate numeric columns. Scroll within the overview panel for the severity breakdown, ordered from S1 (highest priority) to S5.

![Best Practice Analyzer — Evaluation Overview category outcome columns](docs/screenshot-bpa-overview.jpg)

---

## Good to know

- **Supported input:** Power BI **Projects (`.pbip` / TMDL)** — a folder or a `.zip`.
- **Not supported:** binary **`.pbix`** files — a browser can't read them. Save as `.pbip` first (one‑time, in Power BI Desktop).
- **Best experience:** Chrome or Edge (best folder picker). Firefox also reads folders; on Safari, zip the project and choose the `.zip`.

---

## ❤️ Support this project

Power BI Agentic is **free and open** — no sign‑up, no ads, nothing uploaded. If it saves you
time and you'd like to help keep it maintained, you can **buy me a coffee** on Ko‑fi. Any amount
(in **AUD**) is genuinely appreciated — it's a one‑off, no subscription, no account needed.

### 👉 **[Support on Ko‑fi](https://ko-fi.com/maruthisivaprasadvm)**

Learn more about what I build at **[cloudbiexpert.com](https://www.cloudbiexpert.com/)**.

---

## Run it on your own computer (optional)

The delivered application is a static site. End users need only a browser and its hosted URL. For an optional local preview, use **Git**, **Python 3**, and a browser; no backend application or Node runtime is required to use it.

```bash
git clone https://github.com/maruthisivaprasadvm/PowerBI-Agentic.git
cd PowerBI-Agentic
python -m http.server 8777    # then open http://127.0.0.1:8777
```

On Windows you can also just run `tools\serve_web.bat`. (A static server is required — opening
`index.html` directly as a `file://` won't work.)

## Validation before release

Developers with Python 3.12+ and Node 22+ can run `python tools/validate.py`. It rebuilds the public assets, prepares public fixtures, checks all three Python agents, executes the production worker handler with real local WebAssembly/Python, verifies runtime integrity and sample payload budgets, and checks the diff. No dependency installation or external service is needed for this command.

Follow [the browser checklist](docs/VALIDATION.md) after automated checks. See [performance changes](docs/PERFORMANCE.md) and [recorded validation and remaining release checks](docs/VALIDATION_RESULTS.md). Generated reports and test output stay under ignored `output/`; never commit private uploaded metadata. Runtime provenance and licenses are in `assets/runtime/pyodide/`.

---

Made by **[Maruthi Siva Prasad VM](https://www.cloudbiexpert.com/)** · [LinkedIn](https://www.linkedin.com/in/maruthi-siva-prasad/) — licensed **MIT**.
