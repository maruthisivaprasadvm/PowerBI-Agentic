#!/usr/bin/env python3
"""Generate local, synthetic UI review reports. No server or external packages needed.

Run: python tools/preview_lineage.py
Outputs are ignored by Git and contain only the bundled Contoso model and demo data.
"""
import json
import sys
import zipfile
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_lineage as lineage
import load_tmdl
import find_unused_artifacts as unused
import evaluate_bpa
import render_report


def generate():
    out = ROOT / "output" / "ui-review"
    out.mkdir(parents=True, exist_ok=True)
    model = load_tmdl.load(str(ROOT / "samples"))
    model_path = out / "contoso-model.json"
    model_path.write_text(json.dumps(model), encoding="utf-8")
    report = out / "demo-report.zip"
    with zipfile.ZipFile(report, "w") as archive:
        def put(path, data):
            archive.writestr("Report/definition/" + path, json.dumps(data))
        for page in range(6):
            put(f"pages/p{page}/page.json", {"name": f"p{page}", "displayName": ["Sales Overview", "Product Detail", "Customer Analysis", "Regional Sales", "Trends", "Drillthrough"][page]})
            for visual in range(8):
                put(f"pages/p{page}/visuals/v{page}_{visual}/visual.json", {
                    "name": f"v{page}_{visual}",
                    "visual": {"visualType": ["card", "barChart", "tableEx", "slicer"][visual % 4],
                               "query": {"Measure": {"Expression": {"SourceRef": {"Entity": "Sales"}}, "Property": "Total Sales"},
                                         "Column": {"Expression": {"SourceRef": {"Entity": "Sales"}}, "Property": "Sales Amount"}}}})
        put("bookmarks/bookmarks.json", {"items": [{"name": "overview", "displayName": "Overview views", "children": ["default", "focus", "hidden"]}, {"name": "uncaptured"}]})
        for name, title, options, state in [
            ("default", "Sales overview — default", {"suppressData": False, "suppressDisplay": False}, "normal"),
            ("focus", "Focus revenue", {"applyOnlyToTargetVisuals": True, "targetVisualNames": ["v0_0"], "suppressActiveSection": True}, "spotlight"),
            ("hidden", "Hide detail table", {"suppressData": True}, "hidden"),
            ("uncaptured", "Target without captured display", {"applyOnlyToTargetVisuals": True, "targetVisualNames": ["v0_7"]}, None),
        ]:
            put(f"bookmarks/{name}.bookmark.json", {"name": name, "displayName": title, "options": options,
                "explorationState": {"version": "1.0", "activeSection": "p0", "sections": {"p0": {"visualContainers": {
                    "v0_0": {"singleVisual": {"display": {"mode": state}}}} if state else {}}}}})
    nodes, edges, stats, sources, extras = lineage.build(str(model_path), str(report))
    assert len(extras["bookmarks"]) == 4
    assert stats["visuals"] == 48 and stats["pages"] == 6
    assert extras["bookmarks"][2]["visuals"][0]["state"] == "hidden"
    assert extras["bookmarks"][3]["visuals"][0]["state"] == "unknown"
    assert extras["bookmarks"][1]["group"] == "Overview views"
    assert extras["bookmarks"][1]["options"]["suppressActiveSection"] is True
    # Exercise archive and folder input paths with the same report metadata.
    folder = out / "Demo.Report"
    with zipfile.ZipFile(report) as archive:
        archive.extractall(folder)
    assert lineage.parse_bookmarks(str(folder / "Report")) == extras["bookmarks"]
    with zipfile.ZipFile(out / "contoso-project.zip", "w") as archive:
        for path in (ROOT / "samples").rglob("*.tmdl"):
            archive.write(path, path.relative_to(ROOT / "samples").as_posix())
        for path in (folder / "Report" / "definition").rglob("*.json"):
            archive.write(path, "Contoso.Report/" + path.relative_to(folder / "Report").as_posix())
    lineage.render(nodes, edges, stats, sources, extras, "Contoso · UI review sample", "Synthetic PBIR report · 6 pages / 48 visuals", out / "canvas-preview.html")
    # A deeper/wider dependency graph exercises scrolling beyond the small sample.
    stress_nodes = list(nodes)
    stress_edges = list(edges)
    root = next(n["id"] for n in nodes if n["label"] == "Total Sales")
    prev = root
    for i in range(13):
        nid = f"M:Stress:Depth{i}"
        stress_nodes.append({"id": nid, "label": f"Long dependency level {i:02d} — regional revenue calculation", "type": "Measure", "table": "Sales"})
        stress_edges.append({"from": prev, "to": nid, "kind": "dax"})
        prev = nid
    for i in range(60):
        nid = f"M:Stress:Branch{i}"
        stress_nodes.append({"id": nid, "label": f"Revenue downstream branch {i:02d}", "type": "Measure", "table": "Sales"})
        stress_edges.append({"from": root, "to": nid, "kind": "dax"})
    stress_stats = dict(stats, nodes=len(stress_nodes), edges=len(stress_edges), byType=dict(Counter(n["type"] for n in stress_nodes)))
    lineage.render(stress_nodes, stress_edges, stress_stats, sources, extras, "Contoso · overflow stress sample", "Synthetic wide / deep graph", out / "canvas-stress.html")
    empty_extras = dict(extras, bookmarks=[])
    lineage.render(nodes, edges, stats, sources, empty_extras, "Contoso · empty bookmarks", "UI review sample", out / "canvas-empty.html")
    records, summary = unused.compute(unused.load(str(model_path)), str(report))
    unused.render(records, summary, "Contoso · UI review sample", "Synthetic PBIR report", out / "unused-preview.html")
    large_records = [dict(records[i % len(records)], name=f"{records[i % len(records)]['name']} · stress sample {i:04d} with a long artifact label") for i in range(1200)]
    large_types = {}
    for record in large_records:
        counts = large_types.setdefault(record["type"], {"total": 0, "unused": 0})
        counts["total"] += 1
        counts["unused"] += record["status"] == "Unused"
    unused.render(large_records, {"byType": large_types, "totalScanned": len(large_records), "totalUnused": sum(r["status"] == "Unused" for r in large_records)}, "Unused artifacts · stress sample", "Synthetic 1,200-artifact review", out / "unused-stress.html")
    unused.render([], {"byType": {}, "totalScanned": 0, "totalUnused": 0}, "Empty model · UI review", "No artifacts", out / "unused-empty.html")
    results = evaluate_bpa.evaluate(evaluate_bpa.load_model(str(model_path)), evaluate_bpa.load_rules("all"))
    render_report.render(results, "Contoso · UI review sample", "all", out / "bpa-preview.html")
    large_results = [dict(results[i % len(results)], id=f"STRESS_{i:04d}") for i in range(1200)]
    large_results[0] = dict(large_results[0], name="Stress rule — long model object references and remediation", severity=5, status="Fail", violationCount=200, violations=[f"Sales[Long object name {i:04d}]" for i in range(200)], description="Review these objects and their model references before applying a change. " * 15)
    render_report.render(large_results, "BPA · stress sample", "Synthetic 1,200-rule review", out / "bpa-stress.html")
    render_report.render([], "BPA · empty results", "No rules", out / "bpa-empty.html")
    print(f"Bookmark parsing checks passed; {len(nodes)} nodes, {stats['visuals']} visuals, 4 bookmarks.")
    print(f"Preview: {out / 'canvas-preview.html'}")
    print(f"Stress: {out / 'canvas-stress.html'}")


if __name__ == "__main__":
    generate()
