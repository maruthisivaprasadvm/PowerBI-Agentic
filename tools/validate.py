#!/usr/bin/env python3
"""Repeatable local/CI release checks. No browser or deployment is automated."""
import json
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "validation"


def main():
    # Windows consoles may default to cp1252; Node's test reporter uses Unicode.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    OUT.mkdir(parents=True, exist_ok=True)
    commands = [
        [sys.executable, "tools/build_web.py"],
        [sys.executable, "tools/prepare_validation.py"],
        [sys.executable, "tools/preview_lineage.py"],
        [sys.executable, "-m", "unittest", "discover", "-s", "tests", "-v"],
        ["node", "--test", "tests/assets.test.cjs", "tests/client.test.cjs", "tests/runtime.test.cjs"],
        ["git", "diff", "--check"],
    ]
    checks = []
    for command in commands:
        start = time.perf_counter()
        result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
        output = result.stdout + result.stderr
        print(" ".join(command), flush=True)
        print(output, flush=True)
        checks.append({"command": command, "passed": result.returncode == 0,
                       "seconds": round(time.perf_counter() - start, 3), "output": output})
        if result.returncode:
            break
    summary = {"timestampUTC": datetime.now(timezone.utc).isoformat(), "checks": checks,
               "passed": len(checks) == len(commands) and all(c["passed"] for c in checks),
               "scope": "Native Python, real local WASM worker handler and static assets. Browser checks are recorded separately."}
    (OUT / "automated-results.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    if not summary["passed"]:
        raise SystemExit(1)
    print("All automated checks passed. Complete docs/VALIDATION.md browser checklist before release.")


if __name__ == "__main__":
    main()
