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
