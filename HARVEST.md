# Home for the Harvest

Choose Games → Home for the Harvest. For standalone play, download assets/Home-for-the-Harvest.html and open it in a modern browser. The file contains the entire game, including drawings. Choose Berry patch, then a plot marked +2. A day passes only on a valid action. Collect four friends, make four pies, save eight berries and host the party. Aim for 24 days for gold or 30 for silver. Bronze has no deadline.

## Separate progression

The existing city_progression tables and policies in migration 20261207032459 describe owner-scoped towns. This puzzle has no real town, account, shared items or transferable XP. Its fictional resource changes and level rewards are derived by replay in a separate local game. No SQL, cloud RPC, hosted changes or new town schema apply.

Each run uses a device-local v1 journal under pigcity-harvest-standalone-v1. Log order is game time, each decision records an action, optional plot and wall time. The local player is the only actor. Reload validates moves. Undo removes the last decision. Start over discards the run after confirmation and keeps the best day. Storage failure falls back to session play. A stale tab rejects writes when it sees another version. Use one tab. Local file storage may vary by browser and does not transfer between downloads and the hosted game.

Run node scripts/test-harvest.cjs for a simulated control test. No physical-device, hosted or cloud verification. Regenerate mobile-cache.js with node scripts/mobile-cache.cjs after further asset edits.
