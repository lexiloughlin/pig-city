# City Development Pathway

**Status (2026-12-06).** Levels 1 to 10 are implemented, playable and tested. Levels 11 to 50 are defined and visible on the pathway but cannot be completed yet. The database migration is checked in and tested on an isolated PostgreSQL 17 (PGlite). It is **not deployed to the hosted Supabase project**, and the feature is on the `city-development-pathway` branch, not on `main`.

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
| `supabase/migrations/20261207010000_city_development_pathway.sql` | Tables, policies, metric functions, `sync_city_progression`. |
| `scripts/build-city-progression-sql.cjs` | Generates the definition rows in the migration from the JS definitions. |
| `scripts/test-city-progression.cjs` | Engine tests and migration tests (PGlite). |
| `scripts/test-city-journey-browser.cjs`, `scripts/test-city-journey-chrome.cjs`, `scripts/city-journey-page-scripts.cjs` | Browser checks (Electron and headless Chrome share the page scripts). |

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
| 5 | Settlement Charter (major) | 670 | 12 residents; happiness 70; a Vet or Sitter; 8 badges; 3 town requests; tier 1 in any branch | 100 | **Neighborhood planning**; Toy Shop, Diner, Post Office, bus stop, parked car |
| 6 | Village Green | 920 | 14 residents; a Schoolhouse; a neighborhood; 3 kinds of business; 10 decorations; 50% employment | 70 | Library, Hospital, Fire Station, blossom tree, tunnel, statue; Village Parlour |
| 7 | Market Day | 1,120 | 16 residents; a Fire Station; 2,000 coins in wages; 12 road tiles; 12 furniture items; 6 town requests | 80 | **Banking & the stock exchange** (Masaki Capital); Hay Mill, furniture and clothing shops; Sweet Shop set |
| 8 | Savings & Loans | 1,340 | 18 residents; Masaki Capital; 4 upgrades; happiness 72; tier 2 in any branch | 90 | Police Station, Chapel, Emma's studio and gallery; Hobby Studio |
| 9 | Safe and Sound | 1,500 | 20 residents; a Police Station; 5 public services; 5,000 coins in wages; 10 town requests; tier 2 in two branches | 110 | **Designed districts**; Town Hall, Arcade, Roller Coaster; Grand Residence |
| 10 | Village Charter (major) | 1,720 | 24 residents; Town Hall; a bed for every pig; 60% employment; 15 badges; tier 3 in any branch | 250 | **Job City construction, islands & bridges, big projects, the theme park**, and for now everything planned for levels 11–20 |

Service buildings unlock before the population at which city needs start to ask for them (park 8 pigs, health 10, school 12, fire 15, police 20). In addition, `PigCityJourney.adjustNeeds` marks a need as "coming up" with no happiness penalty while every building that could meet it is still locked for the town.

A scripted player using the real game loop (headless Chrome, 1× speed, optimal play) reached Level 1 at 8 s, Level 2 at 23 s, Level 3 at about 1 minute and Level 4 at about 3 minutes of game time. Levels 5 to 10 have not been played end to end by a person or a script; their numbers come from measured income rates (roughly 5 to 9 coins of wages per second with a staffed town) and from the cap of 4 town requests per game day. Treat them as a first balance pass.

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
| `campaign` | A new town (first play, or "Start a new town" → Campaign) | Yes |
| `sandbox` | "Start a new town" → Sandbox, or a Campaign/established town switched from the Journey screen | None. The pathway still tracks the town. One way: a Sandbox never becomes a Campaign. |
| `established` | Any town saved before this feature | Only content the town did not already own |

### Existing towns

Nothing is reset. The first time an older save is opened:

1. Marks and XP are computed from the town as it is.
2. Levels are checked in order. The town is placed at the highest level whose XP and lasting objectives it meets. Objectives about a momentary condition (happiness, employment rate, coverage) and town requests (which did not exist) are not held against it.
3. Those levels are recorded as `assessed`. No coins are paid for them.
4. Everything the town already has is recorded in `progression.owned` (building types, furniture, and mechanics it has used). Owned content stays available whatever the level.
5. No building, pig, furniture, coin or other field of the save is changed. The only additions are `progression` and, for brand-new Campaign towns, piglets switched on.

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

- `npm run test:progression`: definitions (50 levels, 10 stages, unique names, rising XP, every unlock exists in the game's catalogs), no objective needs locked content, a full Campaign 1→10, XP cannot be farmed, sticky objectives, placement of small and large existing towns, Sandbox, town requests, goal availability. With PGlite: definitions equal the game's, more than 150 metric comparisons between SQL and JS, XP scale parity, and `sync_city_progression` (verification, idempotency, stale version, duplicate claim ids, inflated XP, assessed levels, one-way Sandbox, RLS for another account and anonymous, no direct writes, cascade on town delete).
- `npm run test:progression:chrome` (needs Playwright and Chrome): four cases at 1440 px and 390 px with no page errors: a new Campaign town (locks, link from a locked building to its milestone, all 50 nodes, a planned level, claim, celebration, persistence after reload, no double reward), an existing town (placed, preserved, owned content available), a Sandbox town, and "Start a new town" (confirmation, Campaign/Sandbox choice, checkpoint kept).
- `npm run test:progression:browser` runs the same page scripts in Electron.

## Not done

- Not deployed to the hosted database; not on `main`.
- Levels 11–50 are not playable.
- Levels 5–10 have not been played end to end.
- No personal player level (1–100), no business reputation system.
- Rewards are coins only. Guinea pig accessories are not part of any unlock.
- Branches affect objectives and XP only; no content is unlocked by a branch tier.
- The guided tour does not mention the City Journey.
- Not tested: the Mac app, Safari, touch devices, a signed-in browser syncing to the real cloud, a second device.
- The Electron browser test was written but not run (Electron was not installed in the build environment); its page scripts pass in headless Chrome.
