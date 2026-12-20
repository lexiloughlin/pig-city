# Pig City Excel mapping and audit

## Sources

- `Grocery_Inventory.xlsx`: 1,510 grocery rows in `Inventory`; workbook stock is a snapshot and is not used to overwrite live town inventory.
- `Pig_City_Product_Catalog.xlsx`: 21 stores and 2,867 products in the supplied release. The audited row counts are 22 stores in the copied workbook due to the header/guide row accounting? The catalog has 22 store-directory data rows.
- `Pig_City_Supply_Chain.xlsx`: 21 delivery routes, 85 recipes and 153 ingredient rows.
- `Pig_City_Citizens.xlsx`: 1,000 citizens, 400 homes, 675 jobs, 2,996 relationships and 1,000 favorites.

The audit report is `pig-city-excel-audit.json`. It records workbook hashes, worksheet counts, duplicate external IDs, missing relationships and derived overlap.

## Identity rules

- `P...`, `R...`, `S...`, `C...`, `H...`, `C...` workbook IDs remain external source identifiers.
- Stable game UUIDs remain the identity of existing citizens and buildings.
- The citizen workbook is a population pool only. It must not spawn all 1,000 residents or replace existing citizens.
- Mochi, Poki, Miso, Toki and Emma are workbook resident names. Existing game identities are matched by name and stable UUID when present; unmatched residents stay in the inactive pool.
- Grocery names are matched by normalized name for overlap reporting. Grocery SKUs remain the catalog source of truth and are not duplicated.
- Spreadsheet stock, on-hand, reorder, margin and formula columns are snapshots. Server and runtime configuration is recalculated from explicit workbook values and versioned game rules.

## Citizen population mapping

| Workbook sheet | Normalized table | Count |
| --- | --- | ---: |
| Citizens | `excel_citizen_pool` | 1,000 |
| Homes | `excel_citizen_households` | 400 |
| Relationships | `excel_citizen_relationships` | 2,996 |
| Jobs | `excel_citizen_jobs` | 675 |
| Favorites | `excel_citizen_favorites` | 1,000 |

The pool is inactive. Town activation and employment are separate owner-scoped tables. Workbook IDs remain external source identities; existing game pig and building UUIDs are used only after explicit live-save verification.

## Strawberry cupcake vertical slice

| Domain | Workbook mapping | Implementation |
| --- | --- | --- |
| Farm/supplier | Honeycomb Mill supplies R018 ingredients | Suppler definition and recipe ingredient rows |
| Route | `S002-FOOD`, Mochi Bakery, Food cart | Route/vehicle definitions and local shipment timer |
| Product | `P01511`, Strawberry cupcake | `P01511` external ID, `strawberry_cupcake` SKU |
| Recipe | `R018`, Bake, 12 units, 35 minutes | Batch seed and local production batch |
| Ingredients | Batter, Icing, Strawberry filling | Three normalized recipe ingredient rows |
| Employee | Mochi is shopkeeper and workbook citizen C0001 | Existing resident reuse only; no automatic population |
| Citizen purchase | Citizen wallet, inventory bag | Replay-safe SQL RPC plus local feature-flagged purchase |
| Accounting | `store_revenue`, resident ledger account | Existing resident wallet and ledger contract |

The workbook unit price is 5.5 coins. Since the existing live coin balance is integer-based, the vertical-slice configured server price is 6 coins. This is explicit game configuration, not a spreadsheet formula.
