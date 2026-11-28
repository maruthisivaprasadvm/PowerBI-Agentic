"""Synthetic PBIR metadata for the public, bundled Contoso demonstration only."""
import json
import zipfile


def write_report(path):
    with zipfile.ZipFile(path, "w") as archive:
        def put(relative, data):
            archive.writestr("Report/definition/" + relative, json.dumps(data))

        pages = ["Sales Overview", "Product Detail", "Customer Analysis", "Regional Sales", "Trends", "Drillthrough"]
        for page, title in enumerate(pages):
            put(f"pages/p{page}/page.json", {"name": f"p{page}", "displayName": title})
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
