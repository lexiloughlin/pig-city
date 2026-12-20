# Grocery shop catalog and inventory

The supplied Grocery_Inventory.xlsx workbook is the source for a grocery catalog of 1,510 product rows, 17 departments and 108 department/category pairs. The Inventory sheet supplies food name, department, category and sales unit. Each product retains its source row and a stable SKU derived from the source attributes; repeated names in different categories or departments remain distinct. The other ten workbook columns are blank, so opening stock, capacity, reorder threshold, retail price, wholesale cost and fictional gameplay needs effects are explicitly game configuration. The workbook is read-only and is not modified.

## Play

General Store and Miso Market carry the complete grocery catalog. Veggie Market and Clover Produce Stand offer the produce department. Existing bakery, café, ramen and other legacy products retain their original SKUs and business rules. In Pig Life, open the shop's grocery browser to filter by department and category, search and see per-item stock, price and unit. A purchase transfers one stocked unit to the resident's saved bag using personal coins. Use an item from the bag to apply fictional Pig Life needs effects. Builder-mode stock management shows the actual remaining quantity and reorder status. Paid replenishment orders only the missing quantity up to the configured capacity at the supplier's wholesale unit cost.

## Persistence and authority

The versioned grocery definitions extend the existing store product catalog and purchase contract, with public immutable reference reads and owner-scoped current inventory and operation history. Only explicitly changed SKUs are written in the town checkpoint; untouched stock is the authored opening quantity, not a recorded historical stock count. The pig bag is keyed by the actual resident tracking UUID and the stock by the actual shop tracking UUID, with capacity and price from the versioned game catalog. Both Home Town and Job City tracked shops participate. Keep the original five store products and historical transaction identities intact.

The device-local simulation can buy, use and restock with validated in-memory transactions persisted in the existing versioned checkpoint. An authenticated linked cloud town uses authorized transaction RPCs under its current accepted version. Purchases debit the resident wallet and credit store revenue. Replenishment debits the town wallet, credits the supplier and adds the ordered quantity. Consumption reduces the bag and records the actual needs change without a monetary transaction. Stable operation IDs allow safe retry. The same current stock and bag are written in the accepted checkpoint and read-side projections; restore returns current balances to the selected checkpoint while retaining actual recorded history.

The shop dialog, filtering, selected tab and scroll position are runtime-only presentation. Gameplay values and operation IDs are persisted. Cloud operations require confirmation before displaying a settled change, and pending operations must be resolved before a linked autosave can overwrite the accepted version. Definitions remain readable offline from the bundled catalog. Existing town saves require no regeneration or assigned past grocery counts.

## Source and configuration

Source: Grocery_Inventory.xlsx, Inventory!A5:D1514. The import script checks all declared attributes, composite identities and exact row count, rejects unexpected populated source inventory fields for this definition-only import, and emits a reproducible browser/Node module. Values are preserved as strings and units as authored. The generated price, opening quantity, reorder, wholesale price and gameplay needs effects come from explicit department-level game configuration in the importer and are verified for database parity.

See the database migration history for deployment and verification status.
