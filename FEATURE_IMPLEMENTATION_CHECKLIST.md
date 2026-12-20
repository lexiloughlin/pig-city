# Pig City feature implementation checklist

Work through these gates in order. Link evidence from the feature change, and record an explicit reason for any item that does not apply.

| Gate | Evidence to keep |
| --- | --- |
| A. Design | Gameplay behavior, persistent fields, entity dependencies, economy effects, meaningful events, future connections |
| B. Inspect | Current Supabase and repository objects, reuse decisions, source of truth, ownership and schema drift |
| C. Model | PKs, FKs, constraints, indexes, timestamps, owner/city scope and RLS design |
| D. Migrate | Versioned SQL, isolated migration and rollback tests, old-save backfill, duplicate/reconciliation checks, authorized target and actual deployment result |
| E. Backend | Validated transaction/RPC contract, authorization, retry and conflict semantics, dirty-write and offline boundaries |
| F. Frontend | Gameplay and UI integrated through that contract, rendering free of per-frame database queries |
| G. History | Meaningful state changes and balanced financial/resource movements, deduplicated and retained as documented |
| H. Verify | Existing and new saves, refresh, restart, sign-out/in, second device where available, failed/retried/concurrent writes, cross-owner isolation, unrelated regressions |
| I. Document | Coverage, schema and ERD, dictionary, migrations, dependencies, economy, supported queries and remaining gaps |

**Release gate.** A feature with missing required persistence, security, history, restore, or validation remains incomplete. State whether checks ran locally, in staging, or in production. Do not claim remote deployment or cross-device verification from a local test.

## Resident personal wallets (December 20)

| Gate | Evidence |
| --- | --- |
| A. Design | Pig Life balances become opening wallet balances. Wages and rewards create idempotent pig-ledger operations and update the resident balance. Store purchases subtract from the same wallet through the local checkpoint and store RPC. |
| B. Inspect | Reuses stable pig tracking UUIDs, `towns.state`, Pig Life profiles, `town_accounts`, `town_ledger_transactions` and existing owner RLS. |
| C. Model | `town_resident_wallets` stores opening/current coins. `town_resident_wallet_operations` stores stable wage/reward receipts. Ledger entries debit wage expense or issuance and credit the resident account. |
| D. Migrate | `20261220072200_resident_wallets.sql` is checked in and PGlite replay-tested. Production deployment is pending. |
| E. Backend | The grant RPC validates owner/version/pig/amount/kind and returns replay receipts. Legacy balances seed opening values and are not retroactive wage history. |
| F. Frontend | Pig Life wages/rewards update the local profile and wallet operation list. Signed-in cloud RPC grants will reconcile the same pig balance. |
| G. History | Operation IDs preserve wage/reward retries. Ledger entries use pig resident, town wallet or issuance accounts. |
| H. Verify | Unit wallet and PGlite wage/reward/replay/owner-RLS tests pass. Real sign-in and cross-device checks remain unavailable. |
| I. Document | Economy configuration and migration history record wallet opening balances, operations and remaining live checks. |

## Household assignments, chores and property tax (December 20)

| Gate | Evidence |
| --- | --- |
| A. Design | Every pig receives a stable property assignment when an available home exists. Each home tracks cleanliness, maintenance and accrued property tax. One daily chore is assigned to each occupant; completing it restores upkeep. Taxes are accrued by house level and can be paid from town coins. Players can move a pig into any Cozy Hutch or Clover beach home with a free bed, or return it to automatic placement; the choice is saved on the pig (`homeId`). |
| B. Inspect | Reuses stable pig and building tracking UUIDs, existing `towns.state` checkpoints, `town_citizens`, `town_buildings`, and gameplay event infrastructure. It does not infer missing identities or recreate historical tax charges. |
| C. Model | The migrations define pig/property assignment, upkeep, chore and assessment tables, operation replay, occupied-bed checks, composite owner scope, indexes and RLS. |
| D. Migrate | `20261220060000_town_households.sql` and `20261220061400_household_authority.sql` are deployed to production. PGlite RPC/replay tests pass locally. Live rollback-only checks on December 20 found the production ledger rejects every tax payment and the RPCs did not write into checkpoints saved before this release. `20261220070000_household_store_write_repairs.sql` fixes both; it is applied and verified on staging and production. |
| E. Backend | Assignment, chore completion and property-tax RPCs validate owners, versions, identities and capacity. Tax payment writes balanced town-wallet and tax-revenue entries. Direct table writes remain revoked. |
| F. Frontend | The pig profile shows assigned home, cleanliness, maintenance and tax owed. A Home selector beside Job moves a pig (full homes are disabled; Pig Mansion and Lexi's Cottage keep their own residents). Signed-in moves, chores and taxes use cloud RPCs; signed-out/offline play retains checkpoint fallback behavior. After a network failure each household RPC is resent with the same operation ID and expected version (two automatic retries; a pending tax payment or move is resent on the next click), so a committed request replays instead of applying twice. A server rejection is not retried. |
| G. History | Operation IDs replay assignments, chores and taxes. Stable assessments and ledger transaction IDs preserve tax history. |
| H. Verify | Runtime, PGlite projection/RLS, replay and Electron two-home tests pass. PGlite now uses the original auto-named ledger checks and a pre-household checkpoint, and fails without the repair. Rollback-only hosted checks: on production (main town, before the repair) assignment, move, replay, idempotency conflict, stale version, capacity, chores and ownership passed once a `households` object existed; tax payment failed on `town_ledger_transactions_check1`. On staging (after the repair, legacy-shaped town) every household, tax and store check passed with balanced postings and no rows left behind. Electron also covers the Home selector (full homes disabled, offline move, placement, save and reload) and, with a stubbed cloud client, same-request retries for moves and tax, no retry after a rejection, and a fresh operation ID afterwards. Not verified: signed-in browser clicks on the live site, sign-out/sign-in and second-device restore. |
| I. Document | Coverage, dictionary and migration history document the RPC authority boundary and remaining deed/transfer and repair writers. |

**Completion status.** The playable household loop is complete locally, and the database path is verified on staging and production (rollback-only, December 20). Live browser sign-in, sign-out/sign-in and cross-device restore remain unverified.

## Restored Hay Mill, Pig Post and City Journey (December 20)

| Gate | Evidence |
| --- | --- |
| A. Design | Mill production, supply/demand prices, postal gifts and routes, and City Journey's 11 active levels reuse saved buildings, residents, resources, furniture and progression. |
| B. Inspect | Production registry and catalog were inspected. Original progression schema remains intact, and duplicate furniture definitions were reconciled into a shared catalog. |
| C. Model | Versioned recipe, furniture, level, mail and history definitions with scoped stable identities, RLS, read grants, validated telemetry and invoker views. Current operations remain checkpoint-authoritative. |
| D. Migrate | Five verified migrations applied to staging and production under their registered versions. Restricted backups and matching saved-town and checkpoint fingerprints were verified before and after. [Migration history](DATABASE_MIGRATION_HISTORY.md#december-20-verified-staging-and-production-release). |
| E. Backend | Validated operations preserve balances, retry IDs, batch and mail identities and one-time rewards. The existing versioned save and ingestion contracts apply. Public-share lookup redacts private mail in the returned copy. |
| F. Frontend | Three-level staffed mills and offices, functional furniture/counter, mailbox, and Journey claims, unlocks and mode switches are restored in the app shell. |
| G. History | Mill and postal action observations and progression records use existing history and owner-scoped read paths. The shared ledger cutover remains future work. |
| H. Verify | PGlite, hosted rollback-only fixtures and isolated Electron Hay Mill, Pig Post, Journey and shell tests passed. All three production towns and 37 previous checkpoints remained identical. Live player sign-in and real cross-device gameplay were not exercised. |
| I. Document | Coverage, architecture, dictionary, ERD, dependency map, roadmap, economy configuration, queries and migration history reflect the checked-in and hosted contracts. |

## Resident lifetime activity

| Gate | Evidence |
| --- | --- |
| A. Design | The pig profile shows recorded police and fire responses, actual fires put out, and identifiable spending. Calls store service, scenario, outcome, map, affected building and reward. Personal purchases store source, amount and available item and merchant details. Vehicle routes and in-progress calls are runtime-only. The theft scenario identifies the responding pig. |
| B. Inspect | Reuses `gameplay_events`, the existing owner-scoped ingestion RPC, and saved tracking UUIDs. Cloud checkpoint IDs and game-local numeric IDs are separate. Legacy guest receipts and mixed expenses cannot establish personal purchases. |
| C. Model | [Typed invoker view and partial index](DATA_DICTIONARY.md#gameplay_pig_activity) follow the existing owner/town FK and event PK. Source events carry the actor, action ID, simulation day/time and wall time. RLS and explicit grants scope the read path. |
| D. Migrate | [Versioned additive SQL](supabase/migrations/20261208201135_gameplay_pig_activity.sql) preserves old saves and events. PGlite full-chain replay verifies reads of existing qualifying activity. The migration is deployed and verified in staging and production. [Deployment and rollback history](DATABASE_MIGRATION_HISTORY.md#resident-lifetime-activity). |
| E. Backend | The local journal commits to IndexedDB or SQLite. Resident activity schedules a debounced upload through `ingest_gameplay`. Sign-out waits for a pending sync. Cloud reads filter on the owner, tracking town and resident. Session changes discard in-flight remote results. Local and cloud duplicates merge by event ID. |
| F. Frontend | A resident's Lifetime Activity dialog shows service filters, recorded lifetime totals and latest activity on demand. The game loop has no activity-read queries. |
| G. History | Terminal responses, successful purchases and discretionary spending are append-only observations. Existing financial writers still settle the unchanged reward, wallet and inventory effects. View and local code exclude anonymous customer payments and count each identified bakery purchase once. |
| H. Verify | Recorder tests cover local and cloud merge, retries, account changes and failure fallback. SQLite tests cover persistence across reopen. [Electron regression](scripts/test-resident-gameplay-history-browser.cjs) covers named police, fire, gallery and bank activity, local reload, a fresh profile reopening a cloud checkpoint using a mock Supabase client, and clearing cloud rows on sign-out. Staging and production passed catalog, ingestion retry, reopened-checkpoint lookup and isolation checks with rollback-only fixtures. The December 19 restoration reran the tracking aggregate suite and the full Electron resident-history regression successfully. A read-only production inspection reconfirmed the registered migration and invoker view grants. No real player sign-in was used. |
| I. Document | [Coverage](DATABASE_COVERAGE_AUDIT.md), [architecture](MASTER_DATABASE_ARCHITECTURE.md), [ERD](MASTER_ERD.md), [dictionary](DATA_DICTIONARY.md#gameplay_pig_activity), [dependencies](FEATURE_DEPENDENCIES.md), [economy](ECONOMY_CONFIGURATION.md), [owner queries](DATABASE_QUERIES.sql) and [rollout](DATABASE_MIGRATION_HISTORY.md#resident-lifetime-activity). |

## Clover Coast evidence (checked-in feature)

| Gate | Evidence |
| --- | --- |
| A. Design | 12×12 coastal island with lighthouse, marina, seafood shop and beach home; bridge/ferry access; staffed visitor payments; stable location/building UUIDs; `location_built`, `tourism_visit`, `customer_payment` history. |
| B. Inspect | Reuses `G.islands`/`G.hoods`, building/job/visitor systems, `towns.state` and `gameplay_events`; no second save writer introduced. |
| C. Model | Migration defines versioned `location_definitions`, town/location composite identities, building projections, event projection, checks, indexes, RLS and owner grants. |
| D. Migrate | `20261208065000_clover_coast.sql`; complete migration chain, old checkpoints, RLS, idempotent event inserts and cross-owner isolation passed on PGlite PostgreSQL 19.0. Deployed to production and staging. Repairs `20261220080000` (UUID pattern), `20261220081000` (one town per location event) and `20261220081300` are applied; see the migration history. |
| E. Backend | Trigger projection runs in the accepted checkpoint transaction; gameplay event trigger derives history from the existing ingestion path; direct client table writes are revoked. |
| F. Frontend | `CloverCoast` blueprint, construction button, custom renderers, jobs, beach home, visitor revenue, island tab, backup and duplicate prevention. Save schema advanced to 8. |
| G. History | Stable action/event IDs preserve retries. Cumulative revenue remains checkpoint state; tourism history is an observed projection and not an independent ledger. |
| H. Verify | Full Node/PGlite suite, save schema tests, and Electron construction/render/revenue/reload test passed locally. Cloud deployment, sign-out/in, and another-device restore are unavailable and remain release gaps. |
| I. Document | Coverage audit, architecture, ERD, dictionary, dependency map, roadmap, economy, queries and migration history updated. |

**Completion status.** Deployed with its December 20 repairs; a rolled-back production `tourism_visit` was recorded against the owner's town. Cross-device restore in a signed-in browser remains unverified. Production note (December 20): the Clover Coast district and its 19 buildings were removed from the main town between saved versions 109 (December 8) and 207 (December 9); seven have individual `building_removed` events, the other twelve and the district have none. The island remains, so no coast `customer_payment` rows are projected. Version 109 still holds the original layout; nothing was restored.

## Daily Wheek (events log reuse)

| Step | Result |
|---|---|
| Inspect | Existing append-only log, idempotent ingestion and RLS found; extended, not duplicated |
| Design and migration | `event_types`, `v_daily_headlines`; rollback noted; hosted apply pending approval |
| Backend and frontend | `daily-wheek.js` writer, "📰 Wheek" panel with archive by day, classifieds, pig of the week |
| Tests | `test-daily-wheek.cjs`, `test-daily-wheek-db.cjs`, headless screenshot |
| Not done | Hosted migration, two-device cloud check, weather box, stored issues (derived instead) |

## Power grid

| Step | Result |
|---|---|
| Design and database | `energy_sources`, views, rollback noted; hosted apply pending approval |
| Logic | `power-grid.js`: supply, demand, priority shedding, battery, daily plant costs, billing with grace, late and owed amounts |
| Frontend | Power tab (5 plants), grid panel with 24-hour chart, enable and turn-off |
| Tests | `test-power-grid.cjs` (30-day conservation), `test-power-grid-db.cjs`, headless 30-day run and screenshots |
| Not done | Building power-status chip and map overlay, darkened windows, Mayor Energy card, hosted migration, two-device check |

## Pig hospital

| Step | Result |
|---|---|
| Design and database | `hospital_levels`, event types, two views, rollback noted; hosted apply pending approval |
| Logic | `pig-hospital.js`: dispatch (walk inside coverage, ambulance outside), nearest free bed, waiting line, sickest-first, patient records |
| Frontend | Hospital panel shows beds, coverage, town records and latest patients; popups for waiting, ambulance, check-in |
| Daily Wheek | "leaves the hospital healthy", "waits for a free hospital bed", "An ambulance fetches {pig}" |
| Tests | `test-pig-hospital.cjs`, `test-pig-hospital-db.cjs`, Daily Wheek tests, headless run with 5 sick pigs and 3 beds |
| Not done | Staff effect on healing, hospital fees, hosted migration, two-device check |

## Pig school

| Step | Result |
|---|---|
| Design and database | `school_levels`, event types, two views, rollback noted; hosted apply pending approval |
| Logic | `pig-school.js`: opening hours, teaching quality from teachers on duty, walk or school bus by coverage, seats and full-class counting, grades, one-time graduation |
| Frontend | School panel (seats, teachers, quality, records, top pupils); pig panel shows "In class", grade and Graduate; popups and a graduation toast |
| Daily Wheek | "{pig} graduates from school", "The schoolhouse is full today" |
| Tests | `test-pig-school.cjs`, `test-pig-school-db.cjs`, Daily Wheek tests, headless run with 6 jobless pigs, 4 seats |
| Not done | School bus drawn on the map, graduates earning more (kept out so wages stay unchanged), per-grade lessons, hosted migration, two-device check |

## Lexi playable founder (December 20)

| Gate | Evidence |
| --- | --- |
| A–C. Design, inspect and model | Versioned founder preset, account and tracked citizen identities, free wardrobe, exclusive cottage, same-town management, definitions and invoker history. Reused the existing character, town, building, furniture and journal contracts. |
| D. Migrate | Three isolated-replayed migrations with verified staging and production application and private backups. [Migration history](DATABASE_MIGRATION_HISTORY.md#lexi-founder-business-genius-and-cottage-december-20). |
| E–F. Backend and frontend | Explicit preset selection / adoption, saved profile, playable pig, nine connected rooms with interactive furniture, eligible business assignment/release and 1.1× progression. No frame-level persistence. |
| G. History | Account selection history, stable cottage grant, room activities, management assignment/release and observed work; normal checkpoint settlements unchanged. |
| H. Verify | Isolated DB, actual browser selection/adoption, management rate and reload, cottage navigation and reload, hosted rollback-only role and restore fixtures, full npm suite and fresh/legacy household compatibility checks. Real signed-in browser and second-device restore are still unverified. |
| I. Document | Dictionary, architecture, ERD, coverage, economy, migration history, queries, [Main Pig](docs/MAIN_PIG.md) and [Founder cottage](docs/FOUNDER_HOME.md). |

## Distinct island city layouts (December 20)

| Gate | Evidence |
| --- | --- |
| A. Design | Five author-designed full town plans with different routes, civic destinations, homes, businesses and green space, plus the original classic plan. [City designs](docs/CITY_LAYOUTS.md). |
| B–C. Inspect and model | Reused versioned checkpoint, tracked building projection, island/district relationships and telemetry; versioned catalog, owner invoker views and partial event index. Staging and production RLS verified. |
| D. Migrate | Isolated migration chain and legacy-save/restore/retry checks; staged and production rollback-only fixtures passed. Production town and version fingerprints preserved. [Migration history](DATABASE_MIGRATION_HISTORY.md#distinct-island-city-layouts-december-20). |
| E–F. Backend and frontend | Existing shore/bridge and price contract, backup, validation, saved version and stable UUID, accessible color-coded actual plan chooser and current island tabs. |
| G. History | One construction event keyed by island UUID, recording exact cost and placed geometry; shared checkpoint economy retained. |
| H. Verify | Five catalog designs in 20 total rotations, exact SQL parity, two different cities created and reopened in one real isolated browser, no-site and affordability, cancel, duplicate-site rejection, exact preserved original buildings and local construction events. Cloud sign-in and another-device play remain unverified. |
| I. Document | Catalog, coverage, architecture, ERD, dictionary, dependencies, economy, queries, migration history and design guide updated. |

## Workbook grocery commerce (December 20)

| Gate | Evidence |
| --- | --- |
| A. Design | 1,510 exact workbook items across 17 departments and 108 department/category pairs; game-only price, wholesale, stock and needs rules. Grocery catalog, stock manager, bag, purchase/use and restock. |
| B–C. Inspect and model | Private legacy product catalog, accepted checkpoint, owner inventory, existing ledger and wallet; public normalized definitions, durable consumption and restock receipts, stable UUIDs, RLS and exact constraints. |
| D. Migrate | Full-chain isolated tests and both hosted rollback fixtures verified; existing 3 towns / 37 versions identical. [Migration history](DATABASE_MIGRATION_HISTORY.md#grocery-product-catalog-and-commerce-december-20). |
| E–F. Backend and frontend | Authorized versioned operations, sparse defaults, absolute acknowledged receipts, pending request recovery, accessible search/category/paging, personal bag, builder stock and replenishment. |
| G. History | Balanced purchase and replenishment settlements, consumed unit and resulting needs, actual simulation and wall times, preserved prior operations. |
| H. Verify | Source regeneration, local purchase/use/restock and receipt idempotency, real game browser transactions and reopen, app shell and full npm suite, hosted owner and retry fixtures. Live account/browser second-device play unverified. |
| I. Document | [Grocery market](docs/GROCERY_MARKET.md), data dictionary, architecture, ERD, roadmap, feature dependencies, economy, queries, migration history and coverage. |

## Excel economy vertical slice (December 21)

| Gate | Evidence |
| --- | --- |
| A. Design | Strawberry cupcake economy slice maps S002 Mochi Bakery, P01511, R018, Honeycomb Mill, a food cart, ingredients, citizen purchase and transaction history. |
| B. Inspect | Four workbooks are copied and audited. Existing grocery SKUs, stable UUID citizens/buildings, town checkpoints, wallets and ledger remain reused; no save/citizen replacement occurs. |
| C. Model | Migration adds normalized workbook business/product/supplier/vehicle/route/recipe/ingredient definitions and town purchase replay history. Existing wallet, inventory and ledger contracts remain the transaction authority. |
| D. Migrate | Migration `20261221000000_excel_economy_vertical_slice.sql` is checked in and PGlite migration/replay/owner-isolation verification passes. It is not deployed to hosted Supabase. |
| E. Backend | The replay-safe cupcake purchase RPC is prepared behind normalized definitions. Full importer and all-business import remain incremental follow-up work. |
| F. Frontend | A feature-flagged local shipment, production, stock and citizen-bag module exists; existing UI wiring and visible mayor/dashboard integration remain incremental work. |
| G. History | Purchase replay, resident wallet debit, merchant credit and existing ledger shape provide the transaction contract. |
| H. Verify | Dry-run audit and local vertical-slice unit test are pending final rerun. Existing saves and citizens are not modified. |
| I. Document | [Excel mapping](data/import/PIG_CITY_EXCEL_MAPPING.md), [implementation tracking](EXCEL_ECONOMY_IMPLEMENTATION_TRACKING.md) and migration history are being synchronized. |

## Excel citizen population pool (December 21)

| Gate | Evidence |
| --- | --- |
| A. Design | The workbook population remains inactive. Housing and employment activation are separate from existing town citizen and household state. |
| B. Inspect | Existing stable pig/building UUID, town citizen projections and household assignments are reused; workbook IDs are external source identities only. |
| C. Model | Pool, household, relationship, job, favorite, match, town activation and town employment tables are normalized with checks and owner-RLS for town state. |
| D. Migrate | Schema and idempotent seed migrations are checked in and PGlite rerun-tested. No hosted migration is applied. |
| E. Backend | Town activation and employment rows validate owner scope by RLS; automatic spawn, employment assignment and save projection remain future work. |
| F. Frontend | No citizens are spawned or removed; existing gameplay remains unchanged behind the inactive pool. |
| G. History | Activation and employment records preserve town, external citizen and optional pig/building identities. |
| H. Verify | PGlite confirms 1,000 citizens, 400 households, 675 jobs, 2,996 relationships and 1,000 favorites, with duplicate rerun protection and cross-owner denial. |
| I. Document | Mapping, migration history and implementation tracking record counts and remaining activation work. |

## Excel citizen activation authority (December 21)

| Gate | Evidence |
| --- | --- |
| A. Design | Activation adds one workbook citizen to one town, requires an open tracked home, creates or reuses a stable pig UUID and creates a Pig Life profile. |
| B. Inspect | Reuses existing town checkpoints, stable pig UUIDs, household assignments and the existing save authority. |
| C. Model | Activation operation rows preserve town, operation, actor, external citizen, pig, property, expected/result version and replay receipt. |
| D. Migrate | `20261222002000` is checked in and PGlite replay-tested. It is not deployed. |
| E. Backend | The RPC rejects unauthenticated users, cross-owner towns, conflicts, full homes, duplicate pig identities and unverified special identities. |
| F. Frontend | No automatic activation or UI spawn is enabled; existing gameplay remains unchanged. |
| G. History | Activation and replay receipts preserve the stable IDs and town save version. |
| H. Verify | PGlite passes replay, checkpoint pig/profile, household assignment, cross-owner isolation and seed rerun coverage. |
| I. Document | Migration history, mapping and implementation tracking are updated. |

## Excel citizen employment authority (December 21)

| Gate | Evidence |
| --- | --- |
| A. Design | Activated citizens can receive one active workbook job, record worked/absent shifts and receive replay-safe weekly-prorated wages. |
| B. Inspect | Reuses resident activation, tracked buildings, resident wallets and the shared ledger; workbook jobs remain external source mappings. |
| C. Model | Employment operation and shift operation tables preserve town, actor, citizen, pig, job, building, day, status, wages and replay receipts. |
| D. Migrate | `20261222003000` is checked in and PGlite-tested. It is not deployed. |
| E. Backend | RPCs validate owner, activation, job ownership, workplace tracking, active-job uniqueness and replay conflicts. |
| F. Frontend | No automatic scheduling or visual employee assignment is enabled; existing gameplay remains unchanged. |
| G. History | Shift and wage operations retain attendance, simulation day, wall-clock time and replay identity. |
| H. Verify | PGlite verifies worked wages, absent wages, replay, duplicate active jobs and cross-owner activation boundaries. |
| I. Document | Migration history and implementation tracking are synchronized. |

## December 20 accuracy repairs

| Gate | Evidence |
| --- | --- |
| A–C | Existing tracked IDs, account definitions, ledger checks, wallet and household tables, projections, save-version contract and public-share read rules were reviewed. Repairs reuse existing keys and RLS. Shipment path validation uses saved routes and current roads. |
| D | Forward SQL `20261220081100_wallet_and_grocery_consistency.sql`, `20261220081200_household_assessment_consistency.sql` and `20261220081300_coast_projection_consistency.sql`. Full-schema and representative PGlite regression tests validate ledger/account setup, old checkpoints, retries, exact assessment settlement and public read redaction. |
| E–G | Validated resident wallet writes, exact chore and assessment receipts, durable serialized cloud commands, local fallback and recovery, stable house and shop identity, and inventory-preserving route cancellation. |
| H | Runtime, focused PostgreSQL, mock-cloud and isolated Electron grocery, household move/retry, linked payout, city-layout, app-shell and Pig Life tests exercise saving, reload and retries. The aggregate npm suite includes the focused household, store, wallet and spending regressions. Real account sign-in/second-device interactive checks remain unverified. |
| I | Coverage, architecture, ERD, dictionary, dependencies, economy, owner reports, roadmap and migration history describe the contracts and remaining gaps. |

All three forward migrations were applied to staging and production after isolated verification. Four hosted rollback-only fixture groups and full-row preservation checks passed on each. See [migration history](DATABASE_MIGRATION_HISTORY.md#december-20-accuracy-repairs).
