# Database Migration History

## Reconciliation status

The hosted Pig City Supabase production project `mrbmybiwxayhhneixdgc` runs PostgreSQL 17.11. A read-only inspection found ten additional production versions missing from this workspace; their recorded SQL has now been recovered without modifying production history. The `20261202012227` statement also matches its historical Git source apart from trailing newlines. The complete chain passed a disposable PostgreSQL 19.0 replay; production's dry run now lists only the four assistant migrations. The recovered versions were applied to the separate staging project `ygpcjnqavlflaeewlaaz` after the assistant migrations, following an isolated out-of-order replay; staging's dry run is now clear. This does not substitute for a current recoverable production backup or the remaining release checks. Do not repair, remove or overwrite production registry history to bypass discrepancies. [Cloud client](assets/cloud.js).

The current upstream branch also contains unregistered copies of the validated-restore and city-needs SQL under `20261203005650` and `20261204010000`. Each file is byte-identical to the production-registered versions `20261207030158` and `20261207030222`. Both copies currently remain in the active migration directory, and replaying the full chain fails when the duplicate restore function is created. Do not run `db push` until this duplicate migration history is reconciled; the production-registered versions remain intact and production has not been changed.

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
| 20261208043100 | [RAG assistant](supabase/migrations/20261208043100_rag_assistant.sql) | Curated game/database documentation full-text index, owner-scoped read-only town context and internal expiring rate-limit buckets | Applied to staging `ygpcjnqavlflaeewlaaz` on PostgreSQL 17.12; anonymous retrieval and selected grants verified. Not applied to production. |
| 20261208050000 | [SQL Chat reports](supabase/migrations/20261208050000_sql_chat_reports.sql) | Authenticated invoker RPC with fixed owner-scoped report branches and a 25-row maximum; no new persistent data | Applied to staging on PostgreSQL 17.12; owner and cross-owner database calls passed with rolled-back fixtures. Not applied to production. |
| 20261208060000 | [Assistant search relevance](supabase/migrations/20261208060000_assistant_search_relevance.sql) | Rank full-text matches by the rarity of matched query terms | Applied to staging; the live pause question retrieved and cited the player guide. Not applied to production. |
| 20261208061000 | [Assistant town read grant](supabase/migrations/20261208061000_assistant_town_read_grant.sql) | Explicit authenticated `SELECT` on `towns`, subject to existing owner RLS | Applied to staging; owner and cross-owner database calls passed with rolled-back fixtures. Not applied to production. |
| 20261208062000 | [Clover Coast](supabase/migrations/20261208062000_clover_coast.sql) | Versioned location definition, owner-scoped island/building projections and idempotent tourism event history | Checked in. Full migration chain, RLS, checkpoint/event projection and cross-owner isolation passed on disposable PGlite PostgreSQL 19.0. Not applied to staging or production. |

The original hosted registry contained `20261113014625`, `20261113015322`, `20261113015513`, and `20261115003103`. Recording the three verified legacy versions brought the registry to seven entries. The hosted dry run listed only `20261126020013` and `20261126022048`. Applying those versions brought the hosted registry to nine entries.

## Backup and verification

Before repairing history, a restricted PostgreSQL archive captured the hosted database, including Auth, checkpoint history, sharing, and migration history. A role export and SHA-256 manifest accompany the archive. The archive and role definitions restored into a private socket-only PostgreSQL 17 instance. Record counts and fingerprints matched production across 20 existing public tables and `auth.users` and `auth.identities`. The source had two Auth accounts and no cloud towns, town versions, or share snapshots. The migration's populated backfill was rehearsed against a separately seeded checkpoint.

The disposable PGlite PostgreSQL 17.5 harness replayed the full local chain. It verified the sharing permissions and link lookup, first save, existing-save backfill, malformed input, stale revision conflicts, unchanged saves, rollback, restore, cascading deletion, and owner versus anonymous access. It ran the [reporting queries](DATABASE_QUERIES.sql) as the seeded owner. [The harness](scripts/test-cloud-town-projection.cjs) accepts an installed PGlite package through `PIGCITY_PGLITE`.

The expanded 24-migration chain also passed on disposable PGlite PostgreSQL 19.0. The earlier 23-migration chain passed both in timestamp order and with the ten recovered versions applied after the assistant migrations, matching staging's reconciliation order. The Clover Coast migration was then replayed with the full chain, checkpoint projection, tourism event trigger, RLS and cross-owner checks. The malformed historical test checkpoint is rejected by the recovered restore validator but remains in history; a valid checkpoint restores as a new version. Before and after staging reconciliation, there were no staging users, towns or town versions, and all 158 indexed passages remained. Staging retains town RLS and the authenticated town-read grant. A subsequent live signed-in test could not create a town because staging lacks authenticated town write and town-version grants present in production. No staging grants were changed. These checks do not prove a current production backup or live signed-in Edge Function behavior.

On a separate native PostgreSQL 17.11 rehearsal, the CLI repaired the three historical registry entries and applied the two reviewed migrations. Catalog and fixture checks verified keys, indexes, constraints, owner policies, the invoker view, projection triggers, the backfilled resident and exact coin balance, the original checkpoint, and the repaired profile timestamp.

Hosted inspection confirmed both new tables, their composite primary keys, foreign keys, indexes and check constraints, the invoker-security population view, the projection triggers, and the repaired profile column. A transaction using synthetic owners verified profile updates, first and repeated saves, stale revisions, restore, exact balances, owner-only reads, and the publication and revocation of public share links. The transaction rolled back its fixture rows. The pre-deployment and post-test fingerprints matched for all existing checkpoint, gameplay, profile, and Auth records sampled by the backup verification.

A disposable account signed in through hosted Auth and used the Data API to create, load, save, and restore a town. The API returned the expected checkpoint, citizen, exact balance, and version history. The anonymous request could not read the private town. The test removed the fixture account and its dependent data. Email delivery and login with existing accounts are outside this password sign-in test.

Six Node suites, 13 Electron browser scripts, three desktop Electron scripts, 258 render checks, and 29 sandbox checks passed. The desktop gameplay and simulation tests verify one snapshot per resident, stable event and resident identities after reload, the care event for Test Pig, and the persisted SQLite rows. [Gameplay desktop test](scripts/test-gameplay-desktop.cjs) and [simulation desktop test](scripts/test-simulation-desktop.cjs).

## Hosted rollout procedure

1. Use the authorized Pig City database connection. Create a restricted, recoverable logical backup of schema and data, including Auth-owned account data, cloud checkpoints and versions, published snapshots, telemetry, and migration history. Verify that backup restoration works on a disposable database before any hosted change.
2. Record pre-change hosted versions, object definitions, and counts or fingerprints for existing data. Preserve existing migration entries; do not repair production history as a shortcut.
3. Compare the local and hosted lists with `supabase migration list`. Run `supabase db push --skip-vault --dry-run` against that same hosted target. Replaying the full baseline against the hosted schema would attempt to recreate existing objects. For the assistant/SQL Chat rollout, review all four assistant migrations (`20261208043100`, `20261208050000`, `20261208060000`, and `20261208061000`) and no unrelated pending changes.
4. Deploy only the reviewed plan with `supabase db push --skip-vault` against the same authorized target. Check the registry entries, assistant tables/functions, constraints, GIN index, grants and RLS. Also verify the existing town policies remain unchanged and both the town-context and SQL-report RPCs return data only to the owner.
5. Verify the hosted save and restore path with synthetic fixtures and separate authorized identities. Check first-save projection, repeat-save deduplication, stale revisions, exact resource quantities, restore, owner and cross-owner visibility, and anonymous share lookups. Record which claims were verified through actual sign-in versus SQL role simulation.
6. Monitor projection performance. Accepted checkpoints remain the write source until verified transactional writers establish authority and restore behavior for each domain.

For the assistant specifically, also verify anonymous guide retrieval, no direct table access, service-role-only indexing/quota execution, same-owner and cross-owner town-context calls, invalid JWT rejection, opt-in behavior, quota expiry, and that no prompt, answer, raw IP or town summary is written to the database.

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
