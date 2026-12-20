# Database Migration History

## Reconciliation status

The hosted Pig City Supabase production project `mrbmybiwxayhhneixdgc` runs PostgreSQL 17.11. Ten additional production versions missing from this workspace were recovered without modifying production history. The complete 23-migration chain passed disposable PostgreSQL replays. A restore-verified production backup was completed before rollout. The production preview contained exactly the four reviewed assistant migrations; those migrations are now registered and applied in production and staging. The `pig-city-assistant` Edge Function is deployed to both projects, and both curated 13-source documentation indexes were refreshed after this status update. A live anonymous production guide request generated an answer citing `docs/PLAYER_GUIDE.md`'s Controls section, without town context. Real signed-in staging checks passed; production signed-in ownership and SQL checks remain outstanding. Do not repair, remove or overwrite production registry history to bypass discrepancies. [Cloud client](assets/cloud.js).

The historical duplicate restore and city-needs migrations were reconciled by retaining the production-registered versions `20261207030158` and `20261207030222`. At the last hosted reconciliation, the local migration list and production registry matched for all 23 deployed versions. Production history was preserved; no registry rows were repaired or overwritten.

Since the last hosted reconciliation, three local-only migrations have been added. None has been applied to staging or production, so the checked-in migration list is now three versions ahead of the last verified hosted registry.

The first three SQL files established the original cloud-save, account, and pig-tracking schema through manual SQL execution before the hosted migration registry tracked later work. A disposable PostgreSQL 17.5 replay of the six pre-sharing files matched hosted definitions for 23 relations, 269 columns, 71 constraints, 58 indexes, 43 policies, nine functions, seven triggers including the Auth insert trigger, and four views. This comparison excluded sharing objects and supported the subsequent recording of the three baseline versions without rerunning their SQL.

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
| 20261202012227 | [Main pig characters](supabase/migrations/20261202012227_main_pig_characters.sql) | Character definitions, appearance, interests, items and memberships | SQL recovered from production registry; applied to staging. |
| 20261207030158 | [Validated town restore](supabase/migrations/20261207030158_validated_town_restore.sql) | Validated, version-checked checkpoint restore | SQL recovered from production registry; applied to staging. |
| 20261207030222 | [City needs](supabase/migrations/20261207030222_city_needs.sql) | Need definitions and history reporting | SQL recovered from production registry; applied to staging. |
| 20261207032148 | [Progression definitions](supabase/migrations/20261207032148_city_progression_definitions.sql) | Progression reference definitions | SQL recovered from production registry; applied to staging. |
| 20261207032236 | [Progression levels](supabase/migrations/20261207032236_city_progression_levels.sql) | Level reference data | SQL recovered from production registry; applied to staging. |
| 20261207032337 | [Progression objectives](supabase/migrations/20261207032337_city_progression_objectives.sql) | Objective reference data | SQL recovered from production registry; applied to staging. |
| 20261207032436 | [Progression unlocks and XP](supabase/migrations/20261207032436_city_progression_unlocks_and_xp.sql) | Unlock and XP reference data | SQL recovered from production registry; applied to staging. |
| 20261207032459 | [Progression state](supabase/migrations/20261207032459_city_progression_state.sql) | Town-scoped progression and history | SQL recovered from production registry; applied to staging. |
| 20261207032610 | [Progression functions](supabase/migrations/20261207032610_city_progression_functions.sql) | Checkpoint assessment, synchronization and reporting | SQL recovered from production registry; applied to staging. |
| 20261207033017 | [Furniture assessment](supabase/migrations/20261207033017_city_progression_furniture_assessment.sql) | Legacy furniture assessment adjustment | SQL recovered from production registry; applied to staging. |
| 20261208043100 | [RAG assistant](supabase/migrations/20261208043100_rag_assistant.sql) | Curated game/database documentation full-text index, owner-scoped read-only town context and internal expiring rate-limit buckets | Applied to staging and production. Production catalog, RLS, and function grants verified; both 13-source corpora are indexed. Anonymous production retrieval and real signed-in staging checks passed. |
| 20261208050000 | [SQL Chat reports](supabase/migrations/20261208050000_sql_chat_reports.sql) | Authenticated invoker RPC with fixed owner-scoped report branches and a 25-row maximum; no new persistent data | Applied to staging and production. Staging owner/cross-owner database calls passed with rolled-back fixtures; production function grants verified. |
| 20261208060000 | [Assistant search relevance](supabase/migrations/20261208060000_assistant_search_relevance.sql) | Rank full-text matches by the rarity of matched query terms | Applied to staging and production. Staging retrieval cited the player guide; anonymous production retrieval also generated a cited guide answer. |
| 20261208061000 | [Assistant town read grant](supabase/migrations/20261208061000_assistant_town_read_grant.sql) | Explicit authenticated `SELECT` on `towns`, subject to existing owner RLS | Applied to staging and production. Existing owner RLS remains enabled; production town-context and SQL report execution grants were verified. |
| 20261208062000 | [Tracked town building projection](supabase/migrations/20261208062000_town_buildings_projection.sql) | Owner-scoped current placement projection for buildings that already have a valid tracking UUID; checkpoint remains authoritative | Checked in and tested on disposable PGlite only. Not deployed. |
| 20261208063000 | [Market purchase ledger](supabase/migrations/20261208063000_market_purchase_ledger.sql) | Server-priced shop supply operation, balanced coin postings, resource movements, idempotency, and explicit restore adjustments | Checked in and tested on disposable PGlite only. Not deployed. No Market UI integration or offline intent queue; legacy client balance writers remain active. |
| 20261208064000 | [Town account registry](supabase/migrations/20261208064000_town_account_registry.sql) | Town-scoped account identities, owner-scoped reads, automatic account creation/backfill, and a ledger-posting foreign key | Checked in and tested on disposable PGlite only. Not deployed. It stores no balances and does not change economy write authority. |
| 20261208065000 | [Clover Coast](supabase/migrations/20261208065000_clover_coast.sql) | Versioned location definition, owner-scoped island/building projections and idempotent tourism history | Checked in. Full migration chain, RLS, projection and cross-owner isolation passed on disposable PGlite PostgreSQL 19.0. Not applied to staging or production. |

The original hosted registry contained `20261113014625`, `20261113015322`, `20261113015513`, and `20261115003103`. Recording the three verified legacy versions brought the registry to seven entries. The hosted dry run listed only `20261126020013` and `20261126022048`. Applying those versions brought the hosted registry to nine entries.

## Backup and verification

Before production rollout, a complete logical backup captured the schema and data, including Auth, Storage, gameplay, checkpoint history, sharing, and migration history. The export and checksum manifest are retained outside the repository in a private session folder. A fresh PostgreSQL 17.12 Supabase container with no network or published ports restored the backup. All 113 exported table row counts matched; fingerprints matched for 13 key tables and migration-history sets; and all foreign keys validated. The Auth and Storage migration histories omitted by the CLI dump were separately captured and fingerprint-matched. Production is PostgreSQL 17.11, so the restore used the next minor version. The manifest records nine intentionally excluded ephemeral Auth session/challenge tables and zero-row platform tables. The backup verifies database restoration, not Supabase service-runtime behavior.

The disposable PGlite harness replays the full local chain. It verifies the sharing permissions and link lookup, first save, existing-save backfill, malformed input, stale revision conflicts, unchanged saves, rollback, restore, cascading deletion, and owner versus anonymous access. The newest run used PostgreSQL 19.0 and additionally verified shop purchase success/retry, payload reuse rejection, insufficient funds, stale versions, safe-balance bounds, balanced entries, inventory movement, restore adjustments, account backfill/creation and posting references, rollback, and ownership boundaries. It ran the [reporting queries](DATABASE_QUERIES.sql) as the seeded owner. [The harness](scripts/test-cloud-town-projection.cjs) accepts an installed PGlite package through `PIGCITY_PGLITE`.

The expanded local chain, including building projection, market purchase, and Clover Coast migrations, also passed on disposable PGlite PostgreSQL 19.0. Earlier reconciliation checks passed both in timestamp order and with the ten recovered versions applied after assistant migrations. The malformed historical test checkpoint is rejected by the recovered restore validator but remains in history; a valid checkpoint restores as a new version. At the earlier staging verification, the index contained 162 passages and the project had no Auth users, towns, or town versions. The authorized staging grants now allow authenticated town writes and version inserts/deletes while retaining owner RLS; anonymous grants remain absent. A synthetic authenticated-role save/restore test passed inside a rolled-back transaction, including owner visibility and cross-owner denial. This is SQL role simulation, not a real Auth sign-in. Production catalog checks passed, and an anonymous guide request generated a cited response without town context; signed-in ownership, SQL Chat, and cross-device restore checks remain outstanding.

On a separate native PostgreSQL 17.11 rehearsal, the CLI repaired the three historical registry entries and applied the two reviewed migrations. Catalog and fixture checks verified keys, indexes, constraints, owner policies, the invoker view, projection triggers, the backfilled resident and exact coin balance, the original checkpoint, and the repaired profile timestamp.

Hosted inspection confirmed both new tables, their composite primary keys, foreign keys, indexes and check constraints, the invoker-security population view, the projection triggers, and the repaired profile column. A transaction using synthetic owners verified profile updates, first and repeated saves, stale revisions, restore, exact balances, owner-only reads, and the publication and revocation of public share links. The transaction rolled back its fixture rows. The pre-deployment and post-test fingerprints matched for all existing checkpoint, gameplay, profile, and Auth records sampled by the backup verification.

A disposable account signed in through hosted Auth and used the Data API to create, load, save, and restore a town. The API returned the expected checkpoint, citizen, exact balance, and version history. The anonymous request could not read the private town. The test removed the fixture account and its dependent data. Email delivery and login with existing accounts are outside this password sign-in test.

Six Node suites, 13 Electron browser scripts, three desktop Electron scripts, 258 render checks, and 29 sandbox checks passed. The desktop gameplay and simulation tests verify one snapshot per resident, stable event and resident identities after reload, the care event for Test Pig, and the persisted SQLite rows. [Gameplay desktop test](scripts/test-gameplay-desktop.cjs) and [simulation desktop test](scripts/test-simulation-desktop.cjs).

## Hosted rollout procedure

1. Use the authorized Pig City database connection. Create a restricted, recoverable logical backup of schema and data, including Auth-owned account data, cloud checkpoints and versions, published snapshots, telemetry, and migration history. Verify that backup restoration works on a disposable database before any hosted change.
2. Record pre-change hosted versions, object definitions, and counts or fingerprints for existing data. Preserve existing migration entries; do not repair production history as a shortcut.
3. Compare the local and hosted lists with `supabase migration list`. Run `supabase db push --skip-vault --dry-run` against that same hosted target. Replaying the full baseline against the hosted schema would attempt to recreate existing objects. For this rollout, the production preview contained only the four reviewed assistant migrations (`20261208043100`, `20261208050000`, `20261208060000`, and `20261208061000`).
4. The four reviewed migrations are applied to production and staging. Production registry entries, assistant tables, RLS, grants, and function privileges were verified; owner policies remain enabled. The 13-source production corpus is indexed, and an anonymous guide request generated a cited response without town context. Real signed-in staging checks passed for owner town context, cross-owner denial, SQL Chat, and invalid JWT rejection. Production signed-in owner and non-owner checks and SQL Chat remain release checks.
5. Verify the hosted save and restore path with synthetic fixtures and separate authorized identities. Check first-save projection, repeat-save deduplication, stale revisions, exact resource quantities, restore, owner and cross-owner visibility, and anonymous share lookups. Record which claims were verified through actual sign-in versus SQL role simulation.
6. Monitor projection performance. Accepted checkpoints remain the write source until verified transactional writers establish authority and restore behavior for each domain.

For the assistant specifically, also verify no direct table access, service-role-only indexing/quota execution, same-owner and cross-owner town-context calls, invalid JWT rejection, opt-in behavior, quota expiry, and that no prompt, answer, raw IP or town summary is written to the database. The production function and corpus are deployed and anonymous guide retrieval has passed. Staging signed-in owner/cross-owner, SQL Chat, and invalid-JWT checks passed with disposable identities; cleanup verified zero test users, towns, and versions and removed the test-generated quota counters. Production signed-in ownership and SQL Chat checks remain outstanding.

## Profile timestamp repair

The legacy `update_players_updated_at` trigger expected an `updated_at` field missing from `players`. The hosted profile migration added that nullable timestamp. An owner update sets the field through the existing trigger, and the existing owner policies still govern access.

The stored town format version and the optimistic save revision are distinct. Migration timestamps track SQL history. See the [data dictionary](DATA_DICTIONARY.md) and [coverage audit](DATABASE_COVERAGE_AUDIT.md) for persistence and ownership details.

## Main Pig characters (deployed 2026-12-01)

`20261202012227_main_pig_characters.sql` adds the account-level character tables, catalogs, town membership table and the `save_main_pig` and `link_main_pig_to_town` functions described in [docs/MAIN_PIG.md](docs/MAIN_PIG.md). The file name carries the version the hosted registry assigned, which now lists ten versions.

- Before applying: hosted tables and functions were inspected for name clashes (none). The registry matched the nine checked-in versions.
- Local test: `scripts/test-main-pig-migration.sh` on PostgreSQL 16.
- Hosted verification: nine new tables with Row Level Security on; 10 breeds, 15 interests and 17 wardrobe items; MD5 of both deployed function bodies equals the checked-in SQL. A transaction acting as an existing signed-in player saved a character twice (one row, same id, 17 starter items, appearance version 2), was refused a direct table update, and a different identity saw zero rows. The transaction was rolled back; `player_characters` holds zero rows afterwards. `players` (2) and `towns` (0) counts were unchanged.
- Not verified: a real browser sign-in saving through the public API.

## Versioned save recovery

`20261207030158_validated_town_restore.sql` reuses `towns` and `town_versions`. Restore validates the selected checkpoint and creates a new version in the existing save transaction. The game supplies its expected cloud revision. A concurrent save causes a conflict. Existing cloud history retention applies.

**Back up town** and **Save history** expose recovery on the current device. The browser and Mac app keep up to four automatic checkpoints. Manual and pre-change checkpoints are kept separately. Existing backup slots are readable, and the Mac app stores new copies in `Saves/History`. A local import or restore detaches the cloud link before the old linked town can receive autosaves.

The migration was verified against a disposable PostgreSQL database. Hosted rollout and cross-device live recovery are pending.

## City needs

`20261207030222_city_needs.sql` adds `city_need_definitions` (versioned reference data, readable by everyone, no client writes) and two owner-scoped views, `gameplay_city_need_history` and `gameplay_city_need_status`, over the existing `gameplay_events` log. It does not alter existing tables, functions or policies. Changes are written through the existing `ingest_gameplay` RPC with kind `city_need_changed`, so no new write path exists.

- Local test: `scripts/test-city-needs.cjs` applies every migration to a disposable PGlite database, checks that the definitions match `assets/js/city-needs.js`, ingests two changes twice (idempotent), and checks that a second account sees no history.
- Rollback: `drop view public.gameplay_city_need_status, public.gameplay_city_need_history; drop table public.city_need_definitions;` (no other object depends on them; recorded events stay in `gameplay_events`).
- Hosted status: the production migration version is registered; the recovered SQL was replayed on staging. Live event sync remains a separate verification.

### 20261208080000: event types and the Daily Wheek

`20261208080000_event_types_daily_wheek.sql` adds `event_types` (reference data: headline template and importance per event kind, readable by signed-in players, no client writes) and the view `v_daily_headlines`, which ranks headline candidates per town and game day over the existing append-only `gameplay_events` log. It reuses the log; no second event table exists. Newspaper issues are derived on demand and are not stored, so nothing is duplicated.

- Local test: `scripts/test-daily-wheek-db.cjs` (PGlite, idempotent re-run, ranking, per-account isolation, read-only event types, signed-out denied) and `scripts/test-daily-wheek.cjs` (writer module and seed-versus-template match).
- Rollback: `drop view public.v_daily_headlines; drop table public.event_types;`.
- Hosted status: NOT applied to the hosted project. Apply only after approval and a backup.

### 20261208090000: power grid and utility bills

`20261208090000_power_grid.sql` adds `energy_sources` (plant configuration, read-only to players, seed equals `CONFIG` in `assets/js/power-grid.js`), four `event_types` rows, and three security-invoker views over the existing `gameplay_events` log: `v_grid_daily`, `v_utility_bills`, `v_grid_summary`. History is written through the existing ingestion path (event kinds `grid_day`, `utility_bill`, `power_outage`, `power_restored`), so there is no new write path.

- Local test: `scripts/test-power-grid-db.cjs` (PGlite) and `scripts/test-power-grid.cjs` (engine).
- Rollback: `drop view public.v_grid_summary, public.v_utility_bills, public.v_grid_daily; drop table public.energy_sources; delete from public.event_types where code in ('grid_day','utility_bill','power_outage','power_restored');`
- Hosted status: NOT applied. Apply only after approval and a backup. Depends on the Daily Wheek migration (`event_types`).

### 20261208100000: pig hospital

`20261208100000_pig_hospital.sql` adds `hospital_levels` (beds, coverage radius, healing multiplier; read-only to players, seed equals `CONFIG` in `assets/js/pig-hospital.js`), four `event_types` rows, and two security-invoker views over `gameplay_events`: `v_hospital_visits`, `v_hospital_summary`.

- Local test: `scripts/test-pig-hospital-db.cjs` (PGlite) and `scripts/test-pig-hospital.cjs` (engine).
- Rollback: `drop view public.v_hospital_summary, public.v_hospital_visits; drop table public.hospital_levels; delete from public.event_types where code in ('hospital_admitted','hospital_discharged','hospital_waiting','hospital_ambulance');`
- Hosted status: NOT applied. Apply only after approval and a backup. Depends on the Daily Wheek migration (`event_types`).

### 20261208110000: pig school

`20261208110000_pig_school.sql` adds `school_levels` (seats, teacher slots, coverage radius, learning multiplier; read-only to players, seed equals `CONFIG` in `assets/js/pig-school.js`), three `event_types` rows, and two security-invoker views over `gameplay_events`: `v_school_days`, `v_school_summary`.

- Local test: `scripts/test-pig-school-db.cjs` (PGlite) and `scripts/test-pig-school.cjs` (engine).
- Rollback: `drop view public.v_school_summary, public.v_school_days; drop table public.school_levels; delete from public.event_types where code in ('school_day','school_graduated','school_full');`
- Hosted status: NOT applied. Apply only after approval and a backup. Depends on the Daily Wheek migration (`event_types`).
