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

| Gate | Evidence |
| --- | --- |
| A. Design | Mayor dashboard with housing approvals (cost, capacity impact), visitor sales tax (0%-20%, affects revenue and visitor conversion), and supply orders (hay/water/vegetables, prevents shortages). Economic effects: housing → more capacity for residents, tax → coins but fewer visitors, supplies → running cost and resource availability. |
| B. Inspect | Reuses `G.coins`, `G.hay`, `G.water`, `G.vegetables` from checkpoint; decision history stored in `town.mayorV1`; existing building upgrade system; existing city needs simulation. No second save writer introduced. |
| C. Model | `mayorV1` v2 schema: `{version: 2, rate, day, taxCents, previousTaxCents, sales, declined, decisions, housingApprovals, supplyOrders, housingCoins, supplyCoins}`. Decisions array stores `{kind: 'tax'|'housing'|'supply', day, ...details}`. Town schema advanced to 9. |
| D. Migrate | No new SQL migration required; checkpoint schema upgrade. Backfill existing saves: v1 format (no housing/supply) migrates to v2. Local PGlite test covers schema version change and decision recording. |
| E. Backend | `PigMayorDecisions` module: `setTax()`, `approveHousingUpgrade()`, `orderSupplies()`, `visitorTax()`, `recordVisit()`, `getHousingStats()`, `getSupplyStats()`, `getDailyRevenue()`. Validation covers coin availability, rate range, housing level cap, supply validity. No external RPC dependency. |
| F. Frontend | Mayor dashboard UI integrated: housing list with approve buttons (cost/beds display), tax rate select (0%-20%), supply buttons (hay/water/veg), decision history list. UI shows economic KPIs: residents, housing usage, employed pigs, town coins. Decision status messages confirm approvals. |
| G. History | Decision records include day, kind, details (cost/product/quantity). Housing approvals and supply orders tracked separately with cumulative spending per day. Visitor sales tracked per day with tax cents and declined count. Full 30-decision history maintained in checkpoint. |
| H. Verify | Node.js test suite (`test-mayor-decisions.cjs`) passes all 20 tests: initialization, tax changes, housing/supply approvals, economic impacts, day-to-day tracking, schema migration, revenue calculation. Local save/load cycles preserve decisions and balances. UI rendering tested with mocked mayor state. |
| I. Document | FEATURE_IMPLEMENTATION_CHECKLIST.md, MASTER_DATABASE_ARCHITECTURE.md (checkpoint projection), ECONOMY_CONFIGURATION.md (mayor rules), and test suite fully document feature. |

**Local completion status.** Mayor decisions gameplay, validation, UI, and isolated-database behavior are complete and tested locally. The full Node.js test suite (`scripts/test-mayor-decisions.cjs`) runs and validates economic impacts: housing approvals increase town capacity, tax rates generate visitor revenue at the cost of visitor conversion, supply orders replenish resources and maintain town operations. Save schema advanced to 9 for checkpoint compatibility. Hosted release remains incomplete until: Supabase deployment, cross-device restore verification, and production owner-isolation validation.
