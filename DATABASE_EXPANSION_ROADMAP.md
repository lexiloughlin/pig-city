# Database expansion roadmap

Ship migrations in dependency order and move one persistent domain to relational authority at a time. Keep previous saves recoverable and support the legacy checkpoint reader through each transition. The order below is a plan for existing gameplay. Future modules enter it when their features are in scope.

| Priority | Domain and dependency | Migration and acceptance |
| --- | --- | --- |
| 0 | Cloud ownership, checkpoint versions, stable tracking IDs and observations | Existing cloud saves and local-first history supply the starting point. Audit the hosted schema, legacy drift and identity compatibility before applying new migrations. |
| 1 | Current citizens, resources and buildings; then residency links | The existing citizen/resource projection remains checkpoint-derived. A checked-in local migration adds current tracked buildings from `buildings`, `city` and `park.rides`, preserving existing UUIDs and skipping entries without usable IDs. Test owner isolation, duplicate identities, movement/removal, restore, repeat-safe backfill and unchanged checkpoint behavior before any authorized deployment. Next add relational districts/islands and verified home/workplace links; demolition and departures need explicit history contracts. |
| 1A | Location and tourism projections | Clover Coast demonstrates a versioned location definition, current island/building projection and idempotent event history without taking over checkpoint writes. Promote location/property authority only after generic property IDs and shared finance are ready. |
| 2 | Shared money and resource transactions | The checked-in local-only first slice defines a server-priced market-supply purchase, balanced coin entries, resource movements, idempotency, and explicit restore adjustments. It is PGlite tested but not deployed or UI/offline integrated; whole-checkpoint saves and legacy balance writers remain active, so it is not authoritative. Next design opening-balance reconciliation, migrate all writers, and validate concurrency and Supabase owner isolation before cutover. |
| 3 | Property, employment, households, belongings | Introduce current and historical property ownership, rooms and items, assignments, payroll and relationships. Reuse the resident and building identities from phase 1 and the ledger for paid activity. Preserve saved layout, furniture placements, assignments and family records. |
| 4 | Agriculture, shops, utilities and transport | Add field and crop cycles, water usage, real production and consumption, inventory purchases, supplier transfers and shop profitability. Connect farms to business stock and household demand. Commit these movements before modeling commodity prices. |
| 5 | Pig Life, Playtime, park and arts | Normalize quests, skills, XP, sessions, prizes, rides, art ownership, lessons, commissions and gallery stock using shared domain references. Move rewards, wages, admissions, sales, supply purchases and fees through shared accounting. Keep existing device-local play and verified cloud restore paths. |
| 6 | Banking, PCSE, commodity markets and property finance | Build portfolios, trades, loans, repayment, valuations, dividends and price history from actual ledger and supply-chain records. Make existing stochastic stock history distinguishable from new transaction-backed market data. |
| 7 | Analytics and long-term operations | Add owner-scoped views keyed by stable entities and units. Validate query plans on representative towns, document known coverage and implement retention and aggregate policies. Enable Python and Tableau through scoped roles and secure read paths. |
| 8 | RAG player helper | Index curated gameplay and database documentation with PostgreSQL full-text search. Show retrieved sources and the generation step. Keep model credentials server-side, verify ownership before reading opt-in cloud-town context, and do not persist chat. Vector retrieval is not configured; pgvector would require an approved embedding provider. Migration and function are deployed to staging on PostgreSQL 17; live provider/security checks and production deployment remain pending. |
| 9 | SQL Chat | Offer authenticated plain-English reports over existing cloud-town projections. Select from fixed query templates, bind the town and row limit, enforce owner scope and a 25-row cap in an invoker RPC, and never execute model-authored SQL. Keep prompts/results runtime-only and do not imply unsaved or historical data coverage. Migration/function are deployed to staging; live authorization checks and production deployment remain pending. |

## Safe transition for each domain

1. Inventory source fields and identify versions, owner checks, identity rules, any historical timestamps and malformed or ambiguous cases.
2. Apply additive migrations to a disposable database with production-like constraints and both old and new save fixtures. Back up existing state and use replayable backfill batches that upsert by stable keys.
3. Compare current-row counts and authoritative values between representations. Keep unmapped or ambiguous records visible in migration reports. Preserve the original JSON and legacy rows.
4. Enable relational writes after reads, saves, restores, owner isolation, retries and conflict handling pass. Route the domain's financial effects through validated transactions before they become authoritative. Switch one domain at a time. At cutover, prevent the legacy checkpoint save from overwriting the adopted rows and generate its compatibility fields from relational data.
5. For existing saves, preserve citizen and building IDs, link verified owners, and record reconciled resource and account opening balances once with an idempotency key. Keep ledger entries and resource movements append-only. Restoring a checkpoint after cutover uses an authorized restore transaction and records any financial or inventory adjustments. Route progression rewards, agricultural output, business sales, and market settlements through those same transactions.
6. Regenerate the compatible checkpoint projection from relational rows where needed. Keep old columns and policies until restore coverage and client compatibility are proven and their removal is reviewed separately.

See [Database migration history](DATABASE_MIGRATION_HISTORY.md) for actual implementation and deployment status.

## Future dependency groups

| Expansions | Data and infrastructure to establish first |
| --- | --- |
| Autonomous citizens, households, jobs, education, healthcare and AI-driven decisions | Stable citizen IDs, relationships and households, schedules, services, enacted decisions and meaningful person-level events. |
| Agriculture, manufacturing, supply chains, utilities, renewable energy, climate and international trade | Resource units, inventory movements, production inputs/outputs, environmental observations, supply agreements, transport and import/export transactions. |
| Corporate finance, commodity exchanges, banking, stock markets, insurance, real estate, taxation, government and forecasting | Exact ledger, company and property ownership, accounts and portfolios, taxable events, debts and claims, observed prices, valuations and historic statements. |
| Neighborhoods, public transit, islands, airports, tourism, entertainment, art and space | Town geography, facilities, routes, operators, visitors, vendors and transactions. Keep travel animation transient. |
| Advanced progression, player-created content, multiplayer and business analytics | Shared identity and permissions, versioned definitions, achievement and XP event IDs, content ownership, attributable actions, concurrency controls and secure reporting views. |

A future dependency group describes a relationship to design when funded by an actual feature. It does not create schema ahead of gameplay.
