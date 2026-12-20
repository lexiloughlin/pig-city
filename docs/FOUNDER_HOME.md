# Lexi’s Cottage

Create or select the Lexi founder preset, select her in the Pigs panel, and choose **Build Lexi’s Cottage**. Confirm the free personal-home grant. A clear 2×2 Home Town plot is required. The game selects the available plot closest to her previous home. Subsequent visits use **Visit Lexi’s Cottage**. The cottage has its own building UUID and one reserved bed tied to Lexi’s resident UUID. Existing household assignments and purchased furniture are preserved. The reserved bed replaces the existing Main Pig capacity allowance. A resident who had no home can fill her vacated ordinary bed.

The cottage has white walls, dusty-pink shutters, a covered porch, hydrangeas and a mailbox marked with a gold L. Its nine connected rooms are fully furnished with 43 starter placements.

| Room | Main features |
|---|---|
| Living Room | Ivory grand piano, rose sofa, pink coffee table, rug, plant and framed Mochi, Poki, Miso and Toki portraits |
| Pink Office | Miniature laptop, planner, iced coffee and pink phone, chair, bookcase and lamp |
| Art Studio | Easel, canvas, art cart and plant |
| Bedroom | Gingham bed, nightstand, pink phone and strawberry water bottle |
| Vanity & Walk-in Closet | Pearl handbag, wardrobe, makeup vanity, gold bracelets and mirror |
| Bible Reading Nook | Cream reading chair, open Bible, bookcase and lamp |
| Kitchen | Fridge, range, sink and dining table |
| Bathroom | Clawfoot bath, vanity, toilet and cabinet |
| Flower Balcony | Pink hydrangea planter, café seating and potted greenery |

Play as Lexi in Pig Life. Her home offers furniture-specific activities for the current room, including planning, typing, painting, makeup, Bible reading, piano, coffee, phone, water, blanket and balcony relaxation. Actions add six joy, and the strawberry bottle adds 20 water, both capped at 100. Room controls and walking through the connected doorways are available. The existing furniture editor supports changes to her cottage, and paid placements follow its ordinary price rules. Starter pieces have no resale proceeds. The grant and these daily activities award no coins or XP.

## State, ownership and history

The ordinary town checkpoint remains the gameplay write authority. Each cottage has `type: 'lexi-cottage'`, a stable building `trackingId`, `lexiHome: { version: 1, preset: 'lexi_founder_v1', residentTrackingId }`, and the existing house styles and item positions. A new cottage is created only from the explicit grant and requires an existing Main Pig with the founder preset. The saved reservation survives a name or appearance change. An active reserved cottage can be moved and redecorated, while demolition and bulk clearing preserve her home. Restoring an older checkpoint restores the exact buildings and furniture present in that checkpoint. There is no automatic grant, regeneration of furnishings or invented prior history.

Migration `20261220060449_lexi_founder_home.sql` defines the optional home catalog and extends the common furniture and interior catalogs. `town_founder_homes` reads the accepted checkpoint and joins existing stable building and resident tracking IDs; a departed resident has a null current citizen ID. `gameplay_founder_home_history` reads owner-scoped grant and activity events from the existing gameplay journal, keeping telemetry town IDs distinct from cloud checkpoint town IDs. Retries retain event identity. The journal records actual observed simulation and wall-clock time. The grant uses its building UUID as the event UUID. Each activity records the resident, building, action and actual before/after joy and water. Animations, props in motion, camera and rendering poses remain runtime-only.

The definition catalogs have read-only public access. The two views use `security_invoker`, with authenticated SELECT and owner filters on their source tables. Existing checkpoint save and telemetry ingestion ownership rules apply. There is no new writer or financial ledger. The versioned definition is retained with its migration. The home projection follows current checkpoint retention and prior save versions remain available through existing retention rules. The event journal is retained separately from current projection, including after an earlier checkpoint restore. A future relational household writer must reconcile the existing stable reservation and furniture records before changing authority.

## Verification

- `node scripts/test-founder-home.cjs` replays the isolated PostgreSQL migration chain, checks exact authored slot parity, tests entrance-to-room reachability, preset eligibility, neighbor preservation, saved reservation identity, retry deduplication, old checkpoint restore, RLS, anonymous denial, and runs the rollback fixture below.
- `scripts/test-founder-home-live.sql` provides the corresponding authorized hosted test in a transaction rolled back at the end. The local replay confirms zero residual accounts, towns and events.
- `electron scripts/test-founder-home-browser.cjs` exercises the actual profile button, explicit confirmation, nine-room entry, Pig Life room navigation and activities, exact local reload and neighboring assignments. It can optionally capture cottage screenshots. A real account sign-in and another-device restore still require hosted browser verification.

See [migration history](../DATABASE_MIGRATION_HISTORY.md) for hosted schema application and checks.
