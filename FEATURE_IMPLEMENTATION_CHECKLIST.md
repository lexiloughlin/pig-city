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

## Mayor decisions

The Mayor dashboard approves housing expansions through the existing building upgrade, sets a town-wide visitor sales tax, and buys market bundles for the town stock. Housing expands capacity where the existing simulation assigns residents. Visitor sales tax adds revenue to the town wallet while reducing the chance that a prospective visitor completes a purchase. Supply bundles move coins out of the town and add stock available to resident care.

The existing town checkpoint remains the write authority. Store the effective tax, today's receipts, yesterday's receipts, and the most recent 30 decisions in one optional versioned state field alongside buildings, wallet, and stock. Earlier saves default to zero tax and empty history. Cloud reports read the accepted checkpoint through an owner-scoped projection. Restoring a checkpoint restores the decisions and amounts in that checkpoint together. Housing and supply expenses in this report cover Mayor actions. The local history is a game record and does not claim to be the server-side market RPC ledger.

- Local validation covers actual visitor settlements and declines, housing capacity, supply charges, no writes when saving is locked, save/reload, the full migration chain, and owner, other-account, and anonymous view access.
- The save schema advances to 9 so older game builds do not continue a town while ignoring its tax policy. Existing checkpoints are opened through the normal old-save path.
- Supabase hosting, cross-device restore, and deployed authorization checks remain pending.
