# Bundled analysis runtime

Pyodide 0.26.4, including CPython 3.12.1, is served locally by the static application. These files are loaded only when a user runs an uploaded-project analysis. No package installation or external runtime CDN is required during analysis.

Official source package: https://registry.npmjs.org/pyodide/-/pyodide-0.26.4.tgz

`manifest.json` records the pinned npm tarball SHA-512 integrity and each vendored file's SHA-256 and size. `python tools/vendor_runtime.py` re-fetches and verifies that package. The helper also fetches the Pyodide 0.26.4 license and the CPython 3.12 license from their official repositories. Preserve `LICENSE-PYODIDE.txt` and `LICENSE-PYTHON.txt` when redistributing.

This is an existing pinned runtime, not a claim that this is the latest release. Upgrades require rerunning the native, WASM, browser and hosting checks in `docs/VALIDATION.md`.
