# City guide and workbook updates

Open Town → City guide. Products link to their delivery and ingredient plans. Use a grocery result to open the real shop's stock manager, or search for the workbook ID or supplier on a grocery shelf. Enter a room and open Catalog. Search for a finish or ID, preview the piece, choose Place and click an open tile. Wall pieces need a wall edge. Small accessories include their own stand. The room label is a suggestion. The home level is required.

## Publishing changes

Keep these six game workbooks in a private folder outside this repository.

- Grocery_Inventory.xlsx
- Pig_City_Product_Catalog.xlsx
- Pig_City_Supply_Chain.xlsx
- Pig_City_Citizens.xlsx
- Pig_City_Furniture.xlsx
- Pig_City_Careers.xlsx

Use Python 3 from the repository root:

    python3 scripts/build-city-atlas.py /path/to/folder
    node scripts/test-city-atlas-data.cjs
    node scripts/test-grocery-catalog.cjs
    node scripts/test-grocery-inventory.cjs

Review and publish assets/js/city-atlas-data.js with the game. Workbook edits remain private until the next build and publication. Only use fictional, public data in imported columns. Do not upload workbooks, customer data, or town saves. Revert the data commit to roll back. Changes to grocery identities need the existing grocery importer and an independently validated matching database change first.

## Model and boundaries

This is a read-only release catalog. It has no user or town key. Products use P IDs, shops S, furniture F, residents C, homes H, careers J, recipes R. The build checks incoming foreign keys and matches the grocery name, department, category and unit to each existing SKU. Runtime maps index the definitions once. The page never reads raw XLSX. Inputs, routes and the labor rate drive a calculator, not a production order. Supply examples round up to batches. Personnel, retirement, friendships, housing, pay and shifts are templates. The existing name generator can draw unused full names when its normal pool is exhausted. It never adopts a template identity. Shop associations by building type are suggestions, not ownership assignments.

The selected town projects building and staff labels on open. Stock uses PigStoreInventory. The grocery UI delegates to the existing local and authenticated store actions. Cloud grocery definitions, town inventory, wallet, operation history, household and furniture state retain their existing authority and access controls. No new persistent entity, migration, backfill, history event or privileged endpoint is needed for browsing. Grocery estimates never replace checkout rules. Furniture uses the workbook price rounded up to whole coins. Only successful placement charges the town. Auto-hiring, payroll and manufacturing remain outside the guide. Selection and calculator inputs are temporary. Reopen to refresh.

The isolated Node test exercises catalog joins and read-only browsing. With Playwright and Chromium available, run node scripts/test-city-atlas.cjs for a disposable browser test. This test should never use a player's profile.
