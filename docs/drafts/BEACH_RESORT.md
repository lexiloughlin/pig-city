# Wheek Beach Resort draft

Beach resorts are island districts, not ordinary Job City buildings. They use the
existing checkpoint island and building lists until a Supabase migration becomes
authoritative.

## Runtime state

- `towns.state.islands.city[]`: island identity, name, coordinates and 14×14 size.
- `towns.state.hoods.city[]`: beach district identity, preset, rotation and activity spots.
- `towns.state.city[]`: hotel, club, pool and decor building instances with stable tracking IDs.
- `towns.state` remains the single current-state writer. Visitor crowds, frame poses and camera state are runtime-only.

## Draft database design

`docs/drafts/beach_resort_draft.sql` proposes owner-scoped beach resort, venue and
activity-history projections. It does not alter the live schema or academic MySQL
database.
