# Pig City on phones

Runtime-only layout and gestures. The panel state and orientation belong to the current window. Graphics preferences use the existing device settings. No new entity, reward, event, schema, migration, authorization or synchronization changes. Reviewed assets/cloud.js and the authenticated restore_town contract in 20261207030158_validated_town_restore.sql. Existing local saves and version checks remain authoritative for their respective paths. Cache Storage holds public app files only. No hosted database changes or live account tests.

Serve over HTTPS under its own directory. Open in Safari and use Share → Add to Home Screen, or choose Install in Chrome. Open the installed app online first. Wait for Offline ready in Settings before going offline. An installed app may have separate storage. Sign in and choose the intended cloud town before playing on another device. Avoid editing on two devices at once. Reconnect and verify cloud save status before switching devices. Offline storage can be evicted. Export a backup before clearing site data.

## Controls and maintenance

Swipe the places, supply and build rows sideways. Pick a tool to collapse the build drawer. Drag or pinch the map, hold on a pig or building with no tool selected to inspect it, or use ↻ to rotate a placement. Use the thumbstick in Pig Life and the directional pad in Street View. Settings offers Performance (30 fps), Balanced and High detail. Small touch devices default to Performance unless you already chose a mode.

After staging new assets, run `node scripts/mobile-cache.cjs` whenever the app changes. Commit mobile-cache.js alongside the changed files. The new worker downloads the entire version before activation. Close old game tabs and reopen to use updates.

Serve this directory on an unused localhost port in a clean browser profile and visit /scripts/test-mobile.html. This runs a disposable local game. Do not use an origin containing a real town. Verify that all checks pass, then stop the server and open the root URL in the same browser. Physical iPhone/Android installation, multitouch, and a two-device signed-in restore still need testing before release.

Verified in desktop Safari with phone-sized frames (390×844, 320×568, 568×320, 430×932), desktop restoration at 1280×800, and cold navigation with the localhost server unavailable. Page and tracking tests passed. Full npm test reaches a pre-existing duplicate furniture_definitions relation in the economy migrations (20261202030606 and 20261204030000). No migration changes in this branch.
