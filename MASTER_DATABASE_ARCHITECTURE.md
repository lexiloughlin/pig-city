# Pig City database architecture

PostgreSQL is the target authority for cloud-backed persistent gameplay. Today the playable cloud save is a versioned snapshot in `public.towns.state`. That snapshot and its restore history remain necessary while the game migrates one domain at a time. The telemetry database measures what happened in the current client simulation. A telemetry event alone does not authorize a change to gameplay or balances.

## Persistence layers

| Layer | Current role | Direction |
| --- | --- | --- |
| Supabase Auth and `players` | Identity and owned town access | Keep authentication and owner checks at the database boundary. |
| `towns` and `town_versions` | Versioned cloud checkpoints, optimistic conflict detection and restore | Preserve old clients, loads, exports and restoration. When a domain becomes relational, derive its checkpoint fields from the authoritative rows. |
| `town_citizens`, `town_resource_balances` and `town_population_summary` | Additive relational projections of accepted cloud checkpoints | Use owner-scoped analytics now and promote verified domains to relational writes in a later cutover. |
| `town_buildings` | Checked-in, locally tested projection migration over tracked buildings in accepted checkpoints; not deployed | Read current tracked placement without inventing legacy IDs. Add district/island/property relationships only after those entities and their migrations are designed. |
| `corporate_tower_definitions` and `town_corporate_towers` | Static, versioned catalogue of 30 corporate tower building types and an owner-scoped security-invoker view joining them to `town_buildings` | Definitions are configuration (authenticated read-only, no client writes). Instances stay in the checkpoint and `town_buildings`; no second writer. Interiors are runtime layouts keyed by `building_type`. |
| `location_definitions`, `town_locations`, `town_location_buildings` and Clover Coast tourism events | Normalized read projection of coastal state and trigger-derived idempotent history | Preserve `towns.state` as the writer. Use stable island/building UUIDs until property and financial commands become authoritative. |
| `location_definitions`, `town_locations`, `town_location_buildings` and Clover Coast tourism events | Normalized read projection of coastal state and a trigger-derived copy of idempotent tourism history | Preserve `towns.state` as the writer. Use stable island/building UUIDs until location, property and financial commands become authoritative. |
| `town_ledger_transactions`, `town_ledger_entries` and `town_resource_movements` | Checked-in local-only first market command and checkpoint-restore adjustments; PGlite tested, not deployed or UI-integrated | Treat as a narrow operation only. Whole-checkpoint saves and other client balance writers remain; keep the checkpoint authoritative until reconciliation, offline retries and the domain cutover are complete. |
| `town_accounts` and `pigcity_private.economy_account_definitions` | Checked-in, PGlite-tested account identities for town wallet and system counterparties; not deployed and contain no balances | Keep account identity separate from balance authority. Ledger postings reference a town-scoped account; add resident and business accounts only with verified entity ownership and source-specific settlement operations. |
| `gameplay_towns`, `gameplay_events` and reporting views | Client-reported, owner-scoped observations and action history | Keep observations separate from authoritative commands and audited ledger entries. |
| Browser IndexedDB / Electron SQLite | Durable local gameplay event history and sync queue | Keep offline history and retry using stable message IDs. |
| Browser localStorage / Electron town JSON | Playable offline save and recovery | Keep cache, runtime checkpoints and an offline intent queue for domains that support offline actions. |
| Hosted `city_shares` | A separately published city snapshot. RLS restricts direct owner access, while the link RPC exposes a selected share by ID. | Keep shared copies separate from private save and accounting authority. |
| Legacy `player_games` and pig tables | Historical schema with archived client and documentation | Preserve records and verify provenance before mapping them to current towns. |

See [the gameplay tracking documentation](docs/GAMEPLAY_TRACKING.md), [cloud save migration](supabase/migrations/20261103000000_cloud_saves.sql) and [coverage audit](DATABASE_COVERAGE_AUDIT.md).

## Identity and ownership

- Use `towns.id` and its owner as the cloud-save tenant. Telemetry uses a separate tracking town UUID and a primary key of `(player_id, town_id)`. Treat these IDs as separate even if values happen to match. Require an explicit, verified ownership mapping before joining them.
- Pig numeric IDs are local game references. Existing tracking IDs can identify pigs and buildings through a rename or move. New persistent objects need a stable instance ID when they are created. When a legacy snapshot lacks one, allocate it deterministically from its original identity in that save, then persist it. Future moves and edits reuse that ID.
- Use same-town composite foreign keys for references between residents, homes, workplaces, businesses, inventories and objects. A valid entity ID by itself does not authorize access from a different city. Definitions can be shared across towns under separate catalog keys.
- Keep game time, wall-clock occurrence time and database receipt time distinct. Save ordering uses version or sequence under concurrency. Simulation time can rewind on restore.

## Authority, history and configuration

| Data | Target system |
| --- | --- |
| Static definitions | Versioned catalogs for buildings, items, roles, crops, products and mini-games. Each record has a stable code and a ruleset reference. |
| Cloud gameplay state | Normalized town-scoped tables with keys, validity checks and explicit ownership. Copy a legacy snapshot field into a relational representation during migration and identify which representation owns writes. |
| Durable history | Append-only domain events for meaningful actions. Use command IDs or stable natural observation keys to deduplicate retries. Include actor, affected entities, simulation time and relevant configuration version. |
| Economic effects | Shared atomic coin and resource commands with exact amounts, balanced money postings and explicitly named resource sources or sinks. |
| Configuration | Versioned economic rules identified on material events and transactions. Historical amounts remain reproducible after a rule changes. See [Economy configuration](ECONOMY_CONFIGURATION.md). |
| City progression | Versioned level, objective, unlock, reward and XP-source definitions (`city_*` tables, `definition_version`). Per-town progression is projected from the accepted checkpoint by `sync_city_progression`, which recomputes metrics and XP and labels each completed level `server_verified` or `client_reported`. Development XP is derived from marks (highest values reached), so there is no separately writable XP balance. See [City progression](docs/CITY_PROGRESSION.md). |
| Derived analytics | Owner-scoped SQL views for existing records. Materialize only when traffic justifies it and the owner boundary still holds. |
| Checkpoints and visual metadata | JSONB for versioned recovery checkpoints, appearance parameters and genuinely flexible metadata. Keep camera transforms, particle effects and per-frame animation in memory. |

## First relational foundation

Hosted Supabase stores `public.town_citizens` and `public.town_resource_balances` scoped by the cloud `towns.id`. Each citizen row describes current identity, appearance metadata, needs and location map from the accepted save. Each resource row stores an exact numeric amount for coins, hay, water or vegetables. The invoker-security `public.town_population_summary` view reports current population under the same owner boundary. The checked-in `town_buildings` migration adds a similar local-only read projection for tracked buildings; it is not deployed and does not change write authority. The checked-in market migration defines a server-priced purchase RPC, balanced receipts and restore adjustments. A later local-only migration adds town-scoped account identities and a foreign key from ledger postings; it does not add balances, change write authority, or connect either operation to gameplay. [Database migration history](DATABASE_MIGRATION_HISTORY.md).

A private trigger refreshes the projections in the cloud save transaction, and the migration backfills existing checkpoints. The save and restore RPCs remain the browser interface. Browser gameplay uses the same local runtime. This is a relational read model derived from an accepted checkpoint. The client-authoritative resource balances are suitable for snapshot reporting, while audited accounting and command authority are separate roadmap items. Existing telemetry and share flows stay independent.

Resident lifetime activity uses the existing append-only event log. The game records terminal police and fire responses and attributable spending after the existing gameplay outcome. One action ID survives journal delivery and cloud retries. The owner-scoped `gameplay_pig_activity` view validates the shape of existing and new events at read time, using an index on owner, telemetry town, resident and event order. Checkpoint restore preserves previously recorded history. The pig profile merges local and available cloud activity by event ID, keeping offline play and the separate tracking-history export and import. Active calls, vehicle routes and effects stay in memory. [Resident activity schema](DATA_DICTIONARY.md#gameplay_pig_activity).

## Save and command contracts

1. Load a known checkpoint and, once a domain is authoritative, its relational state at a recorded version. Hydrate a local runtime model for rendering, motion and UI.
2. Group dirty records or queued intents by ownership and town. Submit on reliable action boundaries or through a bounded autosave batch. Reuse the same idempotency keys after a timeout or lost acknowledgment.
3. A command validates identity, ownership, expected version, payload and domain invariants in a transaction. Lock affected accounts or inventory rows in a consistent order for spend and transfer operations. One commit applies state changes, histories and receipts together. A retry with the same key and payload returns the previous receipt. The same key with a different payload is an error.
4. Mark a local write synchronized after acknowledgment. A stale save version or rejected command leaves the local intent recoverable. Resolve structural conflicts explicitly. Rebase economic commands only when their semantics are still valid. For example, recheck funds before retrying a purchase on a newer balance.
5. Preserve explicit restore and import semantics. Restore publishes a new current version. Do not infer new financial or historical transactions from a snapshot rewind. For ledger-backed domains, reconcile through authorized adjustments or explicit branching before permitting historical restores. The local market migration records only observed differences between adjacent checkpoints when a purchase ledger already exists; deployment and restore behavior remain unverified against Supabase.

## Required economy cutover contract (not implemented)

The town snapshot remains the only write authority for its economy until every writer for that balance domain has a validated command path. The market RPC is only a local, tested first slice; do not expose it to gameplay while `save_town` can still replace its balances.

- Reconcile a legacy save once from its accepted checkpoint into normalized account and inventory state. Record only explicit opening balances, with provenance and a stable idempotency key. Do not invent historical wages, purchases, harvests, or resource movements.
- Persist offline economic commands separately from observational telemetry and atomically with the local save or with a recoverable prepare/commit protocol. Each command needs a stable operation ID, town sequence, actor and source entity, command kind, ruleset version, simulation time, and exact payload. Keep an unacknowledged command recoverable after restart, timeout, conflict, or rejection.
- Use source-specific server handlers. Derive prices, costs, rewards, quantities, and eligibility from server-owned definitions and validated source state; never accept a generic client-supplied balance delta as authority. A successful command atomically changes account/inventory state, its related gameplay entity, the ledger or movement history, its idempotency receipt, and the compatible checkpoint projection.
- Replay queued commands in town order. An identical retry returns its original receipt; a reused operation ID with changed content fails. Revalidate commands against current state after a version conflict. Preserve a rejected local command and surface the conflict rather than silently dropping it or marking it synchronized.
- During a domain cutover, make the relational rows the sole write authority. Generate compatibility fields in the checkpoint from those rows, and prevent ordinary checkpoint saves or restores from overwriting them. A restore affecting money or stock must be an explicit, authorized reconciliation transaction.
- Keep offline gameplay available. Offline effects remain local until their commands are accepted; only operations that the server can validate and replay may synchronize into cloud-authoritative state. Keep unsupported offline operations local and report the gap rather than accepting arbitrary client results.

The current cloud save RPC and tracking batch RPC are distinct. The cloud save RPC keeps the last 20 versions plus the newest version per day within the most recent 30 days. Action history has no checked-in time-based retention policy. Set a measured, published policy for raw history, aggregates and backups before pruning. Keep idempotency records long enough for the longest supported offline retry window.

## Security and observability

Use Supabase Auth, table and column grants as appropriate, RLS with owner validation, and secure RPCs with narrow execution grants. Prefer invoker security where the transaction does not need supplemental privileges. A trigger or routine that needs elevated table access needs a fixed search path, fully qualified object names, and a documented audit of callers and inputs. Keep service-role keys on trusted infrastructure. Do not use user-editable auth metadata for authorization. Test policies as authenticated owners, other authenticated players and unauthenticated callers. Keep administrative analytics distinct from player-scoped access. [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).

Index common town-scoped filters and foreign-key access patterns. Measure batch size, transaction latency, sync conflicts and failures. Treat version mismatches, malformed old saves and ownership mismatches as distinct cases. Keep gameplay responsive without a network call on each rendered frame. [PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html).

The repository contains the exact `city_shares` migration recorded on hosted Supabase. The ten additional production registry versions absent from this workspace were recovered without changing hosted history; the current local and production migration lists match. A restore-verified production backup was completed before rollout. The four assistant/SQL Chat migrations and Edge Function are deployed to staging and production, and the production 13-source documentation index is populated. An anonymous production guide request generated a cited answer without town context; signed-in ownership checks remain outstanding. [Database migration history](DATABASE_MIGRATION_HISTORY.md), [ERD](MASTER_ERD.md), [data dictionary](DATA_DICTIONARY.md), and [migration roadmap](DATABASE_EXPANSION_ROADMAP.md).

## RAG assistant

The checked-in assistant migration adds curated public gameplay and database documentation chunks with a GIN-indexed English `tsvector`, a narrow anonymous/authenticated search RPC, and a service-role-only transactional replacement RPC for indexing. PostgreSQL full-text ranking retrieves passages; no embeddings or vector extension are used. The UI exposes retrieved evidence and the Anthropic generation step. A separate owner-scoped RPC reads only a limited current summary from `towns`, `town_citizens` and `town_resource_balances`; it cannot mutate gameplay or read another owner's town. The existing checkpoint remains authoritative.

Anthropic is called only from the Supabase Edge Function. Guide answers are available without sign-in; current town context requires a valid Auth JWT, a verified owned cloud town and an explicit client opt-in. The conversation is kept in page memory and is not stored. A short-lived internal table stores HMAC quota keys and counts, not raw IPs, prompts, answers or town context. [Assistant setup and verification status](docs/RAG_ASSISTANT.md). The migration and function are deployed to staging and production. Staging retrieval and model response passed; the production corpus is indexed and catalog/grants passed checks, but live request/auth checks remain pending.

## SQL Chat

SQL Chat extends the same assistant UI and Edge Function with authenticated plain-English report selection. The model can select only one of four fixed reports over the current town overview, citizens/current needs, and resource balances. Server code validates the structured report and row limit, displays a parameterized SQL template, then invokes the checked-in `pigcity_sql_chat_report` invoker RPC with bound values. The RPC explicitly validates `towns.player_id = auth.uid()`, relies on existing RLS, has a fixed search path, rejects unknown reports, and limits result rows to 25. Model-authored SQL is never executed.

This is a runtime-only query interaction: no schema stores conversations, prompts, SQL, or query results. It has no gameplay write or economic authority. The model receives the question for report selection, not the town rows or results. The source rows are projections of the last accepted cloud checkpoint, and must not be described as unsaved local state, a ledger, or historical telemetry. The migration and function are deployed to staging and production; actual production owner-isolation verification remains a release gate. [SQL Chat behavior and validation](docs/SQL_CHAT.md).

### Mayor checkpoint projection

The owner-only security-invoker view `town_mayor_status` reads the Mayor policy and decision history from `towns.state.mayorV1`. Policy, home levels, coins and supplies commit through the existing versioned checkpoint path. The local game works offline. A checkpoint restore restores its policy and decision history together.
