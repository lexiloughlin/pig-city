# Cohesive interiors — rendering and starter design

Compatible legacy furniture renders through the existing pastel-furniture sprite collection, scaled to the legacy footprint. Item IDs, placement, rotation, cost, coziness, and starter/ownership markers are preserved. This applies to residential views and placed business decorations, with matching catalog thumbnails. Distinct furniture without matching artwork is retained.

New empty homes and newly unlocked rooms use deterministic room-specific starter sets with existing room/door and furniture fit rules plus connected-floor validation. Existing rooms are not automatically refurnished. The optional Furnish this room action adds missing roles, preserves all existing decorations and wall/floor choices, uses free non-refundable starter items, records interior_furnished in existing gameplay telemetry, and persists a per-room designFilled flag in the existing house checkpoint. No new database table, migration, or independent state writer is introduced.

Scope: 18 compatible legacy furniture IDs, seven residential room types, placed business furniture rendering and preview cleanup. Fixed business scene props and unmatched legacy items still need bespoke art. No production Supabase changes.
