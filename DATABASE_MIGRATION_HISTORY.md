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
| 20261207010000 | [City Development Pathway](supabase/migrations/20261207010000_city_development_pathway.sql) | Nine definition tables, six per-town tables, two views, five private helper functions and `sync_city_progression` | **Not applied.** Tested on PGlite only. |

The original hosted registry contained `20261113014625`, `20261113015322`, `20261113015513`, and `20261115003103`. Recording the three verified legacy versions brought the registry to seven entries. The hosted dry run listed only `20261126020013` and `20261126022048`. Applying those versions brought the hosted registry to nine entries.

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

`20261203005650_validated_town_restore.sql` reuses `towns` and `town_versions`. Restore validates the selected checkpoint and creates a new version in the existing save transaction. The game supplies its expected cloud revision. A concurrent save causes a conflict. Existing cloud history retention applies.

**Back up town** and **Save history** expose recovery on the current device. The browser and Mac app keep up to four automatic checkpoints. Manual and pre-change checkpoints are kept separately. Existing backup slots are readable, and the Mac app stores new copies in `Saves/History`. A local import or restore detaches the cloud link before the old linked town can receive autosaves.

The migration was verified against a disposable PostgreSQL database. Hosted rollout and cross-device live recovery are pending.

## City needs

`20261204010000_city_needs.sql` adds `city_need_definitions` (versioned reference data, readable by everyone, no client writes) and two owner-scoped views, `gameplay_city_need_history` and `gameplay_city_need_status`, over the existing `gameplay_events` log. It does not alter existing tables, functions or policies. Changes are written through the existing `ingest_gameplay` RPC with kind `city_need_changed`, so no new write path exists.

- Local test: `scripts/test-city-needs.cjs` applies every migration to a disposable PGlite database, checks that the definitions match `assets/js/city-needs.js`, ingests two changes twice (idempotent), and checks that a second account sees no history.
- Rollback: `drop view public.gameplay_city_need_status, public.gameplay_city_need_history; drop table public.city_need_definitions;` (no other object depends on them; recorded events stay in `gameplay_events`).
- Hosted rollout: not applied.

## City Development Pathway

`20261207010000_city_development_pathway.sql` is additive: it creates nine `city_*` definition tables with their rows, six per-town `city_*` tables, the views `city_progression_overview` and `city_xp_by_source`, five helper functions in `pigcity_private` and `public.sync_city_progression(uuid, integer)`. It does not alter or read-lock any existing table, function, trigger or policy, and it does not depend on the two earlier migrations that are also not deployed (`20261203005650`, `20261204010000`).

- The definition rows are generated: `node scripts/build-city-progression-sql.cjs --write`. The test fails if the block in the file differs from what the generator produces.
- Local test: `scripts/test-city-progression.cjs` applies every migration in order to a disposable PGlite database (PostgreSQL 17) and checks definitions against the game, SQL metrics against the game's metrics, and the function's ownership, idempotency, verification and RLS behaviour.
- Existing rows: none are touched. Existing towns get progression rows only when the game, after this update, saves a town whose state contains `progression` and then calls the function.
- Rollback: `drop function public.sync_city_progression(uuid, integer); drop view public.city_progression_overview, public.city_xp_by_source; drop table public.city_branch_progress, public.city_xp_events, public.city_unlock_records, public.city_reward_claims, public.city_level_completions, public.city_progression, public.city_xp_sources, public.city_unlockables, public.city_milestone_rewards, public.city_level_requirements, public.city_level_prerequisites, public.city_level_definitions, public.city_branch_tiers, public.city_development_branches, public.city_development_stages; drop function pigcity_private.city_marks(jsonb, jsonb), pigcity_private.city_source_xp(jsonb, numeric, numeric), pigcity_private.city_metric(jsonb, text, jsonb, integer, jsonb), pigcity_private.city_pigs(jsonb), pigcity_private.city_buildings(jsonb);` Saves keep their `progression` field, so nothing is lost by rolling back and re-applying.
- Hosted rollout: not applied. Hosted metadata was inspected read-only on 2026-12-06: the hosted registry has ten migrations and lacks `20261203005650_validated_town_restore` and `20261204010000_city_needs`, which are checked in.
