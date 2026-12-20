# Data Dictionary

The existing public schema below was checked against live Supabase catalog metadata on November 25, 2026. The catalog check read definitions, constraints, indexes and access policies. New objects are marked with their verification status. Schema ownership and data quality are separate concerns.

All relations below are in `public` unless shown otherwise. SQL Auth tables are managed by Supabase. A type shown as `uuid` does not imply a reference. Foreign keys are listed with actual definitions. Primary and unique indexes are included where present.

## Active cloud and telemetry tables

### Household projection tables

The checked-in migration `20261220060000_town_households.sql` adds `town_household_assignments`, `town_household_upkeep`, `town_household_chores`, and `town_property_tax_assessments`. These rows are owner-scoped projections of explicit `G.households` checkpoint data:

- `town_household_assignments` maps a stable pig tracking UUID to a stable property building UUID, with `resident` or `owner` role.
- `town_household_upkeep` stores cleanliness, maintenance, accrued tax and the latest paid game day per property.
- `town_household_chores` stores stable daily chore IDs, assigned pig and property, chore key, game day and completion timestamp.
- `town_property_tax_assessments` stores stable daily property-tax assessments and paid or owed status.

Every table cascades from `towns.id`, uses owner RLS and grants SELECT only to authenticated owners. `town_household_operations` records replay-safe assignment, chore and tax actions. `20261220061400_household_authority.sql` adds owner-authorized RPCs that validate capacity and update the town checkpoint and tax ledger atomically. Offline and signed-out play still keeps household state in the local checkpoint until a later cloud RPC reconcile. A home chosen by the player is stored on the pig in the checkpoint as `pigs[].homeId` (the property tracking UUID). Placement and assignment reconcile honour it while the home exists and has a bed, and otherwise fall back to automatic placement. `assign_town_household` rewrites `households.assignments` only, so the client applies `homeId` after accepting the receipt and the next autosave carries it.

### Ledger transaction checks and checkpoint path helper

`town_ledger_transactions_shape_check` defines the allowed column shape per `kind`: `market_purchase` requires product, resource, quantity, amount and actor; `checkpoint_restore_adjustment` requires product, resource, quantity and amount to be null; `property_tax_payment` and `store_purchase` require a null product, resource and quantity and a non-null amount and actor. `town_ledger_transactions_version_order_check` requires `result_version > expected_version`. Both are named by `20261220070000_household_store_write_repairs.sql`, which replaced the auto-named `town_ledger_transactions_check1` and `town_ledger_transactions_household_check` and restored the version-order check removed by `20261220061400`. The grocery migration `20261220072300` later widened the shape check to the wallet and grocery kinds.

`pigcity_private.jsonb_set_path(target jsonb, path text[], value jsonb, create_missing boolean default true)` is an immutable, strict, owner-only helper used by the household and store RPCs to write into `towns.state`. It creates missing intermediate objects, keeps existing objects and arrays, and raises `invalid_save` when a path segment is a scalar. Since `20261220080000` it also creates an object at an array index past the end, and `pigcity_private.resident_wallet_jsonb_set` (used by the wallet and spending RPCs) is a wrapper around it, so one implementation remains.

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

**Indexes.** `gameplay_events_entity`, `gameplay_events_pkey`, `gameplay_events_town_day`, and the partial `gameplay_events_pig_activity_idx` on `(player_id, town_id, entity_id, game_time DESC, occurred_at DESC, event_id DESC)` for the resident activity event kinds with a non-null entity ID.

**Access policies.** INSERT for authenticated, SELECT for authenticated under the ownership rules above.

### `gameplay_pig_activity`

Owner-scoped reporting view over `gameplay_events` for a resident's emergency responses and personally attributable spending. The source is gameplay telemetry. Accepted town checkpoints and financial balances have their own write paths. The view stores no rows and needs no backfill job. Qualifying existing bakery events are visible. The view and its source index are deployed on staging and production. [Resident activity migration](supabase/migrations/20261208201135_gameplay_pig_activity.sql).

| Columns | SQL type | Presence and meaning |
| --- | --- | --- |
| `player_id`, `town_id` | `uuid` | Always present. Auth owner and tracking town identifier from the source event. The tracking town can differ from `towns.id`. |
| `pig_id`, `event_id` | `text` | Always present and UUID-formatted. Resident tracking identity and immutable action identity. |
| `game_day`, `game_time`, `occurred_at` | `integer`, `double precision`, `timestamptz` | Source game day, simulation time and client wall time. The event's server ingestion time remains in `gameplay_events.received_at`. |
| `activity` | `text` | `emergency_response` or `purchase`. |
| `service`, `scenario`, `outcome` | `text` | Present for an emergency response. The service and incident describe what the pig responded to. Outcomes are `resolved` or `unresolved`. |
| `map`, `building_id`, `building_type`, `building_name` | `text`, `uuid`, `text`, `text` | Response map and building UUID/type are required. Purchase location is optional. Building name is an optional label captured at the time. |
| `reward_coins` | `numeric` | Town reward for a resolved response. Zero for an unresolved response. Null for a purchase. |
| `purchase_source`, `item` | `text` | Purchases come from `bakery`, `art_gallery`, or `discretionary`. The discretionary source has no recorded item. |
| `quantity`, `amount` | `bigint`, `numeric` | Positive spending amount for a purchase. Quantity is 1 for itemized purchases and null for discretionary spending. |

**Identity and retention.** The source keys are `(player_id, event_id)` and `(player_id, town_id)`. A resident or building leaving the current checkpoint does not delete observed activity. Rows follow the source event's retention and can survive checkpoint restores. No older police calls, fire responses or shopping entries are reconstructed from aggregates or anonymous customer receipts.

**Access and validation.** `security_invoker` applies source owner RLS. SELECT is granted to `authenticated`. Public and anonymous access and direct view writes are revoked. The view validates UUID shape, scenario/service combinations, outcome and reward, purchase sources and item details, and safely bounded numeric amounts. Unknown offender identity is outside the response record. [Deployment and rollback history](DATABASE_MIGRATION_HISTORY.md#resident-lifetime-activity).

### `city_shares`

The game's public link feature uses a separately published snapshot with owner-managed direct table access. Read-only link retrieval uses `get_shared_city(p_id uuid)`, which is available to anonymous callers with the published snapshot ID. The function returns the published name, creation time and a read-only state copy with private mail, carrier rounds and postal office accounts excluded. Existing stored shares and private town state remain untouched. The redaction applies to direct API and older share links via migration 20261220053818. Private town data and published snapshots have separate lifecycles. [Recovered sharing migration](supabase/migrations/20261115003103_shared_city_snapshots.sql).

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

The helpers in `pigcity_private` validate numeric checkpoint values, project accepted snapshots, and bridge the existing save trigger to the projection. The schema and functions are unavailable to ordinary API roles.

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

### Lexi founder preset (migration 20261220055946)

| Object | Purpose | Key | Columns, relationships and constraints |
|---|---|---|---|
| `character_presets` | Shared versioned preset/configuration catalog | `code text` | `display_name`, `definition_version integer > 0`, `role_title`, `favorite_color_name`, `favorite_flower`, `dream`, `signature_dialogue`, `personality_notes text[]`, `business_skill_name`, `business_productivity_bps integer 0–10000`, `default_config jsonb` object, `created_at timestamptz`. Code is `lexi_founder_v1`. Public catalog read-only RLS. |
| `player_characters.preset_code` | Character's optional preset association | nullable `text` FK to `character_presets(code)` | Existing character UUID, player owner and main-character uniqueness retained. Indexed for selected presets. |
| `character_preset_wardrobe` | Definitions of the four free starter grants associated with the preset | (`preset_code`, `item_code`) | FK to preset and composite FK (`item_code`,`slot`) to wardrobe, unique preset/slot. Public read-only definitions. |
| `character_preset_history` | Selection and removal transitions | `change_id uuid` | `character_id` FK, `changed_by` player FK, nullable previous/current preset codes with distinctness check, `changed_at timestamptz`, character/time index. Authenticated owner SELECT only. Account-level changes have wall time. History is retained with the account. |

`save_main_pig` remains the account write authority and records selection transitions idempotently under the row lock. `character_items` remains wardrobe ownership and acquisition history. `link_main_pig_to_town` validates a matching accepted checkpoint citizen ID and account character UUID. The local resident caches `preset_code` and `presetProfile` version 1 preferences within the normal checkpoint, along with the prior `mainPig` identity, `mainBirthday` and tracking identity. Animation is runtime-only.


## City Development Pathway (migrations 20261207032148–033017, deployed; rules v2 migration 20261220052404 deployed)

Definitions: readable by `anon` and `authenticated`, written only by migrations. Generated from `assets/js/city-progression.js`.

| Object | Purpose | Key | Important columns and constraints |
|---|---|---|---|
| `city_development_stages` | The 10 stages | `stage_number` | `stage_key` unique, `name`, `description`, `level_from`, `level_to` (= from + 4) |
| `city_development_branches` | The 4 specialisation branches | `branch_key` | `name`, `description`, `icon_key`, `sort_order` unique |
| `city_branch_tiers` | Tier titles and the branch XP that reaches them | (`branch_key`, `tier` 1–10) | `title`, `xp_required` > 0 |
| `city_level_definitions` | One row per city level | `level_number` 1–50 | `definition_version`, `level_key` unique, `stage_number` → stages (checked against the level number), `name`, `description`, `icon_key`, `xp_required` ≥ 0, `is_major`, `status` active/defined/planned, `waits_for`, `next_level` → itself (null only for 50) |
| `city_level_prerequisites` | Levels required before a level | (`level_number`, `requires_level`) | `requires_level` < `level_number` |
| `city_level_requirements` | Objectives | `requirement_key` (`L<level>.<n>`) | `level_number`, `sort_order` (unique per level), `metric`, `params` jsonb, `target` > 0 (metric and target both null for levels that are not active), `counts_for_assessment`, `label`, `hint` |
| `city_milestone_rewards` | Reward of a level | (`level_number`, `reward_kind`) | `reward_kind` = coins, `amount` > 0 |
| `city_unlockables` | Content a level opens | `unlock_key` (`kind:content_key`) | `kind` building/furniture/mechanic, `content_key`, `level_number`, `collection_key` |
| `city_xp_sources` | Development XP configuration | `source_key` | `definition_version`, `name`, `branch_key` (nullable), `metric`, `params`, `unit_size` > 0, `tiers` jsonb `[[units up to, XP per unit], …]`, `sort_order` |

Per town: RLS lets the owner (through `towns.player_id`) select; there are no insert, update or delete grants. All rows are written by `sync_city_progression`.

| Object | Purpose | Key | Important columns and constraints |
|---|---|---|---|
| `city_progression` | Current state projected from the accepted checkpoint | `town_id` → `towns` (cascade) | `mode` campaign/legacy/sandbox (switchable), `origin` new/existing (never changes once existing), `free_build_used` (true once the town has ever played without locks), `city_level`, `verified_level`, `development_xp` (server-computed), `reported_xp` (what the save claims), `marks`, `objectives_met`, `branch_tiers` (jsonb objects), `pinned_requirement`, `requests_done`, `definition_version`, `town_version`, `game_day`, `created_at`, `updated_at` |
| `city_level_completions` | Completed levels | (`town_id`, `level_number`) | `source` earned/assessed, `verification` server_verified/client_reported, `claim_id` (present exactly when earned), `game_day`, `town_version`, `completed_at`, `verified_at` (present exactly when verified) |
| `city_reward_claims` | Rewards issued | (`town_id`, `level_number`, `reward_kind`) | `amount`, `claim_id` (unique per reward kind across all towns), `game_day`, `claimed_at`; FK to the completion and to the reward definition |
| `city_unlock_records` | Content a town may build | (`town_id`, `unlock_key`) | `source` level/owned (owned: the town already had it, from before the pathway or built in a free mode), `level_number` (present exactly when source is level), `unlocked_at` |
| `city_xp_events` | Development XP history | (`town_id`, `source_key`, `mark_to`) | `mark_from` < `mark_to`, `xp` ≥ 0, `game_day`, `town_version`, `recorded_at`; index (`town_id`, `game_day`) |
| `city_branch_progress` | First time each branch tier was reached | (`town_id`, `branch_key`, `tier`) | `branch_xp`, `game_day`, `reached_at` |
| `city_progression_overview` (view) | One row per town: level and stage names, verified level, XP, next level, completions, coins claimed | — | `security_invoker`; owner-scoped through the tables |
| `city_xp_by_source` (view) | XP and best mark per source per town | — | `security_invoker` |

Functions: `public.sync_city_progression(p_town_id uuid, p_expected_version integer) returns jsonb` (security definer, `authenticated` only; checks `auth.uid()` owns the town and that the version is current). Helpers in `pigcity_private`, not callable by clients: `city_buildings`, `city_pigs`, `city_metric`, `city_source_xp`, `city_marks`.

Save field: `G.progression = { v, rulesVersion, mode, origin, level, marks, met, done, owned, pin, branches, freeBuild, requests, assessed? }`. `city_level_requirements.counts_for_assessment` is false for objectives not held against a pre-pathway town at placement (momentary conditions, town requests, hand-placed furniture). Retention: definitions are kept by version; per-town rows live as long as the town and are deleted with it. Details in [City progression](docs/CITY_PROGRESSION.md).

Rules version 2 activates Level 11 through the existing `city_level_requirements` rows and a replacement of the private metric function. The `city_commuters` metric counts distinct numerical resident IDs with actual Job City hiring-site coordinates. `params.types` mirrors the merged hiring catalog, including Clover Coast, Hay Mill and corporate towers. `building_count` also accepts `params.map = city`. Existing keys, grants, RLS, checkpoint format and retention are unchanged. The migration is checked in and tested locally. Production and staging do not yet register it.

## City needs (migration 20261207030222, production registry previously confirmed)

| Object | Purpose | Key | Important columns and constraints |
|---|---|---|---|
| `city_need_definitions` | Versioned rules for services a town needs as it grows; mirrors `assets/js/city-needs.js` | (`need_key`, `definition_version`) | `name`, `icon`, `building_types` (1–10 building type codes), `measure` in buildings/housing_capacity, `starts_at_population` ≥ 1, `residents_per_unit` > 0, `happiness_penalty` 0–1, `build_hint`. RLS on; select for anon and authenticated; no client writes. |
| `gameplay_city_need_history` (view) | Every recorded need change | — | From `gameplay_events` where `kind = 'city_need_changed'`: `need_key`, `definition_version`, `status` (met/unmet/off), `previous_status` (null for a town's first record), `have_units`, `required_units`, `population`, game day/time, `occurred_at`. Security invoker, so each player sees only their own rows. |
| `gameplay_city_need_status` (view) | Latest recorded status per need per town, with the need's name and icon | — | Same owner scoping. |

Save field: `G.needs = { v, status: { need_key: 'met' | 'unmet' | 'off' } }` holds only the statuses last announced, so a change is recorded once and not again after a reload. It is not a stored total; the current status is always recomputed.

## Hay Mill and furniture (migration 20261220052346, deployed)

| Object | Purpose | Key | Important columns |
|---|---|---|---|
| `commodity_products` | Tradable goods | `product_key` | `name`, `unit`, finite `hay_units` (hay = 1, hay_bale = 2), `created_at` |
| `production_recipes` | What a building makes from what | (`recipe_key`, `recipe_version`) | `building_type`, input and output product and quantity, `station_kind` that starts it, `finishing_station_kind`, `created_at` |
| `building_level_configs` | What each upgrade level gives | (`building_type`, `level`, `config_version`) | `level_name`, `worker_slots`, `raw_capacity`, `product_capacity`, `batch_seconds`, `max_units_per_sale`, `stations` (JSON object of integer counts 0–20 with safe station keys), `created_at` |
| `furniture_definitions` | Shared catalog, including building-specific furniture | `furniture_key` | Existing `display_name`, `category`, `placement_layer`, `tile_width`, `tile_depth`, `price_coins`, `comfort`, `created_at`, `interaction_kind`, `prize_key`, plus nullable `building_type` (null = unrestricted). Readable by anon and authenticated, no client writes. |
| `furniture_artwork` | Versioned shared artwork including mill and post sprites | (`furniture_key`, `variant_key`, `revision`) | FK to definitions, `sprite_path`, `render_width`, `max_height`, `anchor_x`, `anchor_y`, `created_at`. Existing read-only RLS. |
| `furniture_interactions` | What a piece is used for | (`furniture_key`, `station_kind`) | `activity`, `capacity`, `adds_station`, `created_at` |
| `gameplay_mill_batches` (view) | One row per observed batch | Owner, telemetry town, building, batch UUID (legacy numeric fallback) | `building_id`, `batch_id` bigint, nullable `batch_tracking_id` UUID, station, started/completed game time, raw used, bales made |
| `gameplay_mill_transactions` (view) | Validated mill money observations | Owner and `event_id` | `entry_type` capital/expense/revenue/transfer_to_town/closing, buyer, quantity, unit price, amount, returned hay, game day/time, `occurred_at` |
| `gameplay_commodity_price_history` (view) | Observed commodity prices | Owner and `event_id` | commodity, game day, price, previous price, bigint supply and demand, `occurred_at` |

The new definition/configuration rows are public read-only with RLS and explicit `anon`/`authenticated` SELECT grants. All history views are authenticated, security-invoker reads of owner-scoped `gameplay_events`, using `gameplay_events_mill_history_idx` and `gameplay_events_post_history_idx` partial indexes. Malformed payloads remain in source history and are excluded from the applicable typed facts. Telemetry observations do not establish a financial ledger.

Save fields: `b.mill = { version, cash, raw, bales, nextBatch, batches[{id, trackingId?, recipe, station, readyAt}], bought, processed, made, sold, revenue, expenses, collected }` on each Hay Mill; `G.hayMarket = { version, price, day, history[{day, price, supply, demand}] }`. Placed mill furniture uses existing `b.room.items` records. A batch keeps its numeric ID and, for newly created batches, a UUID `trackingId` shared by its start and completion events. Legacy active batches keep the numeric fallback. Replaying an earlier checkpoint creates new batch UUIDs even if the numeric sequence repeats; no past events are regenerated. Opening previously uninitialized mills records current capital issuance, not inferred historic payments.

## Pig Post (migration 20261220052356, deployed)

| Object | Purpose | Key | Important columns |
|---|---|---|---|
| `mail_kinds` | Kinds of mail and their postage | `kind_key` | `name`, `is_parcel` (can carry a gift), finite `fee_coins`, `created_at` |
| `mail_statuses` | Delivery statuses | `status_key` | `sort_order`, `is_final` (delivered, returned), `created_at` |
| `mail_status_transitions` | Allowed distinct status changes | (`from_status`, `to_status`) | `reason`, `created_at` |
| `building_level_configs` (post rows) | Post office levels | as above | `worker_slots`, `stations` {counter, sorter, carrier}, `sort_per_minute`, `carry_capacity` (new nullable columns) |
| `gameplay_mail_events` (view) | Validated mail observations | Owner and `event_id` | `mail_id` bigint, nullable `mail_tracking_id` UUID and `transition_index` bigint, event and mail kinds, previous/new status, reason, office, carrier, fee, sender/recipient type/id, gift item and quantity, game and wall time |
| `gameplay_mail_items` (view) | Latest observed status of each item | Owner, telemetry town, mail UUID (legacy numeric fallback) | Mail kind, sender and recipient type/id, created day/time (null if no creation observation), latest status, transition index, status game/wall time, office, gift item and quantity |
| `gameplay_postal_transactions` (view) | Validated postal money observations | Owner and `event_id` | `entry_type` postage/transfer_to_town, office, mail id/UUID, amount, game and wall time |

Save fields: `G.postV1 = { version, nextId, items[{id, trackingId?, transitionIndex?, feeSettled?, kind, from{type,id,name}, to{type,id,name}, text, gift{item,qty}|null, fee, day, created, status, statusAt, office, carrier, read, ready?, sortedAt?}] }` (finished items beyond the newest 300 are trimmed; unread player mail is kept); `b.post = { version, cash, revenue, accepted, sorted, delivered, returned, collected, sortBudget }` on each post office; `p.mailRun = { office, ids, i }` on a carrier out on a round. New mail carries immutable UUID `trackingId`; each status action also carries the persisted `transitionIndex`. Numeric IDs remain usable within the checkpoint; legacy items without UUID/index retain the numeric fallback. New recipient/sender pig references use saved tracking UUIDs; prior numeric references remain readable within their original save. A requeued item keeps `feeSettled` to avoid crediting its postage twice. The public Share My City copy omits `postV1`, carrier rounds and office account records; private saves retain them. Mail text lives in the private checkpoint; the append-only cloud event log records event metadata and text length.

## Founder cottage (migration 20261220060449)

| Object | Purpose and key | Columns and constraints |
|---|---|---|
| `founder_home_presets` | Optional founder-home definition. Primary key `preset_code` → `character_presets(code)` | Unique validated text `building_type`, nonempty `display_name` text, `capacity` smallint = 1, positive `template_revision` smallint, `grant_cost_coins` integer = 0, `created_at` timestamptz. RLS allows public SELECT. Client writes denied. |
| `furniture_definitions`, `furniture_artwork`, `interior_templates`, `interior_template_furniture`, `interior_template_slots` | Shared catalogs extended with 13 cottage furnishings (nine sprite variants), nine rooms and 43 initial slots | Existing keys and public read-only catalog security, version-1 room and object definitions. Room-local tile coordinates, layer, style, starter flag and wall orientation use common placement data. |
| `town_founder_homes` (view) | Current owner-scoped cottage reservation, keyed by cloud town and building UUID | `town_id`, `building_id`, `resident_tracking_id` UUID, nullable current `citizen_id` bigint, `preset_code`, `map`, `x`, `y`, `level`, `capacity`, nullable `furniture_count`, `projected_at`, `projection_updated_at`. Joins accepted checkpoint, existing tracked `town_buildings`, matching catalog and current citizen identity. |
| `gameplay_founder_home_history` (view) | Observed grant and room activity events, keyed by player and event identity | `player_id`, telemetry `town_id`, `resident_tracking_id` text (validated UUID form), `event_id`, `kind`, `building_id` UUID, `preset_code`, `activity`, `game_day`, `game_time`, `occurred_at`, `data` jsonb. Uses existing event indexes and retention; event ID deduplicates retries. |

Both views use `security_invoker`, are SELECT-only to authenticated users, and inherit owner scoping. The cloud checkpoint remains authoritative for `b.lexiHome = {version:1,preset:'lexi_founder_v1',residentTrackingId}` and the existing `b.house` furniture placements and styles. Retention follows the original checkpoint/version and event journal policies. Restoring older versions removes current reservations without deleting observed history. No backfill or retroactive grant is made. SQL/runtime catalog parity, isolated PostgreSQL ownership tests and rollback fixture are verified locally. Deployment status is in [migration history](DATABASE_MIGRATION_HISTORY.md). Gameplay details are in [Founder cottage](docs/FOUNDER_HOME.md).

## Founder business management (migration 20261220055954)

| Object | Purpose and key | Columns and constraints |
|---|---|---|
| `founder_business_eligible_types` | Shared eligible site catalog, PK (`preset_code`, `building_type`) | Preset FK, validated building type, productivity mode in harvest/batch/sorting/logistics/work, creation time. Public read-only with RLS. |
| `town_founder_managed_businesses` | Current same-town management assignment, keyed by accepted cloud town and building tracking UUID | Town revision and player, building type/map, manager citizen ID and tracking UUID, name, assignment UUID, preset, bonus in basis points, effective productivity mode, game day/time, creation time, identity verification. |
| `gameplay_founder_management_history` | Owner-scoped observed assignment and productive action history | Player, telemetry town, event UUID, event kind, game day/time, wall time, validated assignment/manager/building UUIDs, mode and bonus, optional integral observed units. Partial index on player/town/assignment/time. |

The existing versioned checkpoint owns `building.founderManager` and the tracked resident association. Both projections have authenticated-only SELECT with invoker security. The event journal retains actual observations under its existing retention policy even after restoring an earlier checkpoint. The bonus accelerates supported actions at 1.1× and preserves normal unit quantities, costs and settlements; the event observations are not an authoritative ledger.

## Island city designs

| Object | Purpose and keys | Fields and constraints |
|---|---|---|
| `city_layout_definitions` | Public versioned blueprint catalog, composite PK (`design_code`, `design_version`) | Validated code, positive version, display name, summary, theme, layout character, zone, icon, 5–24 tile width/height, map, JSONB object containing bounded roads, paths, crossings, building placement, activity points and connections, created_at. Read-only public RLS. |
| `town_city_layouts` | Current accepted designed islands, logically keyed by cloud town and island tracking UUID | Cloud town and player ID, revision, UUID and numeric location ID, design code/version and descriptive metadata, map, name, coordinates, width/height, rotation, district ID/name, current tracked building count, build day/time/cost, checkpoint update timestamp. Validates UUID, geometry and numeric identity; matches an unambiguous district. |
| `gameplay_city_layout_history` | Observed construction, existing player/event identity and telemetry town namespace | Stable island event UUID, numeric location ID, design code/version, map, exact cost, placed building/decor count, road/path/bridge tile counts, rotation, district ID, coordinates, game day/time, occurrence and ingestion times. Partial owner/town/time index for construction events. |

Both views use invoker security and authenticated-only SELECT. Current instances use the original checkpoint and shared building projection. Existing version retention and gameplay journal retention apply; restoring older saves changes current results while retaining recorded construction history. No earlier island is assigned a new design or invented history.

## Workbook grocery catalog and transactions (migration 20261220072300)

| Object | Purpose and identity | Fields and constraints |
|---|---|---|
| `grocery_product_definitions` | Public read-only source catalog, SKU text PK and FK to the private store lookup | Definition version, exact name/department/category/unit, source workbook/sheet/row, icon, validated shop-types array, positive retail/wholesale coin prices, capacity, reorder_at ≤ capacity, bounded fictional meal/joy/water boosts, created_at; unique source/version; department/category/name index. |
| `town_store_inventory`, `town_resident_inventory` | Existing owner-scoped sparse stock and bag projections | Existing town/shop/SKU and town/pig/SKU keys. Explicit changed grocery quantities project from accepted checkpoints on save/restore; unopened products use the catalog opening quantity. Legacy rows and identities retained. |
| `town_store_operations` | Existing immutable purchase receipts | Tracks one validated operation UUID, actor, shop/pig/SKU, quantity and amount, accepted revision and time. Purchase updates tracked shop and resident bag, wallet, and balanced store-revenue ledger rows. |
| `town_store_consumptions` | Append-only use history, PK (town_id, operation_id) | Actor, pig tracking UUID, SKU FK, unit quantity = 1, resulting bag quantity, bounded boosts and resulting need levels, expected/result versions, game time, wall time, receipt JSONB; town/pig/time index. |
| `town_grocery_restock_operations` | Append-only wholesale orders, PK (town_id, operation_id) | Actor, shop tracking UUID, grocery SKU FK, quantity, unit cost and exact total, resulting stock, version pair, game time, wall time and receipt; town/shop/time index. |

All new tables have RLS. Definitions grant public SELECT; operation histories grant authenticated owner SELECT only. The existing private catalog mirrors authorized public definition changes in the versioned migration. Validated town-owner RPCs lock the accepted checkpoint and verify same-town home/city entities, result versions, known catalog and quantities, wallet agreement and idempotency. Restore reconciles sparse current groceries while retaining durable operation/ledger history. Game-only values are configurable defaults because the workbook contains no entered costs, counts or prices.

## Forward accuracy corrections (December 20)

`20261220081100` restores the existing `grocery_restock` kind alongside `market_purchase`, `checkpoint_restore_adjustment`, `property_tax_payment`, `store_purchase`, `resident_wage`, `resident_reward` and `resident_purchase` in the named ledger kind and shape checks. The market and restore shapes remain as specified above. Other supported economic transactions require a positive `amount`, actor, and null legacy market product, resource and quantity fields. The private `ensure_resident_wallet_account(uuid, uuid)` inserts the resident account identity in the existing registry before its town-scoped account; `current_resident_wallet_balance` validates the checkpoint/SQL wallet agreement; `resident_wallet_checkpoint` updates the stable wallet mirror with bounded operation history. All remain restricted internal helpers.

`20261220081200` retains household primary keys, indexes, policies and grants. An assignment receipt includes the canonical `home_id`, `assignment` and `household_upkeep`; explicit ordinary-home choices persist as `pigs[].homeId`. Successful chore receipts add `chore`, `household_upkeep`, and `pig_joy_after` from the accepted checkpoint. Tax receipts include `assessment`, `household_upkeep`, and exact `coins_after`. `tax_owed_coins` is derived from active unpaid assessment rows on settlement. Paid timestamps and operation IDs identify a single actual payment. `get_shared_city(uuid)` redacts personal wallet operation histories from returned copies, with no change to saved snapshots, RLS or public profile fields. `20261220081300` retains the existing `town_locations`, `town_location_buildings` and `town_location_tourism_events` keys and policies. Restricted coast helpers parse bounded checkpoint integers and select a stable valid occurrence of duplicate locations. Customer payment observations require a tracked coast and select one owner-matched town; legacy untracked locations remain in the current projection. See [migration history](DATABASE_MIGRATION_HISTORY.md#december-20-accuracy-repairs) for deployment status.
