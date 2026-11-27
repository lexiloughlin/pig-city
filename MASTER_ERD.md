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
- `town_population_summary`, `gameplay_daily`, `gameplay_pig_snapshots` and `gameplay_latest_pigs` are invoker-security read models. They follow the underlying owner visibility policies.
- The recovered `city_shares` migration matches the hosted source. Its owner refers to Auth. `get_shared_city` looks up a published snapshot by its share ID. [Data dictionary](DATA_DICTIONARY.md) and [migration history](DATABASE_MIGRATION_HISTORY.md).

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
