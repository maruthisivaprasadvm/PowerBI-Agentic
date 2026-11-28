# End-to-end validation before main

Run these checks on a review branch before merging. Local tests do not establish that every private Power BI model or browser works. Do not commit generated reports: they contain model metadata.

## 1. Rebuild and run repeatable checks

From the repository root with Python 3.12+ and Node 22+:

```text
python tools/validate.py
```

Expect all checks to pass. Read `output/validation/automated-results.json` and `wasm-results.json`; an analysis with `status: error` is an intentional invalid-input test, not a successful performance measurement. The command rebuilds the Python bundle and independent public samples, prepares fixtures, generates review/stress reports, runs Python and Node tests, and checks whitespace. No uploaded/private project is used.

## 2. Open Home and sample reports

For local testing, serve the static repository with `python -m http.server 8787 --bind 127.0.0.1`, then visit `http://127.0.0.1:8787/`. This is a developer preview; hosted end users start no server.

1. Reload with browser developer tools open. Home must load without Python/WASM, the analysis bundle or sample reports. No agent is selected; Run selected agent is disabled.
2. Open each agent from the left rail. Each must show **Contoso — Sample data**, load only its own public sample, and keep navigation visible. No report-download controls should appear.
3. Return Home. Browsing samples must not select an agent or enable Run.

## 3. Select a project and execute all agents

1. Choose `output/validation/fixtures/ContosoProject`. Select the parent folder containing both `.SemanticModel` and `.Report`. Expect 71 metadata files; the fixture's image and `.pbi` cache are excluded.
2. With no agent chosen, Run stays disabled. Choose Data Lineage, then Run. Observe progress. Navigate Home during initialization to confirm the UI remains responsive.
3. Expect **Your project**, 93 nodes, 172 edges, seven tables, 48 visuals and six pages. The report is synthetic; it extends the bundled Contoso model for UI coverage.
4. Open Unused Artifacts, then run for Your project: 22 artifacts, 11 unused and 11 used.
5. Open Best Practice Analyzer, then run: 110 rules, 27 failed, 58 passed including seven N/A, and 25 not evaluated. Pass excluding N/A is 51. Do not present not-evaluated rules as passed or claim equivalent coverage to the full external BPA engine.
6. Console metrics for the later agents should show `reusedProjectFiles: true` and no new file copy. No uncaught application errors or failed runtime requests should appear.
7. Repeat all agents with `contoso-project.zip` (select `output/validation/fixtures/ZipProject` or use ZIP drop). Folder and ZIP results must agree.

## 4. Exercise all eight Data Lineage tabs

| View | Actions and expected behaviour |
|---|---|
| Tables & Columns | Search a table/column; verify all seven table sections can be reached vertically and labels match the legend. |
| Data Model | Search relationships; check cardinality, active/inactive state, filter direction and related table names. |
| Visual Lineage | Exercise Full Lineage, Visual Trace, Source Trace and Column Impact; change selection; Fit, zoom and drag the background. Nodes remain opaque; edges stay behind them. Scroll to graph extents. |
| DAX | Search and select expressions. Full expressions remain readable and match fixture metadata. |
| Visuals & Fields | Search pages/visuals/fields; expand details. All six pages and 48 visuals remain accessible within bounded panels. |
| Dependency Explorer | Search/filter objects, choose a measure, recenter by clicking a node, expand/collapse upstream/downstream tree branches, change zoom and Fit. Both graph and tree stay contained. |
| Security (RLS) | Verify both sample roles and their table filters; no altered analysis results. |
| Bookmarks | Four bookmarks; group filter Overview views returns three. Search names/pages/visuals. Verify shown, hidden and not-captured visibility, target page and bookmark options. Personal service bookmarks must not be invented. |

Also open `output/ui-review/canvas-stress.html` and `canvas-empty.html`: test the wide/deep dependency graph/tree and empty bookmark state. Synthetic stress data tests layout, not the accuracy of a private production model.

## 5. Exercise Unused Artifacts and BPA

Unused: test All/Unused/Used (22/11/11), type and text filters, no-match state, sortable headers, keyboard selection, detail evidence and collapsible panels. Open Usage Overview; select an artifact type to drill into its list. Inspect `unused-stress.html` (1,200 artifacts) and `unused-empty.html`.

BPA: test status/category/severity combinations, no-match state, sortable headers, keyboard row selection, offending objects and remediation detail. In Evaluation Overview, inspect separate Pass/Fail/Not applicable/Not evaluated columns; drill into category and severity. Severity order is S1 to S5, with red/orange/yellow/green/blue respectively. Failed counts in the fixture are 9/17/1/0/0. Inspect `bpa-stress.html` (1,200 rules, including a 200-object detail) and `bpa-empty.html`.

## 6. State, errors and recovery

1. Change a filter/tab on Your project and a different filter on Contoso. Switch agents, contexts and Home; each cached report should retain its own state.
2. Clear project: remove uploaded files/results and clear the chosen Home agent; Contoso examples remain available.
3. Select ReportOnly or Empty: Run must stay disabled with useful guidance. Unsupported binary PBIX is not treated as a supported model.
4. Select CorruptZip or MalformedModel and run: show a useful error, restore controls, then successfully run the valid fixture. No stale result should be labelled as the newly selected project.
5. Reload: project metadata/results must not be restored from storage. Theme preference may persist. Check that project contents are never sent in network requests.

## 7. Layout and accessibility

Check all tabs at desktop (1440×1000) and narrow (390×844) widths, in light and dark themes. Use keyboard Tab/Enter/Space for navigation, agent cards, run, filters and details. Confirm visible focus, legible text, matching legend colours and no overlapping header controls. Large panels may scroll horizontally/vertically; the entire app must not overflow horizontally. Resize repeatedly and confirm iframe/page height stops growing. Reset browser zoom to 100% when comparing layouts.

## 8. Performance and hosting release gate

1. Record browser version, hardware, project file count/bytes, model node/edge counts and cold/warm console metrics. Worker timings exclude report paint; use the browser Performance panel to inspect paint, long tasks and interaction latency separately.
2. Compare the same dataset on the same machine, with cache state recorded. Home should have no runtime request, only the selected sample should load, subsequent agents should reuse files, and navigation should remain usable during analysis. Large real models need their own baseline; Contoso timings are not an SLA.
3. Test the candidate static build at its intended subpath. Verify 200 responses for worker, bundle, fonts, WASM and standard-library ZIP. Serve `.wasm` as `application/wasm`; do not rewrite missing assets to HTML. Test first-run and cache-hit analysis. No backend or external CDN should be required for these agents.
4. Repeat critical upload/run/navigation/error flows in current Chrome and Edge; record Firefox/Safari limitations separately. These browsers and a deployed URL require explicit verification, not inference from Codex Chromium.
5. Review `git diff`, run the automated command again after code changes, ensure `output/` and private metadata remain ignored, and use a reviewed PR for main. CI passes do not replace the browser and real-model checks above.
