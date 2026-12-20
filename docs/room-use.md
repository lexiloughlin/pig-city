# Resident furniture use

Inside a home, enter a room and clear the build tool. During the day tap a supported furniture tile to invite an awake resident. The selected resident gets priority. Idle residents can also choose a piece while the interior is running. The activity label and timer appear on arrival.

The runtime catalog matches existing game definitions and explicit aliases to furniture types from the City guide. The type supplies capacity and action. The action supplies simulated duration (at least two simulation seconds for visibility). Each available user reserves an adjacent floor tile. Routing respects occupied footprints and the shared doors in planOf. Sleeping, moving the target or removing it cancels the activity. Pig Life's directly controlled character is excluded.

Only the transient housePigs rendering map holds routes and timers. They clear on leaving the interior. No new saved item types, household keys, tables, currency, consumables, XP or durable history are created. Existing placement, ownership, spending and save rules remain authoritative. These are ambient actions, not a second reward system. A visual cooking activity does not create food. Additional cosmetic variants still require art and a stable placement mapping.

Run node scripts/test-room-use.cjs and node scripts/test-game-bugs.cjs. The tests load the actual furniture definitions, workbook data and houseTick function in isolation. Browser cloud restore tests are outside this runtime-only change.
