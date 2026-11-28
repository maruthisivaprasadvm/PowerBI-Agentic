"""Real native Python regressions; inputs are exclusively public Contoso fixtures."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT), str(ROOT / "scripts"), str(ROOT / "tools")]
import pyagent
import build_lineage
import find_unused_artifacts
import render_report
from prepare_validation import prepare
from report_utils import html_text, json_script


class PipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(prefix="pbai-tests-")
        cls.work = Path(cls.temp.name)
        cls.fixtures = prepare(cls.work / "fixtures")
        cls.old_root = pyagent.ROOT
        pyagent.ROOT = cls.work
        cls.results = {agent: pyagent.run(agent, str(cls.fixtures / "ContosoProject"))
                       for agent in pyagent.AGENTS}

    @classmethod
    def tearDownClass(cls):
        pyagent.ROOT = cls.old_root
        cls.temp.cleanup()

    def test_three_real_agents_complete(self):
        for agent, result in self.results.items():
            with self.subTest(agent=agent):
                self.assertEqual(result["status"], "ok", result)
                self.assertIn("iA Writer Quattro", result["html"])
                self.assertNotIn("fonts.googleapis.com", result["html"])

    def test_lineage_known_graph(self):
        stats = self.results["lineage"]["stats"]
        self.assertEqual((stats["nodes"], stats["edges"], stats["visuals"], stats["pages"]), (93, 172, 48, 6))

    def test_unused_known_counts(self):
        stats = self.results["unused"]["stats"]
        self.assertEqual((stats["totalScanned"], stats["totalUnused"]), (22, 11))
        self.assertEqual(sum(s["total"] for s in stats["byType"].values()), 22)

    def test_bpa_home_matches_pass_including_na(self):
        self.assertEqual(self.results["bpa"]["stats"], {"total": 110, "passed": 58, "failed": 27})

    def test_bookmark_groups_and_captured_states(self):
        bookmarks = build_lineage.parse_bookmarks(str(self.fixtures / "ContosoProject"))
        self.assertEqual(len(bookmarks), 4)
        self.assertEqual(bookmarks[1]["group"], "Overview views")
        self.assertEqual(bookmarks[2]["visuals"][0]["state"], "hidden")
        self.assertEqual(bookmarks[3]["visuals"][0]["state"], "unknown")

    def test_zip_is_equivalent_to_folder(self):
        import shutil
        archive_dir = self.work / "archive-input"
        archive_dir.mkdir()
        shutil.copy2(self.fixtures / "contoso-project.zip", archive_dir)
        for agent in pyagent.AGENTS:
            result = pyagent.run(agent, str(archive_dir))
            self.assertEqual(result["status"], "ok", result)
            self.assertEqual(result["stats"], self.results[agent]["stats"])

    def test_model_only_is_supported(self):
        result = pyagent.run("lineage", str(ROOT / "samples" / "Contoso.SemanticModel"))
        self.assertEqual(result["status"], "ok", result)
        self.assertEqual(result["stats"]["visuals"], 0)

    def test_invalid_inputs_return_errors(self):
        for folder in ("Empty", "ReportOnly", "CorruptZip", "MalformedModel"):
            for agent in pyagent.AGENTS:
                with self.subTest(folder=folder, agent=agent):
                    result = pyagent.run(agent, str(self.fixtures / folder))
                    self.assertEqual(result["status"], "error")
                    self.assertTrue(result["message"])

    def test_unknown_agent_returns_error(self):
        result = pyagent.run("unknown", str(self.fixtures / "ContosoProject"))
        self.assertEqual(result["status"], "error")
        self.assertIn("Unknown agent", result["message"])

    def test_download_controls_absent(self):
        for result in self.results.values():
            self.assertNotRegex(result["html"], r'(?i)(repDownload|Download lineage JSON|Download HTML|\bdownload\s*=)')

    def test_script_json_round_trip(self):
        payload = {"label": '</script><script id="injected">& Ω\u2028\u2029'}
        encoded = json_script(payload)
        self.assertNotIn("<", encoded)
        self.assertEqual(json.loads(encoded), payload)

    def test_report_names_and_values_cannot_break_script_or_html(self):
        attack = '</script><script id="injected">alert(1)</script>'
        escaped = html_text(attack)
        paths = [self.work / f"escape-{i}.html" for i in range(3)]
        build_lineage.render([], [], {}, {}, {}, attack, attack, paths[0])
        find_unused_artifacts.render([], {}, attack, attack, paths[1])
        render_report.render([{"name": attack}], attack, attack, paths[2])
        for path in paths:
            content = path.read_text(encoding="utf-8")
            self.assertNotIn('<script id="injected">', content)
            self.assertIn(escaped, content)


if __name__ == "__main__":
    unittest.main()
