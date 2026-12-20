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

Production registry inspection confirmed that the Hay Mill and Pig Post migrations (`20261204030000`, `20261204040000`) and shared interior catalog (`20261202030606`) are still unregistered. The two later migrations overlapped the checked-in shared catalog. They now extend its furniture definitions with nullable `building_type` and add their own stable definition and versioned artwork rows. Existing catalog rows and keys remain intact. The full chain and owner-scoped save/report tests passed on a disposable PGlite PostgreSQL database. The Hay Mill module and isolated SQL checks passed. Main is missing the Hay Mill and Pig Post gameplay hooks from the older feature branches; their modules and catalog data remain in the repository. The Pig Post integration test reaches the shared catalog but cannot find the `post-service-counter` runtime definition. The City Progression optional test also finds a pre-existing mismatch between the Level 11 objective and the three newer Clover Coast jobs.

## Hay Mill production

`20261204030000_hay_mill_production.sql` adds reference and configuration tables (`commodity_products`, `production_recipes`, `building_level_configs`, `furniture_interactions`; readable by everyone, no client writes), adds optional `building_type` to the existing `furniture_definitions` and seeds 12 stable mill furniture and artwork rows and three owner-scoped history views over `gameplay_events`: `gameplay_mill_batches`, `gameplay_mill_transactions` and `gameplay_commodity_price_history`. Current mill state and the hay price stay in the saved town checkpoint, written by the existing `save_town`/`restore_town` RPCs; history goes through `ingest_gameplay`. The existing shared furniture catalog is extended without changing its existing rows.

- Local test: `scripts/test-hay-mill.cjs` applies every migration to PGlite, checks the level configs, recipe, functional furniture and asset paths against `assets/js/hay-mill.js` and the sprite files, ingests a purchase, batch, sale and price record, and checks a second account sees none of it.
- Rollback: after rolling back Pig Post, drop the three views, then `furniture_interactions`. Delete only the mill artwork and definition rows, remove `building_type`, then drop `building_level_configs`, `production_recipes` and `commodity_products`. Existing shared catalog rows and recorded events stay intact.
- Not yet: server-side atomic RPCs for production and purchases (the client applies each operation all-or-nothing inside the checkpoint), and the normalized `pigcity_economy` staging schema is still not deployed.
- Hosted rollout: not applied.

## Pig Post mail

`20261204040000_pig_post_mail.sql` adds `mail_kinds`, `mail_statuses` and `mail_status_transitions` (readable by everyone, no client writes); two nullable columns on `building_level_configs` (`sort_per_minute`, `carry_capacity`) and the three `post` level rows; twelve `post-*` rows each in `furniture_definitions` and `furniture_artwork`, and six in `furniture_interactions`; and three owner-scoped (`security_invoker`) views over `gameplay_events`: `gameplay_mail_events`, `gameplay_mail_items` (latest status per item with its sender, recipient and gift) and `gameplay_postal_transactions`. Current mail and post office accounts stay in the checkpoint; history goes through `ingest_gameplay`. Existing Hay Mill rows are unchanged.

- Local test: `scripts/test-pig-post.cjs` applies every migration to PGlite, checks kinds, fees, statuses, transitions, level configs, functional furniture, asset paths and catalog names/prices against the game, ingests a full gift delivery and a postage collection, and checks a second account and anonymous users see none of it.
- Rollback: drop the three views, delete the `post-*` rows from `furniture_interactions`, `furniture_artwork` and `furniture_definitions` and the `post` rows from `building_level_configs`, drop the two added columns, then drop `mail_status_transitions`, `mail_statuses`, `mail_kinds`. Recorded events stay in `gameplay_events`.
- Not yet: a server-side atomic RPC for posting and delivering mail.
- Hosted rollout: not applied.
