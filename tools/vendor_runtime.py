#!/usr/bin/env python3
"""Vendor the pinned official Pyodide core for same-origin static hosting."""
import base64
import hashlib
import io
import json
import tarfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
URL = "https://registry.npmjs.org/pyodide/-/pyodide-0.26.4.tgz"
INTEGRITY = "z2CHsjVlhhJi5tYBF0AYAfNEPo3zq/z+xOpFtk1tweJkRaTqU4UK/7pLvo8DBU2VDPH31vB3pSI+8fnoqrVrFg=="
CORE = ("pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json")


def main():
    payload = urllib.request.urlopen(URL, timeout=60).read()
    assert base64.b64encode(hashlib.sha512(payload).digest()).decode() == INTEGRITY, "Runtime integrity mismatch"
    target = ROOT / "assets" / "runtime" / "pyodide"
    target.mkdir(parents=True, exist_ok=True)
    hashes = {}
    with tarfile.open(fileobj=io.BytesIO(payload), mode="r:gz") as archive:
        names = archive.getnames()
        selected = list(CORE) + [Path(n).name for n in names if n.startswith("package/") and "/" not in n[8:] and "LICENSE" in n.upper()]
        for name in selected:
            entry = archive.getmember("package/" + name)
            assert entry.isfile()
            content = archive.extractfile(entry).read()
            (target / name).write_bytes(content)
            hashes[name] = {"sha256": hashlib.sha256(content).hexdigest(), "bytes": len(content)}
    for name, url in {
        "LICENSE-PYODIDE.txt": "https://raw.githubusercontent.com/pyodide/pyodide/0.26.4/LICENSE",
        "LICENSE-PYTHON.txt": "https://raw.githubusercontent.com/python/cpython/3.12/LICENSE",
    }.items():
        content = urllib.request.urlopen(url, timeout=30).read()
        (target / name).write_bytes(content)
        hashes[name] = {"sha256": hashlib.sha256(content).hexdigest(), "bytes": len(content)}
    (target / "manifest.json").write_text(json.dumps({"version": "0.26.4", "source": URL,
        "integrity": "sha512-" + INTEGRITY, "files": hashes}, indent=2) + "\n", encoding="utf-8")
    print(f"Verified and vendored {len(hashes)} official runtime files ({sum(f['bytes'] for f in hashes.values()):,} bytes)")


if __name__ == "__main__":
    main()
