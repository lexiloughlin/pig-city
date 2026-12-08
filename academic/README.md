# Pig City academic database (MySQL)

A separate MySQL 8.0 version of the Pig City data model for ITOM 6265. The live game keeps using PostgreSQL on Supabase; nothing here touches it.

Status (2026-12-01): schema, sample data and views load cleanly on MySQL 8.0.46. The Streamlit app that uses them is in `city_manager/` (see its README). 

| File | What it is |
|---|---|
| `mysql/01_schema.sql` | DDL: 26 tables with primary keys, foreign keys, CHECK constraints and indexes |
| `mysql/02_seed.sql` | DML: sample data (10–20 rows per main entity). Sample data, not a real saved town |
| `mysql/03_views_and_roles.sql` | Analytics views and the locked read-only `pig_chat_ro` role for SQL Chat |
| `mysql/generate_seed.py` | Rebuilds `02_seed.sql` deterministically |
| `erd/pig_city.dbml`, `erd/pig_city_erd.pdf` | The ERD as DBML and as a diagram, generated from the live database |
| `tools/build_docs.py` | Regenerates the ERD files, data dictionary and relationship list |
| `report/PRESENTATION.html`, `report/PRESENTATION.pdf` | Presentation source and exported slide deck |
| `report/PROJECT_REPORT.md`, `report/APPENDIX.md` | The project report and appendix, with screenshots |
| `SQL_CHAT_TECHNICAL_DEEP_DIVE.md` | Complete technical documentation: LLM model/API, prompt engineering, 7-layer security architecture, error handling, testing, and performance analysis |
| `CRUD_PERMISSIONS_VALIDATION_ANALYTICS.md` | Deep implementation guide: 2 CRUD sets (citizens & buildings), role-based permissions, 3-layer authorization, validation approaches, SQL patterns, analytics dashboards with 50+ test cases |
| `SUBMISSION_CHECKLIST.md` | Maps every assignment requirement to a checked-in file |
| `docs/ERD_AND_SUBMISSION_PROMPTS.md` | Preserved ERD, DBML, refinement, development, and report prompt record |
| `tools/verify_submission.py` | Checks required files, seed counts, DBML, PDFs, screenshots, and config template |
| `tools/package_submission.py` | Builds `Pig_City_ITOM6265_Submission.zip` with an explicit manifest and excludes secrets/caches |

For a fresh installation only. The schema script drops and recreates the entire pig_city database. Check for an existing class database before running it. To use an existing installation, configure City Manager to connect to it.

Fresh installation order: `mysql -u root -p < academic/mysql/01_schema.sql`, then `02_seed.sql`, then `03_views_and_roles.sql`.

Before submission, run `python academic/tools/verify_submission.py`, then
`python academic/tools/package_submission.py`. The second command creates
`academic/Pig_City_ITOM6265_Submission.zip`, which contains the checked-in code,
SQL, ERD, report, appendix, prompts, screenshots, and presentation while excluding
`.env`, databases, caches, virtual environments, and Python bytecode. The
presentation PDF can be rebuilt with `npx electron academic/tools/render_presentation.cjs`.

## Differences from the production PostgreSQL schema

- Production stores the playable town as a JSON checkpoint (`towns.state`) with relational projections for citizens and resources. This schema models the same domains as fully normalized tables.
- Integer `AUTO_INCREMENT` keys here; UUIDs and Supabase Auth IDs in production.
- No Row Level Security in MySQL. Isolation is done with views that expose `city_id`, a SELECT-only role, and application checks.
- `ENUM` and `TINYINT` are MySQL types; production uses `text` with CHECK constraints.
- Housing capacity (`base_housing_capacity x level`) is this schema's rule, not a statement of the game's exact formula.
