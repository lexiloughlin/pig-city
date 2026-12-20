# Island city designs

The New town action creates a complete named island off a clear Home Town shoreline road. Select a design using a preview of its actual streets and buildings. Each newly built island has a connected road entrance, residential capacity, economic buildings, public destinations and open space appropriate to its design. The original Squeakville starter plan remains available.

The five version-1 designs are Rosewood Gardens (garden ring), Maple Market (market spine), Riverside Quays (waterfront promenade), Sunset Creatives (creative courtyards) and Capital Square (civic avenues). The layout preview and placement share the same versioned blueprint. The existing rotation and shoreline siting contract turns the whole blueprint toward its bridge. The chosen town name is editable. Newly placed buildings remain ordinary editable, upgradeable buildings with their existing gameplay.

## State and economics

- Current gameplay uses the accepted versioned town checkpoint as its single writer, including `islands.home`, `hoods.home`, `buildings`, `roads.home`, `paths.home`, `xwalks.home`, `bridges.home` and the existing coin balance. The operation uses the standard island construction cost, plus building and street costs with the existing bulk-building discount, and two bridge tiles. The same calculated cost appears in the chooser and is revalidated at confirmation.
- A selected new design saves `designCode`, `designVersion`, `rotation`, `builtDay`, `builtTime`, `buildCost`, and a new stable island tracking UUID. The numeric island ID and district ID remain the existing map-scoped links. Authored buildings receive independent stable tracking UUIDs. The design's original placement is retained by code/version while later edits remain in the ordinary saved building and road collections.
- The construction operation archives the original checkpoint before deducting coins or adding geometry. All affordability, known-design, geometry and site checks precede mutation. Reusing a developed site is rejected. Local and cloud saves use the existing conflict/version and restore mechanism. Existing islands and older checkpoints require no backfill or regeneration.
- A single observed `city_layout_built` event uses the island tracking UUID as its event identity and the current telemetry town ID. It records the definition version, geometry, placement counts, cost and observed game/wall time. The existing financial balance remains checkpoint-authoritative; this event documents the actual construction sink, with a future ledger cutover using the same operation identity.
- Preview selection, previews and modal scroll are runtime-only. Owner-only reporting distinguishes the cloud checkpoint town UUID from the telemetry town UUID. Public immutable definition reads expose no town or owner data.

## Verification

The catalog, current accepted-island read projection and observed history use the existing RLS security boundary. Isolated replay tests verify blueprint parity, older save preservation, valid and malformed placements, authorizations, restore and event retries. Browser checks exercise selection, cancellation, affordability, actual bridge and buildings, stable identity, reopen and legacy saves. Hosted status is maintained in [migration history](../DATABASE_MIGRATION_HISTORY.md).
