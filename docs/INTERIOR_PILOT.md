# Interior pilot: Mochi Bakery

Status: branch implementation, not production deployment. Existing game save remains the authority. No schema or save data is modified in Supabase.

## Database-first review
Live public schema inspected 2026-12-01: towns and town_versions hold accepted checkpoints; town_citizens and town_resource_balances are projections; gameplay_towns and gameplay_events hold client-reported history with authenticated owner-only SELECT/INSERT policies. No normalized building, inventory, interior or balanced ledger relation is available. Do not invent financial transactions or historical visits.

For the initial station interaction, reuse the existing PigLife bakery shift and reward system. No new persistent balance or inventory writer. Station definitions, hitboxes and collision footprints are runtime configuration. A completed existing Mochi Bakery shift emits one `interior_shift_completed` gameplay event through trackEvent. Existing tracker supplies player/town/event identity, citizen tracking ID, building tracking ID, simulation time and real timestamp, local-first storage and retry deduplication. Payload: job_kind, completed_steps, xp_awarded, coins_awarded (actual capped reward), workplace_type, building_id. This is observational telemetry, not a balanced ledger; checkpoint and telemetry writes are not atomic. No fake sales, stock, visits or costs are recorded. Only a completed shift records an event; cancellation and repeated clicks do not award or record a second completion.

## SQL Chat query (authenticated session, not administrative SQL)
```sql
select town_id, data->>'building_id' as building_id,
       count(*) as observed_completed_shifts
from public.gameplay_events
where player_id = (select auth.uid())
  and kind = 'interior_shift_completed'
  and data->>'workplace_type' = 'mochibakery'
group by town_id, data->>'building_id';
```
Counts observed completions only, not all historic shifts or customer purchases. No inferred profit. Keep telemetry town IDs separate from cloud town IDs.

## Next schema gate
Before adding authoritative production, purchasing, equipment condition, or persistent custom layouts, establish a stable town/building identity bridge (including tracking UUIDs), versioned templates, room and furniture definitions, placements and history. Reconcile legacy b.room and b.house from accepted checkpoints without overwriting customization. Design owner-scoped relational records and transactional idempotent production/payment APIs with inventory movements and balanced ledger entries; migrate in isolated PostgreSQL, test restore and cross-owner access, then connect gameplay. No new live schema deployed for this pilot. Do not describe these planned systems as implemented.

## Test scope
Run node scripts/test-interior-actions.cjs, npm run test:life:browser, npm run test:tracking and residential regression checks. Test a disposable city, not the player's save. Confirm staff/visitor movement, actual browser clicks, offline save and reload, signed-in telemetry sync, and existing interactions. Browser, end-to-end Supabase sync, full legacy save recovery and rendering checks remain release gates.

## Citywide furniture catalog

Mochi Bakery keeps its three activity targets and existing shift, purchase, and production paths. The broader audit found legacy furniture in the home floor and wall renderers, the workplace prop library, and hand-drawn workplace fixtures. It also found implicit generic rooms, home starter furniture placed in the first available tile, and workplace edits that only checked other player decorations.

The deployed [interior catalog migration](../supabase/migrations/20261220052338_interior_furniture_catalog.sql) adds furniture definitions, versioned artwork and room templates, compatibility, and template slots. These are shared read-only definitions. The browser and desktop use the same bundled version offline. `node scripts/interior-catalog-seed.cjs --check` verifies the immutable release 1 SQL checksum. Later catalog rows use separate versioned migrations and are checked for runtime parity by the isolated Hay Mill and Pig Post tests.

The existing owner-scoped town checkpoint and version history remain the write path for player furniture, costs, styles, and building upgrades. An existing `house.items` or `room.items` keeps its furniture keys, coordinates, and customization. For pre-house saves the original one-room records remain in `room`, and the first modern layout uses the nearest legal placements it can fit. Fixture/starter positions, sprite anchors, collision footprints, and movement paths use separate data. The plans reserve entryways and station access, and an upgrade can omit a newly unlocked fixture to honor an existing player placement. The catalog migration is staged and has been tested on a disposable database.
