# Development log

## 2026-12-01 — Knowledge assistant (RAG), ERD, report and appendix

- Implemented: `knowledge_base/` (21 documents written from verified project facts, each labeled implemented, partial or planned; the data dictionary and relationship list are generated from the live database); `city_manager/core/rag.py` (cleaning, heading-based chunking, three embedding backends, persistent ChromaDB, incremental indexing with content hashes, versions and duplicate detection, similarity threshold, cited answers, logging); the Knowledge assistant page with sources, scores, a technical panel and an admin-only refresh; `academic/tools/build_docs.py`; `academic/erd/pig_city.dbml` and `pig_city_erd.pdf`; `academic/report/PROJECT_REPORT.md`, `APPENDIX.md` and 13 screenshots.
- Database: added `knowledge_documents` and `ai_message_citations` to `academic/mysql/01_schema.sql` (26 tables).
- Tested and passed: 70 automated tests on MySQL 8.0.46; the new page exercised in Chrome (refresh, an answerable question, an unanswerable question).
- Not tested: any call to a real language model (no API key). The `local` (MiniLM) and `openai` embedding backends could not be run in the build environment because the model download and the API were unreachable; retrieval was tested with the offline `hashing` backend, which matches words rather than meaning.
- Remaining: presentation slides; AI screenshots and sample conversations from a real model; a unified assistant that routes between SQL Chat and RAG.

## 2026-12-01 — Streamlit city manager: sign-in, two CRUD sets, analytics, SQL Chat

- Implemented (`city_manager/`): sign-in with hashed passwords and two roles; City overview; Guinea pigs CRUD; Buildings CRUD with treasury payments in one transaction; SQL shown for every operation; Plotly analytics with filters; SQL Chat pipeline with a syntax-tree safety checker, per-city scoping, read-only account, time and row limits, rate limits and logging to `ai_*` tables; provider-neutral LLM client (OpenAI, Anthropic, Ollama); Database explorer.
- Database: no schema change. Uses `academic/mysql` as loaded.
- Tested and passed: 56 automated tests on MySQL 8.0.46 (throwaway `pig_city_test` database), and a Chrome run through every page as admin and as player.
- Not tested: SQL Chat against a real language model (no API key available). The chat screen was exercised with a local stand-in server that returns fixed SQL, which checks the screen and the safety path only.
- Remaining for the class project: RAG knowledge assistant, ERD as DBML and PDF for the MySQL schema, four-page report and appendix with screenshots, slides.

## 2026-12-01 — Main Pig character system (first slice)

- Implemented: account-level character tables and save functions; character editor with live preview; breed, pattern and clothing drawing layers; header greeting and menu; onboarding; placement in the town as one resident; Play as my pig through Pig Life. Details in `docs/MAIN_PIG.md`.
- Files: `assets/js/main-pig.js`, `assets/js/pig-looks.js`, `assets/js/main-pig-ui.js`, `assets/cloud.js`, `index.html`, `scripts/test-main-pig.cjs`, `scripts/test-main-pig-migration.sh`, `scripts/render-pig-gallery.cjs`, `docs/MAIN_PIG.md`.
- Migration: `20261202012227_main_pig_characters.sql` (tested locally, then applied to hosted Supabase and verified there).
- Tested and passed: Main Pig unit test, migration test on PostgreSQL 16, Chrome run of onboarding/edit/reload/play, and the 12 existing Node test scripts.
- Not tested: a real browser sign-in saving to the account, a second device, the Mac app, the existing Electron browser tests.
- Remaining: wardrobe ownership and shop, homes, skills, profile pages, AI integration.

## 2026-12-01 — Academic MySQL database (started)

- Implemented: `academic/mysql` schema (24 tables), deterministic sample data, 11 analytics views, locked read-only `pig_chat_ro` role.
- Tested and passed: all three scripts load on MySQL 8.0.46; view queries return consistent figures; no negative balances.
- Remaining: Streamlit app with two CRUD sets, SQL Chat, RAG, analytics dashboards, DBML and PDF ERD, report and appendix. None of these exist yet.

## 2026-12-01 — Preservation checkpoint and housekeeping

- Branch `checkpoint/2026-12-01-before-ai-and-main-pig` marks `main` before this phase. Work happens on `pig-city-ai`.
- Merged the city sharing and large-city performance branches into `main`; restored a Sign in button in the header.
- Player saves live in the browser (`pigcity-v1` and backup keys), the Mac app's save file and, when signed in, `towns` and `town_versions`. None of them were read, changed or reset by this work. A copy of the real town was not taken from the device: use 💾 Export town to keep one.

## 2026-12-01 — Game economy and cohesive interior design

- Previously published (PR #4): opt-in economy beta, residential layout repairs, Mochi Bakery stock/production/shopping, farm reserves, road-connected shipments, Wheek Distribution Center and pre-beta backup. Uses existing town checkpoints and gameplay events. Browser/save and performance CI passed.
- Banking groundwork (PR #5): private staged PostgreSQL inventory/order/production/treasury/ledger SQL tested on disposable PostgreSQL 17; no production migration or gameplay banking integration.
- Interior update: compatible legacy furniture now uses illustrated art without changing saved item IDs, positions, values, or ownership; deterministic residential starter sets, optional additive room furnishing, matching thumbnails and placement-preview cleanup. Files: index.html, assets/js/interior-style.js, scripts/test-interior-style.cjs, docs/INTERIOR_STYLE.md. Existing house checkpoint and gameplay_events (interior_furnished); no new SQL tables or production changes. Remaining: bespoke artwork for unmatched legacy items and fixed business props; visual/browser checks before release.
