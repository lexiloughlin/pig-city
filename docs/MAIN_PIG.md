# Main Pig

Every signed-in player can design one guinea pig that represents them. It is saved to their account, moves into their town as a normal resident, and can be played with the existing Pig Life mode.

## What works today (tested 2026-12-01)

| Area | Status |
|---|---|
| Character editor: name, nickname, birthday, pronouns, biography, 10 breeds, 3 fur colors, 8 patterns, 6 markings, eyes, ears, nose, body shape, hair tuft, 17 starter clothes and accessories in 5 slots plus 4 Lexi preset wardrobe items, personality, traits, interests, favorites | Working |
| Live preview, Surprise me, Start over, Back/Next, Finish later (draft resumes) | Working |
| One drawing path: the editor preview, header avatar and town all call `drawPig` with the same skin | Working |
| First sign-in with no Main Pig offers the profile editor | Working |
| Pig moves into the current town as one new resident. Nothing else in the town changes. Saving again edits the same pig (same id) | Working |
| Header shows "Hi, name!" with the pig as avatar; menu: My Main Pig, Play as my pig, Find my pig, Move into this town, Sign out | Working |
| Play as my pig (uses Pig Life: walking, buildings, shifts, needs, XP) | Working |
| Persistence across refresh and browser restart on the same device (device record + town save) | Working |
| Account tables, ownership rules and save functions (`supabase/migrations/20261202012227_main_pig_characters.sql`) | Applied to the hosted Supabase project on 2026-12-01 and verified there (see `DATABASE_MIGRATION_HISTORY.md`) |
| Persistence across devices through the account tables | Database side verified. A real browser sign-in has not been tested yet. If the tables cannot be reached, the game keeps the pig on the device and in the town save |

The profile button now opens the editor on request, so the cloud town picker can finish first. Account changes close the previous player's editor. Each character matches its own saved citizen, and a legacy offline character keeps its citizen ID when its cached name and appearance match. A city membership is recorded after the cloud acknowledges a save containing that citizen.

## Not built yet

Wardrobe shop, buying or unlocking clothes, general named outfit presets, personal home assignment beyond Lexi’s cottage, additional character skills, relationship types beyond the town's existing friends, profile and statistics pages, account settings page, front/back/three-quarter views (the game draws pigs from the side), SQL Chat and RAG integration. Ordinary clothing is a starter item. The four founder items are free, one-time grants when the Lexi preset is selected.

## Data design

Account level (same in every town): `player_characters`, `character_appearance`, `character_interests`, `character_items`, `character_equipment`, with catalogs `pig_breeds`, `character_interest_catalog`, `wardrobe_items`.

City level: `character_city_memberships` links the character to a town and to the citizen id that represents it there. Home, job, position, friends and Pig Life progress stay with that citizen in the town save, as for every other pig. The citizen's `skin` (including the breed and outfit in `skin.look`) flows into `town_citizens.appearance` through the existing projection.

Rules enforced by the database:

- One Main Pig per player: partial unique index on `player_id`. Drafts count, so two tabs cannot create two.
- Players read only their own rows (Row Level Security). Clients cannot write the tables directly.
- All writes go through `save_main_pig(jsonb)` and `link_main_pig_to_town(uuid, bigint)`, which check `auth.uid()` and town ownership.
- A pig can only wear an item it owns, in that item's slot (composite foreign keys).
- The pig's birthday is a month and day only.

## Lexi Loughlin founder preset

Open **Settings → Lexi · Founder character** to preview and explicitly save Lexi, or choose her preset when editing a Main Pig. The default Silkie has champagne and cream flowing fur, her pink satin bow, gold cross necklace, gingham dress and pearl handbag. The card uses birthday September 28, favorite color ballet slipper pink, strawberries, pink hydrangeas, home office, her Business Genius skill and her signature line. The preset is optional and selecting it never renames or replaces an unrelated citizen.

Signed-out play writes the chosen profile to `localStorage['pigcity-main-pig:device-founder']` and the selected resident to the ordinary town checkpoint. The resident has one stable device identity, game citizen ID and tracking UUID. An account without an active Main Pig can explicitly link the device founder while she is present in the town. The operation retains her local ID, reserves it for the selected account, and upgrades her account UUID after cloud acknowledgement. A second account cannot adopt the reserved citizen, and the town refuses a second Lexi founder from a different identity. To play as her, use Pig Life or the profile menu. The resident card works offline and after reopen.

### Persistence and ownership

The versioned `character_presets` catalog stores Lexi’s fixed profile metadata, default configuration and 1,000 basis-point productivity skill. `player_characters.preset_code` is a nullable foreign key to the catalog. Selecting the preset updates the existing account character when present, or creates the normal single Main Pig. The appearance, favorite fields, traits and interests are held in the established account tables. `character_preset_wardrobe` maps the four special wardrobe items, and the existing `character_items` key prevents duplicate free grants. `character_preset_history` records actual selection/removal transitions with actor UUID and wall-clock time. It has owner-only RLS and no client insert/update/delete privilege. The public definition catalogs are readable and immutable to client roles.

`save_main_pig(jsonb)` validates a requested preset within its existing authorized transaction. Older clients omitting `preset_code` preserve the selected preset and its unsupported outfit slots. Explicit null removes the association; granted clothing remains owned. `link_main_pig_to_town` checks that the requested citizen belongs to the account’s accepted cloud town checkpoint and has the correct character UUID. Repeating a valid link retains its original membership timestamp.

The local citizen stores `preset_code`, `skin.look.preset_code`, `mainBirthday`, and versioned `presetProfile` preferences as a read-side copy of the account config. The checkpoint owns the local citizen's runtime state and the account owns the character config. September maps to simulation year day 9 while the profile displays the exact calendar date. The actual favorite snack uses the existing strawberries food code. Bow bounce, facial effects, held props and character animation remain runtime-only. The cottage and managed-business systems use explicit town-scoped relationships and their own contracts.

Her optional [personal cottage](FOUNDER_HOME.md) has nine furnished connected rooms, a one-bed reservation and playable home activities. Build it through her resident card in the Pigs panel after choosing her preset.

Migration `20261220055946_lexi_founder_preset.sql` is verified on isolated PostgreSQL, hosted staging and production. It makes no changes to existing town checkpoints. Preserve account data and selection history if a forward repair is required. A rollback after players have chosen the preset must retain the associations, wardrobe ownership and history until a compatible replacement is verified.

## Files

| File | Purpose |
|---|---|
| `assets/js/main-pig.js` | Catalog, validation, character → skin, safe placement in a town |
| `assets/js/pig-looks.js` | Breed coats, patterns, ears, clothes and accessories, called from `drawPig` |
| `assets/js/main-pig-ui.js` | Editor, header menu, account sync |
| `index.html` | Six hook calls in `drawPig`, eye color, and the `pigTown.character` bridge |
| `assets/cloud.js` | Hands the signed-in player to the Main Pig module |

## Tests

- `node scripts/test-main-pig.cjs`: validation, every breed x pattern x item draws, pigs without a look draw exactly as before, single stable citizen, database payload round trip.
- `electron scripts/test-main-pig-profile-browser.cjs`: separate account citizens and late requests, legacy identity, membership after a confirmed cloud save, Pig Life, sign-out and reload with a test account service.
- `node scripts/test-lexi-founder-db.cjs`: SQL/JS catalog parity, legacy payload compatibility, owner isolation, idempotent item grants and selection history, stable character UUID, accepted-checkpoint membership validation.
- `electron scripts/test-lexi-founder-browser.cjs`: full editor and resident card, signed-out save/reload, explicit same-citizen account adoption, unrelated account refusal and Pig Life.
- `scripts/test-main-pig-migration.sh`: on a throwaway PostgreSQL database, checks signed-out access, one pig per player after repeated saves, stable id, wardrobe and slot rules, direct writes refused, town ownership, a second player sees nothing, towns untouched.
- Browser run in Chrome against the real game with a stand-in for the account service that reports the tables as missing: onboarding opens, pig is created and placed, other pigs unchanged, edit keeps the same pig, reload keeps it without reopening onboarding, Play as my pig starts Pig Life, sign-out resets the header.
- Hosted database: checked in a rolled-back transaction as a signed-in player (see `DATABASE_MIGRATION_HISTORY.md`).
- Not tested: a real browser sign-in saving to the account; two real devices; the Mac app.

## Known limits

- The new pig is a resident without a reserved home, so a town at full housing shows one pig over capacity until another home is built.
- Renaming the pig from the town's pig panel is overwritten by the account name the next time the player signs in.
- A personality only changes town behavior where it matches an existing town trait (for example Cozy → Sleepy). Other personalities are stored but have no gameplay effect yet.
