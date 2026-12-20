# Pig City 🐹

A cozy guinea pig town builder. Build hutches, hay fields, water towers and veggie gardens, keep your pigs fed, watered and happy, and watch the town grow from a Pig Hamlet into a Pig Metropolis.

Founders: Toki, Mochi, Poke, Miso Soup and Masaki (who runs Masaki Capital). Build **Big Bronson Bank** in Job City and Bronson moves to town as its CEO.

**What's in town**
- 🗺️ City Journey: a 50-level development pathway from Tiny Settlement to Pig City Empire, drawn as a winding storybook road. Levels 1–10 are playable: meet real objectives (residents, homes, jobs, wages, services), claim rewards and unlock new buildings, furniture and ways to play. New towns choose Campaign or Sandbox. Existing towns are placed on the pathway in Legacy mode: nothing they could build before is locked, nothing is lost, and the mode can be switched back and forth. See [docs/CITY_PROGRESSION.md](docs/CITY_PROGRESSION.md)
- 🛒 **Grocery markets** with 1,510 workbook-derived products, departments, stock and reorder filters, personal grocery bags, and wholesale restocking. Select a market to manage stock, or shop in Pig Life. [Grocery market](docs/GROCERY_MARKET.md).
- 🗺️ **New town designs** offers five complete buildable island plans with preview maps, including Rosewood Gardens, Maple Market, Riverside Quays, Sunset Creatives and Capital Square, plus the classic Squeakville plan. [City layouts](docs/CITY_LAYOUTS.md).
- 🏝️ Build new island towns out in the water and connect them with bridges: drag from any island to another island, to town, or to the other town's strip by the highway, see a preview of the bridge and its cost, and it builds the shortest crossing over the water so cars can drive across, even onto islands without roads yet (pigs on unconnected islands take a little boat). Every island town gets its own tab next to Home Town and Job City, so you can jump straight to it
- 📐 Urban planning on 40×30 maps: pave your own roads and sidewalks, draw neighborhoods and zone them (Residential, Farm, Commercial, Industrial, Parkland, Downtown) for bonuses, and check service-coverage and happiness overlays
- 🏙️ An isometric 3D-style town on an island: drag to look around, scroll or pinch to zoom
- 🌊 Build Clover Coast: a lighthouse harbor with a marina, seafood shop, beach home, ferry visitors, coastal jobs and tourism income
- 🚶 Explore Home Town and Job City in Street View. Walk with the on-screen arrows, WASD, or the arrow keys. Hold Shift to run, choose **Go inside** near a door, and use **Exit Street View** or Esc to return to the overhead map.
- 🌊 Build Clover Coast: a lighthouse harbor with a marina, seafood shop, beach home, ferry visitors, coastal jobs and tourism income
- 🌸 Seasons, weather and day/night: rain speeds up gardens, winter slows the hay, lanterns and fireflies light up the night
- 🐹 Pig personalities: every pig has a trait (Foodie, Sleepy, Zoomies, Brainy…), a favorite snack, a best friend and a birthday party
- 🏙️ Job City: a downtown map with Wheek Tech HQ, the Hay Factory, Sushi Spot and more. Pigs drive their own cars to work every morning and home after 5pm
- 📊 Jobs Dashboard: who's working, who's on the road, earnings by workplace and a daily income chart
- 💰 Big Bronson Bank: the top bank in Pig City and the tallest skyscraper in Job City, with a gold crown, a vault, the best-paying jobs in town and CEO Bronson at the big mahogany desk
- 📈 PCSE (Pig City Stock Exchange): trade six pig companies with big charts, a ticker tape, a portfolio donut and a newswire
- 🏢 Go inside every Job City business: coder desks at Wheek Tech, a hay conveyor belt, a sushi conveyor, a car showroom and a PCSE trading floor with the live market board
- 🌉 The bridge links Home Town and Job City, so you can watch pigs drive between towns
- 🏡 Sims-style houses: every castle has real rooms (living room, kitchen, bedroom, bathroom, playroom) with walls up / cutaway / down, per-room wallpaper and floors, kitchen and bath furniture, and pigs who walk room to room and sleep in their beds
- 🛋️ Room view: click any room to step inside a sticker-style room box and decorate it, with bedroom, kitchen, sweets & café and wall decor stickers, wall trims (wainscot, scallops), checker and gingham floors
- 🏗️ Builder mode: pigs take a break and time stops so you can pick up any building and move it somewhere else (press B, Esc to cancel). Workers and residents follow their buildings
- 🔄 Turn furniture to face either way: press R (or the Turn button) before placing, or use the 🔄 Turn tool on furniture already in the room
- ⛶ Big map mode: a much bigger map window, plus a full-width toggle
- 🏰 Castle interiors: go inside any castle, pick wallpaper and floors, and place beds, hidey huts, couches and fairy lights. Cozy rooms keep pigs happy, and they sleep in their beds at night
- 🎺 Town events like the Hay Festival, Pig Parade and Market Boom
- 🎢 Squealtopia, a full pig theme park, with a special fan-made hello for the Six Flags team
- 🎨 Emma's Creative Studio and The Emma Gallery: scheduled lessons, working artists, collectible procedural artwork, commissions, exhibitions and charity auctions
- ⏩ Pause / 1× / 2× / 3× speed, sound effects with mute, and a quick how-to-play guide

Play: https://lexiloughlin.github.io/pig-city/

## Database development

Follow the [database-first repository instructions](AGENTS.md) and [feature checklist](FEATURE_IMPLEMENTATION_CHECKLIST.md). The [coverage audit](DATABASE_COVERAGE_AUDIT.md) describes what is stored today. See the [master architecture](MASTER_DATABASE_ARCHITECTURE.md), [migration history](DATABASE_MIGRATION_HISTORY.md), and [roadmap](DATABASE_EXPANSION_ROADMAP.md) before changing or deploying the schema.

## Mac app

Pig City can also run as a Mac app built with Electron. It comes in two separate builds: a local dev app, and a sandboxed Mac App Store build.

```bash
npm install
npm start          # play it in a Mac window
npm run dist:dev   # build Pig City Dev.dmg for your own Mac
```

The App Store build, signing, and the remaining Apple account steps are in [docs/MAC_APP_STORE.md](docs/MAC_APP_STORE.md). What changed for the sandbox is in [docs/SANDBOX_AUDIT.md](docs/SANDBOX_AUDIT.md).

## AI helper

The in-game helper uses PostgreSQL full-text search over the curated player guide and database documentation. Each answer can show its retrieved passages and generation steps. Guide questions work without signing in. Town context is optional, requires a linked cloud save, and is sent to Anthropic only when the player opts in. SQL Chat adds authenticated plain-English questions over a fixed set of owner-scoped reports; it displays the parameterized SQL template and results without executing model-written SQL. See [RAG assistant setup and privacy](docs/RAG_ASSISTANT.md) and [SQL Chat safety and data scope](docs/SQL_CHAT.md) for behavior and deployment status. The migrations and function are deployed to staging only; live model tests and production deployment remain pending.

## Gameplay database

The active offline database, automatic Supabase syncing, exports and query examples are described in [Gameplay tracking](docs/GAMEPLAY_TRACKING.md). Older account/database prototypes are archived under `docs/legacy/`; they are not loaded by the game.

## Repository guide

- Start with [the feature checklist](FEATURE_IMPLEMENTATION_CHECKLIST.md) before implementing or releasing a feature.
- Where the code lives: `index.html` (markup), `assets/css/game.css` (styles), `assets/js/game-core.js` (main game script), `assets/js/app-shell.js` (layout chrome) and the feature modules in `assets/js/`. See [Source files](AGENTS.md#source-files) and the [app shell rules](AGENTS.md#page-layout-app-shell).
- Current database truth: [coverage audit](DATABASE_COVERAGE_AUDIT.md), [architecture](MASTER_DATABASE_ARCHITECTURE.md), [ERD](MASTER_ERD.md), [data dictionary](DATA_DICTIONARY.md), and [migration history](DATABASE_MIGRATION_HISTORY.md).
- Gameplay and platform guides: [documentation index](docs/README.md).
- Current development evidence: [development log](DEVELOPMENT_LOG.md).
- Historical session reports and old setup guides are labeled in-place; they are not current implementation instructions.
