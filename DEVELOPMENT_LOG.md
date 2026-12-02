# Development log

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
