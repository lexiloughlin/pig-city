# Pig City master ERD

The first diagram covers the active schema and the additive relational foundation in this repository. Check [migration history](DATABASE_MIGRATION_HISTORY.md) for hosted deployment status. `PIG_TRACKING` and `CLOUD_SAVE` do not share an enforced town identity. The diagram keeps the telemetry town UUID separate from the cloud save UUID. `CITY_SHARES` represents the separately observed hosted share migration.

## Cloud saves, current state and telemetry

```mermaid
erDiagram
    AUTH_USERS ||--o| PLAYERS : "owns profile"
    PLAYERS ||--o{ TOWNS : "owns save"
    TOWNS ||--o{ TOWN_VERSIONS : "has checkpoints"
    TOWNS ||--o{ TOWN_CITIZENS : "has current citizens"
    TOWNS ||--o{ TOWN_BUILDINGS : "has tracked current buildings"
    TOWNS ||--o{ TOWN_RESOURCE_BALANCES : "has current resource quantities"
    TOWNS ||--o{ TOWN_LOCATIONS : "has location projections"
    TOWN_LOCATIONS }o--|| LOCATION_DEFINITIONS : "uses definition"
    TOWN_LOCATIONS ||--o{ TOWN_LOCATION_BUILDINGS : "contains current buildings"
    AUTH_USERS ||--o{ TOWN_LOCATION_TOURISM_EVENTS : "owns tourism history"
    GAMEPLAY_EVENTS ||--o{ TOWN_LOCATION_TOURISM_EVENTS : "projects coastal history"
    TOWNS ||--o{ TOWN_ACCOUNTS : "has account identities"
    TOWNS ||--o{ TOWN_LEDGER_TRANSACTIONS : "has local-only purchase history"
    AUTH_USERS o|--o{ TOWN_LEDGER_TRANSACTIONS : "may act"
    TOWN_LEDGER_TRANSACTIONS ||--|{ TOWN_LEDGER_ENTRIES : "has coin postings"
    TOWN_ACCOUNTS ||--o{ TOWN_LEDGER_ENTRIES : "is posted to"
    TOWN_LEDGER_TRANSACTIONS ||--o{ TOWN_RESOURCE_MOVEMENTS : "has stock movements"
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
    TOWN_BUILDINGS {
        uuid town_id PK,FK
        uuid tracking_id PK
        text building_type
        text map
        numeric x
        numeric y
        integer level
        smallint rotation
        bigint district_id
    }
    TOWN_RESOURCE_BALANCES {
        uuid town_id PK,FK
        text resource PK
        numeric quantity
    }
    LOCATION_DEFINITIONS {
        text code PK
        text name
        integer version
    }
    TOWN_LOCATIONS {
        uuid town_id PK,FK
        text map PK
        bigint location_id PK
        uuid tracking_id UK
        text definition_code FK
    }
    TOWN_LOCATION_BUILDINGS {
        uuid town_id PK,FK
        text map PK,FK
        bigint location_id PK,FK
        text building_key PK
        uuid tracking_id
        text building_type
        numeric revenue_coins
    }
    TOWN_LOCATION_TOURISM_EVENTS {
        uuid player_id PK,FK
        text event_id PK
        uuid location_tracking_id
        text kind
        numeric amount_coins
    }
    TOWN_ACCOUNTS {
        uuid town_id PK,FK
        text account_code PK,FK
        text owner_kind
        text owner_key
        text currency_code
        timestamptz created_at
    }
    TOWN_LEDGER_TRANSACTIONS {
        uuid town_id PK,FK
        uuid transaction_id PK
        uuid operation_id
        uuid actor_id FK
        text kind
        integer expected_version
        integer result_version
        jsonb receipt
    }
    TOWN_LEDGER_ENTRIES {
        uuid town_id PK,FK
        uuid transaction_id PK,FK
        smallint line_number PK
        text account_code
        numeric amount
    }
    TOWN_RESOURCE_MOVEMENTS {
        uuid town_id PK,FK
        uuid transaction_id PK,FK
        smallint line_number PK
        text resource
        numeric quantity
        text source
        text destination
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
- `town_buildings` is a checked-in, locally tested projection migration, not a deployed object. It uses existing building tracking UUIDs and current checkpoint fields; missing IDs are not fabricated. `district_id` is not a foreign key because relational district and island entities do not yet exist.
- Clover Coast migration `20261208064000` leaves `towns.state` authoritative. Stable coastal UUIDs map checkpoint island/building instances; tourism history is trigger-derived from the idempotent gameplay event path and cannot award currency independently.
- Clover Coast location tables are checked-in, locally tested read projections of accepted checkpoint state. Their tourism event rows copy the idempotent gameplay observations; they do not authorize new balances or replace checkpoint writes.
- Corporate tower migration `20261208070000` adds only static configuration and a derived view. `corporate_tower_definitions.building_type` is matched by value to `town_buildings.building_type` (no foreign key, because checkpoint building types are free text and legacy saves may hold unknown types). Local-only verification.
- The market ledger tables are in a checked-in, locally tested migration only. Composite town/transaction keys scope receipts, postings, and movements; authenticated owners have read access and ordinary clients have no direct writes. They currently record only the proposed market RPC and explicit restore adjustments; they are not yet deployed or integrated with the game, and existing checkpoint writes remain active.
- `town_accounts` is a checked-in, locally tested registry of town-scoped account identities, not account balances. `(town_id, account_code)` is its primary key; the private account-definition catalog constrains owner kind and currency, and the ledger-entry composite foreign key prevents postings to undefined accounts. Its owner-scoped read policy is not deployed.
- `gameplay_events` uses `(player_id, town_id)` as a composite foreign key and deduplicates by `(player_id, event_id)`. Entity IDs within events are optional references in the record payload. They do not enforce a foreign key to current citizens or buildings.
- `gameplay_pig_activity` derives typed response and purchase rows from `gameplay_events` under the same owner policy. It retains the telemetry town, pig and event keys and optional affected or selling building UUID. Historical rows remain available outside the lifetime of the current checkpoint’s citizen or building rows. The view and its partial source index are locally tested. Hosted deployment is pending.
- `town_population_summary`, `gameplay_daily`, `gameplay_pig_snapshots` and `gameplay_latest_pigs` are invoker-security read models. They follow the underlying owner visibility policies.
- The recovered `city_shares` migration matches the hosted source. Its owner refers to Auth. `get_shared_city` looks up a published snapshot by its share ID. [Data dictionary](DATA_DICTIONARY.md) and [migration history](DATABASE_MIGRATION_HISTORY.md).

## RAG assistant objects

The following objects are defined in the assistant migration and deployed to staging and production. The production corpus is indexed from the 13-source allowlist. It stores curated game and database documentation for PostgreSQL full-text retrieval; no vector extension or embedding columns are configured. The RPCs have no foreign-key relationship to a conversation table because chat history is not persisted.

```mermaid
erDiagram
    PIGCITY_KNOWLEDGE_CHUNKS {
        text source_path PK
        integer chunk_index PK
        text heading
        text content
        tsvector search_vector
        timestamptz indexed_at
    }
    PIGCITY_ASSISTANT_RATE_LIMITS {
        text subject_hash PK
        timestamptz window_started_at
        integer request_count
        timestamptz updated_at
    }
    TOWNS {
        uuid id PK
        uuid player_id FK
        jsonb state
    }
```

`search_pigcity_knowledge` returns only curated public text. `pigcity_assistant_town_context` checks `player_id = auth.uid()` and reads a limited current summary. `consume_pigcity_assistant_quota` is callable only by the server's service role and retains only a short-lived HMAC subject hash.

`pigcity_sql_chat_report(uuid, text, integer)` is an authenticated invoker RPC with fixed report branches over `towns`, `town_citizens`, `town_resource_balances`, and `town_population_summary`. It introduces no stored entity or relationship; SQL Chat has no query-history table. The RPC checks owner identity and bounds rows; the Edge Function validates a report choice and binds parameters rather than executing model-authored SQL. Its migration is deployed to staging and production.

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

### Mayor decisions

`towns (1) → town_mayor_status (0..1)` **publishes its Mayor checkpoint status**. The read-only view exposes the source town's ID and checkpoint version and inherits its owner visibility. It omits towns without a version-1 Mayor payload.
