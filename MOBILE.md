# Pig City Mobile

This mobile edition is built from the latest main branch (including the newer grocery catalog, island layouts, founder features, and resident economy). It is intentionally a separate development branch, not a replacement for the published game.

## Play on a phone

- Tap **Menu** for Pig Life, games, newspaper, help, mail, sign-in and audio controls.
- Swipe the Places and Resources rows horizontally. Pinch the map to zoom, drag to pan, or use the map buttons. Cancel the current tool before panning/zooming when a paint tool is active.
- Tap a pig/building or hold still on it for a moment to inspect. Use the map's rotate and cancel buttons instead of keyboard shortcuts.
- Tap a build category to open the drawer. Select a tool to collapse it and give the map back its space. Use the bottom Pigs, Goals, Town and Settings tabs to open a panel; tap Back to map to return.
- Use the thumbstick in Pig Life, or the existing directional pad in Street View. Portrait and landscape layouts adapt to small screens. Touch devices default to Performance graphics (30 fps), unless a device preference already exists.

When this branch has its own HTTPS preview, open it in Safari (iPhone) or Chrome (Android). Use Share → Add to Home Screen on iPhone or the browser's Install/Add to Home Screen option on Android. Open online once and check Settings for Offline ready before going offline. The public assets download is roughly 16 MB. The existing cloud save requires internet. Installed browsers or different origins may have separate local saves; export a backup and sign in/select the intended cloud town before using another device. Avoid concurrent editing of one town; reconnect and verify save status before switching.

## Data and security

Runtime-only layout and gestures; no new gameplay domain, persisted fields, reward, history, schema, database migration, ownership changes or new write authority. Existing town saves, stable identities, economy, and save/sync contracts remain untouched. Camera, drawer/menu state and movement are transient; existing layout and graphics preferences remain device-only. The service worker caches only explicitly enumerated public files, never cloud requests, private town saves, or auth callbacks. No hosted database or live game was changed.

## Maintenance and verification

Regenerate `mobile-cache.js` using `node scripts/mobile-cache.cjs` after staging application assets. Commit the regenerated cache. The worker only activates a complete asset version; close old tabs and reopen to pick up an update. The cache generator's `--check` mode rejects stale manifests.

Run `npm run test:page`, `node scripts/mobile-cache.cjs --check`, and the existing desktop app-shell regression plus `npx electron scripts/test-mobile-browser.cjs` (on Linux use `xvfb-run -a npx electron --no-sandbox ...`). The mobile test uses isolated throwaway browser storage and a loopback server with cloud requests blocked. It covers portrait and landscape sizes, map/toolbar fit, drawers, reachability, gestures, offline asset caching and reload, and desktop restoration. Physical iPhone/Android installation and authenticated two-device restore still require real-device testing prior to publishing.
