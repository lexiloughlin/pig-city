# Excel economy implementation tracking

## Phase 1 audit

- Copied all four workbooks into `data/excel/`.
- Added `scripts/import-pig-city-excel.py` for repeatable dry-run validation and SHA-256 source tracking.
- Generated `data/import/pig-city-excel-audit.json`.
- Found 1,510 grocery rows, 2,867 universal products, 1,000 citizens, 400 homes, 675 jobs, 2,996 relationships and 1,000 favorites.
- Recorded the strawberry cupcake vertical mapping in [PIG_CITY_EXCEL_MAPPING.md](data/import/PIG_CITY_EXCEL_MAPPING.md).

## Phase 2–5 vertical slice

- Added normalized SQL definitions for businesses, products, suppliers, vehicles, routes, recipes and recipe ingredients.
- Added replay-safe town strawberry-cupcake purchase RPC and operation history.
- Added a feature-flagged local state module for shipment, production, bakery stock and citizen purchase.
- Did not create or replace any towns or citizens.
- Did not deploy or apply the hosted migration.

## Phase 5 citizen population model

- Added normalized citizen, household, relationship, job, favorite and existing-character match tables.
- Added town activation and town employment projections; activation does not spawn or replace existing citizens.
- Generated an idempotent seed migration containing 1,000 citizens, 400 households, 675 jobs, 2,996 relationships and 1,000 favorites.
- Recorded Mochi, Poki, Miso, Toki and Emma as review-required name matches without assigning existing UUIDs or creating duplicates.
- Added replay-safe one-citizen activation authority. Activation requires an owner, open tracked-home capacity, and a verified existing-identity match when the workbook citizen is special; general pool citizens receive a stable server UUID.
- Added replay-safe workbook job assignment and shift recording. Worked shifts pay 1/7 of weekly pay through `grant_town_resident_wallet`; absences pay zero; duplicate active employment is rejected.

## Known limitations

- Full 2,867-product and 1,000-citizen database/import seeding remains future work.
- The citizen pool is audited but not activated.
- Recipe and shipment state are a local vertical slice; production tables for all recipes are not yet implemented.
- Mayor dashboard widgets still consume existing mayor data, not the new Excel economy projection.
- Live sign-in, another-device restore and production migration verification are unavailable until the user authorizes deployment.

## Verification

- `python3 scripts/import-pig-city-excel.py --dry-run`
- `node scripts/test-excel-economy.cjs`
- `node scripts/test-excel-economy-db.cjs`
- `node scripts/test-excel-citizen-model-db.cjs`
