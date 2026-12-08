# Pig City: Master Instructions
One combined brief for any Claude or Codex session working on Pig City. It merges everything from your past Pig City chats (Oct 15 to Dec 8, 2026) and your saved notes. Paste the section **"Start-of-session prompt"** at the bottom into a new session, or drop this whole file into the repo as `AGENTS.md` or `docs/MASTER_INSTRUCTIONS.md`.

> Source note: built from chat records and notes, not re-checked against the live repo today. Items marked **(verify)** may have changed.

---

## 1. What Pig City is
A guinea-pig city-building and life-simulation game by Lexi Loughlin (GitHub: `lexiloughlin`). It has four jobs at once:

1. A personal game she loves, with her real pigs in it.
2. A GitHub portfolio piece that strengthens her professional profile.
3. Her **ITOM 6265 Database Design** final project ("Pig City Manager").
4. A future Mac App Store release (eventual goal).
**Live game:** lexiloughlin.github.io/pig-city

---

## 2. How Lexi works (read before doing anything)
**Division of labor (her words): "my job is idea creation and functionality, yours is design."** She gives the idea. You design it, build it, test it and show it. Do not hand design decisions back to her unless they truly change the result.

**Communication**

- Her messages are short and typo-heavy ("publsih", "teach me in simpelest"). Read for intent.
- Start with plain language, then go deeper. Explain what changed and how to use it.
- She is a visual learner: show screenshots of every visible change.
- **Label honestly what was tested and what was not.** Keep a "Checked / Not checked" split in every summary.
- She wants **real, tested implementation, not plans or mock-ups.**
- Carry each request through end to end: edit code, test, screenshot, then report.
**Git triggers**

- She says **"publish"** → merge `origin/main` into the working branch first, then push the working branch to `main`.
- She says **"commit"** → commit what was reviewed. Earlier workflow: build on a feature branch, show screenshots, wait for her go-ahead.
- She wants every update she asks for to end up on GitHub so it is accessible there.

---

## 3. Standing rules (never break these)

1. **Never overwrite or reset her original city or any existing save.** Test on copies.
2. **Database first for every feature.** Order: schema/migration → feature logic → tests → UI.
3. The game runs on **Supabase/PostgreSQL**. A **separate MySQL academic version** exists for the class. Keep both in step, and do not touch the MySQL schema without saying so.
4. **Backups before every migration** and a way to restore.
5. **Money is conserved.** Every coin comes from somewhere and goes somewhere. Only explicit grants create money. Rewards pay once (idempotent).
6. **No real money, trading or gambling.** The in-game bank is simulated only. She first wanted a real-money investment agent, then clarified: not real money.
7. **No castles.** All buildings are normal: houses, apartments, skyscrapers, shops.
8. **No excessive grinding, and no punitive daily-login mechanics.**
9. **Do not restrict content players could already use.** Mode switches must be reversible.
10. **Features must be clean, organized and working.** One feature at a time, one file per feature where practical, a test for each.
11. **Every change updates the logs:** `DEVELOPMENT_LOG.md` entry, `DATABASE_COVERAGE_AUDIT.md` notes where relevant, per the repo's `AGENTS.md` **(verify)**.
12. **Adam's "Congrats on TCB Adam!" party stays removed**, on open and in general. She has asked twice. If it reappears, remove it.

---

## 4. Repos, branches and infrastructure
Item

Detail

Main game repo

`lexiloughlin/pig-city`, one very large `index.html` (13,000+ lines) plus `assets/js/` modules

Branches seen

`main`, `local-city` (earlier), `pig-city-ai` (class work and recent features), `apartments` (new, unmerged)

Pig City 2.0 repo

`lexiloughlin/pig-city-2`. Database-first rebuild: SQLite schema (15 tables, 4 views), Node/sql.js engine, Payday, design spec `PIG_CITY_V2_GAME_DESIGN.md`. Later given a Supabase package (22 tables, RLS, ledger, `docs/` web game). Do not treat it as a replacement for the original unless she says so.

Paint tool repo

`lexiloughlin/Pic-my-paint` ("Paint My Photo")

Supabase project

`mrbmybiwxayhhneixdgc`. Site URL must be `https://lexiloughlin.github.io/pig-city/`

Class app

Streamlit app in `city_manager/`, class files in `academic/`, `knowledge_base/`

Mac app

Electron scaffold, local build and sandboxed Mac App Store build; docs in `docs/MAC_APP_STORE.md`, `docs/SANDBOX_AUDIT.md`

**Git mechanics that worked**

- Attach the repo with `add_repo` (access: push), clone shallow, register the root.
- Push with `git -c push.negotiate=true push ...`.
- Pushes to `main` have often been blocked directly. The working method is: fetch, merge `origin/main` into `pig-city-ai`, then push `pig-city-ai:main` (fast-forward).
- Shallow clones track only `main`: set `remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'` and fetch the branch you need.
- Commit identity: `-c user.name="lexi loughlin" -c user.email=<her GitHub email>`, plus the session's attribution trailers.
- Large file edits: a Python `rep(old, new, n=1)` helper that asserts the match count. Syntax-check inline `<script>` blocks with Node's `new Function()` before testing.

---

## 5. Testing workflow

- **Headless browser:** Playwright with `/usr/bin/google-chrome`, `--no-sandbox`, `--use-gl=swiftshader` (or `channel='chrome'`).
- **Debug hook:** open `index.html?debug=1&paused=1`. `window.__pc` exposes `lockSave`, `tick(0.5, n)`, `selectPig`, `select`, `hire`, `isoBuilding`, `pause`, `startBash`.
- **Before screenshots:** set localStorage `pigcity-seen`, `pigcity-seen2`, `pigcity-seen3` to `'1'`, then reload.
- **Going inside a building:** switch to Job City first when testing, or the "Go inside" button is hidden.
- **npm scripts:** `test:simulation`, `test:districts`, `test:wellbeing`, `test:vacation`, plus feature tests. Install `@electric-sql/pglite` if missing. Two browser-dependent tests failed identically on `main` once, so check before blaming new work.
- **SQL tests:** PGlite with a Supabase stub (auth.uid via `request.jwt.claim.sub`). Apply migrations to Supabase with `apply_migration` / `execute_sql`; check auth failures with `query_logs`.
- **Class MySQL:** MySQL 8 locally. Streamlit tests (72 at last count).
- **Play-through:** play Levels 1–10 through the real interface, not only automated tests. Test Safari and Electron where possible.
- **Deliver:** screenshots through `SendUserFile`.
- **Known sign-in issue:** Supabase default email allows 2 sign-in emails per hour, and the SMU email scanner consumes one-time links. Recommend her Gmail.

---

## 6. Characters and canon

- **Real pigs (founder characters):** Toki (tricolor), Mochi (all-black fluffy), Poke (ginger body, black head), Miso Soup (black with a white band).
- **VIP pigs:**
- **Masaki:** "the investment banker pig", CEO of Masaki Capital, earns double pay. Unlockable in her other games too.
- **Bronson:** based on her boyfriend; energy and corporate banking; CEO of **Big Bronson Bank / Bron Corp**.
- **Adam:** a smart, brainy lawyer pig in a slate suit and glasses, friends with Bronson; runs **Adam & Associates** law firm (Job City, 140 coins).
- **Masaki and Bronson stay best friends.** Do not break this.
- **Pigs have names, not numbers.** Pigs have personalities, favorite foods, best friends, birthdays, jobs and traits.
- **Main Pig:** every registered player gets a customizable character (breeds, coats, outfits, personality, wardrobe, home, skills), Animal Crossing / Sims style. Header says **"Hi, [first name]!"** after login. An arrow marks the player's own pig.
- **Family trees:** self-referencing parent records. Label question still open: "pups" vs "Babies/Grandbabies" vs "Kids/Grandkids". **(ask once, then apply everywhere)**

---

## 7. Design and art direction

- Isometric, kawaii, pastel 3D look. Arched windows, rooftop mascots.
- **Normal real-world buildings** with different types of houses, neighborhoods, church, restaurants. Every island should look and feel like **Job City**. Islands off Job City should be as full as Home Town.
- **No "all the wood":** she dislikes the brown wooden-looking ground and walkways in Home Town.
- **Go inside every building** with a unique interior. Pigs should look like real pigs, be more 3D and interactive.
- **Navigation:** double-click zoom, trackpad pan, and one flow: dashboard → bird's-eye island → street view, in one tab.
- Every building has three levels: base, Deluxe, Modern. Tapping a building opens a slide-out info panel (name, function, level, actions).
- District borders show only in the opt-in "Neighborhoods" overlay.
- Asian-themed restaurants, furniture, decor and festivals are wanted. Her Japanese-style pig baby names exist already.
- Corporate downtown mix: brick low-rises for law firms, tall glass for banks and tech, domes for banks and city hall.

---

## 8. What has been built (timeline)
**Oct 2026 – core**

- Jobs and shops (Café, Salon, Toy Shop). Bank with Masaki as CEO.
- Goals panel with 22 badges, confetti, three-level upgrades for every building.
- **Big Bronson Bank** (2×2, 250 coins, three levels, 4–6 banker jobs, vault interior). Fixed a bug capping buildings at 4 job slots.
- **Job City** second map with commuting by car. **PCSE** stock exchange with live charts. Castle interiors and Sims-style decorating (castles to be retired in new work). Roads, sidewalks, zoned neighborhoods, overlays. Islands joined by bridges. Builder mode.
- Performance pass (about 20 fps to near 60 fps). ESLint audit.
- Electron/Mac App Store scaffold, `.pigcity` export/import, in-game dialogs instead of `prompt()`.
**Nov 2026 – systems**

- **Squealtopia** amusement park (third map, four lands, eight rides, guests who drive in).
- Needs, relationships, events, achievements (`game-systems`), Hay Harvest mini-game, shift clock, cloud-save account system on Supabase.
- 86 furniture pieces drawn. Building-tap panels. **Cavy Apartments** art and "dollhouse" interior (the stuck Cavy Apartments update was later deleted at her request).
- **Adam** and Adam & Associates. The Adam party was built, then removed.
- **Family tree** and the full **Pig City Bank** (checking, savings, paychecks, interest, loans, credit scores, charts).
- Pig City 2.0 database-first rebuild and Supabase Postgres package.
**Dec 2026 – class and progression**

- **Main Pig** system (migration `20261202012227_main_pig_characters`). Header Sign in button.
- MySQL 8 schema (26 tables), Streamlit `city_manager` (roles, CRUD with SQL panel, analytics, SQL Chat, ChromaDB RAG), ERD (DBML and PDF), 22-document knowledge base, report and appendix drafts.
- `assets/js/real-towns.js`: Census profiles for Dallas, Highland Park, Midland, Fredericksburg (data and pure functions; economy wiring pending).
- **New town** button, bouncing arrow over the player's pig, 13-step **guided tour** (`guided-tour.js`), **City needs** that scale with population, box-select clear and Bulldoze with earnings cleanup, building rotation, working **Hay Mill** and **Pig Post** (production chain, three levels, 12 furniture pieces each).
- **City Development Pathway** (`city-journey.js`): 50 levels in 10 stages, four development branches, objectives read from real game state. **Legacy Mode** for existing towns (nothing locked, still earns XP and rewards), Campaign and Sandbox modes, reversible switching. City level, player level (1–100), building level (1–3) and pig skills stay separate. Levels 1–10 playable first.
- **Wheek Heights Apartments** (Dec 8, branch `apartments`, unmerged): 2×2 tower in Home Town, 300 coins, 8 apartments (1A–1D, 2A–2D), 2 pigs each, lobby, furnishable units. Draft SQL in `docs/drafts/apartments_draft.sql`, not applied.

---

## 9. Open work and wishlist (the "Pigspansion" list)
**Next up**

1. Self-running economy: paid wholesale, payroll from business funds, business banking, price response, failure/recovery, city budget. Add a 30-day no-input test that checks conservation, no negative balances, no collapse or runaway inflation. Opt-in per town.
2. Wire `real-towns.js` in: let players pick a real-town profile, store its id in the save, scale wages, rent, prices and visitors. Towns copy **real-world economics, not real map layouts.** Profiles are never history.
3. Vacation island types: Wheek Vegas, beach, hiking, skiing.
4. Rides and new places that earn XP or money.
5. Islands off Job City styled like Home Town.
6. Interiors for Hay Mill and Pig Post **(verify if done)**.
7. Apartments: playtest on `apartments` branch, then apply the drafted database tables (`apartment_units`, `apartment_residents`, 2-pigs trigger, RLS), then merge. Not exercised yet: Builder placement by mouse, pigs moving in, save/reload, bulldoze, rotate. Job City tower version was dropped because pig housing only works in Home Town.
8. After the Journey: personal player levels, meaningful non-monetary rewards (unlocks, cosmetics, banners, titles), business reputation, specialized branches.
**Larger wishlist**

- Elections, taxes and budget, harbor trade, pets, fashion shop, farm island, Squeakville as a full typical town, new districts and islands.
- Companies, money and jobs that grow like a real city. A fully self-functioning town.
- Daily newspaper (*The Daily Wheek*), Mayor's inbox with trade-offs, pig startups funded by the bank, popcorn happiness meter, mini-game doors linking to her other games.
- **Mayor's Advisor** (SQL Chat plus RAG) and City needs in the knowledge base.
- Clearing a city must also clear its revenue **(verify)**.
- Game tutorial on open **(verify, guided tour added)**.
**Known gaps from repo docs**

- Main Pig has no reserved home, so a full town shows one pig over capacity.
- Renaming the Main Pig is overwritten by the account name on next sign-in.
- Most personalities are stored but change nothing in gameplay.
- Needs do not affect job performance. Traits do not change need decay. Hangouts have no visuals. Events create no visible reactions. Challenge UI lacks progress bars.
- Chunk loading is not benchmarked on a large real save.
- Bird's-eye overview did not show all three towns together (fix options proposed: world map, or draw both towns on every screen). **(verify)**

---

## 10. ITOM 6265 class project ("Pig City Manager")
Presentation: about 8 minutes plus 2 for Q&A. Sections: project overview (1–2 min), ERD and design (2–3 min), live Streamlit demo (4–5 min).

**Professor's deliverables**

- MySQL-compatible DDL/DML with 10–20 sample rows per main entity.
- DBML and PDF ERD.
- Streamlit app with **two full CRUD sets**, analytics, and SQL Chat and RAG.
- About 4-page Markdown report with appendix.
- Ongoing `LLM_PROMPTS.md`.
- Use the book (*ITOM 6265 Database Design for Business*) to find improvements.
**Status and cautions**

- A 10-slide deck and a prep pack (run of show, demo script, checklist, 10 Q&A answers) already exist as separate documents.
- Before submitting: `01_schema.sql` begins with `DROP/CREATE DATABASE`, which the class server may reject (error 1044). Slide 7 terms should match Dr. Kannan's vocabulary. Say sample data comes from a 14-day simulation script.
- She asked Claude to own the **live demo and appendix on the class branch**, preserving the class database. She also uses Codex and hands work between Codex and Claude.
- She earlier did not want slides while still developing. As of Dec 8 she wants everything needed for the presentation.
- Apartments stay unmerged until after the presentation.

---

## 11. Multiple assistants at once
She often runs **two Claude sessions plus Codex** on the same repo.

- **One branch per task.** One log entry per change in `DEVELOPMENT_LOG.md`.
- Do not edit the same file as another session at the same time.
- Earlier split: one session owned `city_manager/`, `academic/`, `knowledge_base/` and real-town data; the other owned the game economy and `index.html`.
- Merge to the working branch only after tests pass.
- If there is any doubt who owns a file, ask her which session does.

---

## 12. Mac App Store checklist (later)
Privacy policy live (`privacy.html`). Works offline or fails gracefully. No real-money or gambling-like features. Icon, screenshots, description ready. Test on a clean Mac account. Apple Developer steps in `docs/MAC_APP_STORE.md` are **not executed yet**.

## 13. System reference
Each built system, what it does, the rules it must keep, and what is still missing. Check the repo before relying on a detail.

System

What it does

Rules to keep

Known gaps

Jobs and shops

Grown pigs work at Café, Salon, Toy Shop and other businesses and earn coins. Job slots per building grow with level.

CEO pigs earn double. Slot cap must not fall back to 4.

Needs do not yet affect job performance.

Building upgrades

Every building has three levels: base, Deluxe, Modern. Each level improves function (capacity, output, job slots).

Old saves must load. Level is separate from city level and player level.

None noted.

Goals and badges

22 collectible badges with coin rewards and confetti.

Rewards pay once.

Challenge UI has no progress bars.

Bank (Pig City Bank)

Checking and savings, paychecks, interest, loans with credit scores and adjustable rates, a Bank tab with charts and ledgers. Big Bronson Bank and Masaki Capital are the flagship banks.

Simulated money only. Every coin has a source and a destination.

No real-money features, ever.

Squeak Exchange / PCSE

In-game stock exchange with live charts.

Fictional prices. Not connected to real markets or brokerages.

She once wanted a simulated copy of the real market; keep it as a simulation.

Family trees

Self-referencing parent records, a recursive tree walker, a pig-panel display and an ancestors/descendants dialog.

Label wording must be consistent in all text.

"Pups" vs "Babies/Kids" still undecided.

Main Pig

One customizable character per registered player: breed, coat, outfit, personality, wardrobe, home, skills. Header shows "Hi, [first name]!".

Never overwrite an existing pig.

No reserved home; rename is overwritten at sign-in; most personalities change nothing.

Squealtopia

Amusement park map with four lands, eight rides, stands, a gate and car-driving guests.

Rides should earn XP or money (not yet).

Earnings not wired up.

Hay Mill

Production chain with a daily hay price, three levels, 12 furniture pieces.

Part of the city economy; conserve money.

Interior to verify.

Pig Post

Mail items, postal workers, carriers, mailbox, three levels, 12 furniture pieces.

Same as Hay Mill.

Interior to verify.

City needs

Services scale with population, such as hay fields per number of pigs and a fire station.

Requirements must grow as the pig count grows.

Companies, jobs and money do not yet grow like a real city.

Clearing tools

Box-select clear, Bulldoze, and earnings cleanup. Buildings rotate anywhere.

Clearing a city must also clear its revenue.

Confirm revenue cleanup covers every island.

Guided tour

13-step spotlight tour in `assets/js/guided-tour.js`, replacing the old welcome screen.

Shown on first open; skippable.

Revisit when new systems ship.

New town

Button that builds a starter home town on a new island.

Never touches existing towns.

Island styling still differs from Home Town.

Apartments

Wheek Heights tower: 2×2, 300 coins, 8 apartments, 2 pigs each, lobby, furnishable units.

Home Town only; keep on its own branch until reviewed.

Mouse placement, move-in, save/reload, bulldoze and rotate not tested; database tables only drafted.

Dollhouse interior

Fully upgraded pig homes open as a painted cutaway where pigs wander, use the elevator and sleep at night.

Tapping a room still opens the room decorator.

The old "Cavy Apartments" attempt was deleted because it got stuck.

## 14. Town-wide idea expansion
New ideas by part of town, none repeating the existing wishlist. Every idea follows the standing rules: no castles, no real money, no wood-brown look, no grinding, nothing that locks existing content. **DB** names the tables each idea would add for the ERD, since database-first applies.

### Home Town (residential)

- **Neighborhood personalities:** each district gets a character (quiet cul-de-sacs, a busy market street, a hillside). Pigs pick where to live by personality and rent. **DB:** `neighborhoods`, `pig_preferences`.
- **Block parties and potlucks:** neighbors with high friendship host a street gathering that lifts happiness. **DB:** `events`, `event_attendees`.
- **Landlord and tenant system:** pigs can own or rent, pay rent monthly, and fix up homes. Connects to apartments. **DB:** `leases`, `maintenance_requests`.
- **Pet pigs' pets:** hay-bunnies, birds and fish that live in homes and need care. **DB:** `pets`, `pet_care_log`.
- **Gardens and window boxes:** small veg plots feeding the home's food supply. **DB:** `garden_plots`, `harvests`.

### Job City (downtown and business)

- **Pig startups:** a pig pitches a business and the bank decides whether to fund it; it can grow or fail. **DB:** `businesses`, `loan_applications`, `business_ledger`.
- **Industry districts:** a finance row, a legal row (Adam & Associates), a tech block, a medical block. Zoning bonuses for clusters. **DB:** `industries`, `district_industry`.
- **Office life interiors:** cubicles, a break room, a boardroom where the mayor picks a business policy. **DB:** `policies`, `policy_votes`.
- **Commute and rush hour:** morning and evening traffic that reacts to road layout and transit. **DB:** `trips`, `road_segments`.
- **Co-working and conference center:** hosts events that bring visitors and trade. **DB:** `venues`, `bookings`.

### Energy and utilities (fits Bronson's world)

- **Power grid:** power plants (gas, solar, wind) feed a grid; demand rises as the town grows; outages hit businesses. **DB:** `power_plants`, `grid_load`, `outages`.
- **Energy mix choices:** cheaper fuel versus cleaner fuel, with cost, reliability and happiness trade-offs. **DB:** `energy_sources`, `town_energy_mix`.
- **Water and waste:** water tower, treatment plant, recycling center. **DB:** `utilities`, `utility_usage`.
- **Utility bills:** households and businesses pay a monthly bill that funds the plants. Money stays conserved. **DB:** `utility_bills`.

### Civic and government

- **Town hall with terms:** elections every N game-months, with pig candidates and platforms. **DB:** `elections`, `candidates`, `votes`.
- **Budget meeting:** pick tax rates and spending; each choice has visible effects. **DB:** `budgets`, `budget_lines`.
- **Police, fire and clinic:** coverage radius on the map, response events. **DB:** `services`, `incidents`.
- **Library and archive:** keeps the town's history, charts and the Daily Wheek. **DB:** `archive_entries`.
- **Census day:** a yearly report of population, income and housing, tying in the real-town profiles.

### Education and health

- **Schools and a pig university:** young pigs gain skills; graduates unlock job tiers. **DB:** `schools`, `enrollments`, `degrees`.
- **Apprenticeships:** pigs learn a trade at a business. **DB:** `apprenticeships`.
- **Clinic and wellness:** needs and stress affect health; a spa and park raise wellbeing. **DB:** `health_records` (game only, nothing real).

### Squealtopia and entertainment

- **Seasonal festivals:** lantern night, cherry-blossom week, harvest fair, with limited-time decor that does not lock anything. **DB:** `festivals`, `festival_items`.
- **Park staff and ride maintenance:** rides need mechanics; breakdowns drop ratings. **DB:** `ride_maintenance`.
- **Theater and cinema:** pig-made shows earn tickets and fame. **DB:** `shows`, `tickets`.
- **Sports and a stadium:** small leagues between neighborhoods. **DB:** `teams`, `matches`.
- **Wheek Vegas, beach, hiking and ski islands:** the vacation types you already listed, each with its own look and rides.

### Food, culture and Asian district

- **Night market and ramen street:** stalls with pig chefs and recipes. **DB:** `recipes`, `menu_items`.
- **Tea house and sushi bar interiors**, with matching furniture sets.
- **Cultural calendar:** festivals tied to the district's theme.
- **Restaurant reviews:** pigs rate places, ratings move traffic. **DB:** `reviews`.

### Farm, harbor and trade

- **Farm island:** crops, a barn, a farm stand, seasons. **DB:** `fields`, `crop_cycles`.
- **Harbor:** ships bring and take goods; trade prices move with supply. **DB:** `shipments`, `trade_routes`.
- **Warehouses and logistics:** deliveries between farm, mill, post office and shops, paid wholesale. Matches the self-running economy goal.

### Media and community

- **The Daily Wheek:** an auto-written newspaper from the events log, with headlines and a classifieds page. **DB:** `articles`.
- **Radio and weather:** a town forecast that affects festivals and farms. **DB:** `weather_days`.
- **Mayor's inbox:** one decision a day with trade-offs, no daily-login penalty.
- **Town scrapbook:** screenshots and milestones saved as a visual history.

### Pigs themselves

- **Life stages and milestones:** birthdays, first job, graduation, retirement, with visible reactions.
- **Skills and hobbies:** art, music, cooking, gardening, shown in their homes.
- **Friendships and rivalries:** relationship particles and pig-specific dialogue.
- **Wardrobe and fashion shop:** outfits pigs actually wear, seasonal collections.

### Town-wide systems that tie it together

- **Happiness map:** a heat map overlay showing which blocks lack services.
- **Town score card:** a dashboard (population, income, happiness, energy, pollution) that doubles as your class analytics demo.
- **Events log:** every system writes to one table so the newspaper, SQL Chat and the advisor can all read it.
- **Mayor's Advisor:** SQL Chat plus RAG that answers "why is happiness dropping?" from live town data.

### Suggested build order

1. Events log and The Daily Wheek (feeds everything else).
2. Power grid and utility bills (new, fits the economy and your energy interest).
3. Elections and the budget meeting (strong database showcase).
4. Startups and the harbor (grows the self-running economy).
5. Festivals and the vacation islands (the most visible fun).
Pick any idea or order and I'll turn it into a database-first build brief.

## 15. Easy things to add first
Small, low-risk features that reuse systems the game already has. Each can ship alone in one session with one test.

Idea

Why it is easy

New tables

Events log

Systems already fire events; this just writes them to one table

`events`

The Daily Wheek

Reads the events log and shows headlines in a panel

`articles`

Weather and seasons

A daily value that tints the map and nudges moods

`weather_days`

Pig birthdays and cake

Birthdays already exist; add a small celebration and a log line

none

Town score card

A panel of numbers the game already tracks (pigs, coins, happiness)

none (a view)

Happiness heat map

An overlay like the Neighborhoods overlay, colored by coverage

none (a view)

Seasonal decor

New furniture and building tints with no unlock restrictions

`festival_items`

Pig hobbies

Pick one hobby per pig and show a small prop in its home

`pig_hobbies`

Restaurant reviews

Pigs give ratings after visits; shown on the building panel

`reviews`

Vacation island type picker

A choice at creation that changes the tile look only

none

Mayor's inbox

One daily card with two choices and small effects, no login penalty

`inbox_items`, `inbox_choices`

Town scrapbook

Save a screenshot and milestone note when a level is reached

`scrapbook_entries`

Utility bills

One monthly charge that funds a plant; money stays conserved

`utility_bills`

Tutorial hints

Reuse the guided tour to explain each newly unlocked system

none

**Easiest three to start:** events log, The Daily Wheek, town score card. They need almost no new art and give the class demo clear database content right away.

### More easy ideas
**Look and feel**

- Day and night street lamps that switch on at dusk.
- Falling leaves in autumn, snow on roofs in winter, petals in spring.
- Flags and banners on town hall and bank for holidays.
- A pig mood emoji floating above each pig when selected.
- Soft footstep and ambient town sounds with a volume slider.
**Pigs**

- Favorite spot: each pig picks a bench or garden to visit daily. **DB:** `pig_favorite_spots`.
- Pig diary: one line per day in the pig panel from the events log.
- Name tags toggle: show or hide names over pigs.
- Birthday gifts: friends give a small decor item.
- Pig of the week: a highlighted pig with a short bio in The Daily Wheek.
**Buildings and town**

- Mailbox flag that goes up when a Pig Post letter arrives.
- Park benches, fountains and trees that raise happiness a little near them.
- Street food carts that appear at lunch near busy blocks.
- Billboards on Job City towers advertising in-game businesses.
- Building nicknames the player can type and see on the info panel.
- Photo mode: hide the interface and capture the town.
**Money and goals**

- Weekly summary card: income, spending, biggest earner. **DB:** a view over the ledger.
- Daily challenge with a non-coin reward such as a title or decor, with no penalty for skipping.
- Savings goal jar for a chosen building, shown as a progress bar.
- Leaderboard of pigs by wealth, happiness and friends, as a view.
**Class and portfolio**

- A "Peek at the SQL" button on every panel showing the query behind it (already in the Supabase web game).
- Export a town report as CSV from the score card.
- An ERD page inside the game linking to the DBML and PDF.
- A sample-queries drawer with five queries the professor can run.
**Quickest of all (under an hour each):** name tags toggle, building nicknames, pig mood emoji, street lamps, savings goal jar.

### Simple clean-up list
Small fixes and tidy-ups from your own notes, each quick and low risk. Do these before adding bigger systems.

**Fix or remove**

- Remove Adam's TCB party everywhere, on open and in general (asked twice).
- Replace the brown wooden ground and walkways in Home Town with a lighter, town-style surface.
- Show pig names instead of pig numbers everywhere.
- Pick one family label ("Babies" or "Kids") and use it in every text.
- Make clearing a city also clear its revenue on every island.
- Stop the Main Pig showing one pig over capacity; reserve a home for it.
- Stop account sign-in from overwriting a renamed Main Pig.
**Tidy the game**

- Give Hay Mill and Pig Post interiors, or hide their Go inside buttons until ready.
- Make islands off Job City use the same look as Home Town.
- Add progress bars to the challenge screen.
- Show all three towns in the bird's-eye overview.
- Add a large-select clear for many items at once and check it on every map.
**Tidy the project**

- Merge or close stale branches (`local-city`, old feature branches) after confirming nothing is lost.
- Add a `DEVELOPMENT_LOG.md` line for every recent change that lacks one.
- Check `01_schema.sql` starts safely for the class server (no `DROP/CREATE DATABASE`).
- Remove dead code and duplicate function names found by the ESLint audit.
- Keep one copy of the ERD, regenerated from the DBML.
**Cleaning-up gameplay (simple)**

- A litter and poop spot that pigs or a cleaner pig tidy up; clean streets raise happiness a little.
- A "Clean-up crew" job at a small depot, paid from the city budget.
- A tidy-town badge when every block stays clean for a game week.

## 16. Build spec: events log and The Daily Wheek
The events log is the shared history every other system writes to. The Daily Wheek is the first thing that reads it. Build the log first; most later ideas (advisor, scrapbook, diary, score card) depend on it. The repo's `AGENTS.md` requires the nine-step sequence (design, database inspection, database design, migration, backend, frontend, history, testing, documentation), so this spec follows it.

### 1. Behavior

- Any system can record one event: who did it, what happened, where, and when in game time and real time.
- The log is append-only. Nothing edits or deletes an event; a correction is a new event.
- The Daily Wheek opens as a panel with up to 8 headlines for the last game day, a "Pig of the week" box, and a small classifieds column listing open jobs and for-rent homes.
- Headlines are written from templates filled with real event data, so they are always true. No invented history.
- Older issues are kept and can be browsed by day.

### 2. Existing things to reuse (check these first)

- The game already has `trackEvent(...)` and `assets/js/gameplay-tracking.js` and `gameplay-store.js`, plus `docs/GAMEPLAY_TRACKING.md`. Inspect them before creating anything; extend, do not duplicate.
- Birth, goals, jobs, bank and mini-game activity already fire events. Map each existing event name to an `event_types` row instead of renaming it.

### 3. Tables (draft, to confirm after inspection)
Table

Key columns

Notes

`event_types`

`code` (PK), `category`, `headline_template`, `importance` (1–5), `is_public`

Definitions. Seed one row per existing event.

`town_events`

`id` (PK), `town_id` (FK), `type_code` (FK), `actor_pig_id`, `entity_kind`, `entity_id`, `payload` (jsonb, small), `game_day`, `game_time`, `created_at`, `idempotency_key` (unique per town)

The log. Index on `(town_id, game_day)` and `(town_id, type_code)`.

`newspaper_issues`

`id`, `town_id`, `game_day` (unique per town), `title`, `generated_at`

One per game day.

`newspaper_articles`

`id`, `issue_id` (FK), `event_id` (FK), `headline`, `body`, `slot`

Links each headline to the event it came from.

`v_daily_headlines` (view)

joins events to templates ranked by importance

The panel reads this.

Row Level Security: a player reads and writes only events whose `town_id` they own. Shared or visited towns see only `is_public` event types. No client can write another town's events.

### 4. Rules

1. Writes use `idempotency_key` (for example `birth:<pig_id>`), so a retry never duplicates an event.
2. Offline play queues events locally and sends them in batches; ordering uses `game_day` and `game_time`, not arrival time.
3. Cap the payload at a small size; store references (ids), not copies of whole objects.
4. Do not backfill history. Existing towns start the log from the day the feature ships. Never invent past events.
5. Retention: keep all events; summarize anything older than 90 game days into a monthly rollup before archiving, and document it.

### 5. Screens

- **Header button "📰 Wheek"** opens the paper. A small dot shows when a new issue exists.
- **Front page:** masthead with town name and game date, lead headline, up to 7 smaller headlines.
- **Side boxes:** Pig of the week (name, portrait, one line from their recent events), Classifieds, Weather (once weather exists).
- **Archive:** previous issues by date.
- Accessibility: readable text size, no required animation.

### 6. Headline templates (examples)
Event

Template

`birth`

"{parent_a} and {parent_b} welcome baby {baby}"

`building_built`

"{building} opens on {street}"

`level_up`

"Town grows into a {stage}"

`job_filled`

"{pig} joins {business} as {role}"

`loan_paid`

"{pig} pays off the loan at {bank}"

`goal_done`

"Town earns the {badge} badge"

When there are fewer than 3 events, print a quiet-day filler such as the weather or a hay price, never a made-up story.

### 7. Tests

- Same event written twice with one idempotency key stores one row.
- A player cannot read or write another town's events (two accounts, plus signed-out).
- Every headline links to a real event id.
- A town with no events shows the quiet-day issue without errors.
- Save, reload, sign out, sign in: the log and issues survive.
- Old saves load unchanged and start with an empty log.

### 8. Documentation to update
`DATABASE_COVERAGE_AUDIT.md`, `MASTER_ERD.md`, `DATA_DICTIONARY.md`, `DATABASE_MIGRATION_HISTORY.md`, `FEATURE_DEPENDENCIES.md`, `DATABASE_QUERIES.sql` (add: events per category per day; busiest day; most active pig), `FEATURE_IMPLEMENTATION_CHECKLIST.md`, and a `DEVELOPMENT_LOG.md` entry. Mirror the new tables in the MySQL academic schema only if you decide to submit them.

### 9. Edge cases

- A pig is renamed or removed after an event: keep the event, show the name as recorded in the payload.
- Two sessions open on the same town: idempotency keys prevent doubles.
- A very busy day: rank by importance, then recency; cap at 8.
- Spoilers or sensitive text: pig names only; no free text from other players.

## 17. Build spec: power grid and utility bills
A town-wide system where plants supply power, buildings use it, and a monthly bill funds the plants. It fits your energy interest and Bronson's world, and it is a strong database example because it joins supply, demand, billing and history. Keep it opt-in per town, like the economy beta, so existing towns never change.

### 1. Behavior

- **Supply:** a town builds power plants. Each plant has a type, a capacity in kilowatts, an operating cost per day and, for solar and wind, an output that depends on weather and time of day.
- **Demand:** every building draws power from the grid. Demand rises with building size, level, and the hour (evening peaks, quiet nights).
- **Balance each game hour:** if supply covers demand, everything runs. If not, the grid sheds the lowest-priority load first (decor, then shops, then homes). Hospitals, the power plant office and the town hall are protected.
- **Outages** are visible: darkened windows, a flickering icon on the building panel, and an events-log headline. They recover when supply returns.
- **Utility bills:** once per game month each household and business pays for the energy it used. Money flows from them to the utility company, which pays plant operating costs. Nothing is created from nothing.

### 2. Plant types (starting set)
Plant

Build cost

Capacity

Daily cost

Output pattern

Trade-off

Gas plant

600

120 kW

18

Steady

Reliable, a little pollution

Solar farm

450

80 kW

4

Daytime only

Clean, needs storage

Wind farm

500

70 kW

5

Varies with weather

Clean, uneven

Battery bank

350

stores 150 kWh

3

Shifts day to night

Fixes solar gaps

Hay biomass

400

60 kW

10

Steady

Uses hay from farms

These numbers are first guesses. Put every one in a configuration table (see `ECONOMY_CONFIGURATION.md`), not in code, so you can tune them without a release.

### 3. Tables (draft)
Table

Key columns

`energy_sources`

`code` (PK), `name`, `build_cost`, `capacity_kw`, `daily_cost`, `pollution`, `pattern`

`power_plants`

`id`, `town_id`, `source_code` (FK), `building_id` (FK), `status`, `built_day`

`grid_readings`

`id`, `town_id`, `game_day`, `game_hour`, `supply_kw`, `demand_kw`, `shortfall_kw`

`building_power`

`building_id` (FK), `base_kw`, `priority` (1 = protected)

`outages`

`id`, `town_id`, `building_id`, `started_day`, `ended_day`, `cause`

`utility_accounts`

`id`, `town_id`, `holder_kind`, `holder_id`, `kwh_month`, `balance`

`utility_bills`

`id`, `account_id`, `month`, `kwh`, `amount`, `paid_entry_id` (FK to the ledger)

`v_grid_summary` (view)

supply, demand, reserve margin, average bill, pollution score by day

Every bill payment is a balanced ledger entry (payer debit, utility credit) with its own idempotency key. The utility company is an ordinary business with its own balance.

### 4. Rules

1. Money is conserved: customer payments equal utility receipts; plant costs are utility payments to a city or supplier account.
2. Existing towns are untouched until the player turns the grid on. Turning it on never shuts anything off the first day; start with a free grace week.
3. A town that builds no plant starts with a small "town connection" supply so the feature cannot soft-lock a town.
4. Never remove content a player already had; the grid only adds costs and benefits.
5. Real-town profiles (Section 18) can scale prices: for example Highland Park pays more per kWh, Midland (oil) has cheaper gas power.
6. Solar and wind use the weather table. Until weather exists, use a simple day-and-night curve.

### 5. Screens

- **Power tab** in the build bar for plants and batteries.
- **Grid panel** with a live supply versus demand chart, reserve margin, and a plain message such as "Evening peak: you are 12 kW short."
- **Bill view** on a building panel: this month's use and cost.
- **Overlay** that colors buildings by power status (green, amber, dark).
- **Mayor dashboard** gets an "Energy" card.

### 6. Tests

- Supply greater than demand: no outage, no shortfall rows.
- Supply less than demand: lowest-priority buildings shed first and protected ones stay on.
- Battery shifts surplus solar to the evening.
- Monthly bills sum to exactly the utility's receipts; no money created or lost over 30 simulated days.
- No negative balance after a bill; an unpaid bill becomes a late item, not a crash.
- Old saves load with the grid off.
- Another account cannot read or change this town's plants or bills.

### 7. Class and portfolio value
This is a clean showcase of one-to-many (town to plants), many-to-many (plants to energy sources over time), a time-series table (`grid_readings`), a billing ledger, and a summary view. Add two sample queries to `DATABASE_QUERIES.sql`: average reserve margin by day, and total pollution by energy mix.

### 8. Edge cases

- A plant is demolished mid-month: bill the part-month used.
- Weather change causes sudden shortfall: shed gradually over a game hour, not instantly.
- A town has zero homes yet: demand can be zero, so guard against divide-by-zero in averages.
- Players with the grid on and no money: bills accrue; they do not delete buildings.

## 18. Build spec: elections and the budget meeting
Two linked civic systems. The budget meeting is the player's regular decision about taxes and spending. Elections let pigs choose who sits at town hall. Build the budget first because elections depend on it. All votes are in-game only and use pig characters, never real people or real political parties.

### A. Budget meeting
**Behavior**

- Once per game month a meeting opens. The player sees last month's income and spending and picks a tax rate and a spending split.
- Spending categories: services (fire, clinic, clean-up crew), roads and utilities, schools, parks and festivals, savings reserve.
- Each choice has visible effects over the next month: happiness, building upkeep, school quality, and cleanliness.
- The treasury can run a surplus or a deficit. A deficit pays interest to the bank; a long deficit forces the player to cut spending, never to lose buildings.
- If the player ignores the meeting, last month's settings repeat. There is no penalty for skipping.
**Tables (draft)**

Table

Key columns

`budget_periods`

`id`, `town_id`, `month`, `tax_rate`, `status`, `opened_day`, `closed_day`

`budget_lines`

`id`, `period_id` (FK), `category`, `planned`, `actual`

`tax_rules`

`town_id`, `kind` (income, business, property), `rate`, `effective_day`

`treasury_entries`

`id`, `town_id`, `period_id`, `kind`, `amount`, `ledger_entry_id`

`service_levels`

`town_id`, `service`, `level`, `coverage_radius`

`v_budget_summary` (view)

income, spending, balance, reserve months by period

**Rules**

1. Taxes are collected through the shared ledger, from pigs and businesses to the treasury. No coins appear from nowhere.
2. Rate limits: tax between 0% and 25%. Defaults come from the town's real-town profile when one is chosen.
3. Tax changes take effect next month; show a preview of the expected effect before confirming.
4. Existing towns have budget off until the player opts in. Opting in sets rates to the town's current effective rate so nothing jumps.

### B. Elections
**Behavior**

- Every N game months (default 12) a mayoral election runs. The current mayor is the player's pig, a Main Pig, or an elected pig.
- Candidate pigs run on a platform chosen from a short list (low taxes, more parks, strong schools, faster growth). A platform changes a few budget defaults while that pig holds office.
- Pigs vote based on their personality, income, and how well the platforms match their needs. Show the results, turnout and a short Daily Wheek story.
- The player is never forced out of their own town. Losing a mayoral race changes budget defaults, not ownership or access; the player can always override in the budget meeting.
**Tables (draft)**

Table

Key columns

`elections`

`id`, `town_id`, `office`, `opens_day`, `closes_day`, `status`, `winner_candidate_id`

`candidates`

`id`, `election_id` (FK), `pig_id` (FK), `platform_code`, `running_since`

`platforms`

`code` (PK), `name`, `budget_effects` (jsonb, small), `description`

`votes`

`id`, `election_id`, `voter_pig_id` (unique per election), `candidate_id`, `reason_code`

`terms`

`id`, `town_id`, `office`, `pig_id`, `start_day`, `end_day`

`v_election_results` (view)

votes, share and turnout by candidate

**Rules**

1. One vote per eligible pig per election (unique constraint). Only adult pigs vote.
2. Voting is simulated from stored pig traits, not random per refresh, so the same data always gives the same result.
3. No real names, parties or real-world political topics. Platforms are town-life choices.
4. Elections are opt-in per town and optional to watch.

### Screens

- **Town hall interior:** a meeting room with a table; opening the budget shows sliders for taxes and spending, a preview box, and a Confirm button.
- **Budget history chart:** income, spending and balance by month.
- **Election board:** candidate cards with portrait, platform and current polling, then a results screen with turnout.
- **Mayor badge** beside the mayor's name.

### Tests

- A month's tax collected equals what pigs and businesses paid (conservation over 30 simulated days).
- Rates outside 0–25% are refused.
- A deficit never makes a balance negative or removes buildings.
- One vote per pig per election; a second vote is rejected.
- Same inputs give the same election result.
- Another account cannot read or write this town's budget or elections.
- Old saves load with budget and elections off.

### Class and portfolio value
Elections give a clean many-to-many example (votes link pigs to candidates), plus a unique constraint, a view for results, and a transaction (all votes counted atomically). The budget gives an aggregation story: monthly income and spending by category, perfect for a chart in the demo.

### Edge cases

- A candidate pig dies, moves away or is removed before election day: drop the candidate and keep the vote record for the others.
- Fewer than two eligible candidates: skip the election and keep the current mayor.
- A town with very few pigs: lower turnout, never divide by zero.
- A tie: decided by the highest total votes in the last month's happiness, recorded in the log.

## 19. Build spec: self-running economy, startups, wholesale and harbor
The goal is a town whose economy keeps working with no player input: businesses buy supplies, pay wages, set prices, grow or fail, and the city budget balances. Everything here is opt-in per town, like the economy beta. The repo already has `business-economy.js`, `farm-economy.js`, `warehouse-economy.js`, `supply-logistics.js`, `market-supplies.js` and the `docs/ECONOMY_PHASE2` to `PHASE7` notes. Read those first and extend them rather than rebuilding.

### 1. The money loop (what must close)

1. **Paid wholesale:** farms, mills and warehouses sell to businesses; businesses pay them. No free internal transfers.
2. **Payroll:** each business pays wages from its own balance on a schedule.
3. **Spending:** pigs spend wages on rent, food and shop goods.
4. **Business banking:** each business has its own balance. It restocks when it can afford to and cuts orders when it cannot.
5. **Price response:** a product's price moves with its stock and recent demand, inside a floor and a ceiling.
6. **Failure and recovery:** a business that runs out of money cuts hours or closes; a profitable one hires or expands.
7. **Taxes and budget:** taxes flow to the treasury; upkeep flows out (see Section 18).
**Conservation rule:** every coin comes from somewhere and goes somewhere. Only explicit grants (starting money, quest rewards) create coins. Every sink (decay, fees, spoilage) is a recorded entry.

### 2. Startups

- A pig with a skill and savings can pitch a business. The pitch has a name, an industry, a startup cost and a forecast.
- The bank scores the pitch on the pig's credit score, savings, the town's demand for that industry, and existing competition. It approves, declines, or offers a smaller loan.
- An approved startup becomes a building plan; the pig becomes the owner and first employee.
- Outcomes are driven by the simulation, not coin flips: a startup in an oversupplied industry struggles, one filling a real gap grows.
Table

Key columns

`business_pitches`

`id`, `town_id`, `pig_id`, `industry_code`, `name`, `startup_cost`, `forecast_json`, `status`, `decided_day`

`loan_applications`

`id`, `pitch_id`, `bank_id`, `amount`, `rate`, `score`, `decision`, `reason_code`

`industries`

`code`, `name`, `base_demand`, `margin_low`, `margin_high`

`business_balances`

`business_id`, `balance`, `updated_day` (derived from the ledger, not an independent total)

`business_daily`

`business_id`, `game_day`, `revenue`, `expenses`, `profit`, `customers`

### 3. Wholesale and logistics

- A `purchase_orders` table links a buyer business to a supplier, with items, unit price and delivery day.
- A delivery moves stock between inventories using shared resource-movement entries and pays the supplier from the buyer's balance in one atomic transaction.
- Pig Post and the warehouse carry deliveries; delays show up in the events log and raise prices a little.
- Spoilage: perishable goods lose stock each day, recorded as a destruction movement.

### 4. Harbor and trade

- A harbor island has docks, a customs office and warehouses. Ships arrive on a schedule, unload goods the town lacks and load surplus.
- Prices at the harbor follow the town's supply and demand, plus a trade partner table of fictional ports.
- Trade is optional; a town that never builds a harbor still runs.
Table

Key columns

`ports`

`id`, `name`, `distance_days`, `specialty_code`

`ships`

`id`, `port_id`, `arrival_day`, `departure_day`, `cargo_capacity`

`shipments`

`id`, `ship_id`, `direction`, `item_code`, `quantity`, `unit_price`, `ledger_entry_id`

`trade_prices`

`port_id`, `item_code`, `game_day`, `price`

### 5. Real-town profiles feed in here
`assets/js/real-towns.js` already provides `PigRealTowns.get`, `indices`, `settings` and `townMix`. Wire them so a player can pick Dallas, Highland Park, Midland or Fredericksburg when turning on the economy. Store the chosen id in the town save. Multipliers scale the game's own base wage, rent, prices and visitor spending. They are design choices, not Census facts. Never use a profile to write past history.

### 6. The test that proves it works
Run 30 simulated days with no input and check:

- Total coins are conserved (starting total plus grants minus recorded sinks).
- No balance is negative.
- The town neither collapses (all businesses closed) nor inflates without limit (prices at the ceiling for 10 days in a row).
- At least one business grows and at least one fails or shrinks in a mixed town, showing the economy responds.
- Repeat the run with each real-town profile and compare outcomes in a table.

### 7. Tuning knobs (keep in configuration, not code)
Wage per shift, rent per square tile, price floor and ceiling, price response speed, spoilage rate, loan interest, credit score weights, startup failure threshold, tax rates, harbor ship frequency.

### 8. Screens

- **Economy dashboard:** a Mayor's view with total money, wages, rent, and prices over time.
- **Business panel:** balance, today's revenue and expenses, stock, and a "why did this change?" line.
- **Pitch inbox:** a pig's startup request with the bank's decision.
- **Harbor board:** ships due, cargo and prices.

### 9. Edge cases

- A supplier closes mid-order: refund the buyer from escrow and log it.
- All pigs unemployed: wages stop; rent still due; the budget can fund relief jobs.
- Price spike: cap per-day price change at a set percentage so players are not shocked.
- Offline play: batch the days on return and apply the same rules; never skip the ledger.

## 20. Build spec: finishing apartments and the missing interiors
The Wheek Heights Apartments tower is built on the `apartments` branch but not finished. Hay Mill and Pig Post also need interiors. This section turns the open items into a plain checklist, so any session can complete them.

### A. Apartments: what exists

- A 2×2 skyscraper in Home Town for 300 coins, with a glass lobby and plum awning.
- Eight apartments (1A–1D, 2A–2D), 2 pigs each, so 16 pigs total. It counts toward town capacity like a hutch.
- "Go inside" shows a cutaway with the lobby plus eight rooms. Each apartment is its own furnishable room with a bed, couch, table, fridge and plant. The lobby has a couch, plant and lamp. Doors connect each apartment only to the lobby.
- Reuses the existing house-interior system; no new interior engine.

### B. Apartments: what is not done
Item

Status

How to finish

Place from the Builder menu with a mouse

Not tested

Play it in the browser; add a test that calls the real placement path

Pigs move in and are assigned to units

Not tested

Add an assignment function that fills units in order and respects 2 per unit

Save and reload with a tower

Not tested

Save, reload, compare residents, furniture and unit ids

Bulldoze and clear

Code updated, not exercised

Test removal frees residents and refunds as other buildings do

Rotate

Not tested

Check the tower and its interior orientation

Job City version

Dropped

Pig home routing works only in Home Town; revisit later

Upgrades

None

One size and one level for now

Database tables

Drafted only

See below

### C. Apartments: database design
The draft is in `docs/drafts/apartments_draft.sql` and is **not applied**. Complete it in this order, per `AGENTS.md`.

1. Inspect `town_buildings`, resident and furniture tables for what already exists.
2. Final tables:
Table

Key columns

Constraints

`apartment_units`

`id`, `building_id` (FK), `unit_code` (e.g. 1A), `floor`, `capacity`, `wall_style`, `floor_style`

unique `(building_id, unit_code)`; capacity > 0

`apartment_residents`

`id`, `unit_id` (FK), `pig_id` (FK), `moved_in_day`, `moved_out_day`

one active row per pig; at most `capacity` active per unit

`apartment_furniture`

`id`, `unit_id` (FK), `item_code`, `x`, `y`, `rotation`

reuses the furniture definitions

`v_apartment_occupancy`

building, units, occupied, vacancy rate

view

1. Enforce the 2-pigs limit with a trigger or a constraint-checked function, not only in the browser.
2. Add Row Level Security so a player sees only their town's units.
3. Write the migration in `supabase/migrations` with a rollback note and test it on an isolated database first.
4. Do **not** apply to the hosted project until you approve it.
5. Update the audit, ERD, dictionary and migration history. Leave the MySQL academic schema alone unless you ask to add it.

### D. Apartments: rent (optional next)
A monthly rent paid by the resident to a landlord (the player or a pig). It plugs into the shared ledger. Scale by real-town profile rent multiplier. Add `leases` with `rent`, `start_day`, `end_day`.

### E. Hay Mill and Pig Post interiors

- Both buildings work and have 12 furniture pieces each, but players cannot go inside.
- **Hay Mill interior:** a milling floor with a hopper, grindstone, sacks, a scale, and an office corner. Workers visibly mill hay when the production chain runs.
- **Pig Post interior:** a sorting room with pigeonholes, a counter, a parcel shelf and a mail cart. Carriers collect and drop letters.
- Reuse `assets/js/workplace-interiors.js` and `workplace-props.js`. Add each building to the interior registry, define its floor plan, and give it jobs that match the existing roles.
- If they cannot ship together, hide the "Go inside" button for the building that is not ready, rather than leaving a dead button.
- Test: tap the building, go inside, see staff, leave, and confirm saves are unchanged.

### F. Corporate downtown buildings (waiting on your answer)
30 corporate concepts were drawn (glass tower, setback tower, twin towers, slanted roof, spire, brick low-rise, rounded tower, stepped tower, domed bank), with pig company names such as Hay Futures Bank, Masaki Investments and Pig City Capital HQ. To use them: pick which ones to build, add them to the building catalog table first, then build exteriors, then interiors. Brick low-rises for law firms, tall glass for banks and tech, domes for banks and city hall.

### G. Done-when checklist

- Mouse placement works in Builder mode.
- Residents move in, stay within capacity, and persist.
- Save, reload, sign out, sign in all keep the tower and its residents.
- Bulldoze, clear and rotate behave.
- Database migration reviewed, tested on a throwaway database, then approved before applying.
- Docs and logs updated.
- Merged only after the class presentation and your "publish".

## 21. Build spec: festivals, seasons and vacation islands
The most visible fun, and mostly art and scheduling on top of systems that exist. The game already has seasons (spring, summer, autumn, winter drive breeding speed and visuals), Squealtopia rides and a vacation island feature (`assets/js/vacation-island.js`, `test:vacation`). Inspect those first.

### A. Seasons and weather

- **Calendar:** four seasons per game year. Each season changes ground tint, tree color and the look of the sky.
- **Weather days:** sunny, cloudy, rain, storm, snow. Each day gets one value from a seeded table so it is repeatable.
- **Effects (small and kind):** rain lowers outdoor happiness a little and raises indoor activity; storms can close rides for a day; snow slows pigs slightly. Nothing is destroyed, and no weather can cause a loss of coins.
- **Farm link:** crops grow faster in matching seasons; the farm island reads `weather_days`.
Table

Key columns

`seasons`

`code`, `name`, `start_day_of_year`, `tint`, `description`

`weather_days`

`town_id`, `game_day` (PK together), `condition_code`, `temperature`, `seed`

`weather_effects`

`condition_code`, `effect_kind`, `amount` (configuration)

### B. Festivals

- A festival is a scheduled event with a theme, a location, a decoration set and bonus activities.
- **Starter calendar:** lantern night (autumn), cherry-blossom week (spring), harvest fair (autumn), winter lights, summer beach day. Asian-themed options fit your earlier wishlist.
- During a festival: decorations appear, pigs gather, food stalls open, a small daily bonus applies (for example a visitor boost). Decor items earned can be kept; nothing previously available becomes locked.
- Festivals are optional to run. The player can postpone or cancel with no penalty.
Table

Key columns

`festivals`

`code`, `name`, `season_code`, `duration_days`, `location_kind`, `theme`

`festival_runs`

`id`, `town_id`, `festival_code`, `start_day`, `end_day`, `status`, `attendance`

`festival_items`

`code`, `festival_code`, `item_kind`, `item_code`, `earned_by`

`festival_stalls`

`run_id`, `business_id`, `revenue`

Revenue from stalls flows through the shared ledger like any other sale.

### C. Vacation island types
You listed Wheek Vegas, beach, hiking and skiing. Choosing a type at creation sets the island's look, buildings and attractions.

Type

Look

Signature buildings

Visitor draw

Notes

Wheek Vegas

Neon, plazas, towers

Neon hotels, theater, fountain show, arcade with skill games only

Evening crowd

No gambling mechanics of any kind, which also keeps the Mac App Store listing simple

Beach

Sand, palms, boardwalk (not wood-brown; use pale stone)

Beach huts, surf shop, lifeguard tower, pier

Daytime crowd

Summer boost

Hiking

Trails, cabins, lookouts

Trailhead, cabins, ranger station, campfire

Steady weekends

Autumn boost

Skiing

Snow, lifts, lodges

Lift, lodge, rental shop, cocoa stand

Winter crowd

Winter boost

- Each island has one type, chosen once at creation; the player can rename it. Changing type later is optional and keeps existing buildings where they fit.
- A vacation island can earn money or XP from visitors, which also covers your wish that rides and new places earn XP or money.
Table

Key columns

`island_types`

`code`, `name`, `tile_style`, `season_boost`, `description`

`island_attractions`

`id`, `island_id`, `building_id`, `appeal`, `capacity`

`visitor_days`

`island_id`, `game_day`, `visitors`, `spend`, `ledger_entry_id`

### D. Rides and places that earn

- Each ride has a ticket price, capacity, thrill rating and maintenance cost already (see `peltoki`-style ride entries in the code). Route ticket income through the ledger and award a small XP amount per ride completed, capped per day so it cannot be ground.
- Show earnings on the building panel and the daily Mayor dashboard.

### E. Screens

- **Calendar panel:** upcoming festivals and the current season.
- **Weather chip** in the header with today's condition.
- **Island picker** at creation with a preview picture of each type.
- **Festival banner** on open, easy to close.

### F. Tests

- Weather is repeatable from its seed and survives save and reload.
- A festival run starts, decorates and ends cleanly; ending removes only festival-only decor.
- No existing building or item becomes locked after a festival or season.
- Ride and visitor income is exactly matched by ledger entries.
- XP from rides respects the daily cap.
- Each island type creates a town without console errors, and old islands still load.

### G. Edge cases

- A festival overlaps a storm: the festival continues indoors or postpones, logged.
- A vacation island with no visitors: show a hint (build an attraction), not an error.
- Changing the season mid-festival: carry the festival through to its end.

## 22. Decision log and open questions
What Lexi has decided, so no session asks again, and the questions still waiting for an answer.

### Decided
Decision

Detail

When

Design versus ideas

Lexi provides ideas and functionality; Claude designs and builds

Nov 2026

Database first

Every feature starts with the data model; Supabase/PostgreSQL for the game, separate MySQL for the class

Nov–Dec 2026

No real money

The in-game bank and exchange are simulated only

Nov 2026

No castles

All buildings are normal houses, apartments, skyscrapers and shops

Nov 2026

Island style

Every island looks like Job City; Home Town shouldn't be all wood

Nov 2026

Original city is protected

Never overwrite or reset it; experiments on copies

Dec 2026

Legacy Mode

Existing towns keep full freedom and still take part in progression; mode switching is reversible

Dec 2026

Pathway shape

50 city levels in 10 stages; start with Levels 1–10 playable

Dec 2026

No grinding

No punitive daily-login mechanics

Dec 2026

Adam's party

Removed, on open and in general

Dec 2026

Bronson and Masaki

Best friends and stay best friends

Nov 2026

Pig 2.0

A database-first rebuild repo exists; the original repo is the class project and main game

Nov–Dec 2026

Class project

`pig-city-ai` branch holds class work; she says "publish" to merge and push to main

Dec 2026

Apartments

Wheek Heights tower on a separate branch; left unmerged until after the presentation

Dec 8 2026

Presentation

Final needs a web app; wants everything for it and the book used for improvements

Dec 8 2026

### Still open (ask once, then record the answer here)
Question

Options

Needed for

Family labels

"Pups" now. Switch to Babies/Grandbabies or Kids/Grandkids?

Text and tree dialog

Corporate buildings

Build the 30 concepts? Which ones? What did "30" mean?

Section 20 F

First public audience

Classmates, guinea pig fans or city-builder players

Release plan

Free offline or cloud-saved release

Decides account and sync scope

Release plan

The one system players should talk about

Economy, pigs or interiors

Priorities

Hours per week available

Rescales the plan

Planning

3D

Claude recommended true 3D for Pig City 2.0; seven other spec decisions in section 21 of `PIG_CITY_V2_GAME_DESIGN.md` await answers

Pig City 2.0

Pig sexes and coat details

Claude guessed; she should confirm

Pig 2.0 seed data

Real-town set

Add Plano and College Station (pages did not load) and unemployment or industry data?

Section 19

Apartments rent

Add rent and leases now or later?

Section 20 D

Which easy ideas first

Pick from Section 15

Next build

### Assumptions to confirm

- All "Congrats on TCB Adam!" code is gone. A search of the repo found only a flag that skips the old party, so it appears done.
- The Shopping district's tan paving and brown plank lines are what you called "all the wood." A fix is on the `cleanup-fixes` branch, not merged.
- The class database is separate and must not be changed by game work.

## 23. Glossary and test matrix

### Glossary
Term

Meaning

Pig City

The original browser game and class project (`lexiloughlin/pig-city`)

Pig City 2.0

The database-first rebuild repo (`lexiloughlin/pig-city-2`)

Pig City Manager

The Streamlit app in `city_manager/` for the ITOM 6265 project

Home Town

The main residential map

Job City

The downtown business map, where pigs commute by car

Squealtopia

The amusement park map

Pigspansion

Lexi's expansion wishlist

Main Pig

A player's own customizable guinea pig character

Legacy Mode

Journey mode for existing towns: nothing locked, still earns progress

Campaign / Sandbox

Journey modes: unlocks by level / everything open

City Journey / Pathway

The 50-level development progression (`city-journey.js`)

City level, player level, building level

Three separate scales: 1–50, 1–100 and 1–3. Never merge them.

City needs

Services that scale with population (hay fields, fire station)

Hay Mill / Pig Post

Production chain building / mail system

PCSE / Squeak Exchange

The in-game stock exchange

Wheek

Pig noise and a running theme in names (The Daily Wheek, Wheek Vegas)

Dollhouse

The cutaway interior view of a fully upgraded pig home

Ledger

The shared balanced record of every money movement

Idempotency key

A unique label that makes a retried write count once

RLS

Row Level Security: the database rule that lets a player see only their own town

ERD / DBML

The entity relationship diagram and its text source

`__pc`

The debug object available at `?debug=1`

Publish

Merge `origin/main` into the working branch, then push to `main`

### Test matrix
Which checks every feature needs before it is called done.

Check

Events log

Power grid

Budget

Elections

Economy

Apartments

Festivals

Existing saves load unchanged

Yes

Yes

Yes

Yes

Yes

Yes

Yes

Save, reload, sign out and in

Yes

Yes

Yes

Yes

Yes

Yes

Yes

Another account cannot see or edit it

Yes

Yes

Yes

Yes

Yes

Yes

Yes

Idempotent retry

Yes

Yes

Yes

Yes

Yes

Yes

Yes

Money conserved over 30 days

n/a

Yes

Yes

n/a

Yes

If rent

Yes

No negative balances

n/a

Yes

Yes

n/a

Yes

If rent

Yes

Capacity limits enforced

n/a

n/a

n/a

One vote

n/a

Yes

n/a

Opt-in per town, off for old towns

Starts empty

Yes

Yes

Yes

Yes

n/a

Yes

Headless browser screenshot

Yes

Yes

Yes

Yes

Yes

Yes

Yes

Docs and logs updated

Yes

Yes

Yes

Yes

Yes

Yes

Yes

Live hosted check recorded or marked unavailable

Yes

Yes

Yes

Yes

Yes

Yes

Yes

Always say what was not tested, for example "not tested on a real two-device sign-in."

---

## 24. Start-of-session prompt (copy this)

```
You are working on Pig City, Lexi Loughlin's guinea-pig city game
(github.com/lexiloughlin/pig-city; live at lexiloughlin.github.io/pig-city).
Read AGENTS.md, DEVELOPMENT_LOG.md and the Master Instructions first.

How to work with me: I give the idea and the functionality; you design,
build, test and show screenshots. Plain language first. Always say what you
checked and what you did not. Real, tested implementation, no mock-ups.

Never break these:
- Never overwrite or reset my original city or any save. Test on copies.
- Database first: migration -> logic -> tests -> UI. Supabase/Postgres for
  the game; MySQL academic schema separate.
- Back up before every migration. Money is conserved; rewards pay once.
- No real-money features. No castles. No wood-brown ground. No excessive
  grinding. Do not lock content players already had.
- Adam's TCB party stays removed. Masaki and Bronson stay best friends.
- Work on a branch, update DEVELOPMENT_LOG.md, then wait for me to say
  "commit" or "publish" (publish = merge origin/main into the working
  branch, then push to main).

Task this session: <describe one feature>

Before coding: list the tables, columns and tests this feature needs.
After: screenshots, a Checked / Not checked list, and the next step.
```