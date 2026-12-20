# Development log

## 2026-12-20 — Workbook grocery markets

- Imported all 1,510 grocery product identities as a browsable catalog from the supplied workbook, with exact department, category, unit and source row. Blank source inventory and price data are represented by explicitly configured game values.
- Added actual resident purchases, saved individual bags, consumption, stock levels, reorder filters and wholesale replenishment through the existing grocery buildings. Both maps use the shared store, wallet, checkpoint and balanced ledger contracts. Pending cloud operations retain the original operation ID for recovery.
- Verified source regeneration, local and real browser purchase/use/replenishment and reload, full PostgreSQL replay, both hosted role/retry/restore fixtures and exact catalog parity. All existing hosted towns and historical checkpoints were preserved.

## 2026-12-20 — Distinct island city designs

- Added five distinct 14×14 island city blueprints and an accessible color-coded layout chooser showing the exact construction price, preview geometry and editable island name. New streets and buildings use existing gameplay, saved identities and the standard bridge/site planner.
- Verified all 20 rotations, safe funds and site checks, a real browser building and reopening two different cities in one town, one event per construction, and full original building preservation.
- The versioned design catalog and owner-only projection/history views are deployed on staging and production. The rollback fixtures passed, all five blueprints match the browser data, and existing production towns and historical snapshots retained identical fingerprints. Real account and another-device gameplay remain unverified.

## 2026-12-20 — Playable Lexi founder

- Added the opt-in Lexi founder identity, character card, distinct coat and wardrobe, animated poses and a personal nine-room cottage with its own furniture and activities. Explicit business management applies the 10% productivity skill to supported businesses.
- Reused stable Main Pig, resident and building identities, versioned town checkpoints and owner-scoped observations. Deployed and verified the three additive migrations on staging and production. Existing saves and historical versions were backed up.
- Verified offline selection and reopen, stable adoption, cottage reservation and room activities, the measured business bonus and removal, and hosted owner isolation and retry fixtures. The complete npm regression suite passed. Verified the concurrently merged household features, including fresh startup and a pre-household save reopening with exact retained IDs, furniture and wallet. Real account and another-device play remain unverified.

## 2026-12-20 — Hay Mill, Pig Post and City Journey restored

- Restored the saved production, mail and progression gameplay into the split game. Hay Mills process farm/pantry hay into bales with staffed stations, price history and three upgrade levels. Pig Post delivers saved letters, gifts and orders through staffed offices and carriers. City Journey supports Levels 1–11 and Campaign, Legacy and Sandbox modes.
- Reused the versioned town-save and gameplay event contracts, preserved existing numeric and tracking identities, and added stable batch and mail tracking UUIDs. Fixed cent validation, repeat postage during office closure, restore chronology, scoped cloud progression retries and catalog gating. Public snapshots redact mail at both publication and public lookup.
- With owner authorization, applied the shared furniture catalog, Hay Mill, Pig Post, Commuter Town and public mail redaction migrations to Supabase staging and production after isolated testing. Kept a verified private backup. All three production towns, 37 historical versions and existing progression and reward records matched their backups. Hosted role, malformed-input, retry and privacy fixtures rolled back without residual records.
- Verified Hay Mill, Pig Post, City Journey, app shell and save/public-sharing regression tests. The shared economy ledger cutover and real signed-in cross-device gameplay remain future checks. See [database migration history](DATABASE_MIGRATION_HISTORY.md#december-20-verified-staging-and-production-release).

## 2026-12-20 — Saved work and merge reconciliation

- Reconciled the three December 8 Git stashes with the current split-file game. Restored the resident Lifetime Activity profile, terminal police and fire events, attributable personal purchases, the scoped background uploader, and six-report SQL Chat history. Kept the original stashes available for recovery.
- Database review confirmed production's `20261208201135` activity migration, invoker-security view and explicit read grants. The live SQL Chat Edge Function already matches the restored source. The seven registered City Development Pathway migrations are retained, and seven unregistered duplicate files were retired from the active local chain. Undeployed Hay Mill and Pig Post reference migrations now share the existing furniture catalog and preserve its keys. No hosted database changes were made.
- Fixed the split-page test reader, refreshed the debug resident selection used by the hostile-label regression, and honored the existing player-controlled pig exclusion in the enhancement update. These changes reuse the current saved resident fields and require no schema or save-format change.
- Verified `npm test`, the Hay Mill module and isolated SQL tests, all 23 Deno assistant tests, the Edge Function type check, and isolated Electron tests for the app shell, Lifetime Activity, SQL Chat, save recovery and Pig Life. The Lifetime Activity browser test used a mock cloud account to verify fresh-profile restoration and sign-out isolation. No actual player save was used or changed.
- Existing feature integration gaps found during the checks are recorded in the migration history and City Progression guide. The Hay Mill and Pig Post gameplay hooks and the City Progression workplace definitions need further reconciliation. The restored activity feature was verified against the hosted catalog, with real cross-device use still unverified.

## 2026-12-08 — Page split applied (branch `claude/modernize-pig-city-split` only)

- `node scripts/split-index.cjs` moved the inline stylesheet and the inline game script out of `index.html`, byte for byte, to `assets/css/game.css` and `assets/js/game-core.js`. `index.html` went from about 1.17 MB to about 36 KB of markup. No game code changed; the game script is still one closure.
- `npm test` now starts with `npm run test:page`, which fails if game code is inline again.
- Database review: none needed. File layout only.
- Merge this branch only when no other session is editing `index.html`. Bring an open branch over with `node scripts/port-index-patch.cjs <branch>`.
- Known trade-off: right after a deploy, a normal reload can show the previous `game-core.js` for up to 10 minutes (GitHub Pages caching). A hard reload fixes it.
- Checked: the same unit, sandbox, benchmark and in-browser scripts as the redesign branch, with identical results. Not checked: the packaged Mac app.

## 2026-12-08 — App shell redesign

- **Look and layout.** One compact top bar (time and speed, Pig Life, a Games menu, Wheek, Ask, sound, help, account), a single navigation row (places on the left, town supplies on the right), the map filling the window, a collapsible build menu under the map and a tabbed side panel (Pigs, Goals, Town, Settings). On a desktop-sized window the page no longer scrolls: at 1440×900 the header went from about 240px to 109px and the page from about 3,700px tall to one screen. With the build menu open the map is 559px tall at that size (it was 680px, with the build menu below the fold); collapsing the build menu gives it about 750px. Thick ink outlines and hard drop shadows are replaced by hairline borders and soft shadows. Every element id is unchanged.
- **Files.** Styles: the "App shell" section at the end of the stylesheet in `index.html`, replacing the old header, tab, button, panel and build-menu rules. Behavior: new `assets/js/app-shell.js`. Markup: the header, navigation row, build menu head and side panel groups in `index.html`.
- **Game script changes (three, all layout-related).** `resize()` frames the current room again when the map area changes size; `roomLabels()` calls `resize()` because showing or hiding the build menu now changes the map's height; two inline card styles use the shared border and shadow tokens.
- **Guided tour.** A step whose target is inside a side tab that is not showing brings that tab forward first.
- **Database review.** Presentation only. No tables, migrations, save fields or sync payloads changed. The open side tab and the collapsed build menu are device-only display preferences in `localStorage['pigcity-shell']`, deliberately outside town saves and the cloud schema. Existing saves load unchanged.
- **Code cleanup, prepared but not applied.** `scripts/split-index.cjs` moves the 376-line inline stylesheet and the 12,700-line inline game script out of `index.html` byte for byte (1.15 MB → about 36 KB of markup). It is not run on this branch because other sessions are editing the inline script; `scripts/port-index-patch.cjs` brings such a branch over afterwards. The text-based tests now read the page through `scripts/lib/game-source.cjs`, which works for both layouts. The split result is on branch `claude/modernize-pig-city-split`.
- **Speed, measured.** No gain is claimed. Load time is unchanged (about 0.5 s locally before and after) and a 253-building city still draws in about 6 ms per frame in the Electron benchmark. At the same map size, frame cost is the same as before.
- **Tests.** New `scripts/test-app-shell-browser.cjs` (fits 1280×800, map height stable across build categories and when stepping into a room, canvas re-measured on build-menu changes, side tabs, Games menu, tour reveal, big map, narrow layout). `test-playtime-browser.cjs` now stops the first-visit intro, which selects a new pig every few seconds and raced its selection check.
- **Checked:** full `npm test`, the sandbox audit, the Electron benchmark, and every `*-browser`/`*-desktop` script compared against `main`. Screens checked by screenshot at 1440×900, 1280×800 and 1180×760: both towns, a grown city, park, dashboards, interiors, Street View, builder mode, big map, Pig Life, dialogs and the tour.
- **Not checked:** a real Mac window, the packaged Mac app, trackpad gestures, Safari, a signed-in account, a town with many island tabs, and phones beyond a 390px screenshot (the phone layout was tidied, not redesigned).

## 2026-12-08 — Clean-up fixes

- Shopping district paving changed from tan with brown plank-style lines to light stone with neutral joints, so Home Town no longer reads as wooden.
- Baby names never fall back to "Pig 12"; when every base name is used, a suffixed real name (for example "Sakura II") is chosen.
- The Main Pig now has a reserved bed in the town capacity count, so a full town no longer shows one pig over capacity.
- Renaming the Main Pig from the pig panel is kept at the next sign-in. A changed account name still applies.
- Database review: runtime and presentation changes only. No new tables or migrations. `mainPigName` is a small field on the existing pig record in the town save.
- Checked: Main Pig, district, simulation tests and a headless browser load with no page errors. Not checked: a real browser sign-in, other devices, the Mac app, or the capacity change against a town that is full of babies.
- Not changed: Adam's party (no party code remains, only a flag that skips it in old saves), the family label ("Pups") which is waiting for a decision, and revenue clearing, which already runs `pruneTodayEarnings()` on clears and needs a play-test on every island.

## 2026-12-08 — Wheek Beach Resort

- Added a 14×14 beach vacation island beside Job City with a Wheek Beach Hotel, Sunset Beach Club, Cocoa Cabana Pool, palms, cabanas, paths and beach activities.
- Hotel, club and pool buildings have stable tracking identities and beach-specific concierge, host and lifeguard jobs.
- The island, hotel, club and pool are currently checkpoint-authoritative: existing island/building state saves in `towns.state` and recreates on reload. Gameplay visitors and frame poses remain runtime-only.
- Database draft: `docs/drafts/beach_resort_draft.sql` defines owner-scoped resort and venue projections plus idempotent activity history; it is not a migration and has not been applied.
- Verified: beach preset overlap/orientation tests, existing vacation unit tests, Electron beach build/cost/activities/duplicate/reload test, and inline script syntax.

## 2026-12-08 — Adaptive visual performance

- Added quality-aware render pacing: 30 FPS for Performance and reduced-motion devices, 60 FPS for Balanced and High detail, while simulation and UI updates continue independently.
- Cached water gradients, scaled rain/snow/firefly counts by quality, reduced ambient water shimmer and pig hopping for reduced-motion users, and kept High detail richer than Balanced.
- Database review: this is a device presentation preference only. The existing localStorage graphics setting remains device-local, and no town save, sync payload, migration, history event, or persistent game identifier changes.
- Verified with the render/performance invariants, simulation suite, game bug checks, Electron benchmark, and browser tests. A 253-building city benchmark improved average draw time from 1.885 ms to 1.468 ms at 0.5 zoom and from 0.431 ms to 0.354 ms at 2.4 zoom.

## 2026-12-08 — Clover Coast

- Implemented a 12×12 Clover Coast island blueprint with a lighthouse, marina, seafood shop, beach home, café, harbor paths, bridge/ferry access, and four site orientations.
- Added coastal jobs, staffed tourism payments, full beach-home interiors, stable island/building tracking UUIDs, duplicate-build protection, pre-construction backup, save schema 8 and island-tab restore.
- Database: checked-in migration `20261208065000_clover_coast.sql` projects location definitions/current buildings from accepted checkpoints and derives owner-scoped tourism history from the existing idempotent gameplay event stream. `towns.state` remains the only gameplay write authority; this is not a second ledger.
- Verified locally: blueprint overlap/site tests, complete PGlite migration chain with RLS and event projection, full Node suite, and Electron build/render/staffed revenue/reload test.
- Not verified: authorized staging/production deployment, live sign-out/sign-in, and another-device restore.

## 2026-12-08 — On-screen Street View controls

Street View in Home Town and Job City now has on-screen walking arrows and an **Exit Street View** button. The nearby-building prompt offers **Go inside** when the building has an interior. The controls use the existing walking, collision, and building-entry paths alongside WASD, arrow keys, Shift to run, Enter, and Esc.

Directional input, the Street View walker, and its camera are runtime-only. The database review covered checked-in cloud town and version migrations and the local gameplay telemetry schema, accounting for their separate identities. With no new persistent gameplay or economy effects, the change requires no schema migration, checkpoint update, sync change, or history event. The review used repository files only.

## 2026-12-03 — Rotate buildings anywhere

- Published first: box clear is on `main`.
- Implemented: any building in Home Town or Job City can face the other way. Select it and press **↻ Rotate** in its panel or the R key; in Builder mode R turns the building you are moving; while placing a building, R sets which way new ones face (a toast says so). On this isometric view a quarter turn is a mirror image around the footprint's centre line, and every footprint is square, so rotated buildings use exactly the same tiles. Signs and wall lettering are redrawn the right way round. Rotated buildings get their own cached sprite.
- Database: building records gain an optional `rot` (1 = turned). Unrotated buildings have no field, so older saves and their tracking signatures are unchanged. Tracked building state includes `rot` when set, so the next checkpoint records a `building_changed` observation for each rotation; no schema change (the observation payload is JSON in `gameplay_events`).
- Limits: two directions only (there is no back-side art for a true 4-way turn); picture-based art (photos and image sprites inside some buildings) is mirrored too; pigs still use the same entrance spot.
- Tested and passed: headless Chrome: rotate button and R toggle and save the field, rotating twice removes it, R while placing a Play Park built it turned, rotated diner, Wheek Tech, Big Bronson Bank, cottage and water tower draw with readable signs and no page errors. New `scripts/test-building-rotation-browser.cjs` (Electron) — its page script passes in Chrome; the Electron run was not possible here. The 26 runnable Node test scripts pass.

## 2026-12-03 — Box clear and clearing earnings

- Published first: City needs is on `main`.
- Implemented: with the 🚜 Bulldoze tool, drag a box in Home Town or Job City to clear an area. The box turns red and shows how many buildings it would clear and the refund. A confirm dialog lists buildings and road/sidewalk tiles; bridges are never cleared, and homes the pigs still need are kept (and the dialog says how many). Refunds match single bulldozing (half of what was spent, plus 1 coin per road tile). A one-tile box is a normal click, so clicking a single building still works.
- Clearing revenue: a building's own earnings already stop when it is removed. Now, after any removal (single, box or clearing a grown city), today's "earned by workplace" board drops workplaces that no longer exist, and districts whose buildings are all gone are removed so their visitors stop coming. Coins already earned, today's total, the job income history and the `wage_paid` events are kept.
- Database: no schema change. The box clear backs the town up first (`before-construction` checkpoint) and records one `area_cleared` gameplay event (map, area, counts, refund) through the existing event log; removed buildings appear as `building_removed` observations as before. User-drawn neighborhoods are never removed automatically. Shared removal code (`removeBuilding`) is now used by single bulldozing too.
- Tested and passed: headless Chrome: 4 test buildings cleared with the right refund and a backup saved; single click still removes one building; a box over the whole town keeps the homes the pigs need; a fully grown Job City (253 buildings, 26 districts) cleared to empty with its districts and today's workplace board pruned while the total stayed; no page errors. New `scripts/test-box-clear-browser.cjs` (Electron) — its page script passes in Chrome, the Electron run was not possible here. The 26 runnable Node test scripts pass.
- Not tested: touch screens, Safari, the Mac app.

## 2026-12-03 — City needs that grow with the town

- Published first: merged the guided tour (pig-city-ai) with the roadmap branch (safe city recovery, workplace interiors, mayor tools) and put both on `main`. The branches merged without conflicts.
- Implemented: `assets/js/city-needs.js`. As the population grows the town needs homes, hay, water, parks (8+), health care (10+), a school (12+), fire protection (15+) and police (20+), scaled per resident; upgraded buildings count for more. A new town of 6 pigs starts with every need met. The Mayor dashboard has a City needs table (have, needed, status, how to meet it, and the next need coming). A toast announces each need that becomes unmet or met. Each unmet service need slowly lowers Home Town pigs' happiness (capped).
- Database: production migration `20261207030222_city_needs.sql` adds `city_need_definitions` and the owner-scoped views `gameplay_city_need_history` and `gameplay_city_need_status`. Changes are recorded through the existing `ingest_gameplay` path as `city_need_changed` events. Status itself is derived, not stored; `G.needs` keeps only the last announced statuses. The recovered SQL was replayed on staging; live event sync remains unverified.
- Tested and passed: `scripts/test-city-needs.cjs` (rules, change detection, migration on PGlite: definitions match the game, idempotent ingest, another account sees nothing); the 25 runnable Node test scripts; headless Chrome: a new town shows all needs met, growing to 9 pigs records hay, water, housing and parks as unmet, building a park records it as met, nothing is recorded twice after a reload, no page errors.
- Not tested: the Electron browser tests (Electron could not be downloaded here), Safari, the Mac app, live cloud sync of the new events.

## 2026-12-02 — Guided tour on open

- Implemented: `assets/js/guided-tour.js`, a 13-step tour that spotlights the real controls (map, zoom bar, map tabs, resources, Build panel, big-project buttons, going inside, Pig Life, Main Pig sign-in, speed, Export town, ? button). It replaces the old welcome panel, which still described castles. New players get the tour on first open; players who already have a town get a small "Take the tour / Not now" card once. The ? and "How to play" buttons start it again. Back, Next, Skip, arrow keys and Esc work; the clock pauses while it is open and returns to its previous speed afterwards.
- Database: none. Deliberate device-local decision: tour progress is UI state with no gameplay, economic or history effect, stored in localStorage `pigcity-tour` (`{ v, status, step, at }`). Recorded in `DATABASE_COVERAGE_AUDIT.md` under device settings. The tour never clicks, builds, switches maps or saves the town.
- Compatibility: the tour draws inside the existing `#tutorial` overlay, so browser test scripts that hide `#tutorial` also close it.
- Tested and passed: headless Chrome at 1440×900 and 390×844 (every step's card fully on screen, no page errors), done/skip/Esc/arrow keys, the returning-player card, no card after the tour is finished, and closing when `#tutorial` is hidden externally; the 19 runnable Node test scripts.
- Not tested: the Mac app, Safari, and the Electron browser test scripts.

## 2026-12-01 · New town button (island home towns)

- Added a **🏘️ New town** button to the build bar, shown in both Home Town and Job City.
- It raises a new 14×14 island off the Home Town shore with a full starter home town (homes, farms, shops, civic services, bridge), asks for a name, charges the same price as Squeakville, backs the town up first, and jumps to the new island.
- Reuses `buildSqueakville(site, source, townName)`; named towns get `kind: 'town'` so more than one can exist and Squeakville stays unique.
- Home buildings only run in the Home Town map, so the island is created there even when the button is pressed from Job City.
- Tested in Chrome on a fresh town: button visible in Job City, island and 33 buildings created, coins charged, no page errors. A second town needs another clear shoreline road site.

## 2026-12-01 — Islands off Job City drawn like Home Town (class-project session, at Lexi's request)

- `index.html`, `drawIsland` only: islands added in the Job City view are now drawn with grass, flowers and an earth cliff like Home Town's islands. The resort island (kind `vacation`) keeps its sand and paving, and Job City's main land is unchanged. Drawing only; no save data or building rules changed.
- Tested: inline scripts parse; checked in Chrome with a test island in Job City.

## 2026-12-01 — Two small game fixes (class-project session, at Lexi's request)

- `index.html` only, two small edits: (1) Adam's TCB party no longer starts by itself and its button is gone; a party saved mid-way ends on load. The party code is still in the file but nothing triggers it. (2) A bouncing pink arrow is drawn over the player's Main Pig, and over the pig being played in Pig Life.
- Tested: inline scripts parse; Main Pig, simulation, game-bugs, wellbeing, cloud-save, city-chunks tests pass; checked in Chrome (no party, no button, arrow visible, no page errors).

## 2026-12-07 — Retire Adam’s party

Removed the TCB gathering, banner, hats, confetti and debug trigger. Adam no longer gets a town birthday party. Other residents can still celebrate on the same day. When a playable checkpoint opens, the game discards the old gathering and marks it finished for older clients. The existing checkpoint format supports this change. Archived versions and previously earned coins and party counts are preserved.

## 2026-12-01 — Real-town profiles (data and rules only)

- Implemented: `assets/js/real-towns.js` with Census QuickFacts figures (vintage 2023) for the United States, Dallas, Highland Park, Midland and Fredericksburg; indices against the national figures; translation rules for wage, rent, price and visitor multipliers; a town-mix calculator. `docs/REAL_TOWNS.md` documents sources, cautions and proposed use.
- Not wired into the game: `index.html` does not load the file. Using it in the economy belongs to the game session.
- Tested and passed: `node scripts/test-real-towns.cjs` (published figures agree with each other, baseline indices equal 1, ordering, clamps, whole-pig mixes).
- Not included: Plano and College Station (their Census pages could not be read), unemployment rates and jobs by industry (not in QuickFacts).

## 2026-12-01 — Knowledge base updated for the game's economy beta

- Source: the game session's summary (relayed by Lexi) plus `docs/ECONOMY_PHASE6.md`, `docs/ECONOMY_PHASE7.md`, `docs/INTERIOR_PILOT.md` and `docs/economy_v2_*.sql` on `main`.
- Changed: new `knowledge_base/game_mechanics/economy_beta.md`, and edits to the agriculture, schema overview and FAQ documents. They now separate three stages: implemented gameplay (opt-in beta, saved in the town), validated staging SQL (tested on disposable PostgreSQL 17, not deployed), and the deployed production database (no economy migration applied).
- Tested: the 72 automated tests still pass, including indexing the changed documents.
- Note: the Knowledge assistant must be refreshed by an admin to pick these up.

## 2026-12-01 — Businesses page and corrected revenue definition

- Implemented: Businesses page in the Streamlit app (owner, staff and open positions, products with sales, customers, coins in and out by day) and product create, update and delete with the SQL shown.
- Database: `v_businesses.revenue_coins` now counts purchases only. Before, a business's start-up grant was counted as revenue, which made every business look profitable. Sample data: a business in the Demo Sandbox city, two more products, and about four times as many purchases, so the sample economy has both profitable and loss-making businesses (5 of 12 lose money).
- Tested and passed: 72 automated tests, including that each business's revenue, expenses, balance, product sales and visit counts agree with the ledger; the page exercised in Chrome.
- Not tested: real language model calls (unchanged).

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

## First impression and real-town economy
- Opening scene (assets/js/opening-scene.js): town headline with time, weather and pig count, plus a "Meet the pigs" card introducing named pigs with a short line each. Device-local only (localStorage key `pigcity-meet`); no database change.
- Real-town economy (assets/js/real-town-economy.js): opt-in per town. `G.realTown = {v, id, carry}` scales wages, park wages, shop payments, park visitor spending and bank bills/rent using PigRealTowns multipliers (design rules, not Census facts). Only future payments change; no history is rewritten and no money is created beyond the scaled payments. Fractions carry to the next payment. Persistence: saved in the town save/checkpoint; no migration yet. Tests: `npm run test:realtown`.
- Not tested: a long play-through comparing all four towns; cloud save round trip of `realTown`.

## Pig Mansion
- "👑 Build the Pig Mansion" (settings panel) places a free giant 3×3 palace-style home, building type `pigmansion` (always level 3, 4 beds). It is a red-walled, three-tier hall with curved jade and gold roofs, lanterns and a stone terrace. `residents()` seats Toki, Mochi, Poke and Miso Soup there first; the player's Main Pig is excluded. +12 coziness. Hidden from the build menu (`prize`).
- Counts as a home for housing capacity, interiors and saves. Not yet counted by the SQL city-needs and progression rules, which list only `hutch`/`townhouse`. No migration. Tested headless: all four pigs live there, interior opens, type is in the saved town. Not tested: reload from a cloud save, demolishing it.

## The Daily Wheek (events log reuse)
- New "📰 Wheek" header button opens a newspaper for any game day: up to 8 headlines (births, new buildings and islands, new residents, new jobs, city needs), a quiet-day line from real numbers, Pig of the week, and classifieds (open jobs, free beds). A red dot shows when today's issue is unread (device-local).
- Reuses the existing event log; adds migration `20261208080000_event_types_daily_wheek.sql` (not applied to hosted). Issues are derived on demand, never stored. No backfill: towns start with whatever the log already holds.
- Tests: `node scripts/test-daily-wheek.cjs`; `PIGCITY_PGLITE=<path> node scripts/test-daily-wheek-db.cjs`. Not tested: cloud sync of events to a hosted project, two devices, a long play-through.

## Power grid and utility bills (opt-in)
- Settings: "⚡ Enable power grid" (asks first, backs up the town, reversible with "Turn grid off"). Adds a ⚡ Power tab with Gas, Solar, Wind, Battery and Hay Biomass plants (placeholder-style art).
- Every game hour buildings draw power (evening peak, quiet night). Short supply sheds decor first, then shops and jobs, then homes; hospitals and town hall are protected. A small town connection keeps a plant-less town running. A battery stores surplus for the evening.
- Bills: after 3 free days, every 3 game days the treasury pays the utility; the utility pays plants daily to a supplier account. Whole cents, conserved, never negative; unpaid amounts become "late", unaffordable plant costs become "owed".
- Tests: `node scripts/test-power-grid.cjs`, `PIGCITY_PGLITE=<path> node scripts/test-power-grid-db.cjs`. Headless: 30 game days in the real page kept treasury + utility + supplier constant. Not tested: hosted database, two devices, a long real-time play-through, interaction with Builder placement by mouse.
- Added backup reason `before-grid` to assets/js/save-history.js.

## Pig hospital as a system
- Sick pigs (health under 60) go to the nearest hospital with a free bed. Inside the hospital's coverage radius they walk; farther away an 🚑 ambulance fetches them (a few seconds, longer when farther). When every bed is full they wait, sickest first, with a popup.
- Higher levels cover more ground, heal faster and have more beds. The hospital panel shows beds in use, coverage, town records and the latest patients.
- History: new events `hospital_admitted`, `hospital_discharged`, `hospital_waiting` through the existing log. The Daily Wheek turns them into stories.
- Tests: `node scripts/test-pig-hospital.cjs`, `PIGCITY_PGLITE=<path> node scripts/test-pig-hospital-db.cjs`. Headless: 5 sick pigs, 3 beds: 5 ambulance trips, 2 waited, all discharged at 98+. An 🚑 is drawn over a pig while it is being fetched. Not tested: hosted database, two devices, a long play-through.
- Double-check pass: fixed stale hospital waiting-list entries (a pig that healed or left kept blocking sicker-first admissions and inflated "waiting"); moved the Power grid, Daily Wheek and hospital report queries in DATABASE_QUERIES.sql above the assistant section and made the Daily Wheek one runnable without placeholders, which an older database test (test-cloud-town-projection) had caught. Headless checks: heal while waiting, demolish hospital during an ambulance trip, save and reload mid-treatment, grid + hospital + Wheek at 3x with no console errors.
