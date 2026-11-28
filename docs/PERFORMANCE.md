# Performance changes and measurement

Implemented locally on 28 November 2026. These changes preserve static hosting and client-side analysis.

| Change | Effect and verification |
|---|---|
| Lazy background worker | Home and public samples initialize no Python runtime. Python initialization, file reads and analysis run outside the UI thread; navigating Home while real analysis initializes was checked in the Codex browser. |
| Same-origin pinned Pyodide 0.26.4 | Removes analysis startup's dependency on a third-party runtime CDN, which failed in this environment. About 13.8 MB of raw vendored files increases the repository/site payload, but loads only when analysis is requested. Normal HTTP caching applies; this is not an offline guarantee. |
| One runtime and file copy per project revision | Later agents reuse the initialized worker and copied metadata. Automated WASM checks count file reads to prove reuse. Python analysis still runs separately for each agent. |
| Independent public samples | First Lineage sample is 126,024 raw bytes versus the former 1,230,052-byte combined sample asset: 89.8% smaller. Unused is 35,562 and BPA 80,223 bytes. All three total 241,809 bytes, 80.3% below the former monolith. These are raw asset sizes, not measured transferred/compressed bytes or LCP improvements. |
| Shared sample fonts | Public samples reuse the four bundled application fonts. Uploaded-project/generated reports retain embedded fonts for self-contained rendering. |
| Metadata selection | Ignores image assets, local `.pbi` cache and unrelated folders before copying to Python. ZIPs are passed intact for existing extraction logic. |
| Cleanup and stable sizing | Destroys Python proxy objects, removes temporary output/model JSON, clears old project files on replacement/reset, and writes iframe size only when it changes. Cached result frames intentionally retain reports to preserve views. |

`output/validation/wasm-results.json` records real local WASM timings. Each record identifies success/error, initialization, read, analysis and total time plus project-file reuse. Those tests adapt the worker's script loading to Node filesystem access; browser rendering and network time are excluded. Browser console messages provide separate production-worker measurements.

For larger private models, profile first before adding complexity. Likely next candidates are debounced searches, virtualized long result lists, limits on inactive cached iframe views, and incremental graph layout. Establish real-model baselines and verify graph interaction/selection before adopting them. None is claimed as implemented here.

Hosting should cache versioned assets, compress text, and serve WASM with its correct MIME type. Verify these on the deployed host; local code cannot confirm CDN configuration. No service worker or persistent project storage was introduced.

Official references: [Pyodide worker guidance](https://pyodide.org/en/0.26.4/usage/webworker.html) explains the main-thread blocking behaviour and worker approach; [self-hosting Pyodide](https://pyodide.org/en/0.26.4/usage/downloading-and-deploying.html) describes the static runtime files and serving requirements.
