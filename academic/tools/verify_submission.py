"""Verify that the ITOM 6265 submission package is present and internally consistent."""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
ACADEMIC = ROOT / "academic"

REQUIRED = [
    ACADEMIC / "SUBMISSION_CHECKLIST.md",
    ACADEMIC / "docs/ERD_AND_SUBMISSION_PROMPTS.md",
    ACADEMIC / "mysql/01_schema.sql",
    ACADEMIC / "mysql/02_seed.sql",
    ACADEMIC / "mysql/03_views_and_roles.sql",
    ACADEMIC / "erd/pig_city.dbml",
    ACADEMIC / "erd/pig_city_erd.pdf",
    ACADEMIC / "report/PROJECT_REPORT.md",
    ACADEMIC / "report/APPENDIX.md",
    ACADEMIC / "report/PRESENTATION.pdf",
    ACADEMIC / "tools/package_submission.py",
    ROOT / "city_manager/app.py",
    ROOT / "city_manager/business_review_demo.py",
    ROOT / "city_manager/requirements.txt",
    ROOT / "city_manager/.env.example",
    ROOT / "LLM_PROMPTS.md",
]

MINIMUM_ROWS = {
    "districts": 10,
    "building_types": 10,
    "buildings": 10,
    "households": 10,
    "citizens": 10,
    "citizen_relationships": 10,
    "businesses": 10,
    "job_roles": 10,
    "employments": 10,
    "products": 10,
}


def main() -> None:
    missing = [path for path in REQUIRED if not path.is_file()]
    assert not missing, f"Missing required files: {missing}"

    ddl = (ACADEMIC / "mysql/01_schema.sql").read_text(encoding="utf-8")
    assert "CREATE TABLE" in ddl and "FOREIGN KEY" in ddl and "CREATE INDEX" in ddl

    seed = (ACADEMIC / "mysql/02_seed.sql").read_text(encoding="utf-8")
    counts = {}
    for match in re.finditer(
        r"INSERT INTO (\w+)[\s\S]*?VALUES\s*\n([\s\S]*?);(?=\n(?:\n|INSERT|$))",
        seed,
    ):
        counts[match.group(1)] = len(
            [part for part in re.split(r"\n(?=\s*\()", match.group(2)) if part.strip()]
        )
    for table, minimum in MINIMUM_ROWS.items():
        assert counts.get(table, 0) >= minimum, f"{table} has {counts.get(table, 0)} rows; expected at least {minimum}"

    dbml = (ACADEMIC / "erd/pig_city.dbml").read_text(encoding="utf-8")
    assert 'Ref "' in dbml and dbml.count("Table ") >= 26
    assert (ACADEMIC / "erd/pig_city_erd.pdf").read_bytes().startswith(b"%PDF-")
    assert (ACADEMIC / "report/PRESENTATION.pdf").read_bytes().startswith(b"%PDF-")
    assert len(list((ACADEMIC / "report/screenshots").glob("*.png"))) >= 15

    env_example = (ROOT / "city_manager/.env.example").read_text(encoding="utf-8")
    assert "OPENAI_API_KEY=" in env_example and "ANTHROPIC_API_KEY=" in env_example
    report = (ACADEMIC / "report/PROJECT_REPORT.md").read_text(encoding="utf-8")
    for heading in (
        "Project overview and scope",
        "Database design and implementation",
        "Application architecture",
        "Analytics implementation",
        "LLM integration strategy",
        "Challenges and learnings",
    ):
        assert heading in report, f"Project report is missing section: {heading}"
    appendix = (ACADEMIC / "report/APPENDIX.md").read_text(encoding="utf-8")
    for heading in (
        "Relationship definitions",
        "Data dictionary",
        "Application workflow screenshots",
        "Sample LLM conversations",
    ):
        assert heading in appendix, f"Appendix is missing section: {heading}"
    print(
        f"Submission verified: {len(REQUIRED)} required files, "
        f"{len(counts)} seeded entities, {len(list((ACADEMIC / 'report/screenshots').glob('*.png')))} screenshots."
    )


if __name__ == "__main__":
    main()
