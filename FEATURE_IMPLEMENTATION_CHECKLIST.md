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

## Clover Coast evidence (checked-in feature)

| Gate | Evidence |
| --- | --- |
| A. Design | 12×12 coastal island with lighthouse, marina, seafood shop and beach home; bridge/ferry access; staffed visitor payments; stable location/building UUIDs; `location_built`, `tourism_visit`, `customer_payment` history. |
| B. Inspect | Reuses `G.islands`/`G.hoods`, building/job/visitor systems, `towns.state` and `gameplay_events`; no second save writer introduced. |
| C. Model | Migration defines versioned `location_definitions`, town/location composite identities, building projections, event projection, checks, indexes, RLS and owner grants. |
| D. Migrate | `20261208065000_clover_coast.sql`; complete migration chain, old checkpoints, RLS, idempotent event inserts and cross-owner isolation passed on PGlite PostgreSQL 19.0. Not deployed to staging or production. |
| E. Backend | Trigger projection runs in the accepted checkpoint transaction; gameplay event trigger derives history from the existing ingestion path; direct client table writes are revoked. |
| F. Frontend | `CloverCoast` blueprint, construction button, custom renderers, jobs, beach home, visitor revenue, island tab, backup and duplicate prevention. Save schema advanced to 8. |
| G. History | Stable action/event IDs preserve retries. Cumulative revenue remains checkpoint state; tourism history is an observed projection and not an independent ledger. |
| H. Verify | Full Node/PGlite suite, save schema tests, and Electron construction/render/revenue/reload test passed locally. Cloud deployment, sign-out/in, and another-device restore are unavailable and remain release gaps. |
| I. Document | Coverage audit, architecture, ERD, dictionary, dependency map, roadmap, economy, queries and migration history updated. |

**Local completion status.** Gameplay and isolated-database behavior are complete locally. Hosted release remains incomplete until the migration is applied to an authorized target and cross-device restore/security checks run there.

## Corporate towers evidence (checked-in feature)

| Gate | Evidence |
| --- | --- |
| A. Design | 30 Job City office towers: nine silhouettes, 17 sectors, sector jobs, a lobby-and-office interior per tower, Job City build tab. Instances are normal `G.city` buildings; towers add no new currency and no new saved fields. |
| B. Inspect | Reuses `town_buildings`, `JOBS`, `PROFILE`, `WORKPLACES`, `DT_ART`, `PigWorkplaceInteriors`; no second save writer. Checkpoint building types are free text, so no foreign key to the catalogue. |
| C. Model | `corporate_tower_definitions` with checks on code, type, sector, silhouette, floors, jobs and colours, unique type and order; security-invoker view `town_corporate_towers`; RLS and explicit grants. |
| D. Migrate | `20261208070000_corporate_towers.sql`; full chain, seed versus runtime, owner and anonymous isolation and constraint rejection passed on PGlite. Not deployed to staging or production. Rollback: drop view then table. |
| E. Backend | Reuses the accepted checkpoint and `town_buildings` projection; catalogue is read-only to clients. |
| F. Frontend | Build tab, thumbnails, 3D exteriors for all 30 at levels 1–3, jobs, upgrades, lobby and office interiors with reception controls. Verified in headless Chrome: all 30 draw at three levels without errors, interiors open with staff, a tower placed from the menu is charged, and it survives save and reload. |
| G. History | No new history. Placement, jobs and wages use the existing building and wage paths. |
| H. Verify | `scripts/test-corporate-towers.cjs`, `scripts/test-corporate-towers-db.cjs`, and the existing simulation, save-history, district, vacation, coast, economy and city-needs suites passed locally. Cloud sign-in and another-device restore were not run. |
| I. Document | Coverage audit, architecture, ERD, dictionary, roadmap, dependencies, economy, queries and migration history updated. |
