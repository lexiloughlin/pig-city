# Database Migration History

## Reconciliation status

The hosted Pig City Supabase project `mrbmybiwxayhhneixdgc` runs PostgreSQL 17.11 and matches the project configured in [the cloud client](assets/cloud.js). Read-only inspection through the Supabase connector on November 25, 2026 confirmed the live tables, policies, functions, and migration registry. Supabase CLI 3.4.0 is installed locally. The direct database endpoint requires IPv6 connectivity unavailable from this environment, and the CLI lacks session-pooler credentials. The project's Free plan shows no managed backups. Production history repair, the hosted dry run, and deployment are pending a verified backup.

The first three SQL files established the original cloud-save, account, and pig-tracking schema through manual SQL execution before the hosted migration registry tracked later work. Their objects are present, and their versions are absent from the registry. A disposable PostgreSQL 17.5 replay of the six pre-sharing files matched hosted definitions for 23 relations, 269 columns, 71 constraints, 58 indexes, 43 policies, nine functions, seven triggers including the Auth insert trigger, and four views. This comparison excludes sharing objects and verifies that the three baseline versions can be recorded without running their SQL again.

Supabase recorded city sharing as `20261115003103 shared_city_snapshots`. Git commit `90e1b83` on `origin/feature/share-city-and-audio-controls` contains equivalent SQL with small comment and whitespace differences, under the provisional filename `20261114000000_shared_city_snapshots.sql`. The repository now contains the exact SQL recovered from the hosted migration registry under its registered version. The recovered file has MD5 `c4daeb10ff38ee11716ca63574aeac20`.

## Versions

| Version | Migration | Scope | Hosted state |
| --- | --- | --- | --- |
| 20261103000000 | [Cloud saves](supabase/migrations/20261103000000_cloud_saves.sql) | `players`, `towns`, `town_versions`, ownership, versioned save and restore, checkpoint retention | Verified schema. History entry pending. |
| 20261105000000 | [Legacy account system](supabase/migrations/20261105000000_account_system.sql) | Legacy saves, counters, devices, sharing and sync logs | Verified schema. History entry pending. Profile DDL was conditional and left the existing `players` columns in place. |
| 20261110000000 | [Legacy pig tracking](supabase/migrations/20261110000000_pig_tracking.sql) | Pig details, logs, and legacy `pig_summary` | Verified schema. History entry pending. Current game history uses the telemetry path. |
| 20261113014625 | [Local-first gameplay events](supabase/migrations/20261113014625_gameplay_events_local_first.sql) | Account-scoped tracking towns, events, batch ingestion, and reporting views | Registry and catalog confirmed. |
| 20261113015322 | [Bind gameplay sync to expected account](supabase/migrations/20261113015322_bind_gameplay_sync_to_expected_account.sql) | Checks expected account against active session and revokes the previous ingestion signature | Registry and catalog confirmed. |
| 20261113015513 | [Latest pig observations](supabase/migrations/20261113015513_gameplay_current_pig_state.sql) | Includes reload observations and departures in current telemetry reporting | Registry and catalog confirmed. |
| 20261115003103 | [Shared city snapshots](supabase/migrations/20261115003103_shared_city_snapshots.sql) | Owner-scoped snapshot table and public-link read RPC | Registry and catalog confirmed. Exact hosted SQL restored locally. |
| 20261126020013 | [Normalize town citizens and resource balances](supabase/migrations/20261126020013_normalize_town_citizens_and_resources.sql) | Owner-scoped relational rows from accepted town checkpoints, with backfill and ongoing projection, plus a caller-scoped population view | Tested locally. Hosted application pending. |
| 20261126022048 | [Repair player profile timestamps](supabase/migrations/20261126022048_add_player_profile_update_timestamp.sql) | Adds the nullable `players.updated_at` field the existing trigger expects | Tested locally. Hosted application pending. |

The hosted registry still contains its original four entries. The local chain grew from seven to nine files after the sharing recovery and the profile repair. After recording the three verified legacy versions, seven versions should match with the two reviewed migrations pending. A read-only check confirmed that `city_shares` exists and the new citizen, resource, and population objects remain pending. Hosted counts showed two Auth accounts and two matching profile rows, with zero towns, town versions, or share snapshots. The production backup still needs to cover existing Auth and gameplay data.

## Verification to date

The disposable PGlite PostgreSQL 17.5 harness replayed the full local chain. It verified the sharing permissions and link lookup, first save, existing-save backfill, malformed input, stale revision conflicts, unchanged saves, rollback, restore, cascading deletion, and owner versus anonymous access. It ran the [reporting queries](DATABASE_QUERIES.sql) as the seeded owner. [The harness](scripts/test-cloud-town-projection.cjs) accepts an installed PGlite package through `PIGCITY_PGLITE`.

On native PostgreSQL 17.11, Supabase CLI 3.4.0 repaired the three historical registry entries and previewed the two reviewed migrations. Applying them left nine matching versions and an empty follow-up dry run. Catalog and fixture checks verified keys, indexes, constraints, owner policies, the invoker view, projection triggers, the backfilled resident and exact coin balance, the original checkpoint, and the repaired profile timestamp. A synthetic backup was also restored successfully into a separate disposable database. Hosted inspection was read-only. The Auth settings endpoint responded successfully. Hosted sign-in, migration, backfill, saves, and restores remain pending.

Six Node suites, 13 Electron browser scripts, the desktop music runner, 258 render checks, and 29 sandbox checks passed. The [gameplay](scripts/test-gameplay-desktop.cjs) and [simulation](scripts/test-simulation-desktop.cjs) desktop tests now pass with one snapshot per resident, including the automatically added Emma. They verify the same event and resident identities after reload, the care event for Test Pig, and the persisted SQLite rows.

## Safe hosted execution and verification

1. Use the authorized Pig City database connection. Create a restricted, recoverable logical backup of schema and data, including Auth-owned account data, cloud checkpoints and versions, published snapshots, telemetry, and migration history. Verify that backup restoration works on a disposable database before any hosted change.
2. Record pre-change hosted versions, object definitions, and counts or fingerprints for existing data. Recheck the legacy catalog match. Use the verified hosted connection with `supabase migration repair --status applied 20261103000000 20261105000000 20261110000000`. Preserve the existing sharing entry.
3. Compare the local and hosted lists with `supabase migration list`. Run `supabase db push --skip-vault --dry-run` against that same hosted target. Require exactly the reviewed normalization and profile timestamp migrations in the pending plan. Replaying the full baseline against the hosted schema would attempt to recreate existing objects.
4. Deploy the reviewed plan with `supabase db push --skip-vault` against the same target. Check both new registry entries, the normalized tables, the caller-scoped population view, constraints, indexes, triggers, grants, and RLS. Verify the profile timestamp field and unchanged owner policies. Compare citizen and resource rows with any source checkpoints and confirm pre-change data remains intact.
5. Verify the hosted save and restore path with synthetic fixtures and separate authorized identities. Check first-save projection, repeat-save deduplication, stale revisions, exact resource quantities, restore, owner and cross-owner visibility, and anonymous share lookups. Record which claims were verified through actual sign-in versus SQL role simulation.
6. Monitor projection performance. Accepted checkpoints remain the write source until verified transactional writers establish authority and restore behavior for each domain.

## Profile timestamp repair

The legacy `update_players_updated_at` trigger on hosted `players` references the missing `updated_at` field, so an otherwise authorized profile update fails. The profile migration adds the nullable timestamp without changing Auth, policies, or existing profile values. In the disposable PostgreSQL replay, an owner update set the timestamp and a cross-owner update affected zero rows. Hosted profile repair is pending the verified backup.

The stored town format version and the optimistic save revision are distinct. Migration timestamps track SQL history. See the [data dictionary](DATA_DICTIONARY.md) and [coverage audit](DATABASE_COVERAGE_AUDIT.md) for persistence and ownership details.
