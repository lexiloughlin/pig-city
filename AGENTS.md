# Pig City repository instructions

## Permanent database-first policy

Apply this policy in every coding session. For each building, resident, mini-game, business, object, island, economic system, or other feature, evaluate its data model and persistence before implementing gameplay or UI. Document a deliberate runtime-only decision when a change has no persistent effect. Preserve compatible behavior, saves, cities, history, and stable entity identities.

PostgreSQL in the existing Supabase project is the destination for authoritative cloud-backed gameplay state. The current game runs in memory and can save locally. Keep that behavior working throughout incremental migration. Persist shared entities in normalized tables where practical. Reserve JSONB for flexible metadata, versioned runtime checkpoints, or genuinely unstructured data. A checkpoint bridge is transitional. Use one write authority per domain and reconcile projections before cutting over. Existing checkpoints and historical saves remain recoverable. Never regenerate towns, delete saves, fabricate missing history, or silently change identifiers to force a migration through.

## Required implementation sequence

1. **Feature design.** Describe behavior, persistent state, entity dependencies, economic effects, meaningful history, and extension points.
2. **Database inspection.** Inspect checked-in migrations, existing schemas, relationships, grants, policies, and available deployed metadata. Identify drift and reuse established entities. Distinguish cloud town IDs, telemetry IDs, and local IDs where they differ.
3. **Database design.** Specify types, primary and foreign keys, owner/town relationships, uniqueness, required columns, validation checks, indexes, creation/update timestamps, simulation timestamps, and Row Level Security. Design offline behavior, idempotency, and recovery with the schema.
4. **SQL migration.** Author a versioned migration in `supabase/migrations`. Test it against a representative, isolated database and older save shapes. Plan backfill, reconciliation, rollback, and retention. Apply compatible migrations only to an authorized target and verify the resulting constraints, functions, policies, indexes, and data.
5. **Backend implementation.** Establish validated, authorized queries, transactions, RPCs or services and the synchronization contract before implementing the frontend.
6. **Frontend implementation.** Integrate gameplay, visuals, controls, menus, interactions, animations, and dashboards with the established contract.
7. **History.** Record meaningful changes with their actor, town, entity, idempotency identity, simulation time, and wall-clock time where applicable.
8. **Testing.** Verify behavior, refresh, close/reopen, sign-out/sign-in, and another-device restore where cloud is available. Test existing saves, conflicts, retries, ownership boundaries, duplication, preservation, and unrelated gameplay. Record which live checks were possible.
9. **Documentation.** Update the audit, architecture, ERD, dictionary, dependency map, migration history, roadmap, economy configuration, analytics queries, and feature checklist as applicable.

Use [FEATURE_IMPLEMENTATION_CHECKLIST.md](FEATURE_IMPLEMENTATION_CHECKLIST.md) before declaring a feature complete. Database evaluation, required schema and security, backend to frontend connection, durable state and history, restore, preservation, tests, and documentation are completion gates. Report unavailable deployment or verification explicitly.

## Shared gameplay records

Use common town-scoped entities, ownership, and accounting contracts across domains.

| Domain | Persist meaningful state and history |
| --- | --- |
| Buildings and property | Definitions and stable instances, town/owner/district/island relationships, coordinates and rotation, construction date and cost, condition, upgrades, and demolition history |
| Residents | Identity, appearance, personality/preferences, household/home, workplace/occupation, accounts and inventory, relationships, skills, daily activities, and significant life events |
| Agriculture | Ownership, field instances/dimensions, crop and planting cycles, growth, harvest dates/yields, workers, water and expenses, inventory movements, and sales |
| Businesses | Identity/site/owner, employment and pay, catalog and inventory, purchases and sales, revenue/expenses, assets/liabilities, and derived performance |
| Mini-games | Definitions, physical venue, sessions with start/end, score and difficulty, rewards, XP, records, and achievements |
| Markets | Commodity supply/demand and price history, companies and financial results, listings/orders/trades, holdings/portfolios, and dividends |
| Progression | Levels, XP events, skills, achievements, quests, unlocks, milestones, careers, collectibles, and rewards |
| Furniture and objects | Definitions/instances, owners, purchases, inventory, room/location, rotation and customizations |

Separate definitions, current state, historical facts, financial entries, resource movements, configuration, and analytics. Prefer common naming, verified ownership relationships, and SQL views or materialized views for derived figures rather than divergent stored totals. Plan shared entities for households and autonomous citizens, agriculture/commodities/supply chains/manufacturing, finance/banking/insurance/real estate, employment/education/health/government/tax, transit/utility/renewable energy/climate, tourism/entertainment/art/trade/airports/islands/space, multiplayer and player content, progression, AI, forecasting, and business analytics. Implement tables when features need them.

## Economy and synchronization

- Route new currency changes through shared balanced entries with exact amounts. Record issuance and sinks explicitly. Route production, consumption, transfers, spoilage/destruction, and adjustments through shared resource inventory movements.
- Make financial, inventory, XP, purchase and reward operations atomic, ownership-scoped, validated, and idempotent. Prevent negative stock, double spend, duplicate grants, unauthorized changes and cross-town writes. Do not mistake a legacy balance snapshot or telemetry event for a ledger.
- Connect actual production and consumption to supply and demand, business performance, valuations, stock prices, investments and progression as domains migrate. Use observed records and simulation outcomes. Do not invent retrospective transactions or financial statistics.
- Keep rendering in memory. Batch incremental dirty writes, use indexed queries, periodic autosaves, conflict/version checks, operation identifiers, safe retries, transaction boundaries, caching, aggregation, and documented retention. Save meaningful positions and changes at appropriate boundaries. Frame poses, animation, camera movement, and effects are runtime-only.
- Support owner-scoped SQL reporting for resident wealth/spending, business profitability, farm productivity, resource use and market history, investments, employment, population, property, city revenue, progression, and mini-game performance when real underlying data exists. Clearly label available metrics and gaps for SQL, Python, or Tableau consumers.

## Security

Keep authentication, RLS, owner/town validation, safe function privileges, input validation, and transaction integrity together. Use explicit grants and policy predicates. Never ship service-role or secret credentials to clients, disable security policies to bypass authorization, or assume possession of a town or entity ID grants access. Test unrelated accounts and unauthenticated users. Private-city data requires authorization for any sharing or reporting.

## Repository documentation

Keep `DATABASE_COVERAGE_AUDIT.md`, `MASTER_DATABASE_ARCHITECTURE.md`, `MASTER_ERD.md`, `DATA_DICTIONARY.md`, `DATABASE_EXPANSION_ROADMAP.md`, `FEATURE_DEPENDENCIES.md`, `ECONOMY_CONFIGURATION.md`, `DATABASE_QUERIES.sql`, `DATABASE_MIGRATION_HISTORY.md`, and `FEATURE_IMPLEMENTATION_CHECKLIST.md` synchronized with implementation. Record each table's purpose, columns/types, keys, constraints, indexes, ownership, gameplay systems, history, retention, and implementation/deployment status. Distinguish checked-in SQL, deployed objects, planned designs, and behavior verified in tests.
