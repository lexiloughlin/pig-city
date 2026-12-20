# Development log

## 2026-12-03 — Interior Design 3.0, part 1: the Hay Mill## 2026-12-03 — Interior Design 3.0, part 2: Pig Post

- Implemented: the post office now runs a real mail service. Every letter, birthday card, friendship letter, gift, invitation, business letter, product order, parcel, player notice and city announcement is a saved item with a sender, a recipient (a resident's home, a business, the player or Town Hall), the day it was written, a status and its contents. Items move created → accepted → sorting → out for delivery → delivered, or are returned when the recipient has left (any gift goes back to the sender).
- Postal workers: Postal Worker jobs (3/5/7). Each job slot has a station role from the layout: counter clerks accept mail and take postage, sorters sort it (6/12/24 items a minute by level), carriers load a bag (4/6/10 items) and walk to each recipient's home or business in Home Town. Mail for the player, Town Hall and Job City goes by the post van. While a role has nobody hired for it, the first worker on shift covers it, so a small staff still delivers. A carrier who leaves work hands the bag back for sorting.
- Where mail comes from: birthday cards from best friends, daily friendship letters, weekly picnic invitations, a daily statement from each Hay Mill, a weekly town newsletter, and a notice whenever a city need changes. The player sends letters, cards, invitations and gift parcels (hay, vegetables or coins) from the new 📬 mailbox button in the header, and can order hay bales from a Hay Mill by mail: the mill packs the bales (paid at the counter price when it ships) and posts a parcel back.
- Fees: 1 coin for letters and cards, 3 for parcels, free for notices and announcements. The sender pays up front (the player from the treasury and pantry, a resident from their savings, a mill from its cash); nothing is taken if anything is missing. Postage collects in the office's account and can be collected to the treasury from the post office panel.
- Levels: Neighborhood Post Office, Expanded Post Office, Central Postal Distribution Center, with three different layouts and more counters, sorters and carriers. The old Delivery Route mini-game is now a button in the post office panel (and still in the Playtime Center).
- Furniture: 12 illustrated post office pieces (see `docs/ART_ASSET_MANIFEST.md`) in a "📮 Post office" catalog tab that only appears inside a post office; placed sorting desks, service counters and parcel carts add a station (up to two extra). Furniture placed in a post office stays when it is upgraded.
- Demolishing or clearing a post office hands its unfinished mail back to wait for another office; no mail is lost.
- Database: migration `20261204040000_pig_post_mail.sql` (mail kinds, statuses and allowed status changes; post office level configs; post furniture and interactions; owner-scoped views that rebuild each item's latest status, its timeline and postal revenue from `gameplay_events`). Mail state is in the checkpoint (`G.postV1`, `b.post`); history goes to `gameplay_events` as `mail_created`, `mail_status_changed`, `post_office_opened` and `post_profit_collected`. Not deployed.
- Tested and passed: new `scripts/test-pig-post.cjs` (pipeline needs staff at each stage, fees and gifts taken once, refused posts take nothing, returns refund once, carriers hand bags back, levels and furniture, faster sorting at higher levels, damaged/newer state untouched, trimming keeps unread player mail, migration on PGlite with catalog/database match and a second account seeing nothing); new `scripts/test-pig-post-browser.cjs` (Electron; its page script passes in headless Chrome: a full delivery with a walking carrier, gift to the pantry, return with refund, player mailbox, mail-order bales, all three layouts, furniture station, closing an office, reload); a 90-second live run in Chrome where three letters were accepted, sorted and delivered by the town's own workers; the 28 runnable Node test scripts.
- Not tested: Safari (not available here), the Mac app and the Electron test runner (Electron could not be downloaded here), touch screens, cloud sync of the new events.
- Not done yet: no server-side atomic RPC for mail (each operation is all-or-nothing in the client checkpoint, same as the Hay Mill); residents do not yet write to the player; post furniture other than the three station pieces is decorative.



- Implemented: the Hay Mill is now a working business. Farms harvest hay; the mill buys raw hay from farm reserves (economy beta) or pantry surplus above two days of need, paying the daily hay price to the treasury; a miller at a processing station turns 4 raw hay into 2 bales; a staffed baler finishes them; households buy bales when the pantry drops below a day of need, and the player can buy at the counter. Revenue, costs and profit are kept per mill, profit can be collected, and demolishing a mill (bulldoze, box clear, district demolition or clearing a grown city) returns its hay and cash. No step creates hay: tests check that the hay total stays the same through buying, processing and selling.
- Hay price: set once a game day from supply and demand (1–6 coins a hay), kept for 60 days; the Market's hay button and the PCSE HAY stock follow it.
- Jobs and levels: Hay Mill now has Miller jobs (2/4/6) and three upgrade levels (Small Hay Mill, Expanded Hay Mill, Agricultural Distribution Center) with different layouts, storage, speed, stations and sale sizes. Its Hay Harvest game moved to a button in the mill panel, so the upgrade button works like other buildings.
- Interiors: three layouts built from 12 new illustrated furniture pieces (see `docs/ART_ASSET_MANIFEST.md`). Workers stand at their stations with a label for what they are doing (feeding a processor, tying bales, weighing, wrapping) or "waiting for hay"; running processors throw straw. A "🌾 Hay Mill" furniture tab appears only inside a mill; placed processors, balers, scales and packing tables add working stations (up to two). Turned workplace furniture now draws facing the other way.
- Database: migration `20261204030000_hay_mill_production.sql` (reference/config tables and owner-scoped history views). State is in the checkpoint; history in `gameplay_events`. Not deployed. No server-side atomic RPC yet (see migration history).
- Tested and passed: `scripts/test-hay-mill.cjs` (conservation, inputs required, staffing, levels, furniture stations, storage caps, farm reserves used first and atomically, counter, collecting, closing, price, damaged/newer state untouched, migration on PGlite); new `scripts/test-hay-mill-browser.cjs` (Electron; its page script passes in Chrome); headless Chrome screenshots of all three levels with workers at stations and no page errors; the 27 runnable Node test scripts.
- Not tested: Safari (not available here), the Mac app (Electron could not be downloaded here), touch screens, cloud sync of the new events.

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
- Database: migration `20261204010000_city_needs.sql` adds `city_need_definitions` and the owner-scoped views `gameplay_city_need_history` and `gameplay_city_need_status`. Changes are recorded through the existing `ingest_gameplay` path as `city_need_changed` events. Status itself is derived, not stored; `G.needs` keeps only the last announced statuses. Not deployed to the hosted database.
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

## 2026-12-01 — Game economy and cohesive interior design

- Previously published (PR #4): opt-in economy beta, residential layout repairs, Mochi Bakery stock/production/shopping, farm reserves, road-connected shipments, Wheek Distribution Center and pre-beta backup. Uses existing town checkpoints and gameplay events. Browser/save and performance CI passed.
- Banking groundwork (PR #5): private staged PostgreSQL inventory/order/production/treasury/ledger SQL tested on disposable PostgreSQL 17; no production migration or gameplay banking integration.
- Interior update: compatible legacy furniture now uses illustrated art without changing saved item IDs, positions, values, or ownership; deterministic residential starter sets, optional additive room furnishing, matching thumbnails and placement-preview cleanup. Files: index.html, assets/js/interior-style.js, scripts/test-interior-style.cjs, docs/INTERIOR_STYLE.md. Existing house checkpoint and gameplay_events (interior_furnished); no new SQL tables or production changes. Remaining: bespoke artwork for unmatched legacy items and fixed business props; visual/browser checks before release.
