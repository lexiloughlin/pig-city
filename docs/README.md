# Pig City documentation index

This index is the navigation point for the documentation that remains in its original location.

## Start here

| Need | Document |
| --- | --- |
| Run or publish the game | [Project README](../README.md) |
| Implement a feature | [Feature checklist](../FEATURE_IMPLEMENTATION_CHECKLIST.md) |
| Understand stored gameplay state | [Database coverage audit](../DATABASE_COVERAGE_AUDIT.md) |
| Change the schema | [Database architecture](../MASTER_DATABASE_ARCHITECTURE.md), [ERD](../MASTER_ERD.md), and [data dictionary](../DATA_DICTIONARY.md) |
| Review completed and pending migrations | [Migration history](../DATABASE_MIGRATION_HISTORY.md) |
| See current development evidence | [Development log](../DEVELOPMENT_LOG.md) |

## Active gameplay and platform guides

- [Gameplay tracking](GAMEPLAY_TRACKING.md): local telemetry, desktop SQLite, cloud synchronization, exports, and queries.
- [Main Pig](MAIN_PIG.md): account-level character behavior and persistence.
- [Real towns](REAL_TOWNS.md): published real-town profiles and simulation mapping.
- [City framework](CITY_FRAMEWORK.md) and [chunk loading](CHUNK_LOADING.md): map and performance architecture.
- [Interior pilot](INTERIOR_PILOT.md): workplace interiors.
- [Mac App Store](MAC_APP_STORE.md) and [sandbox audit](SANDBOX_AUDIT.md): packaging and Apple sandbox behavior.
- [Art asset manifest](ART_ASSET_MANIFEST.md): generated and authored visual assets.

## Economy reference

The numbered [economy phase documents](ECONOMY_PHASE2.md) describe design and implementation phases. Files named `economy_v2_*.sql` and `economy_phase2_projection.sql` are design/prototype SQL, not Supabase migrations. Deployable, authoritative SQL lives only under `supabase/migrations/`.

## Historical material

- Root files labeled **Historical snapshot** describe earlier sessions. Their claims reflect the date and implementation at that time.
- [Legacy account and tracking prototypes](legacy/README.md) are retained for reference and are not loaded by the game.
- [Prompt archive](prompts/2026-12-01-master-development-instructions.md) records earlier AI instructions; [AGENTS.md](../AGENTS.md) is the current repository policy.

No historical labeling in this index changes runtime behavior, save formats, migrations, or stable entity identifiers.
