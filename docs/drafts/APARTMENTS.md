# Wheek Heights Apartments (draft design)

Game: `aptower` building in Home Town, 2x2, lobby + 8 units (1A-1D, 2A-2D), 2 pigs per unit (16 total).
Branch: `apartments`. Database tables are a **draft** in `apartments_draft.sql` and are not applied.

Relationships: town_buildings 1:N apartment_units 1:N apartment_residents.
Checkpoint remains authoritative until a transactional writer exists, as for town_buildings.
The MySQL academic schema is intentionally unchanged.
