#!/usr/bin/env python3
"""Create only public Contoso fixtures under ignored output/validation/fixtures."""
import shutil
import zipfile
from pathlib import Path
from tempfile import TemporaryDirectory
from contoso_data import write_report

ROOT = Path(__file__).resolve().parents[1]


def prepare(root=None):
    target = Path(root) if root else ROOT / "output" / "validation" / "fixtures"
    target.mkdir(parents=True, exist_ok=True)
    project = target / "ContosoProject"
    shutil.copytree(ROOT / "samples" / "Contoso.SemanticModel", project / "Contoso.SemanticModel", dirs_exist_ok=True)
    with TemporaryDirectory(prefix="pbai-report-") as temp:
        archive_path = Path(temp) / "report.zip"
        write_report(archive_path)
        with zipfile.ZipFile(archive_path) as archive:
            for entry in archive.infolist():
                relative = Path(entry.filename).relative_to("Report")
                destination = project / "Contoso.Report" / relative
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(archive.read(entry))
    # A Desktop cache must be ignored by the UI metadata selection path.
    (project / ".pbi").mkdir(exist_ok=True)
    (project / ".pbi" / "ignored-cache.json").write_text('{"not":"report metadata"}', encoding="utf-8")
    (project / "ignored-image.png").write_bytes(b"not an image; deliberately ignored")
    archive_path = target / "contoso-project.zip"
    with zipfile.ZipFile(archive_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in project.rglob("*"):
            if path.is_file() and ".pbi" not in path.parts and path.suffix != ".png":
                archive.write(path, path.relative_to(project).as_posix())
    zipped = target / "ZipProject"
    zipped.mkdir(exist_ok=True)
    shutil.copyfile(archive_path, zipped / "contoso-project.zip")
    report_only = target / "ReportOnly"
    shutil.copytree(project / "Contoso.Report", report_only / "Contoso.Report", dirs_exist_ok=True)
    corrupt = target / "CorruptZip"
    corrupt.mkdir(exist_ok=True)
    (corrupt / "broken.zip").write_bytes(b"invalid zip data")
    malformed = target / "MalformedModel" / "Bad.SemanticModel" / "definition"
    malformed.mkdir(parents=True, exist_ok=True)
    (malformed / "model.tmdl").write_text("not valid model metadata", encoding="utf-8")
    (target / "Empty").mkdir(exist_ok=True)
    return target


if __name__ == "__main__":
    print(prepare())
