"""Build the secret-free ITOM 6265 submission archive."""

from __future__ import annotations

from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[2]
ACADEMIC = ROOT / "academic"
OUTPUT = ACADEMIC / "Pig_City_ITOM6265_Submission.zip"

INCLUDE_ROOTS = (
    ACADEMIC,
    ROOT / "city_manager",
    ROOT / "docs/prompts",
)

EXCLUDED_PARTS = {
    ".chroma",
    ".pytest_cache",
    "__pycache__",
}
EXCLUDED_FILES = {
    ".env",
}
EXCLUDED_SUFFIXES = {
    ".pyc",
}
ALWAYS_INCLUDE = {
    ROOT / "LLM_PROMPTS.md",
}


def should_include(path: Path) -> bool:
    if any(part in EXCLUDED_PARTS for part in path.parts):
        return False
    if path.name in EXCLUDED_FILES or path.suffix in EXCLUDED_SUFFIXES:
        return False
    if path == OUTPUT:
        return False
    return path.is_file()


def collect_files() -> list[Path]:
    files = {path for path in ALWAYS_INCLUDE if should_include(path)}
    for base in INCLUDE_ROOTS:
        files.update(path for path in base.rglob("*") if should_include(path))
    return sorted(files, key=lambda path: path.relative_to(ROOT).as_posix())


def main() -> None:
    files = collect_files()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    archive_paths = [path.relative_to(ROOT).as_posix() for path in files]

    with zipfile.ZipFile(OUTPUT, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path, archive_path in zip(files, archive_paths, strict=True):
            archive.write(path, archive_path)
        manifest = "\n".join(["Pig City ITOM 6265 submission", "", *archive_paths, ""])
        archive.writestr("SUBMISSION_MANIFEST.txt", manifest)

    assert "city_manager/.env" not in archive.namelist()
    assert f"city_manager/.env.example" in archive.namelist()
    print(f"Created {OUTPUT} with {len(files)} files and a submission manifest.")


if __name__ == "__main__":
    main()
