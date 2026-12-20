# City Development Pathway

**Levels 1–10 release record (2026-12-06).** Levels 1 to 10 are implemented, tested and played from start to finish. Levels 11 to 50 are defined and visible on the pathway but cannot be completed yet. The database migrations (`20261207032148` to `20261207033017`) are **applied to the hosted Supabase project** and verified against the checked-in SQL. The game code is on the `city-development-pathway` branch and is **not yet merged into `main`**, so the published game does not use it yet (see "Release status" at the end).

## Commuter Town expansion

The expansion branch implements Level 11. Levels 12–50 remain previews. The hosted release still uses the Level 1–10 database definitions until the separate Commuter Town migration is deployed.

| Milestone | Objectives | Reward |
| --- | --- | --- |
| 10 · Village Charter | Existing charter requirements | Job City construction and the Veggie Market |
| 11 · Commuter Town | 2,000 development XP, 28 residents, six residents with jobs in Job City, a Veggie Market or Hay Factory in Job City, and 30 road tiles across both maps | 120 coins, the Hay Factory and remaining catalog access until later levels activate |

Open Level 11 in City Journey to see each commuter's name and workplace. Selecting a name opens the resident card. The starter Wheek Tech HQ has four jobs and a new Veggie Market has three. Pigs keep counting outside their shifts. A missing workplace, decoration, Home Town job or park job contributes zero.

The additive migration `20261208010000_commuter_town.sql` updates the four existing requirement rows, the market unlock and the private checkpoint metric function. It introduces no new tables. The function joins numeric resident job coordinates to a hiring site in the town's city building array and counts distinct resident IDs. The UI uses the same rules. A single accepted checkpoint supplies population, jobs, buildings and roads. The existing sync RPC, owner checks, completion keys and one-time reward claims apply.

Rules version 2 keeps checkpoint format 1. Existing Level 10 towns retain their previously opened catalog, including items they had yet to place. Existing claims and mode survive the upgrade. A town first joining the Journey in Legacy mode is assessed from its state and receives no retroactive coins.

A read-only hosted check of the deployed Level 1–10 definitions assessed the 8-resident town at Level 3 and the 36-resident town at Level 10. Disposable PostgreSQL tests cover all eleven claims in order, a repeated sync, a restored save, the market unlock before the factory, duplicate IDs, missing workplaces and an off-shift worker. Safari and the packaged Mac app use the same synthetic six-commuter fixture for their playtests.

The detailed release notes below describe the original Levels 1–10 build.

## What it is

City level (1 to 50) measures how far the town as a whole has developed. Ten stages of five levels each:

| Levels | Stage | Levels | Stage |
| --- | --- | --- | --- |
| 1–5 | Tiny Settlement | 26–30 | Metropolitan City |
| 6–10 | Growing Village | 31–35 | Regional Capital |
| 11–15 | Small Town | 36–40 | Economic Powerhouse |
| 16–20 | Thriving Town | 41–45 | World-Class City |
| 21–25 | Established City | 46–50 | Pig City Empire |

Every level has a name, description, icon, XP requirement, objectives, prerequisite (the level before it), unlocks, a coin reward and a next level. Each fifth level is a major milestone.

City level is separate from the other progression in the game and shares no XP with it:

| System | Range | Where it lives | Changed by this work |
| --- | --- | --- | --- |
| City development level | 1–50 | `town.progression`, `city_*` tables | New |
| Building level | 1–3 | `building.lvl` | No |
| Pig Life level (playing as one pig) | 1–5 | `town.pigLife.residents` | No |
| Pig skills, art rank | per pig | pig records, `town.arts` | No |
| Goal badges | 37 badges | `town.goalsDone` | Only which badges are shown (see Quests) |
| Personal player level 1–100 | | | **Not built.** There is no account-level player progression yet. |
| Business reputation | | | **Not built.** |

## Files

| File | Role |
| --- | --- |
| `assets/js/city-progression.js` | Rules engine and all definitions. Pure functions, no DOM. Runs in the browser and in Node. |
| `assets/js/city-journey.js` | Screens: button, side card, pathway, celebration, catalog locks, mode choice, cloud sync call. |
| `assets/js/city-journey-art.js` | Hand-drawn SVG milestone icons and map scenery. |
| `assets/css/city-journey.css` | Styles. |
| `supabase/migrations/20261207032148_city_progression_definitions.sql` | The nine definition tables and their read policies. |
| `…032236_city_progression_levels.sql`, `…032337_city_progression_objectives.sql`, `…032436_city_progression_unlocks_and_xp.sql` | Definition rows. Generated; do not edit by hand. |
| `…032459_city_progression_state.sql` | The six per-town tables and their owner-read policies. |
| `…032610_city_progression_functions.sql` | Metric functions, `sync_city_progression`, the two reporting views. |
| `…033017_city_progression_furniture_assessment.sql` | One correction found by testing on the real towns (see "Existing towns"). |
| `scripts/build-city-progression-sql.cjs` | Prints definition-row SQL from the current JS definitions (`node scripts/build-city-progression-sql.cjs`). Version 1 registry files are immutable. Use a new migration for later versions. |
| `scripts/test-city-progression.cjs` | Engine tests and migration tests (PGlite). |
| `scripts/test-city-journey-browser.cjs`, `scripts/test-city-journey-chrome.cjs`, `scripts/city-journey-page-scripts.cjs` | Browser checks (Electron and headless Chrome share the page scripts). |
| `scripts/test-cloud-progression-chrome.cjs` | The signed-in cloud flow: the real page and `assets/cloud.js` against the real SQL in a throwaway PostgreSQL. |

`index.html` has small hooks only: script tags, `progression` on a new town, the Campaign/Sandbox choice on reset, lock decoration and click guard in the build menu, a guard in `upgrade()` and in placement, the goal filter, two level-up sounds, the city-needs adjustment and `PigCityJourney.start(...)`. `assets/cloud.js` calls `PigCityJourney.cloudSaved` after each accepted cloud save.

## How progress is measured

Nothing is estimated and no counter is invented. Everything comes from the save.

- **Metrics** read the town: residents, buildings by type and level, beds, average happiness, jobs, employment rate, cumulative wages and customer payments (`stats.jobPay`, `stats.custPay`), goal badges, road tiles, neighborhoods, islands, furniture placed, town requests completed. The list is `METRICS` in `city-progression.js` and `pigcity_private.city_metric` in SQL. A test compares the two on real-shaped saves.
- **Marks.** For each XP source the town keeps the highest value its metric has ever reached. Marks never go down.
- **Development XP** is a pure function of the marks: each source pays per unit on a tiered scale that falls as the mark grows (`XP_SOURCES`, table `city_xp_sources`). Because of this, placing, deleting and re-buying the same object earns nothing, and no XP amount is stored that could be edited independently of what the town has done.
- **Branches.** Four specialisations (Agriculture & Industry, Commerce & Finance, Infrastructure & Government, Culture & Quality of Life). A branch's XP is the XP of its own sources, and its tier (1 to 10) comes from that. Milestones ask for a tier in *any* branch (or any two), so towns can specialise.
- **Objectives** of the level being worked on are ticked when their metric reaches the target and stay ticked.
- **Completing a level** needs its XP and every objective, then a claim by the player. The claim pays the coin reward once, records a claim id and opens the level's unlocks.

XP thresholds for levels 2 to 10 sit a little under what a town earns by meeting that level's objectives in a plain way, so XP matters for a player who rushes objectives but is never the only gate.

### Levels 1 to 10

| Lv | Name | XP | Objectives | Coins | Unlocks |
| --- | --- | --- | --- | --- | --- |
| 1 | Founders' Meadow | 0 | Found your town | 20 | (starting catalog) |
| 2 | First Harvest | 200 | 7 residents; 2 Hay Fields; water for every pig | 30 | Café, Poop Roomba, Play Park, lantern, hedge, planter, mailbox; Cottage Basics furniture |
| 3 | Open for Business | 300 | 3 homes; 8 residents; a café; 2 pigs with jobs | 40 | **Building upgrades**; General Store, Popcorn Kiosk, Produce Stand, Vet, Pig Sitter; Country Kitchen |
| 4 | Helping Paws | 460 | 10 residents; a bed for every pig; a Play Park; 1 upgrade; 250 coins in wages | 50 | Salon, Schoolhouse, pond, café table, coffee cart; Sweet Dreams Bedroom |
| 5 | Settlement Charter (major) | 670 | 12 residents; happiness 70; a Vet or Sitter; 8 badges; 3 town requests; 600 coins in wages; tier 1 in any branch | 100 | **Neighborhood planning**; Toy Shop, Diner, Post Office, bus stop, parked car |
| 6 | Village Green | 920 | 14 residents; a Schoolhouse; a neighborhood; 3 kinds of business; 10 decorations; 50% employment | 70 | Library, Hospital, Fire Station, blossom tree, tunnel, statue; Village Parlour |
| 7 | Market Day | 1,120 | 16 residents; a Fire Station; 2,000 coins in wages; 12 road tiles; 6 pieces of furniture placed by hand; 6 town requests | 80 | **Banking & the stock exchange** (Masaki Capital); Hay Mill, furniture and clothing shops; Sweet Shop set |
| 8 | Savings & Loans | 1,340 | 18 residents; Masaki Capital; 4 upgrades; happiness 72; tier 2 in any branch | 90 | Police Station, Chapel, Emma's studio and gallery; Hobby Studio |
| 9 | Safe and Sound | 1,500 | 20 residents; a Police Station; 5 public services; 5,000 coins in wages; 10 town requests; tier 2 in two branches | 110 | **Designed districts**; Town Hall, Arcade, Roller Coaster; Grand Residence |
| 10 | Village Charter (major) | 1,720 | 24 residents; Town Hall; a bed for every pig; 60% employment; 15 badges; tier 3 in any branch | 250 | **Job City construction, islands & bridges, big projects, the theme park**, and for now everything planned for levels 11–20 |

Service buildings unlock before the population at which city needs start to ask for them (park 8 pigs, health 10, school 12, fire 15, police 20). In addition, `PigCityJourney.adjustNeeds` marks a need as "coming up" with no happiness penalty while every building that could meet it is still locked for the town.

**Play-through (2026-12-06).** A scripted player that only uses the real interface (mouse clicks on the build menu, the map, the Upgrade tool, rooms and furniture, the Journey button; no state edits) played a new Campaign town from Level 1 to Level 10 in headless Chrome at 3× speed with no page errors. Game time at each claim: L1 6 s, L2 27 s, L3 1 min 54 s, L4 3 min 15 s, L5 3 min 24 s, L6 3 min 44 s, L7 7 min 53 s, L8 12 min 4 s, L9 12 min 17 s, L10 13 min 11 s (game day 4), ending with 36 residents, 67 buildings placed and 10 upgrades. This player never hesitates, so a person will take several times longer. What it changed:

- Level 5 was met the moment Level 4 was claimed. It now also asks for 600 coins in wages, which the same town reached about two and a half minutes of game time later.
- Level 7 asked for 12 furniture items, but walking into a home creates its starter furniture, so the objective completed itself. It now counts furniture the player places (`stats.furn`), 6 pieces.
- The gates that actually paced the run were wages (Levels 4, 5, 7, 9), happiness after fast growth (Level 8, where the script let happiness fall to 40 by overbuilding homes) and the cost of the Town Hall (Level 10). Development XP was always ahead of the level's XP requirement, so XP did not gate anything in Levels 1–10.
- Limits of this test: one run, one strategy, 3× speed, a script instead of a person. It shows the path is completable without errors and where the waits are. It does not show whether the pacing feels right to a person.

### Levels 11 to 50

- **11–20, status `defined`.** Every objective uses gameplay that exists (Job City, downtown, islands, PCSE, Bron Corp, Squealtopia, new towns, the vacation island). They are not balanced or switched on, so their objectives are stored as text and are never evaluated.
- **21–50, status `planned`.** Each names the system it waits for (`waits_for`): transit routes, taxes and budget, elections, utilities, harbor trade, festivals, university, high-rise housing, rail, regional trade and administration, manufacturing chains, listed companies, property market, freight, airport and tourism, museum, stadium, world events, premium and legendary buildings, multiple cities.

Inactive levels can be inspected on the pathway. They cannot be completed and earn nothing.

Content planned for levels 11 to 20 opens together with Level 10 until its own level is activated, so a Campaign town is never left unable to build something that exists in the game. To activate a level later: give it metric objectives, set its status to `active`, bump `VERSION`, and add a new migration (the generator prints the rows).

## Unlocks

`UNLOCKS` lists what each level opens: build-menu items, furniture (grouped in seven collections) and mechanics (building upgrades, neighborhood planning, banking, designed districts, Job City construction, islands and bridges, big projects, the theme park). Anything not listed is available from Level 1.

Locked items stay visible in the build menu and the furniture catalog with a padlock and the level. Clicking one opens the pathway at the milestone that unlocks it and highlights the item. A locked item cannot be selected, so it cannot be placed. The Upgrade tool and the big-project buttons are gated the same way.

## Towns and modes

| Mode | When | Locks |
| --- | --- | --- |
| `campaign` | A new town (first play, or "Start a new town" → Campaign). Any town can switch to it. | Yes, except content the town already has |
| `legacy` | Every town saved before this feature starts here | None. Everything that was available before stays available. The pathway still places the town, tracks objectives and pays rewards for levels earned from then on. |
| `sandbox` | "Start a new town" → Sandbox | None. The pathway still tracks the town. |

**Switching is reversible.** The Journey screen has one button that switches between Campaign and the town's free mode (Legacy for a town that predates the pathway, Sandbox for a new one) and back, as often as the player likes, after a confirmation that says what will change. Switching to Campaign first records everything the town currently has (`progression.owned`: building types, furniture, mechanics in use), so nothing already built or bought becomes locked; only content the town has never had waits for its level. Switching back removes the locks again. Level, XP, objectives, completed levels and claimed rewards are the same in every mode and are never reset by a switch. `progression.origin` (`existing` or `new`) never changes, and `progression.freeBuild` records that the town has played without locks.

### Existing towns

Nothing is reset. The first time an older save is opened:

1. Marks and XP are computed from the town as it is.
2. Levels are checked in order. The town is placed at the highest level whose XP and lasting objectives it meets. Objectives about a momentary condition (happiness, employment rate, coverage) and town requests (which did not exist) are not held against it.
3. Those levels are recorded as `assessed`. No coins are paid for them.
4. Everything the town already has is recorded in `progression.owned` (building types, furniture, and mechanics it has used). Owned content stays available whatever the level.
5. The town starts in **Legacy mode**: nothing is locked.
6. Before any of this, the device keeps a checkpoint of the town exactly as it was (`before-migration`, in the existing local checkpoint list).
7. No building, pig, furniture, coin or other field of the save is changed. The only additions are `progression` and, for brand-new Campaign towns, piglets switched on.

The Level 7 furniture objective is not held against an existing town either: older saves cannot tell hand-placed furniture from the starter set. This was found by running the server placement on the two real cloud towns in a transaction that was rolled back: the larger one (24 residents, Town Hall, 121 furniture items, 5,747 coins of wages) met every lasting objective of Levels 1–10 except that counter, which read 4. With the correction (`…033017`) it is placed at Level 10; the smaller one (8 residents) is placed at Level 3 and needs 10 residents for Level 4.

The next level is then earned normally, with its reward. "Start a new town" still keeps a checkpoint of the current town first, as before.

## Town requests (progression-aware quests)

Up to two requests are active. Each is generated from the town's real condition and completed by a real change:

more homes when beds are nearly full; a Hay Field or Water Tower when supply is short; a service building when a city need is unmet; lifting happiness when it is low; a new kind of business when grown-ups are idle; decorations; furniture; stocking hay; an upgrade; wages.

Rules: a request is only offered if the content it needs is unlocked for the town (an unmet need whose buildings are all locked is skipped), a finished template rests for two game days, at most four requests count per game day (extra ones wait, none are lost), and nothing expires. Each pays a small coin reward and counts toward `requests_done`, which is an XP source and an objective at levels 5, 7 and 9.

The older goal badges are unchanged. The Goals panel now skips badges that need content the town cannot build yet.

There are no daily login rewards, streaks or timers.

## Saved state

`town.progression`:

```
{ v, mode, level, marks: {source: n}, met: {requirementKey: gameDay}, done: {level: {day, src, claim?, coins?}},
  owned: ["building:bank", ...], pin, branches: {branch: tier}, requests: {active: [...], done, last, day, today}, assessed? }
```

No save schema bump: the field is additive, older versions of the game keep it untouched, and a save without it is treated as an existing town.

Gameplay events (through the existing `gameplay_events` log, synced when signed in): `city_progression_started`, `city_xp_awarded`, `city_objective_met`, `city_branch_tier_reached`, `city_level_completed` (with the claim id and coins issued), `city_request_completed`, `city_mode_changed`.

## Database

Definitions (readable by everyone, written only by migrations): `city_development_stages`, `city_development_branches`, `city_branch_tiers`, `city_level_definitions`, `city_level_prerequisites`, `city_level_requirements`, `city_milestone_rewards`, `city_unlockables`, `city_xp_sources`.

Per town (owner can read; nobody writes directly): `city_progression`, `city_level_completions`, `city_reward_claims`, `city_unlock_records`, `city_xp_events`, `city_branch_progress`. Views: `city_progression_overview`, `city_xp_by_source`.

`public.sync_city_progression(town_id, expected_version)` is called by the game after the cloud accepts a town save. It reads the accepted checkpoint (`towns.state`) and:

- recomputes every metric, mark, XP amount and branch tier itself;
- writes XP history rows for each mark that rose;
- records each level the save reports as complete as `server_verified` if the checkpoint supports it (XP and objectives, seen in this or an earlier checkpoint), otherwise as `client_reported`;
- records the reward claim with its claim id (one per town and level, and a claim id pays once anywhere);
- records unlocks, and the content the town owned before the pathway;
- refuses a town that is not the caller's, refuses anonymous callers, and returns `stale` if the town has been saved again since.

It is idempotent: the same town version can be synced any number of times.

**What this does and does not guarantee.** Pig City is local-first and playable without an account. The save on the device is the authority for gameplay, and coins are added on the device when a level is claimed. The server cannot prevent someone from editing their own save. What it does: it never copies a client-supplied XP or level number into the verified columns, it recomputes from the checkpoint, and it labels anything it could not verify. `development_xp` and `verified_level` are the server's own figures; `reported_xp` and `client_reported` rows are what the save claimed.

Rollback: `drop function public.sync_city_progression(uuid, integer); drop view public.city_progression_overview, public.city_xp_by_source;` then drop the fifteen `city_*` tables listed above (state tables first) and the five `pigcity_private.city_*` functions. Nothing else depends on them.

## Tests

Automated, all passing on 2026-12-06:

- `npm run test:progression`: definitions (50 levels, 10 stages, unique names, rising XP, every unlock exists in the game's catalogs), no objective needs locked content, a full Campaign 1→10, XP cannot be farmed, sticky objectives, placement of small and large existing towns in Legacy mode, switching modes both ways without losing content or progress, Sandbox, town requests, goal availability. With PGlite: every migration in the repository replays, definitions equal the game's, more than 150 metric comparisons between SQL and JS, XP scale parity, and `sync_city_progression` (verification, idempotency, stale version, duplicate claim ids, inflated XP, assessed levels, mode and origin, RLS for another account and anonymous, no direct writes, cascade on town delete).
- `npm run test:progression:chrome` (Playwright and Chrome): four cases at 1440 px and 390 px with no page errors: a new Campaign town (locks, link from a locked building to its milestone, all 50 nodes, a planned level, claim, celebration, persistence after reload, no double reward), an existing town (placed in Legacy with nothing locked, `before-migration` checkpoint kept, switch to Campaign and back with everything it owns still available), a Sandbox town, and "Start a new town" (confirmation, mode choice, checkpoint kept).
- `npm run test:progression:browser`: the same page scripts in Electron 44 (Linux build, under Xvfb). All four cases pass.
- `npm run test:progression:cloud` (Playwright, Chrome and PGlite): the real page and the real `assets/cloud.js`, signed in as a test player, with every database call executed as that player (role `authenticated`, RLS on) against a PostgreSQL built from all checked-in migrations. Only the network transport and the sign-in screen are replaced. It checks: an existing cloud town joins in Legacy mode; the next cloud save is version 2 and version 1 is still stored byte-for-byte; every building is still there; the server computes the same XP as the game; assessed levels are `server_verified` with no reward; owned content is recorded; a level earned afterwards is paid once (+100 coins), recorded with its claim id and verified; a reload neither pays nor records it again; restoring version 1 through the Cloud history screen calls `restore_town`, creates a new version with reason `restore`, keeps the version from before the restore, and reopens the town as it was; the cloud keeps the earlier completion and still has exactly one reward claim.

Against the hosted database (project `mrbmybiwxayhhneixdgc`), 2026-12-06:

- Backup first: schema `pigcity_backup_20261206` holds a copy of all 31 public tables (7,253 rows), plus function, policy, trigger, view and migration listings. Both towns and all 29 stored town versions were compared with their copies and are identical. No client role can read the backup schema.
- `validated_town_restore`: exercised on the real towns inside a transaction that was rolled back (restore to an older version, stale version refused, unknown version refused, undo, another player refused, anonymous refused), then applied; deployed function bodies equal the checked-in file.
- `city_needs`: applied; its eight definition rows equal `assets/js/city-needs.js`.
- Progression: no name collisions before applying. After applying, digests of every definition table, column list, constraint, policy, grant, function body and view definition equal a PostgreSQL built from the checked-in files (not-null catalog rows excluded: the local engine is PostgreSQL 19 and lists them, the hosted one is 17.11 and does not). Both town states had the same digests before and after.
- `sync_city_progression` on the two real towns, in a transaction that was rolled back: placement, idempotency (second call changes nothing), stale version, an earned level with a claim id (recorded once, 50 coins, `client_reported` because the checkpoint did not support it), the same claim id reused by the other town (refused), another signed-in player (`not_found`, sees no rows), a direct insert (permission denied), anonymous (permission denied).
- After the furniture correction, the public read API confirmed the corrected row. The placement run was **not** repeated on the hosted database after the correction: the database tool asked the owner to confirm the query and no answer came. The expected result (larger town Level 10, smaller town Level 3) follows from the earlier run plus the one changed flag, and the same logic passes in the local tests.

## Release status and what is left

- **Not merged into `main`.** The hosted database is ready; the published game still runs the previous code and does not touch the new tables. Publishing is held for two reasons: the final confirmation query on the hosted database got no answer (above), and a real signed-in session could not be tested before publishing (below).
- **Not tested: a real signed-in browser against the hosted project.** The build environment cannot reach the Supabase API or sign in as the owner. The cloud test above runs the same client code and the same SQL, but the transport is a bridge. The first real check will be the owner's own game after publishing: opening it signed in should add a `city_progression` row per town, in `legacy` mode, with no reward claims, and one more `town_versions` row per town with the earlier versions unchanged.
- **Not tested: Safari and the packaged Mac app.** WebKit could not be installed in the build environment, and the Mac app would have to be rebuilt on a Mac. Electron was tested as a Linux build.
- Not tested: touch devices, a second device.
- Levels 11–50 are not playable.
- The play-through was a script, once (see above). No person has played Levels 1–10 on this build.
- No personal player level (1–100), no business reputation system.
- Rewards are coins only. Guinea pig accessories are not part of any unlock.
- Branches affect objectives and XP only; no content is unlocked by a branch tier.
- The guided tour does not mention the City Journey.
- Merge note: the `pig-city-ai` branch (Hay Mill production, Pig Post mail; three unpublished commits by another session) touches `index.html` and the same documents. A trial merge conflicts only in `DATABASE_MIGRATION_HISTORY.md` and `DEVELOPMENT_LOG.md` (both add an entry at the same place). `main` has not moved since this branch was cut (`0ee45c9`).
- The backup schema `pigcity_backup_20261206` can be dropped once the release has settled.

### Next phase (not started)

Asked for after publishing; each needs its data model first, as in `AGENTS.md`:

1. **Personal player level (1–100)**, separate from city level: what earns it (the owner's own actions rather than the town's state), where it lives (per player, across towns), and how it syncs.
2. **Non-monetary rewards**: titles, map decorations, journey-card frames, guinea pig accessories, celebration styles; `city_milestone_rewards.reward_kind` currently allows only `coins`.
3. **Business reputation**: per business, from real service and staffing records.
4. **Specialised branches**: a choice at a milestone that opens branch-specific content and objectives, instead of branches only measuring XP.
