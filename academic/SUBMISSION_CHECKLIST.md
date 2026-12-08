# ITOM 6265 submission checklist

This checklist maps every requested deliverable to the checked-in Pig City files. Run
`python academic/tools/verify_submission.py` before packaging the project.

## 1. Code

| Requirement | Submission file(s) |
| --- | --- |
| Streamlit applications | `../city_manager/app.py`, `../city_manager/business_review_demo.py` |
| CRUD application | `../city_manager/core/crud.py` and `../city_manager/views/` |
| SQL Chat and RAG | `../city_manager/core/sql_chat.py`, `sql_guard.py`, `rag.py`, `llm.py` |
| Helpers and launchers | `../city_manager/manage.py`, `core/`, `start_*.command`, `mysql/generate_seed.py`, `tools/build_docs.py` |
| Versioned dependencies | `../city_manager/requirements.txt` |
| Configuration template, no secrets | `../city_manager/.env.example` |
| Jupyter notebooks | None used; all development and validation scripts are versioned Python/Node files. |

## 2. Database files

| Requirement | Submission file(s) |
| --- | --- |
| MySQL DDL with constraints, FKs and indexes | `mysql/01_schema.sql` |
| Deterministic MySQL sample DML | `mysql/02_seed.sql` |
| Analytics views and read-only role | `mysql/03_views_and_roles.sql` |
| DBML ERD | `erd/pig_city.dbml` |
| Visual ERD PDF | `erd/pig_city_erd.pdf` |
| Rebuild utility | `tools/build_docs.py` |

Verified DML coverage:

| Entity group | Rows |
| --- | ---: |
| Districts/building types | 12 / 18 |
| Buildings/upgrades | 28 / 12 |
| Households/citizens/relationships | 10 / 21 / 16 |
| Businesses/job roles/employments | 13 / 15 / 18 |
| Products | 19 |
| Accounts/transactions/visits | 37 / 359 / 147 |
| Resources/movements/daily history | 3 / 68 / 14 |

Small lookup and access entities intentionally contain fewer rows: 2 players, 3 cities, 6 islands, and 3 resource definitions. The operational entities that drive the requested demonstrations contain 10–20 or more records.

## 3. LLM prompts

- Prompt index: `../LLM_PROMPTS.md`
- Full preserved development prompt: `../docs/prompts/2026-12-01-master-development-instructions.md`
- Main Pig schema prompt: `../docs/prompts/2026-12-01-main-pig-character-system.md`
- ERD and submission prompt record: `docs/ERD_AND_SUBMISSION_PROMPTS.md`

## 4. Presentation slides

- Slide source: `report/PRESENTATION.html`
- Exported presentation: `report/PRESENTATION.pdf`
- Rebuild command: `node academic/tools/render_presentation.cjs`
- Complete upload bundle: `python academic/tools/package_submission.py`
- Output: `Pig_City_ITOM6265_Submission.zip` with `SUBMISSION_MANIFEST.txt`

## 5. Project documentation

- LLM-generated approximately four-page report: `report/PROJECT_REPORT.md`
- Verification and limitations are stated in the report; claims are checked against the submitted SQL and code.

## 6. Appendix

- Relationship definitions: `report/APPENDIX.md`, section a
- Complete data dictionary: `report/APPENDIX.md`, section b
- 15 annotated workflow screenshots: `report/APPENDIX.md`, section c
- Tested and reference LLM conversations: `report/APPENDIX.md`, section d

No `.env`, database password, API key, real saved town, or private player data is included. The packaging script allowlists the project sources and explicitly excludes `.env`, virtual environments, databases, caches, and bytecode.
