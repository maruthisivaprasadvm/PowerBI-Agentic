#!/usr/bin/env python3
"""Build public sample reports from the bundled Contoso model and synthetic PBIR.

Accepts no user input or arbitrary report paths: uploaded/private models must never
be included in this public asset. No Python runtime is needed to VIEW the samples.
"""
import json
import hashlib
import re
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_lineage
import evaluate_bpa
import find_unused_artifacts
import load_tmdl
import render_report
import fonts
from contoso_data import write_report


def build():
    samples = {}
    # Sample frames share the app's four cached fonts; private generated reports
    # still embed them and remain self-contained.
    font_faces = "\n".join(re.findall(r"@font-face\{[^}]+\}", (ROOT / "assets" / "style.css").read_text(encoding="utf-8")))
    assert font_faces.count("@font-face") == 4
    name = "Contoso — Sample data"
    with TemporaryDirectory(prefix="pbai-contoso-") as temp:
        work = Path(temp)
        model = load_tmdl.load(str(ROOT / "samples" / "Contoso.SemanticModel"))
        model_file = work / "model.json"
        model_file.write_text(json.dumps(model), encoding="utf-8")
        report = work / "contoso-report.zip"
        write_report(report)
        nodes, edges, stats, sources, extras = build_lineage.build(str(model_file), str(report))
        lineage_html = work / "lineage.html"
        build_lineage.render(nodes, edges, stats, sources, extras, name,
                             "Demonstration PBIR · synthetic pages, visuals and bookmarks", lineage_html)
        records, summary = find_unused_artifacts.compute(find_unused_artifacts.load(str(model_file)), str(report))
        unused_html = work / "unused.html"
        find_unused_artifacts.render(records, summary, name, "Demonstration PBIR", unused_html)
        results = evaluate_bpa.evaluate(evaluate_bpa.load_model(str(model_file)), evaluate_bpa.load_rules("all"))
        bpa_html = work / "bpa.html"
        render_report.render(results, name, "all", bpa_html)
        for agent, path in [("lineage", lineage_html), ("unused", unused_html), ("bpa", bpa_html)]:
            html = path.read_text(encoding="utf-8")
            assert fonts._CSS.strip() in html
            html = html.replace(fonts._CSS.strip(), font_faces)
            assert "Download lineage JSON" not in html and "repDownload" not in html
            samples[agent] = {"html": html, "title": name}
    destination = ROOT / "assets" / "samples"
    destination.mkdir(exist_ok=True)
    manifest = {}
    for agent, data in samples.items():
        content = ("// GENERATED public Contoso example; pages/visuals/bookmarks are synthetic.\n"
                   "(globalThis.PBIP_SAMPLES ||= {})[" + json.dumps(agent) + "] = " +
                   json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
        (destination / (agent + ".js")).write_bytes(content.encode("utf-8"))
        manifest[agent] = {"bytes": len(content.encode()), "sha256": hashlib.sha256(content.encode()).hexdigest()}
    (destination / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print("Wrote three independently loaded public Contoso samples:", {k: v["bytes"] for k, v in manifest.items()})


if __name__ == "__main__":
    build()
