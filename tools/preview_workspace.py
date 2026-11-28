#!/usr/bin/env python3
"""Generate an explicitly labelled navigation preview using pre-generated reports.

Run tools/preview_lineage.py first. This development-only page substitutes a
runtime adapter for the CDN Python dependency; it never claims to analyze uploads.
The real index.html and analysis runtime are not changed by this helper.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "ui-review"


def generate():
    fixtures = {}
    for agent, filename, stats in [
        ("lineage", "canvas-preview.html", {"nodes": 93, "edges": 172, "visuals": 48}),
        ("unused", "unused-preview.html", {"totalScanned": 22, "totalUnused": 11}),
        ("bpa", "bpa-preview.html", {"total": 110, "passed": 58, "failed": 27}),
    ]:
        fixtures[agent] = {"status": "ok", "html": (OUT / filename).read_text(encoding="utf-8"),
                           "filename": filename, "stats": stats}
    adapter = """<script>
const previewReports = FIXTURES;
window.PbipAnalysisClient = class {
  async run({agent}) { return {result:previewReports[agent],metrics:{fixture:true}}; }
  clearProject() {}
};
</script>""".replace("FIXTURES", json.dumps(fixtures).replace("<", "\\u003c"))
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = html.replace('href="assets/', 'href="../../assets/').replace('src="assets/', 'src="../../assets/')
    html = html.replace('<script src="../../assets/app.js', adapter + '\n<script src="../../assets/app.js')
    html = html.replace('<main class="shell" id="start">', '<main class="shell" id="start"><p class="note" role="note"><b>UI navigation preview:</b> Uses pre-generated Contoso reports. Selected files are not analyzed on this preview page.</p>')
    (OUT / "workspace-preview.html").write_text(html, encoding="utf-8")
    print(OUT / "workspace-preview.html")


if __name__ == "__main__":
    generate()
