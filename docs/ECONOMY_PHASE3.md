# Phase 3 — Normalized economy staging contract

Status: SQL draft committed; not migrated, deployed or connected to the game. This is intentionally a separate private schema, with no browser grants. The original town checkpoint remains authoritative.

## What exists
- `economy_v2_schema.sql`: version-scoped building IDs, products, recipe definitions, business stock and accounts, supplier routes, purchase orders, delivery read model, production orders, inventory journals, paired ledger entries and reconciliation views.
- `economy_v2_operations.sql`: staged transaction functions for placing, dispatching, delivering and cancelling supplier orders; reserving/consuming ingredients and completing production. A town lock serializes calls, and stale checkpoint versions reject writes. Repeated order IDs do not repeat transfers. Client calls are disabled.
- `../scripts/test-economy-v2.sql`: rollback-only empty-database fixture for order lifecycle, insufficient stock/capacity/cash, access denial, duplicate IDs, early delivery, recipe inputs, output reservations and reconciliation. Not executed in this environment.

## Next release gate
1. Run the SQL fixture in a disposable PostgreSQL 15+ database, never production. Run the existing cloud save, restore and browser regressions on a disposable city.
2. Establish a verified mapping from accepted cloud town ID and building tracking UUIDs to existing save data. Import explicit opening quantities and balances only; do not fabricate legacy transactions. Test duplicate/missing IDs and save restoration.
3. Design and implement the server-side checkpoint/cutover transaction: authenticated actor derived from the verified session, trusted simulation time, single inventory/balance writer, version reconciliation and explicit restore epochs. Existing staging functions accept a backend actor parameter and are not a public API. Do not grant them to browsers.
4. Connect actual producers and delivery pigs, with route feasibility, persisted order and transit states, delivery recovery and demolition/upgrade restrictions. No physical vehicle or delivery gameplay exists yet.
5. Add actual sales/consumption/wages/account funding journals, operating costs and business income statement before connecting profit or stock valuations. The paired ledger covers supplier transfers only, not the complete town economy.
6. Add owner-scoped reporting and then Mayor dashboard, PCSE, SQL Chat and RAG using verified metrics.

## Known limitations
The SQL draft has not been compiled in PostgreSQL. The fixture uses a minimal town stub, not actual Supabase Auth/RLS or save triggers. Concurrency, restore reconciliation, account funding, inventory initialization and privileges require isolated integration testing before any migration. No live data modified.
