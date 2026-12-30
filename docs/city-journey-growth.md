# City Journey growth

## Playing

Select **Add land** in Home Town. Drag over clear water sharing an edge with the mainland or a previous extension. Confirm one coin per tile. Each purchase is at most 24 × 24 inside the current world boundary. Keep one tile of water between the mainland and a separate island. Use **Grow town** to fill existing space. Use **Island** to start a separate island after level 14.

Use **Upgrade** twice on a regular house to move from 4 to 8 to 12 beds. The added guest room and sunroom preserve the outdoor footprint. The founder cottage and mansion remain special homes. New townhouses belong in Home Town. Existing city townhouses stay in place.

In Job City, use **City life** and **Dining**. Clover Court has 12, 18 or 24 beds, Sky Garden has 18, 27 or 36. Choose a resident’s home from their card. Towers use one shared, furnishable building interior. Staff businesses and connect a road or sidewalk for visitors. Menu items are descriptive. The venue earns a per-visit payment. Concerts animate during the staffed evening show and have no soundtrack.

## Save and database contract

- The local version 3 rules retain the previous save format. Older level 10 campaigns keep their project access. Level 11 campaigns retain existing unlocks. Legacy and Sandbox stay open.
- The top meter derives progress from XP and completed requirements. None of its presentation state is saved.
- The existing town checkpoint and its version history store property instances in buildings and city, household assignments by tracking ID, furniture and upgrades, sales and coins. homeBlocks records attached rectangles with ID, area coordinates, cost, simulation day and wall time. Extensions never increase island counts. Park visitors are transient.
- The migration in supabase/migrations/20261230170000_city_journey_growth.sql updates the 38 objective rows in place, extends XP and unlock definitions and preserves reward history. city_life_catalog has a building type primary key and level foreign key. city_home_levels uses building type and upgrade level as its key. Both reference tables permit read access via RLS. The existing owner-checked household assignment RPC and city metric gain apartment and upgrade support.
- The browser uses an offline copy of the catalog. Run node scripts/test-city-life.cjs and node scripts/test-city-progression.cjs with PGlite installed for database parity. Older migration archives may contain duplicate historical definitions. Verify the migration chain in isolation before release.
- Deploy database changes before publishing the client. Verify 20 active levels, 38 populated objectives for levels 12–20, 20 venue rows and 15 home configurations. Compare completion and reward counts before and after the migration. Verify a test save on another device. For recovery retain the previous catalog and function definitions and the town versions. Avoid opening version 3 towns with an older client.
