# Database Migration History

## Reconciliation status

The hosted Pig City Supabase project `mrbmybiwxayhhneixdgc` runs PostgreSQL 17.11. On November 25, 2026, Supabase CLI 3.4.0 used the authenticated Session pooler to reconcile the history and apply the two reviewed migrations. The repository and the hosted registry now match across all nine versions. A follow-up hosted dry run returned an empty plan. [Cloud client](assets/cloud.js).

The first three SQL files established the original cloud-save, account, and pig-tracking schema through manual SQL execution before the hosted migration registry tracked later work. Their objects are present, and their versions are absent from the registry. A disposable PostgreSQL 17.5 replay of the six pre-sharing files matched hosted definitions for 23 relations, 269 columns, 71 constraints, 58 indexes, 43 policies, nine functions, seven triggers including the Auth insert trigger, and four views. This comparison excludes sharing objects and verifies that the three baseline versions can be recorded without running their SQL again.

Supabase recorded city sharing as `20261115003103 shared_city_snapshots`. Git commit `90e1b83` on `origin/feature/share-city-and-audio-controls` contains equivalent SQL with small comment and whitespace differences, under the provisional filename `20261114000000_shared_city_snapshots.sql`. The repository now contains the exact SQL recovered from the hosted migration registry under its registered version. The recovered file has MD5 `c4daeb10ff38ee11716ca63574aeac20`.

## Versions

| Version | Migration | Scope | Hosted state |
| --- | --- | --- | --- |
| 20261103000000 | [Cloud saves](supabase/migrations/20261103000000_cloud_saves.sql) | `players`, `towns`, `town_versions`, ownership, versioned save and restore, checkpoint retention | Existing schema verified. History entry recorded. |
| 20261105000000 | [Legacy account system](supabase/migrations/20261105000000_account_system.sql) | Legacy saves, counters, devices, sharing and sync logs | Existing schema verified. History entry recorded. Profile DDL was conditional and left the existing `players` columns in place. |
| 20261110000000 | [Legacy pig tracking](supabase/migrations/20261110000000_pig_tracking.sql) | Pig details, logs, and legacy `pig_summary` | Existing schema verified. History entry recorded. Current game history uses the telemetry path. |
| 20261113014625 | [Local-first gameplay events](supabase/migrations/20261113014625_gameplay_events_local_first.sql) | Account-scoped tracking towns, events, batch ingestion, and reporting views | Registry and catalog confirmed. |
| 20261113015322 | [Bind gameplay sync to expected account](supabase/migrations/20261113015322_bind_gameplay_sync_to_expected_account.sql) | Checks expected account against active session and revokes the previous ingestion signature | Registry and catalog confirmed. |
| 20261113015513 | [Latest pig observations](supabase/migrations/20261113015513_gameplay_current_pig_state.sql) | Includes reload observations and departures in current telemetry reporting | Registry and catalog confirmed. |
| 20261115003103 | [Shared city snapshots](supabase/migrations/20261115003103_shared_city_snapshots.sql) | Owner-scoped snapshot table and public-link read RPC | Registry and catalog confirmed. Exact hosted SQL restored locally. |
| 20261126020013 | [Normalize town citizens and resource balances](supabase/migrations/20261126020013_normalize_town_citizens_and_resources.sql) | Owner-scoped relational rows from accepted town checkpoints, with backfill and ongoing projection, plus a caller-scoped population view | Applied to hosted Supabase. |
| 20261126022048 | [Repair player profile timestamps](supabase/migrations/20261126022048_add_player_profile_update_timestamp.sql) | Adds the nullable `players.updated_at` field the existing trigger expects | Applied to hosted Supabase. |
| 20261208201135 | [Resident lifetime activity](supabase/migrations/20261208201135_gameplay_pig_activity.sql) | Typed owner-scoped history of police and fire responses and personal purchases, with a partial index on the existing event stream | Deployed to production. Staging applied the same SQL under registry version `20261208200828`. |
| 20261220060000 | [Town households](supabase/migrations/20261220060000_town_households.sql) | Pig-to-property assignments, property upkeep, daily chores and property-tax projections with owner RLS | Applied production and PGlite verified. |
| 20261220061400 | [Household authority](supabase/migrations/20261220061400_household_authority.sql) | Atomic assignment, idempotent chore completion, occupied-bed validation and property-tax ledger postings | Applied production and PGlite RPC replay-tested. Two live defects found December 20 and repaired by `20261220070000`; see [Household and store write repairs](#household-and-store-write-repairs-december-20). |
| 20261220062000 | [Store inventory](supabase/migrations/20261220062000_store_inventory.sql) | Versioned product catalog, shop and resident inventory, replay-safe store purchase RPC and balanced resident/store postings | Applied production and PGlite migration-parse tested. Store purchases are rejected by the production ledger shape check until `20261220070000` is applied. |
| 20261220072200 | [Resident wallets](supabase/migrations/20261220072200_resident_wallets.sql) | Stable pig wallets, opening balances and replay-safe wage/reward RPCs with balanced resident postings | Checked in and PGlite unit/SQL replay-tested; production deployment pending. |
| 20261220070000 | [Household and store write repairs](supabase/migrations/20261220070000_household_store_write_repairs.sql) | Replaces the drifted ledger shape check by definition, restores the version-order check, adds `pigcity_private.jsonb_set_path`, and redefines the three household RPCs and the store RPC to write missing checkpoint parents | Applied and verified on staging (registry `20261220070753`) and production (registry `20261220070000`). Production rollback-only fixture passed December 20. PGlite replay with the original auto-named constraints passes. |
| 20261220073000 | [Resident spending](supabase/migrations/20261220073000_resident_spending.sql) | Replay-safe resident debit, registered merchant credit, balanced ledger entries and checkpoint wallet updates | Checked in and PGlite replay/owner-RLS-tested; production deployment pending. |

The original hosted registry contained `20261113014625`, `20261113015322`, `20261113015513`, and `20261115003103`. Recording the three verified legacy versions brought the registry to seven entries. The hosted dry run listed only `20261126020013` and `20261126022048`. Applying those versions brought the hosted registry to nine entries.

## Resident lifetime activity

Migration `20261208201135_gameplay_pig_activity.sql` adds the `security_invoker` view `public.gameplay_pig_activity` and partial source index `public.gameplay_events_pig_activity_idx`. It relies on the deployed `gameplay_events` schema, owner RLS and `ingest_gameplay` RPC. The migration issues no data writes or backfill. Qualifying past personal bakery events become visible through the view. Earlier unlogged calls and purchases remain unknown.

The [disposable PostgreSQL replay](scripts/test-cloud-town-projection.cjs) verified existing personal bakery data, every activity branch, invalid inputs, receipt deduplication, event-ID collision rejection, two owners with the same tracking IDs, and anonymous denial. Staging (PostgreSQL 17.12) and production (17.11) verified the view, index, grants and RLS. Rollback-only fixtures verified `ingest_gameplay` retries and lookup by the tracking IDs in an earlier checkpoint. The owner recovered a police theft response, a building fire and two purchases totaling 18.5 coins. A different authenticated owner could not read them. The fixture left no test rows in either environment. The production Data API also denied an anonymous request to the activity view. [Feature checklist](FEATURE_IMPLEMENTATION_CHECKLIST.md#resident-lifetime-activity).

A read-only production inspection on December 19, 2026 reconfirmed the registered migration `20261208201135`, the `security_invoker` view, denied anonymous SELECT and allowed authenticated SELECT. The rollback-only data fixtures above were run during the original deployment.

Rollback can remove the view and then the index without modifying saved towns, account ownership or the underlying activity. The source `gameplay_events` records remain available for a later redeployment. Any rollback would be a new authorized migration that preserves registry history.

## Backup and verification

Before repairing history, a restricted PostgreSQL archive captured the hosted database, including Auth, checkpoint history, sharing, and migration history. A role export and SHA-256 manifest accompany the archive. The archive and role definitions restored into a private socket-only PostgreSQL 17 instance. Record counts and fingerprints matched production across 20 existing public tables and `auth.users` and `auth.identities`. The source had two Auth accounts and no cloud towns, town versions, or share snapshots. The migration's populated backfill was rehearsed against a separately seeded checkpoint.

The disposable PGlite PostgreSQL 17.5 harness replayed the full local chain. It verified the sharing permissions and link lookup, first save, existing-save backfill, malformed input, stale revision conflicts, unchanged saves, rollback, restore, cascading deletion, and owner versus anonymous access. It ran the [reporting queries](DATABASE_QUERIES.sql) as the seeded owner. [The harness](scripts/test-cloud-town-projection.cjs) accepts an installed PGlite package through `PIGCITY_PGLITE`.

On a separate native PostgreSQL 17.11 rehearsal, the CLI repaired the three historical registry entries and applied the two reviewed migrations. Catalog and fixture checks verified keys, indexes, constraints, owner policies, the invoker view, projection triggers, the backfilled resident and exact coin balance, the original checkpoint, and the repaired profile timestamp.

Hosted inspection confirmed both new tables, their composite primary keys, foreign keys, indexes and check constraints, the invoker-security population view, the projection triggers, and the repaired profile column. A transaction using synthetic owners verified profile updates, first and repeated saves, stale revisions, restore, exact balances, owner-only reads, and the publication and revocation of public share links. The transaction rolled back its fixture rows. The pre-deployment and post-test fingerprints matched for all existing checkpoint, gameplay, profile, and Auth records sampled by the backup verification.

A disposable account signed in through hosted Auth and used the Data API to create, load, save, and restore a town. The API returned the expected checkpoint, citizen, exact balance, and version history. The anonymous request could not read the private town. The test removed the fixture account and its dependent data. Email delivery and login with existing accounts are outside this password sign-in test.

Six Node suites, 13 Electron browser scripts, three desktop Electron scripts, 258 render checks, and 29 sandbox checks passed. The desktop gameplay and simulation tests verify one snapshot per resident, stable event and resident identities after reload, the care event for Test Pig, and the persisted SQLite rows. [Gameplay desktop test](scripts/test-gameplay-desktop.cjs) and [simulation desktop test](scripts/test-simulation-desktop.cjs).

## Hosted rollout procedure

1. Use the authorized Pig City database connection. Create a restricted, recoverable logical backup of schema and data, including Auth-owned account data, cloud checkpoints and versions, published snapshots, telemetry, and migration history. Verify that backup restoration works on a disposable database before any hosted change.
2. Record pre-change hosted versions, object definitions, and counts or fingerprints for existing data. Recheck the legacy catalog match. Use the verified hosted connection with `supabase migration repair --status applied 20261103000000 20261105000000 20261110000000`. Preserve the existing sharing entry.
3. Compare the local and hosted lists with `supabase migration list`. Run `supabase db push --skip-vault --dry-run` against that same hosted target. Require exactly the reviewed normalization and profile timestamp migrations in the pending plan. Replaying the full baseline against the hosted schema would attempt to recreate existing objects.
4. Deploy the reviewed plan with `supabase db push --skip-vault` against the same target. Check both new registry entries, the normalized tables, the caller-scoped population view, constraints, indexes, triggers, grants, and RLS. Verify the profile timestamp field and unchanged owner policies. Compare citizen and resource rows with any source checkpoints and confirm pre-change data remains intact.
5. Verify the hosted save and restore path with synthetic fixtures and separate authorized identities. Check first-save projection, repeat-save deduplication, stale revisions, exact resource quantities, restore, owner and cross-owner visibility, and anonymous share lookups. Record which claims were verified through actual sign-in versus SQL role simulation.
6. Monitor projection performance. Accepted checkpoints remain the write source until verified transactional writers establish authority and restore behavior for each domain.

## Profile timestamp repair

The legacy `update_players_updated_at` trigger expected an `updated_at` field missing from `players`. The hosted profile migration added that nullable timestamp. An owner update sets the field through the existing trigger, and the existing owner policies still govern access.

The stored town format version and the optimistic save revision are distinct. Migration timestamps track SQL history. See the [data dictionary](DATA_DICTIONARY.md) and [coverage audit](DATABASE_COVERAGE_AUDIT.md) for persistence and ownership details.

## Main Pig characters (deployed 2026-12-01)

`20261202012227_main_pig_characters.sql` adds the account-level character tables, catalogs, town membership table and the `save_main_pig` and `link_main_pig_to_town` functions described in [docs/MAIN_PIG.md](docs/MAIN_PIG.md). The file name carries the version the hosted registry assigned, which now lists ten versions.

- Before applying: hosted tables and functions were inspected for name clashes (none). The registry matched the nine checked-in versions.
- Local test: `scripts/test-main-pig-migration.sh` on PostgreSQL 16.
- Hosted verification: nine new tables with Row Level Security on; 10 breeds, 15 interests and 17 wardrobe items; MD5 of both deployed function bodies equals the checked-in SQL. A transaction acting as an existing signed-in player saved a character twice (one row, same id, 17 starter items, appearance version 2), was refused a direct table update, and a different identity saw zero rows. The transaction was rolled back; `player_characters` holds zero rows afterwards. `players` (2) and `towns` (0) counts were unchanged.
- Not verified: a real browser sign-in saving through the public API.

## Lexi founder preset

`20261220055946_lexi_founder_preset.sql` adds a shared read-only versioned `character_presets` catalog, nullable account character preset reference, wardrobe definition mapping and owner-scoped append-only selection history. It grants four free wardrobe definitions only to characters using the preset. The existing `save_main_pig(jsonb)` function retains the character UUID and validates preset selection, including old payload omission. The membership RPC now validates the accepted owner checkpoint's citizen and matching `mainPig` UUID. No existing town checkpoint is modified.

Local verification on disposable PGlite PostgreSQL includes exact JS catalog/config parity, owner and anonymous privileges, stable account identity, invalid preset refusal, one-time wardrobe grants, history deduplication, old client outfit/preset preservation, valid checkpoint membership and retries, and cross-owner denial. Isolated Electron checks signed-out founder selection, the exact resident profile, local reopen, explicit account adoption retaining citizen/tracking IDs, refusal of another account's adoption or duplicate founder, and Pig Life. The migration is deployed and verified on staging and production. Keep original profile, wardrobe and selection history recoverable before any hosted rollout or forward repair.

## Versioned save recovery

`20261207030158_validated_town_restore.sql` reuses `towns` and `town_versions`. Restore validates the selected checkpoint and creates a new version in the existing save transaction. The game supplies its expected cloud revision. A concurrent save causes a conflict. Existing cloud history retention applies.

**Back up town** and **Save history** expose recovery on the current device. The browser and Mac app keep up to four automatic checkpoints. Manual and pre-change checkpoints are kept separately. Existing backup slots are readable, and the Mac app stores new copies in `Saves/History`. A local import or restore detaches the cloud link before the old linked town can receive autosaves.

The registered production migration was previously recovered from the registry and verified against a disposable PostgreSQL database. Cross-device live recovery remains unverified.

## City needs

`20261207030222_city_needs.sql` adds `city_need_definitions` (versioned reference data, readable by everyone, no client writes) and two owner-scoped views, `gameplay_city_need_history` and `gameplay_city_need_status`, over the existing `gameplay_events` log. It does not alter existing tables, functions or policies. Changes are written through the existing `ingest_gameplay` RPC with kind `city_need_changed`, so no new write path exists.

- Local test: `scripts/test-city-needs.cjs` applies every migration to a disposable PGlite database, checks that the definitions match `assets/js/city-needs.js`, ingests two changes twice (idempotent), and checks that a second account sees no history.
- Rollback: `drop view public.gameplay_city_need_status, public.gameplay_city_need_history; drop table public.city_need_definitions;` (no other object depends on them; recorded events stay in `gameplay_events`).
- Hosted status: production registry previously confirmed. Live event sync remains unverified.

## December 19 merge reconciliation

The previous branch merges restored seven provisional City Development Pathway files (`20261207010000`–`20261207010600`) alongside their registered production counterparts recovered in commit `3a1fb78`. The active migration chain now retains only `20261207032148`, `20261207032236`, `20261207032337`, `20261207032436`, `20261207032459`, `20261207032610` and `20261207033017`. Six pairs are byte-identical. The recovered objective seed retains the original Level 7 furniture assessment flag and the retained final migration clears it as intended. Provisional file history remains recoverable from Git. A read-only production registry inspection on December 19 confirmed the seven retained versions and none of the provisional copies. No hosted registry change was made.

The December 19 registry inspection found that the provisional Hay Mill, Pig Post and interior catalog migrations were unregistered. The two later migrations overlapped the checked-in shared catalog and were reconciled to extend its stable furniture keys and artwork. The merged main branch lacked the gameplay hooks and Pig Post furniture definitions, and Level 11 omitted the three newer Clover Coast jobs. The December 20 restoration below reinstates those gameplay paths.

## December 20 verified staging and production release

The five migrations were tested on a disposable PGlite database, including the actual production migration ordering, and applied to staging before production. The registered production timestamps are the canonical checked-in filenames. The earlier provisional filenames are recoverable through Git history and must not be replayed.

| Migration | Provisional version | Staging registry | Production registry |
| --- | --- | --- | --- |
| Shared interior furniture catalog | 20261202030606 | 20261220051839 | 20261220052338 |
| Hay Mill production | 20261204030000 | 20261220052000 | 20261220052346 |
| Pig Post mail | 20261204040000 | 20261220052009 | 20261220052356 |
| Commuter Town | 20261208010000 | 20261220052018 | 20261220052404 |
| Public city mail redaction | 20261220052130 | 20261220052444 | 20261220053818 |

Before deployment, `pigcity_backup_20261220_features` captured the towns, checkpoint versions, all 15 progression tables, progression function definitions, migration registry, shares and original share-lookup function. The backup is owner-only and both its schema and tables deny access to anon, authenticated and service roles. Row counts and fingerprints matched each live table at backup time. Production verification after the rollout confirmed all three saves, 37 historical versions, the existing progression record, five completions, two reward claims, 73 unlocks, 18 XP events and four branch rows remain byte-equivalent by JSON row digest. Only the intended three progression definition tables changed. No existing save or historical event was rewritten.

Both environments verified 249 furniture definitions, 241 artwork mappings, 175 interior templates, 12 mill and 12 post furniture definitions, six business level configurations, 10 mail kinds, six statuses, 11 transitions and 11 active city levels. New catalog tables enforce RLS and read-only client grants. The six mill/post history views use invoker security and deny anonymous reads. Rollback-only fixtures passed on both systems for malformed telemetry, retries, stable IDs, owner isolation, commuter eligibility, stale-version refusal, and public-share mail redaction. They left zero synthetic accounts, shares or telemetry events. Existing player sign-in and real cross-device play were not exercised during the rollout.

The private backup supports restoration of the original progression definitions and function body if needed. A rollback of the additive catalogs would remove feature views and their own reference tables in reverse dependency order without modifying stored towns or telemetry. A rollback of the public-share RPC would reintroduce the previously identified mail exposure, so any future change must preserve redaction. Do not delete the backup or alter the registered migration files as part of a routine release.

## City Development Pathway restoration (December 20)

The registered `20261220052404_commuter_town.sql` aligns the Level 11 hiring-site allowlist with the merged Clover Coast, Hay Mill and corporate tower catalog. It updates existing definition rows and the private checkpoint metric function. All ownership, primary keys, grants, invoker views, prior claims and saved checkpoints remain under their existing contracts.

Local PGlite replay compares the effective definitions and SQL metrics with the game, including the merged job catalog, and exercises idempotent level claims, assessed legacy towns, stale save versions and owner isolation. The Electron City Journey regressions also pass, including a real job assignment followed by the one-time 120-coin Level 11 claim and reopen. The version 2 definition and owner projection passed rollback-only hosted checks on staging and production.

## Hay Mill production

`20261220052346_hay_mill_production.sql` adds reference and configuration tables (`commodity_products`, `production_recipes`, `building_level_configs`, `furniture_interactions`; readable by everyone, no client writes), adds optional `building_type` to the existing `furniture_definitions` and seeds 12 stable mill furniture and artwork rows and three owner-scoped history views over `gameplay_events`: `gameplay_mill_batches`, `gameplay_mill_transactions` and `gameplay_commodity_price_history`. Current mill state and the hay price stay in the saved town checkpoint, written by the existing `save_town`/`restore_town` RPCs and the history goes through `ingest_gameplay`. The existing shared furniture catalog is extended without changing its existing rows.

- Local test: `scripts/test-hay-mill.cjs` applies every migration to PGlite, checks the level configs, recipe, functional furniture and asset paths against `assets/js/hay-mill.js` and the sprite files, ingests a purchase, batch, sale and price record, and checks a second account sees none of it. The hardened reporting views validate JSON numbers and bounds before casting, keep batch UUID and legacy mill-scoped identities, record closure cash/returned hay, and use a partial owner/town/event-kind index. The production-order isolated regression `scripts/test-mill-post-history-db.cjs` verifies the three catalog/mill/post migrations after the previously registered production chain, malformed telemetry, retries, legacy identities and repeated local numbers after restore. The raw history is preserved.
- Rollback: after rolling back Pig Post, drop the three views, then `furniture_interactions`. Delete only the mill artwork and definition rows, remove `building_type`, then drop `building_level_configs`, `production_recipes` and `commodity_products`. Existing shared catalog rows and recorded events stay intact.
- December 20 gameplay restoration: the saved Hay Mill integration is active in the split game. Module tests cover exact cents, conservation, stable UUIDs across completion and distinct replayed batches, and free-station selection. Isolated Electron verifies production, purchasing, furniture stations, all three layouts and reopen. The new and legacy capital openings are explicitly distinguished.
- Not yet: server-side atomic RPCs for production and purchases (the client applies each operation all-or-nothing inside the checkpoint), and the normalized `pigcity_economy` staging schema is still not deployed.
- Hosted rollout: staging and production applied and verified December 20 with `scripts/test-mill-post-history-live.sql`.

## Pig Post mail

`20261220052356_pig_post_mail.sql` adds `mail_kinds`, `mail_statuses` and `mail_status_transitions` (readable by everyone, no client writes), two nullable columns on `building_level_configs` (`sort_per_minute`, `carry_capacity`), the three `post` level rows, twelve `post-*` rows each in `furniture_definitions` and `furniture_artwork`, and six in `furniture_interactions`. Three owner-scoped (`security_invoker`) views over `gameplay_events` provide reporting: `gameplay_mail_events`, `gameplay_mail_items` (latest status per item with its sender, recipient and gift) and `gameplay_postal_transactions`. Current mail and post office accounts stay in the checkpoint and history goes through `ingest_gameplay`. Existing Hay Mill rows are unchanged.

- Local test: `scripts/test-pig-post.cjs` applies every migration to PGlite, checks kinds, fees, statuses, transitions, level configs, functional furniture, asset paths and catalog names/prices against the game, ingests a full gift delivery and a postage collection, and checks a second account and anonymous users see none of it. The hardened views validate known statuses/transitions and JSON payloads, preserve UUID and legacy numeric item identities, and use wall time with transition-index tie-breaking for latest observed status after restore. The production-order regression also checks anonymous denial, same-account separate towns and zero-fee reacceptance. Invalid facts remain in the append-only source log.
- Rollback: drop the three views, delete the `post-*` rows from `furniture_interactions`, `furniture_artwork` and `furniture_definitions` and the `post` rows from `building_level_configs`, drop the two added columns, then drop `mail_status_transitions`, `mail_statuses`, `mail_kinds`. Recorded events stay in `gameplay_events`.
- December 20 gameplay restoration: Pig Post is active in the split game. Module tests cover stable UUIDs, monotonic transition events, cent amounts, and one-time postage through closing/requeue. Isolated Electron verifies staff/route delivery, gifts, returns, mail orders, mailbox, three room layouts and reopen. The cloud-save regression verifies public snapshot payloads exclude private postal records while retaining the owner checkpoint.
- Not yet: a server-side atomic RPC for posting and delivering mail.
- Hosted rollout: staging and production applied and verified December 20 with `scripts/test-mill-post-history-live.sql`.

## Public city mail privacy

`20261220053818_redact_public_city_mail.sql` replaces only the existing `get_shared_city(uuid)` read RPC. The owner-stored snapshot and private `towns.state`/version history are untouched. Public responses omit `postV1`, `pigs[].mailRun`, `buildings[].post`, `city[].post` and `park.rides[].post`. The existing anonymous/authenticated execute grants and fixed empty search path remain, and direct share-table access is still owner-scoped. Malformed mail-bearing containers fail closed in the returned copy. The read-only production inventory check before release found zero stored public shares. The isolated cloud projection test confirms direct API calls from anonymous/other users return the redacted copy, malformed and empty collections are handled, and owner saves, versions and stored snapshots remain exact. `scripts/test-public-city-mail-live.sql` passed on staging and production, leaving zero synthetic shares and accounts.

## Lexi founder, Business Genius and cottage (December 20)

| Production registry / checked-in file | Staging registry | Verified schema |
|---|---|---|
| `20261220055946_lexi_founder_preset.sql` | 20261220055820 | Character preset, four wardrobe grants, history, validated account save and town membership |
| `20261220055954_founder_business_management.sql` | 20261220055829 | Eligible site catalog, validated checkpoint projection, scoped management history and partial index |
| `20261220060449_lexi_founder_home.sql` | 20261220060107 | Founder cottage definition, 13 furnishings, nine rooms and 43 slots, scoped current reservation and activity history |

All three applied on authorized staging and production after isolated migration replay. A pre-existing staging registry drift left the registered `town_buildings` projection missing; its original checked-in migration was repaired before these migrations, without changing the registry or regenerating towns. Private pre-release backups in `pigcity_backup_20261220_lexi` preserve existing checkpoints, versions, character data, catalogs and RPC bodies. The hosted rollback-only fixtures `scripts/test-lexi-founder-live.sql`, `scripts/test-founder-business-live.sql` and `scripts/test-founder-home-live.sql` passed in both environments, exercising ownership, authenticated and anonymous privileges, stable identities, restore, idempotence and history retention. No synthetic records remained. The final production comparison confirmed all three saved towns, 37 historical checkpoint versions, the existing Main Pig and related rows, 1,077 projected buildings, 311 citizens, and all original wardrobe/furniture/catalog rows match the private backup. The new catalogs contain one founder preset, four wardrobe grants, 72 eligible business types, nine rooms and 43 furniture slots. All five new tables have RLS enabled and all four projections use invoker security in both environments.

Revert gameplay through a compatible forward release. Retain all recorded user selections, item grants, checkpoint copies and gameplay events. Keep the new catalogs, foreign keys and owner history until a compatible replacement is verified. No retroactive reward or new authoritative ledger is created. Actual sign-in and another-device restore remain unverified.

## Distinct island city layouts (December 20)

Production registered `20261220061844_city_layout_catalog.sql` during the concurrent household release. Staging registered identical SQL content as `20261220062704_city_layout_catalog`. Both environments contain exactly five version-1 blueprint definitions matching the browser module, with RLS on the catalog and two authenticated-only invoker projections. The additive migration creates no new current-state writer and performs no save or history backfill.

The isolated replay and rollback-only hosted fixture `scripts/test-city-layouts-live.sql` passed for older checkpoints, owner scope, anonymous denial, malformed/duplicate records, history retries and restore. All synthetic accounts, towns and events were rolled back on both targets. Production's three existing towns, 37 historical checkpoints and 1,077 projected buildings remained intact; the town and version fingerprints match pre-deployment values. Hosted security checks reported no findings affecting the new layout objects.

A forward repair can preserve the original versioned catalog keys, island checkpoint fields and construction history. The disposable preview and selected option do not need migration. Real account and second-device restore remain unverified.

## Household and store write repairs (December 20)

A rollback-only verification on production, using the owner's main town (version 231), found two defects in the household release. All checks ran in transactions that were rolled back; production town, version, coins and household rows were confirmed unchanged afterward.

1. **Ledger shape check drift.** `20261208063000_market_purchase_ledger.sql` declared the version-order check and the kind/shape check without names. PostgreSQL named them `town_ledger_transactions_check` (two-column `result_version > expected_version`) and `town_ledger_transactions_check1` (shape). `20261220061400_household_authority.sql` dropped `town_ledger_transactions_check` to replace the shape check, which removed the version-order check instead and left `_check1` in force. Every `property_tax_payment` and `store_purchase` insert therefore fails on production. Production had no ledger rows, so no history was affected.
2. **Missing checkpoint parents.** `jsonb_set(..., true)` only creates the last key in a path. On a checkpoint saved before the household or store release (no `households` or `storeV1` object, or no per-shop/per-pig object), the RPCs wrote their tables and left `towns.state` unchanged. The next checkpoint projection then deleted the new assignment rows. The main production town had no `households` object.

`20261220070000_household_store_write_repairs.sql` finds shape checks by definition rather than name, adds `town_ledger_transactions_shape_check` (covering `market_purchase`, `checkpoint_restore_adjustment`, `property_tax_payment` and `store_purchase`) and restores `town_ledger_transactions_version_order_check`. It adds the immutable, strict helper `pigcity_private.jsonb_set_path(jsonb, text[], jsonb, boolean)`, executable only by the owner role, which creates missing intermediate objects, keeps existing objects and arrays and refuses a scalar in the path as `invalid_save`. The four RPC bodies are the checked-in bodies with only their `jsonb_set` calls switched to the helper (generated from the earlier migration files; production bodies matched the checked-in hashes before generation). Grants are unchanged. No rows are backfilled, rewritten or deleted.

**Verification.** `scripts/test-households-db.cjs` now builds the ledger with the original unnamed checks, asserts the drift reproduces after `20261220061400`, applies `20261220062000` and the repair, and covers a legacy checkpoint: assignment written into the checkpoint and kept after an ordinary resave, chore completion, store purchase writing shop stock, bag and resident coins, replay, balanced store postings, and rejection by the restored version-order and shape checks. It fails without the repair. `npm test` passes.

**Staging.** Staging had drifted: `20261208063000 market_purchase_ledger` was registered but none of its objects existed, and `town_account_registry`, `town_households`, `household_authority` and `store_inventory` were not applied. The checked-in ledger SQL was re-run without changing the registry, then the four migrations and the repair were applied (staging registry versions `20261220070327`, `20261220070411`, `20261220070526`, `20261220070609`, `20261220070753`). Function bodies matched the checked-in hashes before and after the repair. A rollback-only fixture with a temporary owner, a second account and a pre-household, pre-store town verified anonymous denial, cross-owner `not_found`, assignment and replay, idempotency conflict, stale version, move, mansion capacity, assignments kept after a client save, chore completion and replay, tax payment (100 → 88 coins, `town_wallet` −12 / `property_tax_revenue` +12), tax replay and conflict, store purchase (stock 5, bag 1, resident coins 10 → 6, balanced postings) and replay, and the version-order check. Staging was left with zero users, towns, ledger rows and operations.

**Production.** Applied as registry version `20261220070000`, before `20261220072200_resident_wallets` and `20261220072300_grocery_product_catalog`. The helper and the three household function bodies match the checked-in hashes; `purchase_town_store_product` was later replaced by the grocery migration, which also writes through `jsonb_set_path`, and the grocery migration's `town_ledger_transactions_shape_check` still allows `property_tax_payment`. A rollback-only fixture on the owner's main town (version 231, checkpoint with no `households` or `storeV1`) passed on December 20: anonymous calls denied, another account got `not_found` and saw no town rows; assignment wrote `households.assignments` into the checkpoint; same-operation replay returned `replayed: true` without a new version; reuse with a different home raised `idempotency_conflict`; stale version raised `conflict`; the move left one row and matched the checkpoint; the mansion rejected a fifth pig with `home_full`; five assignments survived an ordinary game save; chore completion raised cleanliness 50 → 68 and maintenance 50 → 54 and both replays changed nothing; tax payment moved town coins 596,752 → 596,740 with `town_wallet` −12 and `property_tax_revenue` +12, and replay and conflict behaved as designed; a café Hay Latte purchase set stock 7, bag 1 and resident coins 10 → 5 with balanced −5/+5 postings and replayed safely. Afterwards all three towns kept their versions and coins and no household, ledger, store, wallet or resident-account rows remained.

**Rollback.** Re-create the previous function bodies from `20261220061400` and `20261220062000`, drop `pigcity_private.jsonb_set_path`, and drop the two named ledger checks only if the previous (broken) constraints are wanted back. No data migration is involved.

## Grocery product catalog and commerce (December 20)

The checked-in production registry migration `20261220072300_grocery_product_catalog.sql` (SHA-256 `17ff944c71f6735ece2ccc12e6452a74ca4f1a56cd705609a472c582049def2c`) extends the existing store domain after the repair and resident-wallet prerequisites (production `20261220070000`, `20261220072200`). Production registered the same grocery file during the concurrent wallet work. On staging the preceding repair is `20261220070753`, wallets `20261220071511` and the grocery migration `20261220071548`.

Both hosted databases contain exactly 1,510 workbook definitions and matching private lookup rows, 17 departments, 108 department/category pairs, plus all five legacy store products. The complete source and game-configuration equality check succeeded. All three added tables enable RLS, public definition reads are scoped to the catalog, and anonymous users cannot read owner operation histories. The hosted security advisor reports the expected authenticated access to the three security-definer store commands; their fixed empty search paths, explicit `auth.uid()` ownership checks and anonymous/cross-owner rejection passed in both environments. The migration retains prior financial kinds and adds the balanced grocery replenishment kind. It redacts `storeV1` from the public-share response while preserving the privately stored snapshot.

Isolated PostgreSQL full-chain replay and `scripts/test-grocery-live.sql` passed on both hosted targets for exact stable metadata/identity, purchases in Home and Job City, use, wholesale replenishment, malformed data, retries, owner/anonymous security and private share response. All synthetic accounts, towns and ledger entries rolled back. Production's three towns and 37 historical versions have identical before/after fingerprints. Existing transaction history and all legacy SKUs remain recoverable. A compatible forward repair must retain stable SKU/operation identities and recorded history; no historical stock or financial activity is inferred.

Real signed-in browser interaction and another-device restore remain unverified; local browser construction, grocery purchases, consumption, replenishment and reopen passed.

## Staging catch-up (December 20)

Staging (`ygpcjnqavlflaeewlaaz`) was missing nine December 8 migrations that production has. None of their objects existed on staging, and no later migration touches the objects they create or alter (`location_definitions`, `town_locations`, `corporate_tower_definitions`, `event_types`, `energy_sources`, `hospital_levels`, `school_levels`, `economic_tier_definitions`, `city_need_definitions`, `town_mayor_status`), so applying them after the December 20 migrations gives the same result as applying them in order. The checked-in SQL was applied unchanged:

| Checked-in migration | Staging registry |
| --- | --- |
| `20261208065000_clover_coast` | applied |
| `20261208070000_corporate_towers` | applied |
| `20261208080000_event_types_daily_wheek` | applied |
| `20261208090000_power_grid` | applied |
| `20261208100000_pig_hospital` | applied |
| `20261208110000_pig_school` | **not applied** (declined at the approval prompt) |
| `20261208140000_economic_tier_definitions` | applied |
| `20261208140100_economic_city_needs` | applied |
| `20261208173948_mayor_decisions` | applied |

Verification against production: the three Clover Coast function bodies, all ten created views (`pg_get_viewdef`) and the three location/tourism triggers have identical hashes; catalog row counts match (1 location definition, 30 corporate towers, 5 energy sources, 3 hospital levels, 5 economic tiers, 10 city needs); `event_types` has 20 rows against production's 23, the difference being the three `pig_school` event types. RLS is enabled on every public table in both environments. `20261208201135_gameplay_pig_activity` was already present on staging under registry version `20261208200828` (see above) and was not reapplied.

Known issue carried unchanged from production: `pigcity_private.project_coast_tourism_event` matches `location_id` against `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{4}-[0-9a-f]{12}$`, which has one group too many and never matches a UUID, so `location_built` and `tourism_visit` events are not projected into `town_location_tourism_events` (customer payments are). Fixing it needs a forward migration.
