# Pig City: submission ZIP delivery audit

Checked 8 Dec 2026 against the project folder on your Mac (`pig city/pig-city`). "Verified" means I opened or ran it. This audit is separate from the timed talk.

## Fix these first

1. **Two versions of the project exist.** Your Mac folder is 2 commits behind GitHub `main` and has uncommitted edits. They differ where the demo touches them:
   - Mac folder: pages "Town Hall (mayor's dashboard)" and "Mayor's assistant"; Analytics has no business review tab; schema has 31 tables.
   - GitHub `main`: pages "City overview" and "Ask your city (SQL Chat)"; Analytics opens on "Mayor's business review"; it also has `start_class_demo.command`.
   - Your brief uses labels from both. Merge them, then zip and rehearse from the merged copy.
2. **Keep credentials out of the ZIP.** `city_manager/` contains `.env`, `.env.bak-port`, `.env.bak-before-llm-model` and `.env.tmp`. I did not open them. Leave them out, along with `.chroma/`, `__pycache__/` and `node_modules/`.
3. **Buildings CRUD screenshots are incomplete in the appendix.** Read and Delete are missing. The deck's A11 and A13 have both; you can reuse them.
4. **No SQL Chat or RAG result screenshots yet.** The appendix section is still titled "still to capture".

## Checklist

| Item | Status | Notes |
|---|---|---|
| Python app and helpers | Verified | `city_manager/app.py`, `views/`, `core/`, `manage.py`. The app started and all 90 tests passed on MySQL 8.0.46 in my test copy. The README still says 72 tests. |
| Versioned `requirements.txt` | Verified | 10 packages, all pinned. Installed cleanly. |
| Notebooks | Not used | No `.ipynb` in the project. Nothing to include unless the professor expects one. |
| Configuration template without credentials | Verified | `.env.example` has blank passwords and keys. See "Fix these first" for the real `.env` files. |
| MySQL DDL with constraints, FKs, indexes | Verified | `01_schema.sql` (27 tables) plus `05_mayor_turns.sql` (4 tables) load on MySQL 8.0.46: 31 tables, 46 foreign keys, 32 CHECK constraints. `academic/README.md` still says 26 tables and does not list `05` in the load order. `04_profile_migration.sql` is only for old databases. |
| Sample INSERTs, 10–20 per main entity | Verified | citizens 21, businesses 13, products 19, job roles 15, employments 18, households 10, districts 12. Over 20: buildings 28. Under 10: players 2, cities 3, islands 6. The seed regenerates identically from `generate_seed.py`. |
| DBML and labeled PDF ERD | Needs verification | Both exist in `academic/erd/`. The 4-page ERD PDF you sent me shows 27 tables; the schema with `05_mayor_turns.sql` has 31. The PDF in the ZIP must match the DDL in the ZIP. |
| Documented ERD and development prompts | Needs verification | `LLM_PROMPTS.md` indexes two prompts kept word for word in `docs/prompts/`. It says a third was not copied and earlier prompts were not recorded. GitHub has `academic/docs/ERD_AND_SUBMISSION_PROMPTS.md`, which the Mac folder lacks. |
| Final slides | Verified | `Pig_City_ITOM6265_Presentation.pptx` and `.pdf`, saved in `academic/slides/`. |
| Report, about four pages | Verified | `PROJECT_REPORT_updated.md` is about 2,350 words. `PROJECT_REPORT.md` also exists; submit one of them. |
| Report section: overview and scope | Verified | Section a |
| Report section: database design | Verified | Section b |
| Report section: application architecture and CRUD | Verified | Section c |
| Report section: analytics | Verified | Section d |
| Report section: LLM integration | Verified | Section e |
| Report section: challenges and learnings | Verified | Section f |
| Appendix: every relationship in words | Verified | `APPENDIX_updated.md`, section a |
| Appendix: column-level data dictionary | Verified | Section b, all 31 tables |
| Appendix: CRUD screenshots | Missing (part) | Guinea Pigs has all four. Buildings has Create and Update only. |
| Appendix: analytics screenshots | Verified | Two captures |
| Appendix: LLM screenshots | Missing | No SQL Chat or RAG result captures |
| Optional: sample conversations | Missing (optional) | Section d lists conversations "to capture from the live model" |

## What I ran, and what still needs your Mac

**Ran in a test copy** (your Mac folder's code and seed data on a throwaway MySQL 8.0.46, not your database):
- Sign-in as the mayor, and all eight CRUD actions in Demo Sandbox, start to finish. The backup screenshots in A6–A13 are from that run.
- Analytics: Businesses tab, filter to food, hover on Mochi Bakery (28 / 57 / −29).
- Knowledge assistant: indexing (22 documents, 124 passages) and retrieval for "How do I upgrade a building?" The top passage is the upgrade guide.
- SQL Chat's safety check and read-only account, using a query I typed by hand. It returned five loss-making businesses, including Mochi Bakery at −29.

**Still needs rehearsal on your Mac:**
- Everything on your own database and projector, including browser zoom.
- SQL Chat with the model writing the SQL, and the RAG written answer. Neither could run without your model key.
- The "Mayor's business review" tab, which exists only in the GitHub version.
- The fonts: install the four files in `fonts/` (Chewy, Nunito) so PowerPoint shows the deck as designed. The PDF already has them embedded.
- Treasury: each run-through spends 40 coins on the cottage and does not refund it. Demo Sandbox starts at 100, so reload the sample data after two rehearsals.
