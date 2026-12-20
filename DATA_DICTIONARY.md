# Data Dictionary

The existing public schema below was checked against live Supabase catalog metadata on November 25, 2026. The catalog check read definitions, constraints, indexes and access policies. New objects are marked with their verification status. Schema ownership and data quality are separate concerns.

All relations below are in `public` unless shown otherwise. SQL Auth tables are managed by Supabase. A type shown as `uuid` does not imply a reference. Foreign keys are listed with actual definitions. Primary and unique indexes are included where present.

## Active cloud and telemetry tables

### `players`

Current cloud identity linked to Supabase Auth. Player owns the profile through `id = auth.uid()`. A signup trigger inserts the profile. `deleted_at` marks a deletion request. An automatic 30-day purge was not identified in audited SQL.

**Retention.** Retain through account life, then cascade from Auth deletion. The hosted profile migration added the nullable `updated_at` field the existing trigger expects. Existing rows keep a null timestamp until their next update. [Migration history](DATABASE_MIGRATION_HISTORY.md).

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | — |
| `display_name` | `varchar(40)` | Yes | — |
| `created_at` | `timestamptz` | No | `now()` |
| `deleted_at` | `timestamptz` | Yes | — |
| `updated_at` | `timestamptz` | Yes | Set on update by the profile trigger. |

**Keys and constraints.** `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `players_pkey`.

**Access policies.** UPDATE for public, SELECT for public under the ownership rules above.

### `towns`

Current cloud checkpoint. This is the active persistence path for gameplay. `version` is the optimistic save revision. `schema_version` is a schema metadata field with a default of 1. Current saves carry the actual client format separately in the checkpoint. Counts and integer coins are save-list metadata. Owner is `player_id`. RPCs check the expected revision. A trigger limits new towns per player to 10.

**Retention.** Retain the current copy until explicit town or account deletion. Keep existing clients and snapshots compatible during relational cutover.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `player_id` | `uuid` | No | — |
| `name` | `varchar(40)` | No | `'Pig City'::character varying` |
| `state` | `jsonb` | No | — |
| `version`, `schema_version` | `integer` | No | `1` |
| `pig_count`, `building_count`, `coins` | `integer` | No | `0` |
| `device` | `varchar(10)` | Yes | — |
| `created_at`, `updated_at` | `timestamptz` | No | `now()` |

**Keys and constraints.** `CHECK (((device)::text = ANY ((ARRAY['web'::character varying, 'mac'::character varying])::text[])))`, `CHECK ((pg_column_size(state) <= ((50 * 1024) * 1024)))`, `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `towns_pkey`, `towns_player_updated`.

**Access policies.** INSERT for public, DELETE for public, SELECT for public, UPDATE for public under the ownership rules above.

### `town_versions`

Historical cloud checkpoints used by Restore. Access follows the parent town. The first version is created by trigger. An ordinary save creates a version and restore adds another version rather than editing the source.

**Retention.** On cloud saves, keep 20 latest versions plus each day's newest version for the most recent 30 days. Town deletion cascades.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `bigint` | No | Identity |
| `town_id` | `uuid` | No | — |
| `version` | `integer` | No | — |
| `state` | `jsonb` | No | — |
| `reason` | `save_reason` | No | `'autosave'::save_reason` |
| `saved_at` | `timestamptz` | No | `now()` |

**Keys and constraints.** `FOREIGN KEY (town_id) REFERENCES towns(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`, `UNIQUE (town_id, version)`.

**Indexes.** `town_versions_pkey`, `town_versions_town_id_version_key`, `town_versions_town_saved`.

**Access policies.** INSERT for public, DELETE for public, SELECT for public under the ownership rules above.

### `gameplay_towns`

Registry for local-first tracking towns. Recording can start before any cloud save exists. Owner is `player_id` and the tracking identifier is scoped to that player. The tracking UUID may differ from a cloud save ID and is not a foreign key to `towns`.

**Retention.** Remove only through authorized account cleanup or an explicit tracking-retention migration. Account deletion cascades.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `player_id`, `town_id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | `now()` |

**Keys and constraints.** `FOREIGN KEY (player_id) REFERENCES auth.users(id) ON DELETE CASCADE`, `PRIMARY KEY (player_id, town_id)`.

**Indexes.** `gameplay_towns_pkey`.

**Access policies.** INSERT for authenticated, SELECT for authenticated under the ownership rules above.

### `gameplay_events`

Append-only client-reported observations and actions. `game_day` is the game-clock day. `game_time` is simulation elapsed time. `occurred_at` is client wall time and `received_at` is ingestion wall time. Parent ownership is enforced by the composite gameplay town key. Deterministic registration and daily snapshot keys keep the first observed state. Action IDs are idempotency keys for the sync RPC.

**Retention.** No automatic history pruning was identified. Restoring an older save leaves history intact. Account or tracking-town deletion cascades.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `player_id`, `town_id` | `uuid` | No | — |
| `event_id`, `kind` | `text` | No | — |
| `entity_id` | `text` | Yes | — |
| `game_day` | `integer` | No | — |
| `game_time` | `double precision` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `received_at` | `timestamptz` | No | `now()` |
| `data`, `payload` | `jsonb` | No | — |

**Keys and constraints.** `CHECK ((jsonb_typeof(data) = 'object'::text))`, `CHECK (((length(event_id) >= 1) AND (length(event_id) <= 240)))`, `CHECK ((game_day >= 1))`, `CHECK (((game_time >= (0)::double precision) AND (game_time < ('1000000000000000'::numeric)::double precision)))`, `CHECK (((length(kind) >= 1) AND (length(kind) <= 60)))`, `CHECK ((pg_column_size(payload) <= 100000))`, `FOREIGN KEY (player_id, town_id) REFERENCES gameplay_towns(player_id, town_id) ON DELETE CASCADE`, `PRIMARY KEY (player_id, event_id)`.

**Indexes.** `gameplay_events_entity`, `gameplay_events_pkey`, `gameplay_events_town_day`.

**Access policies.** INSERT for authenticated, SELECT for authenticated under the ownership rules above.

### `city_shares`

The game's public link feature uses a separately published snapshot with owner-managed direct table access. Read-only link retrieval uses `get_shared_city(p_id uuid)`, which is available to anonymous callers with the published snapshot ID. The function returns only the published name, state and creation time. Private town data and published snapshots have separate lifecycles. [Recovered sharing migration](supabase/migrations/20261115003103_shared_city_snapshots.sql).

**Retention.** Explicit unpublish or account deletion. No timed retention rule was identified.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `owner_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `state` | `jsonb` | No | — |
| `created_at` | `timestamptz` | No | `now()` |

**Keys and constraints.** `CHECK (((char_length(name) >= 1) AND (char_length(name) <= 80)))`, `CHECK ((octet_length((state)::text) <= 2000000))`, `FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `city_shares_owner_created_idx`, `city_shares_pkey`.

**Access policies.** SELECT for authenticated, INSERT for authenticated, DELETE for authenticated under the ownership rules above.

## Normalized checkpoint projections

These relations are defined by [the first normalization migration](supabase/migrations/20261126020013_normalize_town_citizens_and_resources.sql). The trigger maintains them from the last accepted cloud checkpoint. These relations were exercised against local PostgreSQL 17.5 and 19.0 through PGlite. The new migration was not applied to the hosted project. This scope does not make snapshots authoritative for wages, individual balances or resource movements. The projection rewrites neither the original JSON nor the save history.

### `town_citizens`

Current resident directory, projected from the `pigs` array. The town-scoped `citizen_id` comes from the simulation ID. It is an integer from 0 through the largest safe JavaScript integer. Names and coordinates are not identifiers. A valid `tracking_id` is optional and can be used with separately established tracking-town lineage. The migration uses the first occurrence of a duplicate numeric ID and ignores missing or invalid IDs. `map` comes from `loc`, with Home Town as the legacy default.

| Columns | SQL type | Nullable | Default or range |
| --- | --- | --- | --- |
| `town_id` | `uuid` | No | FK to `public.towns(id)` with cascade delete |
| `citizen_id` | `bigint` | No | 0–9,007,199,254,740,991 |
| `tracking_id` | `uuid` | Yes | — |
| `name`, `trait` | `text` | Yes | — |
| `appearance` | `jsonb` | Yes | Object metadata from `skin` |
| `age_game_seconds` | `numeric` | Yes | Nonnegative simulation seconds |
| `health`, `happiness`, `food`, `water` | `numeric` | Yes | 0–100 |
| `map` | `text` | Yes | `home`, `city` or `park` |
| `created_at`, `updated_at` | `timestamptz` | No | `now()`. Updates only when projected values change. |

**Keys and access.** Primary key and index `(town_id, citizen_id)`. RLS and SELECT grant give authenticated owners read access by parent town. Ordinary clients have no direct writes.

**Retention.** Current rows are removed when the resident is absent from the accepted checkpoint or the owning town is deleted. Save history remains in `town_versions` and separate historical observations remain in `gameplay_events`. This projection does not record birth or departure events.

### `town_buildings`

Current tracked building instances projected from the accepted `towns.state` checkpoint. The migration is checked in and tested on disposable PostgreSQL through PGlite; it has not been applied to staging or production. It is a read model, not an authoritative property registry, construction ledger, or source for historic costs.

| Columns | SQL type | Nullable | Default or range |
| --- | --- | --- | --- |
| `town_id` | `uuid` | No | FK to `public.towns(id)` with cascade delete |
| `tracking_id` | `uuid` | No | Existing checkpoint identity; no database identity is fabricated |
| `building_type` | `text` | No | 1–100 characters |
| `map` | `text` | No | `home`, `city` or `park` |
| `x`, `y` | `numeric` | No | Within JavaScript's safe integer magnitude |
| `level` | `integer` | No | 1–1000; missing or invalid values project as level 1 |
| `rotation` | `smallint` | Yes | 0–3 |
| `district_id` | `bigint` | Yes | Checkpoint reference only; no relational district FK |
| `created_at`, `updated_at` | `timestamptz` | No | `now()`; update only when projected values change |

**Keys and access.** Primary key `(town_id, tracking_id)` and index `(town_id, map, building_type)`. RLS scopes authenticated SELECT to the owner of the parent cloud town. Anonymous access and direct client writes are revoked. Duplicate tracking UUIDs in a checkpoint use the first valid occurrence in home/city/park order.

**Projection and retention.** The trigger and initial backfill read `buildings`, `city` and `park.rides` from accepted checkpoints in the same transaction. Rows without a valid existing tracking UUID or usable type and coordinates are omitted; loading an old cloud checkpoint through the game may assign its existing deterministic tracking ID, which is projected after a later accepted save. Rows absent from the latest usable checkpoint are removed. Checkpoint history remains in `town_versions`; existing observations remain in `gameplay_events`. No construction date, cost, ownership, island relation, or demolition event is inferred.

### `town_resource_balances`

Observed town-wide stock from the checkpoint. Numeric quantities preserve the fractional precision submitted with the save. Missing, invalid and negative resource values do not produce rows. This is neither an independently writable inventory nor a balanced ledger.

| Columns | SQL type | Nullable | Default or range |
| --- | --- | --- | --- |
| `town_id` | `uuid` | No | FK to `public.towns(id)` with cascade delete |
| `resource` | `text` | No | `coins`, `hay`, `water` or `veg` |
| `quantity` | `numeric` | No | Finite and nonnegative |
| `created_at`, `updated_at` | `timestamptz` | No | `now()`. Updates only when quantity changes. |

**Keys and access.** Primary key and index `(town_id, resource)`. Authenticated owners receive SELECT via parent-town RLS. Ordinary clients have no direct writes.

**Retention.** Replace or remove current balances when an accepted checkpoint changes them. Previously observed values remain in `town_versions` and telemetry where captured. The projection does not record production, consumption, transfers or expenses.

### `town_population_summary`

Invoker-rights reporting view with `town_id uuid`, `resident_count bigint`, `average_happiness numeric` and `average_health numeric`. A town with no projected residents has no row. Averages omit invalid or unknown measurements and are null when none are valid. Authenticated callers see only the underlying citizen rows allowed by RLS.

### Clover Coast projection tables (`20261208064000`, checked in only)

- `location_definitions`: versioned shared location definitions. Columns are `code text PRIMARY KEY`, `name text NOT NULL`, `category text NOT NULL`, `version integer NOT NULL`, `required_building_types text[] NOT NULL`, `is_active boolean NOT NULL`, plus creation/update timestamps.
- `town_locations`: one accepted island instance per `(town_id, map, location_id)`. It stores a stable optional `tracking_id uuid`, `definition_code`, name, coordinates and dimensions. The cloud `town_id` is a foreign key; RLS exposes only owned towns. `location_id` remains town-local for compatibility with existing saves.
- `town_location_buildings`: current Clover Coast buildings keyed by `(town_id, map, location_id, building_key)`. It stores stable tracking UUID, type, coordinates, level 1–3, projected cumulative revenue and customer count. A foreign key scopes the row to its projected location; ordinary clients cannot write.
- `town_location_tourism_events`: idempotent derived history keyed by `(player_id, event_id)`. A trigger on the existing `gameplay_events` append path records `location_built`, `tourism_visit` and `customer_payment` rows with game time, wall-clock time, location UUID and observed amount. It references `auth.users` and optionally the cloud town.

### Corporate tower tables (`20261208070000`, checked in only)

- `corporate_tower_definitions`: static catalogue, one row per tower. Columns: `code text PRIMARY KEY` (`^[a-z]{3,30}$`), `building_type text NOT NULL UNIQUE` (must equal `'ct_' || code`), `name text`, `sector text` (checked list), `silhouette text` (glass, setback, twin, slant, spire, brick, round, stepped, dome), `floors integer` (3–40), `build_cost integer`, `job_title`, `job_pay`, `job_every`, `job_slots integer[3]` (non-decreasing, 1–12 per level), `main_color`/`accent_color` (`#rrggbb`), `interior_wall`/`interior_floor` smallint 0–9, `sort_order integer UNIQUE`, `version integer`, `is_active boolean`, `created_at`/`updated_at timestamptz`. RLS: authenticated users read active rows; no client writes. Mirrors `assets/js/corporate-towers.js`; a test fails if they drift.
- `town_corporate_towers` (view, `security_invoker`): joins `town_buildings` to the catalogue for the signed-in owner's towns: tower code and name, sector, silhouette, floors, job title, job slots at the building's level, map, coordinates, level, rotation and timestamps. It is derived, never a stored total.
- `town_location_tourism_history`: invoker-rights read view over the owner-scoped tourism event table.

The accepted `towns.state` checkpoint remains the only gameplay write authority. The projection never manufactures an opening sale or a financial posting.

The helpers in `pigcity_private` validate numeric checkpoint values, project accepted snapshots, and bridge the existing save trigger to the projection. The schema and functions are unavailable to ordinary API roles.

## Market purchase ledger (local migration only)

The following objects are defined by the checked-in [`20261208063000_market_purchase_ledger.sql`](supabase/migrations/20261208063000_market_purchase_ledger.sql). The migration passed the disposable PGlite suite but is not deployed. The RPC is not connected to the Market UI, offline purchase intents are not synchronized, and the legacy whole-checkpoint save still accepts client balance changes. This is the first narrow economic operation, not a complete or authoritative town ledger.

### `town_accounts` and `pigcity_private.economy_account_definitions`

The checked-in [`20261208064000_town_account_registry.sql`](supabase/migrations/20261208064000_town_account_registry.sql) adds town-scoped account identities for ledger postings. It is PGlite tested, not deployed, and does not store balances or change the checkpoint's write authority.

`public.town_accounts` has:

| Columns | SQL type | Nullable | Default or range |
| --- | --- | --- | --- |
| `town_id` | `uuid` | No | FK to `towns(id)` with `ON DELETE CASCADE` |
| `account_code` | `text` | No | FK to the private account definition |
| `owner_kind` | `text` | No | `town`, `system`, `resident` or `business`; must match its definition |
| `owner_key` | `text` | No | 1–160 characters; town accounts use their own town UUID, system accounts use their account code |
| `currency_code` | `text` | No | Currently `coin`; must match its definition |
| `created_at` | `timestamptz` | No | `clock_timestamp()` |

**Keys and access.** Primary key `(town_id, account_code)`, composite FK `(account_code, owner_kind, currency_code)` to the account definition, and index `(town_id, owner_kind, owner_key)`. Authenticated owners have SELECT through RLS; anonymous callers and ordinary client writes are denied. A trigger seeds the active town/system account identities for each new town, and the migration backfills existing towns.

`pigcity_private.economy_account_definitions` contains the server-owned `account_code`, `owner_kind`, `currency_code`, `active` flag and description. It has a primary key on `account_code`, unique `(account_code, owner_kind, currency_code)`, and no access for `public`, `anon` or `authenticated`. The initial definitions are `town_wallet`, `market_supplier` and `checkpoint_restore_adjustment`.

The migration adds a restrictive composite FK from `town_ledger_entries(town_id, account_code)` to `town_accounts`, so a posting cannot reference an unregistered account. The registry identifies accounts only; current balances, opening-value reconciliation, resident/business account backfill, and a complete set of source-specific commands remain future work.

### `town_ledger_transactions`

Idempotent receipts for the first validated market purchase operation and explicit balance adjustments made when restoring a checkpoint after at least one ledger transaction. No historic purchases or missing checkpoint deltas are inferred.

| Columns | SQL type | Nullable | Default or range |
| --- | --- | --- | --- |
| `town_id`, `transaction_id` | `uuid` | No | Town-scoped composite primary key; transaction ID defaults to `gen_random_uuid()` |
| `operation_id` | `uuid` | No | Unique within a town; retry identity |
| `actor_id` | `uuid` | Yes | FK to `auth.users(id)` with `ON DELETE SET NULL`; required for market purchases |
| `kind` | `text` | No | `market_purchase` or `checkpoint_restore_adjustment` |
| `product_code` | `text` | Yes | Required only for market purchases |
| `resource` | `text` | Yes | `hay`, `water` or `veg`; required only for purchases |
| `quantity`, `amount` | `numeric` | Yes | Positive finite resource quantity and coin price; required only for purchases |
| `ruleset_version` | `integer` | No | Positive |
| `expected_version`, `result_version` | `integer` | No | Expected revision positive; result must be greater |
| `simulation_time` | `numeric` | Yes | Nonnegative and less than 10^15 |
| `occurred_at`, `recorded_at` | `timestamptz` | No | `clock_timestamp()` |
| `receipt` | `jsonb` | No | Object containing the operation result and applicable restore deltas |

**Keys and access.** Primary key `(town_id, transaction_id)`, unique `(town_id, operation_id)`, FK to `towns(id)` with cascade delete, and index `(town_id, occurred_at DESC)`. Authenticated owners can read through RLS; ordinary clients cannot insert, update or delete.

### `town_ledger_entries`

Exact coin postings attached to a ledger transaction. The purchase and restore RPC paths insert offsetting entries; there is no cross-row constraint enforcing balance for privileged direct writes.

| Columns | SQL type | Nullable | Default or range |
| --- | --- | --- | --- |
| `town_id`, `transaction_id` | `uuid` | No | Composite FK to `town_ledger_transactions`; cascade delete |
| `line_number` | `smallint` | No | Positive |
| `account_code` | `text` | No | `town_wallet`, `market_supplier` or `checkpoint_restore_adjustment` |
| `amount` | `numeric` | No | Finite and nonzero; debit/credit sign is preserved |
| `created_at` | `timestamptz` | No | `clock_timestamp()` |

**Keys and access.** Primary key `(town_id, transaction_id, line_number)`, index `(town_id, account_code, created_at)`, owner-only authenticated SELECT, no ordinary client writes.

### `town_resource_movements`

Resource quantity changes tied to a ledger transaction. Sources and destinations identify market supply, town stock, or a checkpoint restore adjustment.

| Columns | SQL type | Nullable | Default or range |
| --- | --- | --- | --- |
| `town_id`, `transaction_id` | `uuid` | No | Composite FK to `town_ledger_transactions`; cascade delete |
| `line_number` | `smallint` | No | Positive |
| `resource` | `text` | No | `hay`, `water` or `veg` |
| `quantity` | `numeric` | No | Positive finite amount |
| `source`, `destination` | `text` | No | `market_supply`, `town_stock` or `checkpoint_restore_adjustment`; must differ |
| `simulation_time` | `numeric` | Yes | Nonnegative and less than 10^15 |
| `occurred_at` | `timestamptz` | No | `clock_timestamp()` |

**Keys and access.** Primary key `(town_id, transaction_id, line_number)`, index `(town_id, resource, occurred_at DESC)`, owner-only authenticated SELECT, no ordinary client writes.

### `pigcity_private.market_supply_catalog`

Server-owned, non-public price catalog seeded with the current Market button bundles: 5 hay for 10 coins, 5 water for 6, and 3 vegetables for 12. Each row has a stable `product_code`, resource, positive whole-number quantity and price, positive `ruleset_version`, and `active` flag. Direct access is revoked from `public`, `anon`, and `authenticated`; pricing is read only by the purchase RPC.

### `purchase_town_market_supply`

Authenticated-only `SECURITY DEFINER` RPC with a fixed empty search path. It validates the caller-owned cloud town, expected save revision, idempotency key, server catalog product, available projected coins and supported numeric bounds. One transaction updates the versioned checkpoint and writes a receipt, balanced coin entries, and a resource movement. Identical retries return the saved receipt; altered payloads, stale versions, insufficient funds, invalid products, and non-owner access fail explicitly. Local gameplay remains unchanged until client/offline synchronization and all legacy balance writers have a safe transition.

The private restore trigger compares only the immediate pre-restore checkpoint with the restored version and records nonzero coin/resource deltas if ledger history already exists. It does not fabricate earlier purchase history. The checked-in restore routine validates checkpoint shape; omitted or nonnumeric values are not interpreted as zero-flow evidence.

## Assistant objects

The RAG definitions below are in [the assistant migration](supabase/migrations/20261208043100_rag_assistant.sql). The SQL Chat RPC is in [the following migration](supabase/migrations/20261208050000_sql_chat_reports.sql). Both migrations are applied to staging and production. The production corpus is indexed from the 13-source allowlist; live retrieval and signed-in ownership checks remain to be verified.

### `pigcity_knowledge_chunks`

Curated, public gameplay and database documentation passages for full-text retrieval. It contains no player or town data. The indexer replaces a source's chunks in one transaction. Raw table access is revoked; documentation search is exposed through `search_pigcity_knowledge` to `anon` and `authenticated`.

| Columns | SQL type | Nullable | Default or range |
| --- | --- | --- | --- |
| `source_path` | `text` | No | Curated `docs/` Markdown or root documentation/SQL path |
| `chunk_index` | `integer` | No | Nonnegative source-local order |
| `heading` | `text` | No | 1–160 characters |
| `content` | `text` | No | 1–6,000 characters |
| `search_vector` | `tsvector` | No | Generated from heading/content with English stemming |
| `indexed_at` | `timestamptz` | No | `now()` |

**Keys and indexes.** Primary key `(source_path, chunk_index)`, GIN index `pigcity_knowledge_chunks_search`.

**Ownership and retention.** Public curated content, not town-owned. Replace a source when re-indexed; no player conversation history is stored.

**Deployment status.** Production schema and RPCs are installed, and the 13-source allowlist has been indexed. Verify live retrieval and owner-scoped town context before enabling the feature.

### `pigcity_assistant_rate_limits`

Internal quota buckets used by the Edge Function. `subject_hash` is an HMAC of either an authenticated user ID or the request's observed client IP; the raw IP and user ID are not stored in this table.

| Columns | SQL type | Nullable | Default or range |
| --- | --- | --- | --- |
| `subject_hash` | `text` | No | 64 lowercase hexadecimal characters; primary key |
| `window_started_at` | `timestamptz` | No | Set by the quota RPC |
| `request_count` | `integer` | No | Positive |
| `updated_at` | `timestamptz` | No | `now()` |

**Indexes and access.** Primary key and `pigcity_assistant_rate_limits_updated`. RLS is enabled, and direct access is revoked from `public`, `anon` and `authenticated`. Only the server-side service role can execute `consume_pigcity_assistant_quota`.

**Retention.** Expired buckets are deleted after 24 hours by the quota RPC. No prompts, answers, town summaries or raw IPs are stored.

### Assistant RPCs

`search_pigcity_knowledge(text, integer)` is a bounded public search over curated game and database documentation chunks using English PostgreSQL full-text matching weighted by term rarity. `replace_pigcity_knowledge_chunks(text, jsonb)` atomically replaces one source and is executable only by `service_role`. `pigcity_assistant_town_context(uuid)` is an invoker-security, authenticated-owner-only read of town metadata, balances, up to 40 current resident summaries and grouped building types; it returns null for a missing or non-owned town. The follow-up grant makes `towns` readable to authenticated callers under existing owner RLS. The RPC does not expose full save JSON or change the save source of truth. No embeddings or vector extension are configured.

### `pigcity_sql_chat_report(uuid, text, integer)`

Defined in [the SQL Chat migration](supabase/migrations/20261208050000_sql_chat_reports.sql), deployed to staging and production. This `STABLE SECURITY INVOKER` function returns JSONB containing the selected report key and bounded row array. Its inputs are a cloud `towns.id`, one of `overview`, `residents`, `resident_needs`, or `resources`, and a row limit from 1 through 25. It returns null when the authenticated caller does not own the requested cloud town and raises on invalid report names/limits.

**Access and safety.** Execute is revoked from `public` and `anon`, and granted to `authenticated`. The function uses an empty search path, explicit `towns.player_id = auth.uid()` predicates and existing owner RLS. Each report is a fixed SQL branch; it accepts no SQL expression, table, column, filter, or sort supplied by a caller or model. The report uses the accepted cloud checkpoint projections. It does not save prompts, generated previews, results, or chat history.

## Retained legacy tables

### `player_games`

Legacy JSON saves with ancillary game metadata. Owner policy follows `player_id`. The active client uses `towns` and `town_versions`.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `player_id` | `uuid` | No | — |
| `email` | `text` | No | — |
| `name` | `text` | Yes | `'My Town'::text` |
| `description` | `text` | Yes | — |
| `state` | `jsonb` | No | — |
| `platform` | `text` | No | `'web'::text` |
| `app_version` | `text` | Yes | `'1.0.0'::text` |
| `pig_count`, `building_count`, `play_time_minutes`, `game_progress_percent`, `achievements_unlocked` | `integer` | Yes | `0` |
| `coin_total` | `bigint` | Yes | `0` |
| `last_played`, `created_at`, `updated_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`, `UNIQUE (player_id, name)`.

**Indexes.** `idx_player_games_email`, `idx_player_games_last_played`, `idx_player_games_player_id`, `player_games_pkey`, `player_games_player_id_name_key`.

**Access policies.** DELETE for public, INSERT for public, UPDATE for public, SELECT for public under the ownership rules above.

### `player_stats`

Legacy per-account counters and preferences. Owner reads and updates their own row. The active client does not use these figures to calculate game progression.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `player_id` | `uuid` | No | — |
| `email` | `text` | No | — |
| `total_games_created`, `total_games_deleted`, `total_pigs_raised`, `total_buildings_built`, `total_minutes_played`, `games_exported`, `games_imported`, `challenges_completed`, `marriages_arranged`, `islands_created`, `highest_population`, `play_sessions` | `integer` | Yes | `0` |
| `total_coins_earned` | `bigint` | Yes | `0` |
| `achievements` | `jsonb` | Yes | `'[]'::jsonb` |
| `favorite_building`, `favorite_pig` | `text` | Yes | — |
| `preferred_platform` | `text` | Yes | `'web'::text` |
| `created_at`, `updated_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`, `UNIQUE (player_id)`.

**Indexes.** `idx_player_stats_player_id`, `player_stats_pkey`, `player_stats_player_id_key`.

**Access policies.** UPDATE for public, SELECT for public under the ownership rules above.

### `game_save_history`

Legacy game snapshots. RLS is enabled. The hosted catalog shows no ordinary-user table policy. Historic compatibility storage.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `game_id`, `player_id` | `uuid` | No | — |
| `version` | `integer` | No | `1` |
| `state` | `jsonb` | No | — |
| `change_summary`, `platform` | `text` | Yes | — |
| `created_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `game_save_history_pkey`, `idx_game_save_history_game_id`.

**Access policies.** RLS enabled with no policies listed.

### `player_devices`

Legacy device records with owner read/update. Not the current Electron or web tracking identity store.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `player_id` | `uuid` | No | — |
| `device_id` | `text` | No | — |
| `device_name`, `device_type`, `os`, `browser`, `ip_address` | `text` | Yes | — |
| `last_active`, `created_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`, `UNIQUE (player_id, device_id)`.

**Indexes.** `idx_player_devices_player_id`, `player_devices_pkey`, `player_devices_player_id_device_id_key`.

**Access policies.** UPDATE for public, SELECT for public under the ownership rules above.

### `sync_logs`

Legacy client synchronization operation logs with owner read/insert. Local-first sync uses event acknowledgments elsewhere.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `player_id` | `uuid` | No | — |
| `device_id`, `action`, `source_device`, `target_device`, `status` | `text` | Yes | — |
| `game_id` | `uuid` | Yes | — |
| `details` | `jsonb` | Yes | — |
| `created_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `idx_sync_logs_player_id`, `sync_logs_pkey`.

**Access policies.** INSERT for public, SELECT for public under the ownership rules above.

### `game_shares`

Legacy sharing records for `player_games`. RLS is enabled. The hosted catalog shows no ordinary-user table policy. The active client uses `city_shares`.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `game_id`, `owner_id` | `uuid` | No | — |
| `shared_with_email`, `share_token` | `text` | Yes | — |
| `share_type` | `text` | Yes | `'view'::text` |
| `expires_at` | `timestamptz` | Yes | — |
| `created_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `FOREIGN KEY (owner_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`, `UNIQUE (share_token)`.

**Indexes.** `game_shares_pkey`, `game_shares_share_token_key`, `idx_game_shares_token`.

**Access policies.** RLS enabled with no policies listed.

### `pigs`

Legacy pig properties and counters. Owner policy follows `player_id`. The legacy name uniqueness rule is scoped to game. Current game identities come from saved resident IDs and tracking UUIDs. Home/workplace/spouse/best-friend UUID fields lack corresponding foreign keys in this table.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `game_id`, `player_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `age_in_days`, `birthday`, `salary_per_shift`, `shifts_worked`, `treats_received` | `integer` | Yes | `0` |
| `birth_date`, `last_fed`, `last_watered`, `last_petted`, `created_at`, `updated_at`, `last_activity` | `timestamptz` | Yes | `now()` |
| `skin`, `favorite_snack`, `job`, `home_room_name`, `favorite_furniture`, `bedding_type`, `last_location` | `text` | Yes | — |
| `personality` | `jsonb` | Yes | — |
| `best_friend_id`, `workplace_id`, `home_building_id`, `spouse_id` | `uuid` | Yes | — |
| `current_shift_status` | `text` | Yes | `'idle'::text` |
| `happiness_level` | `integer` | Yes | `50` |
| `happiness_history`, `owned_furniture`, `home_decor_items`, `family_members`, `offspring`, `location_history`, `activities` | `jsonb` | Yes | `'[]'::jsonb` |
| `earnings_total`, `earnings_today`, `investment_total`, `dividends_received` | `bigint` | Yes | `0` |
| `stocks_owned` | `jsonb` | Yes | `'{}'::jsonb` |
| `is_married` | `boolean` | Yes | `false` |
| `marriage_date` | `timestamptz` | Yes | — |
| `health_status` | `text` | Yes | `'healthy'::text` |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`, `UNIQUE (game_id, name)`.

**Indexes.** `idx_pigs_game_id`, `idx_pigs_health`, `idx_pigs_job`, `idx_pigs_name`, `idx_pigs_player_id`, `pigs_game_id_name_key`, `pigs_pkey`.

**Access policies.** DELETE for public, INSERT for public, UPDATE for public, SELECT for public under the ownership rules above.

### `pig_achievements`

Legacy pig milestones and reward metadata. Legacy pig tracking. The checked-in policy authorizes by its own `player_id` and relies on individual references to game, pig and player. Those constraints do not establish that the references have the same owner.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `pig_id`, `game_id`, `player_id` | `uuid` | No | — |
| `achievement_type`, `title` | `text` | No | — |
| `description` | `text` | Yes | — |
| `reward_coins` | `integer` | Yes | `0` |
| `achieved_at`, `created_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `FOREIGN KEY (pig_id) REFERENCES pigs(id) ON DELETE CASCADE`, `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `idx_pig_achievements_game_id`, `idx_pig_achievements_pig_id`, `idx_pig_achievements_type`, `pig_achievements_pkey`.

**Access policies.** INSERT for public, SELECT for public under the ownership rules above.

### `pig_health_log`

Legacy health and treatment observations. Legacy pig tracking. The checked-in policy authorizes by its own `player_id` and relies on individual references to game, pig and player. Those constraints do not establish that the references have the same owner.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `pig_id`, `game_id`, `player_id` | `uuid` | No | — |
| `health_status`, `condition`, `treatment_given`, `notes` | `text` | Yes | — |
| `treatment_effective` | `boolean` | Yes | — |
| `recorded_at`, `created_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `FOREIGN KEY (pig_id) REFERENCES pigs(id) ON DELETE CASCADE`, `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `idx_pig_health_log_pig_id`, `idx_pig_health_log_status`, `pig_health_log_pkey`.

**Access policies.** INSERT for public, SELECT for public under the ownership rules above.

### `pig_work_log`

Legacy intended shift observations. Legacy pig tracking. The checked-in policy authorizes by its own `player_id` and relies on individual references to game, pig and player. Those constraints do not establish that the references have the same owner. Defaults for efficiency and earnings do not constitute measured gameplay.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `pig_id`, `game_id`, `player_id` | `uuid` | No | — |
| `workplace_type` | `text` | No | — |
| `shift_start`, `created_at` | `timestamptz` | Yes | `now()` |
| `shift_end` | `timestamptz` | Yes | — |
| `earnings`, `customers_served` | `integer` | Yes | `0` |
| `efficiency_percent` | `integer` | Yes | `100` |
| `shift_mood` | `text` | Yes | — |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `FOREIGN KEY (pig_id) REFERENCES pigs(id) ON DELETE CASCADE`, `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `idx_pig_work_log_pig_id`, `idx_pig_work_log_shift_start`, `pig_work_log_pkey`.

**Access policies.** INSERT for public, SELECT for public under the ownership rules above.

### `pig_care_log`

Legacy feed, water, pet and related care observations. Legacy pig tracking. The checked-in policy authorizes by its own `player_id` and relies on individual references to game, pig and player. Those constraints do not establish that the references have the same owner.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `pig_id`, `game_id`, `player_id` | `uuid` | No | — |
| `care_type` | `text` | No | — |
| `food_type`, `location` | `text` | Yes | — |
| `pig_happiness_before`, `pig_happiness_after` | `integer` | Yes | — |
| `recorded_at`, `created_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `FOREIGN KEY (pig_id) REFERENCES pigs(id) ON DELETE CASCADE`, `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `idx_pig_care_log_pig_id`, `idx_pig_care_log_type`, `pig_care_log_pkey`.

**Access policies.** INSERT for public, SELECT for public under the ownership rules above.

### `pig_genealogy`

Legacy parent references and inherited traits. Legacy pig tracking. The checked-in policy authorizes by its own `player_id` and relies on individual references to game, pig and player. Those constraints do not establish that the references have the same owner.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `pig_id`, `game_id`, `player_id` | `uuid` | No | — |
| `parent_1_id`, `parent_2_id` | `uuid` | Yes | — |
| `generation` | `integer` | Yes | `1` |
| `breed_characteristics` | `jsonb` | Yes | — |
| `created_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `FOREIGN KEY (parent_1_id) REFERENCES pigs(id) ON DELETE SET NULL`, `FOREIGN KEY (parent_2_id) REFERENCES pigs(id) ON DELETE SET NULL`, `FOREIGN KEY (pig_id) REFERENCES pigs(id) ON DELETE CASCADE`, `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `idx_pig_genealogy_parent_1`, `idx_pig_genealogy_parent_2`, `idx_pig_genealogy_pig_id`, `pig_genealogy_pkey`.

**Access policies.** INSERT for public, SELECT for public under the ownership rules above.

### `pig_building_relationships`

Legacy pig residence, workplace and visit records. Building identifiers are strings with no FK. Legacy pig tracking. The checked-in policy authorizes by its own `player_id` and relies on individual references to game, pig and player. Those constraints do not establish that the references have the same owner.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `pig_id`, `game_id`, `player_id` | `uuid` | No | — |
| `building_type`, `building_game_id`, `relationship_type` | `text` | No | — |
| `start_date` | `timestamptz` | Yes | `now()` |
| `end_date` | `timestamptz` | Yes | — |
| `notes` | `text` | Yes | — |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `FOREIGN KEY (pig_id) REFERENCES pigs(id) ON DELETE CASCADE`, `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`, `UNIQUE (pig_id, building_game_id, relationship_type)`.

**Indexes.** `idx_pig_building_relationships_pig_id`, `pig_building_relationships_pig_id_building_game_id_relation_key`, `pig_building_relationships_pkey`.

**Access policies.** INSERT for public, SELECT for public under the ownership rules above.

### `pig_statistics_history`

Legacy historical pig measurements. Legacy pig tracking. The checked-in policy authorizes by its own `player_id` and relies on individual references to game, pig and player. Those constraints do not establish that the references have the same owner.

**Retention.** There is no timed retention job in the audited SQL. Preserve this history pending an explicit retention decision.

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` |
| `pig_id`, `game_id`, `player_id` | `uuid` | No | — |
| `happiness`, `treats_received`, `shifts_worked`, `age_in_days` | `integer` | Yes | — |
| `earnings_total`, `earnings_today` | `bigint` | Yes | — |
| `health_status` | `text` | Yes | — |
| `snapshot_date`, `created_at` | `timestamptz` | Yes | `now()` |

**Keys and constraints.** `FOREIGN KEY (game_id) REFERENCES player_games(id) ON DELETE CASCADE`, `FOREIGN KEY (pig_id) REFERENCES pigs(id) ON DELETE CASCADE`, `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE`, `PRIMARY KEY (id)`.

**Indexes.** `idx_pig_statistics_history_pig_id`, `idx_pig_statistics_history_snapshot`, `pig_statistics_history_pkey`.

**Access policies.** INSERT for public, SELECT for public under the ownership rules above.

## Existing reporting views

`gameplay_daily` aggregates observed care, births, wages and customer payments per owner, tracking town and game day. The amounts are telemetry rather than posted transactions. `gameplay_pig_snapshots` shows first-observed daily pig state. `gameplay_latest_pigs` uses client wall-time order followed by the simulation time and event ID to find the latest observation, including departed pigs. All three views use `security_invoker=true` and apply the underlying table policy.

The legacy `pig_summary` view also uses `security_invoker=true`. It describes retained legacy pig records. Comparing snapshot activity across clients requires accounting for device clock drift and delayed uploads.

### `gameplay_daily`

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `player_id`, `town_id` | `uuid` | Yes | — |
| `game_day` | `integer` | Yes | — |
| `care_actions`, `births` | `bigint` | Yes | — |
| `wages`, `shop_revenue` | `numeric` | Yes | — |

### `gameplay_latest_pigs`

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `player_id`, `town_id` | `uuid` | Yes | — |
| `pig_id`, `kind` | `text` | Yes | — |
| `game_day` | `integer` | Yes | — |
| `game_time` | `double precision` | Yes | — |
| `occurred_at` | `timestamptz` | Yes | — |
| `state` | `jsonb` | Yes | — |
| `active` | `boolean` | Yes | — |

### `gameplay_pig_snapshots`

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `player_id`, `town_id` | `uuid` | Yes | — |
| `pig_id` | `text` | Yes | — |
| `game_day` | `integer` | Yes | — |
| `game_time` | `double precision` | Yes | — |
| `occurred_at` | `timestamptz` | Yes | — |
| `state` | `jsonb` | Yes | — |

### `pig_summary`

| Columns | SQL type | Nullable | Default |
| --- | --- | --- | --- |
| `id`, `game_id`, `player_id` | `uuid` | Yes | — |
| `name`, `job`, `health_status` | `text` | Yes | — |
| `age_in_days`, `happiness_level` | `integer` | Yes | — |
| `earnings_total`, `care_count`, `shifts_worked_count` | `bigint` | Yes | — |
| `is_married` | `boolean` | Yes | — |
| `last_care_date`, `last_shift_end` | `timestamptz` | Yes | — |

## Local storage

Electron stores the playable town as a local JSON file and gameplay telemetry in SQLite. The web client keeps a playable checkpoint in localStorage and stores equivalent telemetry in IndexedDB. Both clients retain local data after cloud acknowledgment. Account association protects the queue from uploading to another account. See [gameplay tracking](docs/GAMEPLAY_TRACKING.md).

| SQLite relation | Columns | Keys, indexes and role |
| --- | --- | --- |
| `events` | `id text`, `town_id text not null`, `kind text not null`, `entity_id text`, `game_day integer not null`, `game_time real not null`, `occurred_at text not null`, `payload text not null`, `synced_to text` | PK `id`, index `events_town(town_id)`. Durable immutable event payload with mutable acknowledgment metadata. |
| `owners` | `town_id text`, `user_id text not null` | PK `town_id`, no FK. First account association wins. |

The SQLite views `gameplay_earnings` and `gameplay_pig_snapshots` derive wages and snapshots from the event payload. IndexedDB uses the same primary keys and a town index for events. Keep unsynced history until acknowledgment or explicit user cleanup. Local stores expose no SQL API on the server.

## Additional verification

Compare new objects and authorization with repository [migration history](DATABASE_MIGRATION_HISTORY.md). Query examples are in [DATABASE_QUERIES.sql](DATABASE_QUERIES.sql).

## Main Pig characters (migration 20261202012227, deployed 2026-12-01)

Full design and rules: [docs/MAIN_PIG.md](docs/MAIN_PIG.md).

| Table | Purpose | Key | Important columns and constraints |
|---|---|---|---|
| `pig_breeds` | Breed catalog | `code` | `name`, `description`, `fur_length`, `render` (drawing hints, JSON object) |
| `character_interest_catalog` | Interests a character can pick | `code` | `name` |
| `wardrobe_items` | Clothing and accessory catalog | `code`; unique (`code`, `slot`) | `slot` in head/face/neck/body/back, `rarity`, `price_coins` >= 0, `is_starter`, `unlock_rule` (planned) |
| `player_characters` | A player's character | `id` (uuid) | `player_id` → `players`, `name` 1–24 chars, `breed_code` → `pig_breeds`, `personality`, `secondary_traits` (max 2), `birthday_month`/`birthday_day`, `status` draft/active/retired, `is_main`. Partial unique index: one non-retired main character per player |
| `character_appearance` | Looks, one row per character | `character_id` → `player_characters` | three fur colors, `coat_pattern`, `eye_color`, `ear_shape`, `ear_color`, `nose_color`, `body_shape`, `hair_tuft`, `markings[]`, `appearance_version` |
| `character_interests` | Character ↔ interest (many to many) | (`character_id`, `interest_code`) | both foreign keys |
| `character_items` | Items a character owns | (`character_id`, `item_code`) | `source` starter/purchase/achievement/seasonal |
| `character_equipment` | Item worn in each slot | (`character_id`, `slot`) | (`character_id`, `item_code`) → `character_items`; (`item_code`, `slot`) → `wardrobe_items` |
| `character_city_memberships` | Which citizen in a town is the character | (`character_id`, `town_id`); unique (`town_id`, `citizen_id`) | `town_id` → `towns`, `citizen_id` is the save's pig id, `status` active/left |

Relationships in words: a player has at most one active Main Pig. A character has exactly one appearance, many interests, many owned items and at most one equipped item per slot. A character can be a member of many of its player's towns, and in each town it is represented by exactly one citizen.

## City needs (migration 20261207030222; production registry confirmed)

| Object | Purpose | Key | Important columns and constraints |
|---|---|---|---|
| `city_need_definitions` | Versioned rules for services a town needs as it grows; mirrors `assets/js/city-needs.js` | (`need_key`, `definition_version`) | `name`, `icon`, `building_types` (1–10 building type codes), `measure` in buildings/housing_capacity, `starts_at_population` ≥ 1, `residents_per_unit` > 0, `happiness_penalty` 0–1, `build_hint`. RLS on; select for anon and authenticated; no client writes. |
| `gameplay_city_need_history` (view) | Every recorded need change | — | From `gameplay_events` where `kind = 'city_need_changed'`: `need_key`, `definition_version`, `status` (met/unmet/off), `previous_status` (null for a town's first record), `have_units`, `required_units`, `population`, game day/time, `occurred_at`. Security invoker, so each player sees only their own rows. |
| `gameplay_city_need_status` (view) | Latest recorded status per need per town, with the need's name and icon | — | Same owner scoping. |

Save field: `G.needs = { v, status: { need_key: 'met' | 'unmet' | 'off' } }` holds only the statuses last announced, so a change is recorded once and not again after a reload. It is not a stored total; the current status is always recomputed.

### `event_types` and `v_daily_headlines` (Daily Wheek)

| Object | Purpose | Notes |
|---|---|---|
| `event_types` | One row per event kind: `code` (matches `gameplay_events.kind`), `category`, `headline_template`, `importance` (1-5), `is_public` | Reference data. Kinds with a null template (wages, payments, snapshots) never make headlines. Seed mirrors `TEMPLATES` in `assets/js/daily-wheek.js`. |
| `v_daily_headlines` (view) | Headline candidates per `(player_id, town_id, game_day)` with `rank` by importance then recency | Security invoker over `gameplay_events`, so each player sees only their own rows. |

The in-game paper names pigs and buildings from the event history itself (never from live state), so a renamed or removed pig keeps the name recorded at the time. Retention: events are never deleted by this feature.

### Power grid (`energy_sources`, `v_grid_daily`, `v_utility_bills`, `v_grid_summary`)

| Object | Purpose | Notes |
|---|---|---|
| `energy_sources` | Plant types: `building_type`, `build_cost`, `capacity_kw`, `storage_kwh`, `daily_cost`, `pollution`, `pattern` (steady, day, weather, storage) | Configuration. Mirrors `CONFIG.sources` in `assets/js/power-grid.js`. |
| `v_grid_daily` | One row per game day: average supply and demand kW, peak shortfall, reserve margin, pollution score, plant cost paid and owed (cents) | From `gameplay_events` kind `grid_day`. |
| `v_utility_bills` | One row per building per billing period: kWh, `amount_cents`, `paid_cents`, `in_grace` | From kind `utility_bill`. |
| `v_grid_summary` | Daily grid figures plus the average bill that day | Joins the two views above. |

Save field: `G.grid` (opt-in, absent for old towns) holds the battery charge, utility and supplier balances in whole cents, late and owed amounts, a small recent-readings list and open outages. Money rule: treasury + utility + supplier is constant; owed and late are promises, not money. The first three game days are free, then a bill is charged every three game days (the game year is 12 days).

### Pig hospital (`hospital_levels`, `v_hospital_visits`, `v_hospital_summary`)

| Object | Purpose | Notes |
|---|---|---|
| `hospital_levels` | Per level: `beds`, `coverage_tiles`, `heal_multiplier` | Configuration. Mirrors `CONFIG` in `assets/js/pig-hospital.js`. |
| `v_hospital_visits` | One row per admission, wait or discharge: pig, arrival mode (walk or ambulance), health before and after, stay seconds | From kinds `hospital_admitted`, `hospital_waiting`, `hospital_discharged`. |
| `v_hospital_summary` | Per game day: admissions, ambulance trips, waits, discharges, average stay, average health gained | Aggregates the view above. |

Save field: `G.hospital` (absent for old towns) holds up to 60 patient records, who is waiting, and running totals. Pig fields `hosp`, `hospStay`, `hospIn`, `hospMode`, `amb` track the current stay.
