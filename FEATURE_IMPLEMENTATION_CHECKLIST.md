# Pig City feature implementation checklist

Work through these gates in order. Link evidence from the feature change, and record an explicit reason for any item that does not apply.

| Gate | Evidence to keep |
| --- | --- |
| A. Design | Gameplay behavior, persistent fields, entity dependencies, economy effects, meaningful events, future connections |
| B. Inspect | Current Supabase and repository objects, reuse decisions, source of truth, ownership and schema drift |
| C. Model | PKs, FKs, constraints, indexes, timestamps, owner/city scope and RLS design |
| D. Migrate | Versioned SQL, isolated migration and rollback tests, old-save backfill, duplicate/reconciliation checks, authorized target and actual deployment result |
| E. Backend | Validated transaction/RPC contract, authorization, retry and conflict semantics, dirty-write and offline boundaries |
| F. Frontend | Gameplay and UI integrated through that contract, rendering free of per-frame database queries |
| G. History | Meaningful state changes and balanced financial/resource movements, deduplicated and retained as documented |
| H. Verify | Existing and new saves, refresh, restart, sign-out/in, second device where available, failed/retried/concurrent writes, cross-owner isolation, unrelated regressions |
| I. Document | Coverage, schema and ERD, dictionary, migrations, dependencies, economy, supported queries and remaining gaps |

**Release gate.** A feature with missing required persistence, security, history, restore, or validation remains incomplete. State whether checks ran locally, in staging, or in production. Do not claim remote deployment or cross-device verification from a local test.

## Clover Coast evidence (checked-in feature)

| Gate | Evidence |
| --- | --- |
| A. Design | 12×12 coastal island with lighthouse, marina, seafood shop and beach home; bridge/ferry access; staffed visitor payments; stable location/building UUIDs; `location_built`, `tourism_visit`, `customer_payment` history. |
| B. Inspect | Reuses `G.islands`/`G.hoods`, building/job/visitor systems, `towns.state` and `gameplay_events`; no second save writer introduced. |
| C. Model | Migration defines versioned `location_definitions`, town/location composite identities, building projections, event projection, checks, indexes, RLS and owner grants. |
| D. Migrate | `20261208065000_clover_coast.sql`; complete migration chain, old checkpoints, RLS, idempotent event inserts and cross-owner isolation passed on PGlite PostgreSQL 19.0. Not deployed to staging or production. |
| E. Backend | Trigger projection runs in the accepted checkpoint transaction; gameplay event trigger derives history from the existing ingestion path; direct client table writes are revoked. |
| F. Frontend | `CloverCoast` blueprint, construction button, custom renderers, jobs, beach home, visitor revenue, island tab, backup and duplicate prevention. Save schema advanced to 8. |
| G. History | Stable action/event IDs preserve retries. Cumulative revenue remains checkpoint state; tourism history is an observed projection and not an independent ledger. |
| H. Verify | Full Node/PGlite suite, save schema tests, and Electron construction/render/revenue/reload test passed locally. Cloud deployment, sign-out/in, and another-device restore are unavailable and remain release gaps. |
| I. Document | Coverage audit, architecture, ERD, dictionary, dependency map, roadmap, economy, queries and migration history updated. |

**Local completion status.** Gameplay and isolated-database behavior are complete locally. Hosted release remains incomplete until the migration is applied to an authorized target and cross-device restore/security checks run there.

## Daily Wheek (events log reuse)

| Step | Result |
|---|---|
| Inspect | Existing append-only log, idempotent ingestion and RLS found; extended, not duplicated |
| Design and migration | `event_types`, `v_daily_headlines`; rollback noted; hosted apply pending approval |
| Backend and frontend | `daily-wheek.js` writer, "📰 Wheek" panel with archive by day, classifieds, pig of the week |
| Tests | `test-daily-wheek.cjs`, `test-daily-wheek-db.cjs`, headless screenshot |
| Not done | Hosted migration, two-device cloud check, weather box, stored issues (derived instead) |

## Power grid

| Step | Result |
|---|---|
| Design and database | `energy_sources`, views, rollback noted; hosted apply pending approval |
| Logic | `power-grid.js`: supply, demand, priority shedding, battery, daily plant costs, billing with grace, late and owed amounts |
| Frontend | Power tab (5 plants), grid panel with 24-hour chart, enable and turn-off |
| Tests | `test-power-grid.cjs` (30-day conservation), `test-power-grid-db.cjs`, headless 30-day run and screenshots |
| Not done | Building power-status chip and map overlay, darkened windows, Mayor Energy card, hosted migration, two-device check |

## Pig hospital

| Step | Result |
|---|---|
| Design and database | `hospital_levels`, event types, two views, rollback noted; hosted apply pending approval |
| Logic | `pig-hospital.js`: dispatch (walk inside coverage, ambulance outside), nearest free bed, waiting line, sickest-first, patient records |
| Frontend | Hospital panel shows beds, coverage, town records and latest patients; popups for waiting, ambulance, check-in |
| Daily Wheek | "leaves the hospital healthy", "waits for a free hospital bed", "An ambulance fetches {pig}" |
| Tests | `test-pig-hospital.cjs`, `test-pig-hospital-db.cjs`, Daily Wheek tests, headless run with 5 sick pigs and 3 beds |
| Not done | Staff effect on healing, hospital fees, hosted migration, two-device check |

## Pig school

| Step | Result |
|---|---|
| Design and database | `school_levels`, event types, two views, rollback noted; hosted apply pending approval |
| Logic | `pig-school.js`: opening hours, teaching quality from teachers on duty, walk or school bus by coverage, seats and full-class counting, grades, one-time graduation |
| Frontend | School panel (seats, teachers, quality, records, top pupils); pig panel shows "In class", grade and Graduate; popups and a graduation toast |
| Daily Wheek | "{pig} graduates from school", "The schoolhouse is full today" |
| Tests | `test-pig-school.cjs`, `test-pig-school-db.cjs`, Daily Wheek tests, headless run with 6 jobless pigs, 4 seats |
| Not done | School bus drawn on the map, graduates earning more (kept out so wages stay unchanged), per-grade lessons, hosted migration, two-device check |
