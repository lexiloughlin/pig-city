# Pig City master ERD

The first diagram covers the active schema and the additive relational foundation in this repository. Check [migration history](DATABASE_MIGRATION_HISTORY.md) for hosted deployment status. `PIG_TRACKING` and `CLOUD_SAVE` do not share an enforced town identity. The diagram keeps the telemetry town UUID separate from the cloud save UUID. `CITY_SHARES` represents the separately observed hosted share migration.

## Cloud saves, current state and telemetry

```mermaid
erDiagram
    AUTH_USERS ||--o| PLAYERS : "owns profile"
    PLAYERS ||--o{ TOWNS : "owns save"
    TOWNS ||--o{ TOWN_VERSIONS : "has checkpoints"
    TOWNS ||--o{ TOWN_CITIZENS : "has current citizens"
    TOWNS ||--o{ TOWN_RESOURCE_BALANCES : "has current resource quantities"
    AUTH_USERS ||--o{ CITY_SHARES : "owns published snapshots"
    AUTH_USERS ||--o{ GAMEPLAY_TOWNS : "owns tracking histories"
    GAMEPLAY_TOWNS ||--o{ GAMEPLAY_EVENTS : "has observations and actions"

    AUTH_USERS {
        uuid id PK
    }
    PLAYERS {
        uuid id PK,FK
        timestamptz updated_at
    }
    TOWNS {
        uuid id PK
        uuid player_id FK
        jsonb state
        integer version
    }
    TOWN_VERSIONS {
        bigint id PK
        uuid town_id FK
        integer version
        jsonb state
    }
    TOWN_CITIZENS {
        uuid town_id PK,FK
        bigint citizen_id PK
        uuid tracking_id
    }
    TOWN_RESOURCE_BALANCES {
        uuid town_id PK,FK
        text resource PK
        numeric quantity
    }
    CITY_SHARES {
        uuid id PK
        uuid owner_id FK
        jsonb state
    }
    GAMEPLAY_TOWNS {
        uuid player_id PK,FK
        uuid town_id PK
    }
    GAMEPLAY_EVENTS {
        uuid player_id PK,FK
        text event_id PK
        uuid town_id FK
        integer game_day
        text entity_id
    }
```

- `town_versions` uniquely identifies each checkpoint by `(town_id, version)`. Its history retention is part of the save RPC.
- The `players` trigger sets `updated_at` when an owner updates their profile. The field is nullable for profiles whose first recorded update is still pending.
- The citizen and resource tables describe the current accepted checkpoint. They are relational projections, and data from prior versions remains in the checkpoint history. The numeric citizen ID is scoped to the town. Tracking ID, when present, helps reconcile the citizen with observed history.
- `gameplay_events` uses `(player_id, town_id)` as a composite foreign key and deduplicates by `(player_id, event_id)`. Entity IDs within events are optional references in the record payload. They do not enforce a foreign key to current citizens or buildings.
- `gameplay_pig_activity` derives typed response and purchase rows from `gameplay_events` under the same owner policy. It retains the telemetry town, pig and event keys and optional affected or selling building UUID. Historical rows remain available outside the lifetime of the current checkpoint’s citizen or building rows. The view and its partial source index were verified on staging and production. [Migration history](DATABASE_MIGRATION_HISTORY.md#resident-lifetime-activity).
- `town_population_summary`, `gameplay_daily`, `gameplay_pig_snapshots` and `gameplay_latest_pigs` are invoker-security read models. They follow the underlying owner visibility policies.
- The recovered `city_shares` migration matches the hosted source. Its owner refers to Auth. `get_shared_city` looks up a published snapshot by its share ID. [Data dictionary](DATA_DICTIONARY.md) and [migration history](DATABASE_MIGRATION_HISTORY.md).

## City Development Pathway (original migrations and deployed rules v2, 20261220052404)

```mermaid
erDiagram
    city_development_stages ||--|{ city_level_definitions : groups
    city_level_definitions ||--o| city_level_definitions : next_level
    city_level_definitions ||--o{ city_level_prerequisites : requires
    city_level_definitions ||--|{ city_level_requirements : has
    city_level_definitions ||--|{ city_milestone_rewards : pays
    city_level_definitions ||--o{ city_unlockables : opens
    city_development_branches ||--|{ city_branch_tiers : has
    city_development_branches ||--o{ city_xp_sources : groups
    towns ||--o| city_progression : has
    city_progression ||--o{ city_level_completions : completed
    city_level_definitions ||--o{ city_level_completions : level
    city_level_completions ||--o{ city_reward_claims : paid
    city_milestone_rewards ||--o{ city_reward_claims : reward
    city_progression ||--o{ city_unlock_records : unlocked
    city_unlockables ||--o{ city_unlock_records : content
    city_progression ||--o{ city_xp_events : earned
    city_xp_sources ||--o{ city_xp_events : source
    city_progression ||--o{ city_branch_progress : reached
    city_branch_tiers ||--o{ city_branch_progress : tier
    city_level_definitions {
        smallint level_number PK
        integer definition_version
        text level_key UK
        smallint stage_number FK
        integer xp_required
        boolean is_major
        text status
        smallint next_level FK
    }
    city_level_requirements {
        text requirement_key PK
        smallint level_number FK
        text metric
        jsonb params
        numeric target
        boolean counts_for_assessment
    }
    city_progression {
        uuid town_id PK
        text mode
        smallint city_level FK
        smallint verified_level
        integer development_xp
        integer reported_xp
        jsonb marks
        jsonb objectives_met
        integer town_version
    }
    city_level_completions {
        uuid town_id PK
        smallint level_number PK
        text source
        text verification
        uuid claim_id
    }
    city_reward_claims {
        uuid town_id PK
        smallint level_number PK
        text reward_kind PK
        uuid claim_id UK
        integer amount
    }
    city_xp_events {
        uuid town_id PK
        text source_key PK
        numeric mark_to PK
        integer xp
    }
```

- Definition tables are keyed by stable codes and carry `definition_version`. They mirror `assets/js/city-progression.js`; the rows are generated from it.
- Every per-town table hangs off `city_progression`, which hangs off `towns` with `on delete cascade`. Ownership is always resolved through `towns.player_id`.
- Primary keys make each write idempotent: one completion per town and level, one reward claim per town, level and reward, one unlock record per town and item, one XP row per town, source and mark.
- The sum of `city_xp_events.xp` for a town equals `city_progression.development_xp`.

## Household projections (checked in, not yet hosted)

```mermaid
erDiagram
    towns ||--o{ town_household_assignments : projects
    towns ||--o{ town_household_upkeep : projects
    towns ||--o{ town_household_chores : records
    towns ||--o{ town_property_tax_assessments : assesses
```

`town_household_assignments` has one stable `(town_id, pig_tracking_id)` resident assignment. Upkeep is one `(town_id, property_tracking_id)` row. Chores and tax assessments use stable UUID primary keys for save projections and replay-safe history.

## Interior catalog, Hay Mill and Pig Post (deployed December 20)

```mermaid
erDiagram
    furniture_definitions ||--o{ furniture_artwork : illustrates
    furniture_definitions ||--o{ furniture_interactions : supports
    interior_templates ||--o{ interior_template_furniture : approves
    furniture_definitions ||--o{ interior_template_furniture : defines
    interior_templates ||--o{ interior_template_slots : places
    interior_template_furniture ||--o{ interior_template_slots : allows
    commodity_products ||--o{ production_recipes : input
    commodity_products ||--o{ production_recipes : output
    mail_statuses ||--o{ mail_status_transitions : from_status
    mail_statuses ||--o{ mail_status_transitions : to_status
    building_level_configs {
        text building_type PK
        integer level PK
        integer config_version PK
        integer worker_slots
        jsonb stations
        integer raw_capacity
        integer product_capacity
        integer sort_per_minute
        integer carry_capacity
    }
    mail_kinds {
        text kind_key PK
        boolean is_parcel
        numeric fee_coins
    }
    production_recipes {
        text recipe_key PK
        integer recipe_version PK
        text input_product FK
        text output_product FK
        integer input_quantity
        integer output_quantity
    }
```

The reference tables are accessible to clients for reads under RLS with no client writes. The current mill stock, mail items, furniture placement and business accounts remain in `towns.state` and its versions. Six invoker-security history views use the existing `gameplay_events` owner/town boundary. Batch and mail tracking UUIDs distinguish events even when restored checkpoints reuse local sequence numbers. The views have no foreign key to cloud save IDs. See the [data dictionary](DATA_DICTIONARY.md) and [migration history](DATABASE_MIGRATION_HISTORY.md).

## Historical account and pig schema

These linked entities appear in the archived-access schema and checked-in legacy migrations. This is an inventory of SQL relationships, with no claim that all live columns match the historical scripts. See [the audit](DATABASE_COVERAGE_AUDIT.md).

```mermaid
erDiagram
    PLAYERS ||--o{ PLAYER_GAMES : owns
    PLAYERS ||--o| PLAYER_STATS : aggregates
    PLAYERS ||--o{ PLAYER_DEVICES : records
    PLAYERS ||--o{ SYNC_LOGS : records
    PLAYERS ||--o{ GAME_SHARES : owns
    PLAYER_GAMES ||--o{ GAME_SHARES : references
    PLAYER_GAMES ||--o{ GAME_SAVE_HISTORY : records
    PLAYER_GAMES ||--o{ PIGS : contains
    PIGS ||--o{ PIG_ACHIEVEMENTS : earns
    PIGS ||--o{ PIG_HEALTH_LOG : has
    PIGS ||--o{ PIG_WORK_LOG : has
    PIGS ||--o{ PIG_CARE_LOG : has
    PIGS ||--o{ PIG_GENEALOGY : has
    PIGS o|--o{ PIG_GENEALOGY : "parent 1 or 2"
    PIGS ||--o{ PIG_BUILDING_RELATIONSHIPS : has
    PIGS ||--o{ PIG_STATISTICS_HISTORY : has
```

Most legacy pig child records also reference `player_games` and `players`. These edges are omitted for readability. Their separate foreign keys do not by themselves require that every referenced object has the same owner.

## Planned domains

These labels describe future logical entities and dependencies. They do not represent deployed tables.

```mermaid
flowchart TD
    Town[Owned town] --> Building[Building instances and ownership]
    Town --> Citizen[Citizen identity and households]
    Town --> Accounts[Money accounts and journal]
    Town --> Inventory[Resource inventories and movements]
    Building --> Geography[Island, district and transport links]
    Building --> Property[Rooms and object placements]
    Citizen --> Employment[Employment and payroll]
    Building --> Employment
    Employment --> Accounts
    Building --> Field[Fields and crop cycles]
    Field --> Inventory
    Building --> Business[Business and vendor inventory]
    Business --> Inventory
    Business --> Accounts
    Inventory --> Commodity[Commodity supply and demand]
    Business --> Finance[Company statements, portfolios and valuations]
    Accounts --> Finance
    Citizen --> Progress[XP, quests, achievements and skills]
    Building --> Sessions[Mini-game sessions and reward receipts]
    Sessions --> Progress
    Sessions --> Accounts
    Citizen --> Arts[Artwork, lesson and commission ownership]
    Building --> Arts
    Arts --> Accounts
```

Choose table names, primary keys, foreign keys and retention when each domain is implemented. See [the roadmap](DATABASE_EXPANSION_ROADMAP.md) for prerequisites.

## Lexi founder character extension

```mermaid
erDiagram
    character_presets ||--o{ player_characters : selected_by
    character_presets ||--o{ character_preset_wardrobe : grants
    wardrobe_items ||--o{ character_preset_wardrobe : defines
    player_characters ||--o{ character_preset_history : records
    character_presets ||--o| founder_home_presets : defines
    character_presets ||--o{ founder_business_eligible_types : supports
```

`town_founder_homes` and `town_founder_managed_businesses` link accepted checkpoint fields to the existing same-town resident and building tracking identities. The owner-scoped invoker history views read meaningful cottage and management events from the telemetry stream. These read views own no gameplay writes.

## Island city designs

```mermaid
flowchart LR
    D["city_layout_definitions<br/>design_code + design_version"]
    T["towns<br/>accepted checkpoint"]
    B["town_buildings<br/>town_id + tracking_id"]
    G["gameplay_events<br/>player and event identity"]
    C["town_city_layouts"]
    H["gameplay_city_layout_history"]
    D --> C
    T --> C
    B --> C
    D --> H
    G --> H
```

The design reference is persisted on the island. Current layout and history projections are owner-scoped read views and do not create additional state writers.

## Grocery shop and resident inventory

```mermaid
erDiagram
    store_product_catalog ||--o| grocery_product_definitions : describes
    towns ||--o{ town_store_inventory : stocks
    towns ||--o{ town_resident_inventory : holds
    towns ||--o{ town_store_operations : purchases
    towns ||--o{ town_store_consumptions : uses
    towns ||--o{ town_grocery_restock_operations : replenishes
    towns ||--o{ town_resident_wallets : wallets
    grocery_product_definitions ||--o{ town_grocery_restock_operations : sku
    town_ledger_transactions ||--o{ town_ledger_entries : posts
```

The current stock and bag for imported products are sparse accepted-checkpoint projections. Purchase and wholesale replenishment record balanced exact financial entries; inventory consumption is a separate immutable quantity history.

## Accuracy corrections to existing relationships

Migrations `20261220081100`, `20261220081200` and `20261220081300` retain the above relationships. The resident account definition and town account FK must be satisfied before any resident ledger posting. One property assessment is settled per tax-payment operation and balanced ledger transaction. A chore completion is tied to its existing chore, occupant and property identities. The receipt holds the resulting upkeep, with no duplicate new state table. The existing town-to-shares relationship retains its original snapshots while the public read RPC filters wallet operations. Coast identity keys and the location-to-building relationship continue to use current checkpoint projections; payment observations select a single valid tracked coast.
