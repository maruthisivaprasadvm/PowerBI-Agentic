# Local validation record — 28 November 2026

## Scope and release status

Core local checks passed on Windows with native Python 3.14, Node and real Pyodide 0.26.4, plus the Codex Chromium browser at `http://127.0.0.1:8787/`. This is a reviewed public Contoso/synthetic PBIR fixture, not a private production project. Nothing was committed, pushed or deployed.

The application remains static and browser-only. Before merging/releasing, complete real large-project validation, current Chrome/Edge checks and the candidate hosting/subpath check in `VALIDATION.md`. These are unverified; this record does not claim universal error-free operation. The new GitHub Actions workflow is prepared locally and has not run on GitHub.

## Automated evidence

`python tools/validate.py` passes 12 native Python tests and 10 Node tests, including the real WASM worker handler. Coverage includes all three agents, known totals, folder/ZIP equivalence, bookmark groups/states, model-only inputs, malformed/report-only/empty/corrupt inputs, script/HTML escaping, concurrent-run rejection, worker recovery, project-file reuse, temporary-file cleanup, runtime integrity, source/bundle consistency, sample size budgets, report script syntax and absent download controls. `git diff --check` passes (Windows line-ending warnings are informational).

Machine-readable output is generated under ignored `output/validation/automated-results.json` and `wasm-results.json`. Fixtures/stress reports are deliberately regenerated and excluded from Git.

## Actual browser analysis

The production app and worker processed the public fixture's 71 metadata files. No analysis results were mocked for these runs.

| Agent | Verified results | Worker timing |
|---|---|---|
| Data Lineage | 93 nodes, 172 edges, 7 tables, 48 visuals, 6 pages, 4 report bookmarks | 4,789 ms total: 2,883 runtime init, 1,479 file reads, 427 analysis |
| Unused Artifacts | 22 scanned, 11 unused, 11 used | 153 ms; reused runtime/files |
| Best Practice Analyzer | 110 rules, 58 passed including 7 N/A, 27 failed, 25 not evaluated | 169 ms; reused runtime/files |

These browser timings include worker startup/reads/analysis but exclude report paint. The first run here was runtime-cold within the page; HTTP assets may have been cached. They are observations on this machine, not benchmark guarantees or a measured before/after speed ratio.

Browser checks confirmed no default Home agent; disabled Run until prerequisites; independent sample loading; responsive navigation during analysis; all eight Lineage views; table and visual-field filtering/no-match state; model relationship details; trace switching and zoom/Fit; dependency selection/tree collapse; RLS; bookmark groups and shown/hidden/not-captured state; Unused status/search counts and Usage Overview; BPA filters, overview columns and S1–S5 counts/order. Sample and personal views retain separate state. Report-only input blocks Run; corrupt ZIP returns a useful error and valid-folder analysis recovers. Clear removes personal result frames and agent selection while keeping samples available. No browser console errors were recorded in these runs.

The same three agents also completed through the browser with a ZIP-only selected folder, returning the same totals. Wide/deep Lineage stress content (166 nodes, 245 edges, a 13-level added chain and 60 added branches) remained contained: the Explorer canvas exposed both scroll axes after zoom; its tree scrolled within a bounded panel. The Visual Lineage canvas also scrolled within its panel. Unused and BPA 1,200-item stress reports supported filtering and bounded table scrolling; keyboard selection reached BPA rule `STRESS_1199`. Empty Unused/BPA reports and missing bookmark metadata showed useful empty states. Embedded BPA height was stable at 1,672 px across successive observations.

One broad DOM/style inspection of every element in the 1,200-rule stress report exceeded the browser-tool timeout. After closing that inspection and reopening, targeted search, keyboard row selection and container measurements succeeded. This was not counted as a passing full-page performance profile; use a dedicated browser performance trace for larger real reports.

Narrow 390×844 and desktop 1440×1000 viewports were exercised. Both themes render, navigation remains available, and measured root document width does not exceed its viewport. Narrow report tables use contained scrolling. This is not a complete screen-reader/accessibility audit, and drag-to-pan/touch gestures need manual release checks.

## Performance and reliability fixes

Analysis/file reads moved off the UI thread; runtime and project files are reused; runtime assets are pinned and same-origin; public sample assets are split and share fonts; temporary Python output/model JSON is removed; iframe height updates avoid growth feedback. The first Lineage sample asset is 89.8% smaller in raw bytes than the old combined sample asset. HTML/script metadata encoding and Home BPA passed totals were corrected. See `PERFORMANCE.md` for tradeoffs and measurement scope.
