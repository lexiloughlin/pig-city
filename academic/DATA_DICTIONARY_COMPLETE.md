# Pig City Manager: Complete Data Dictionary

**Database:** pig_city  
**Platform:** MySQL 8.0+, Supabase PostgreSQL 14+  
**Last Updated:** December 8, 2026  
**Tables:** 11 core tables | 10 analytical views | 18 performance indexes

---

## Table Definitions

### Table 1: players
**Description:** User accounts and authentication. Stores player profile information, roles (admin/player), and account status. All login credentials are hashed with PBKDF2-SHA256 (310k iterations).

**Attributes:**
- `player_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique player identifier
- `email` (VARCHAR(255), NOT NULL, UNIQUE): Email address used for login
- `display_name` (VARCHAR(100), NOT NULL): Display name shown in UI
- `password_hash` (VARCHAR(255)): PBKDF2-SHA256 hashed password with salt
- `role` (ENUM('admin', 'player'), DEFAULT 'player'): Permission level (admin has full CRUD; player is read-mostly)
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Account creation date and time
- `updated_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP): Last modification time
- **Indexes:** idx_email (players.email), idx_role (players.role)
- **Relationships:** One player owns many cities, devices, achievements, game saves

---

### Table 2: cities
**Description:** Game cities/towns - one per player game session. Tracks city metadata, current state, treasury balance, and game progression. The state column holds checkpoints of the game world at specific moments.

**Attributes:**
- `city_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique city identifier
- `player_id` (INT, NOT NULL, FOREIGN KEY → players.player_id ON DELETE CASCADE): City owner
- `name` (VARCHAR(100), NOT NULL): City display name (e.g., "Meadowbrook Valley")
- `description` (TEXT): Optional city description or notes
- `is_demo` (BOOLEAN, DEFAULT FALSE): Demo cities allow CRUD operations; protected cities are read-only. Used to prevent accidental changes to main game cities.
- `current_day` (INT, DEFAULT 1): Simulation day counter (represents in-game time progression)
- `treasury_coins` (INT, DEFAULT 1000): City treasury balance in coins. Checked before construction/upgrades/expenses.
- `state` (JSON): Complete game state checkpoint containing serialized game data (pigs, buildings, resources, etc.) for save/restore
- `schema_version` (INT, DEFAULT 1): State schema version for handling migrations between game versions
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): City creation date
- `updated_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP): Last modification time
- **Indexes:** idx_player_id (cities.player_id), idx_created_at (cities.created_at)
- **Unique Constraints:** unique_player_city (player_id, name) — one city name per player
- **Relationships:** One city contains many pigs, buildings, businesses, transactions, resources, employment records, achievements, save history entries

---

### Table 3: pigs
**Description:** Guinea pig entities representing in-game characters. Stores pig metadata, employment status, happiness tracking, and relationships (marriages, families). This is the core entity of the game - each city's population consists of pig records.

**Attributes:**
- `pig_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique pig identifier
- `city_id` (INT, NOT NULL, FOREIGN KEY → cities.city_id ON DELETE CASCADE): City this pig belongs to
- `player_id` (INT, NOT NULL, FOREIGN KEY → players.player_id ON DELETE CASCADE): City owner (denormalized for query speed)
- `name` (VARCHAR(50), NOT NULL): Pig display name (e.g., "Toki", "Whiskers")
- `age_in_days` (INT, DEFAULT 0): Age in simulation days (affects job eligibility, life events)
- `birth_date` (DATETIME): Exact timestamp when pig was born/created
- `skin` (VARCHAR(50)): Visual appearance designation (brown, white, gold, spotted, etc.) for rendering
- `personality` (JSON): Array of 3 personality traits (e.g., ["Foodie", "Sleepy", "Zoomies"]). Affects job affinity, happiness factors, behavior.
- `favorite_snack` (VARCHAR(50)): Preferred treat (hay, veggies, fruit, etc.). Giving this treat increases happiness.
- `job` (VARCHAR(50)): Current job title (banker, baker, chef, farmer, etc.). Determines employer, salary, and working schedule.
- `salary_per_shift` (INT, DEFAULT 100): Coins earned per work shift. Varies by job and experience level.
- `shifts_worked` (INT, DEFAULT 0): Total number of shifts completed (affects experience and performance)
- `happiness_level` (INT, DEFAULT 70, CHECK 0-100): Current happiness 0-100 scale. Affected by wages, housing, relationships, health.
- `happiness_history` (JSON): Array of {day, value} happiness snapshots over time for trend analysis
- `earnings_total` (INT, DEFAULT 0): Total coins earned from all jobs and customer visits (lifetime earnings)
- `treats_received` (INT, DEFAULT 0): Count of treats given (affects satisfaction and loyalty)
- `home_building_id` (INT, FOREIGN KEY → buildings.building_id ON DELETE SET NULL): Current residence. NULL if homeless.
- `is_married` (BOOLEAN, DEFAULT FALSE): Marital status flag
- `spouse_id` (INT, FOREIGN KEY → pigs.pig_id ON DELETE SET NULL): Link to spouse (if married). NULL if unmarried or homeless. Mutual relationship.
- `health_status` (ENUM('healthy', 'sick', 'injured'), DEFAULT 'healthy'): Current health state. Sick/injured pigs have reduced productivity and happiness.
- `last_fed` (DATETIME): Timestamp of last meal. Used to trigger hunger events and notifications.
- `last_petted` (DATETIME): Timestamp of last interaction. Affects happiness and bonding.
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Pig creation/birth date in UTC
- `updated_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP): Last modification time
- `last_activity` (DATETIME): Last recorded action (work, purchase, interaction, etc.) for activity tracking
- **Indexes:** idx_city_id, idx_player_id, idx_job (pigs.job), idx_happiness (pigs.happiness_level)
- **Relationships:** One pig is in one household/building, has one spouse (or NULL), earns through employments and customer visits, appears in transactions, achievements, happiness history

---

### Table 4: buildings
**Description:** Building definitions and instances. Stores physical structures in cities including residences, businesses, farms, and service buildings. Building types define cost and capacity; instances track specific placements and upgrades.

**Attributes:**
- `building_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique building identifier
- `city_id` (INT, NOT NULL, FOREIGN KEY → cities.city_id ON DELETE CASCADE): City this building is in
- `player_id` (INT, NOT NULL, FOREIGN KEY → players.player_id ON DELETE CASCADE): City owner (denormalized)
- `name` (VARCHAR(100), NOT NULL): Building display name (e.g., "Residential Home", "Big Bronson Bank")
- `building_type` (VARCHAR(50)): Classification (home, cafe, bank, office, factory, park, library, farm, etc.). Used to determine function and category.
- `level` (INT, DEFAULT 1): Upgrade level. Level 1 is base; upgrades increase capacity and production. Level cap varies by type.
- `x_coord` (INT): Map position X coordinate (column on 40×30 grid)
- `y_coord` (INT): Map position Y coordinate (row on 40×30 grid)
- `rotation` (INT, DEFAULT 0): Rotation in degrees (0, 90, 180, 270) for visual orientation
- `base_cost` (INT): Initial construction cost in coins. Used for refund calculations.
- `housing_capacity` (INT, DEFAULT 0): Maximum residents if residential (0 if not residential). Increases with level upgrades.
- `current_residents` (INT, DEFAULT 0): Current pig occupancy (≤ housing_capacity). Can never exceed capacity.
- `employment_capacity` (INT, DEFAULT 0): Maximum employees if workplace (0 if not employer). Increases with level upgrades.
- `current_employees` (INT, DEFAULT 0): Current employee count (≤ employment_capacity)
- `production_resource` (VARCHAR(50)): If productive (e.g., farm, factory), what does it produce? (hay, water, vegetables, etc.)
- `production_rate_per_day` (INT, DEFAULT 0): Units produced per game day (0 if not productive)
- `current_stock` (INT, DEFAULT 0): Current inventory of produced resources
- `condition_percent` (INT, DEFAULT 100, CHECK 0-100): Maintenance state. 100% is perfect; <30% triggers decay and reduced production.
- `construction_date` (DATE): Date building was constructed
- `last_upgraded` (DATE): Date of most recent upgrade (NULL if never upgraded)
- `demolition_date` (DATE): Date building was demolished (NULL if standing). Used for query filtering and history.
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Record creation time
- `updated_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP): Last modification time
- **Indexes:** idx_city_id, idx_building_type, idx_coordinates (x_coord, y_coord)
- **Unique Constraints:** Only one building per map square per city (implicit via x_coord, y_coord in queries)
- **Relationships:** One building may host one business, houses zero or more pigs, appears in transactions (construction, upgrades, demolition), tracked in save history

---

### Table 5: businesses
**Description:** Business operations and performance tracking. Represents shops, restaurants, factories, and service businesses operating in buildings. Tracks revenue, expenses, employment, and financial health.

**Attributes:**
- `business_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique business identifier
- `city_id` (INT, NOT NULL, FOREIGN KEY → cities.city_id ON DELETE CASCADE): City this business operates in
- `player_id` (INT, NOT NULL, FOREIGN KEY → players.player_id ON DELETE CASCADE): City owner (denormalized)
- `building_id` (INT, NOT NULL, UNIQUE, FOREIGN KEY → buildings.building_id ON DELETE CASCADE): Physical location building (one business per building)
- `business_type` (VARCHAR(50)): Classification (cafe, bank, office, factory, store, restaurant, salon, etc.)
- `name` (VARCHAR(100)): Business display name (e.g., "Fluff Salon", "Big Bronson Bank")
- `owner_pig_id` (INT, FOREIGN KEY → pigs.pig_id ON DELETE SET NULL): CEO/owner pig (if any). NULL if system-owned.
- `established_date` (DATE): Date business opened/began operations
- `revenue_total` (INT, DEFAULT 0): Total coins received from sales over lifetime. Computed from transactions of type 'sale'.
- `expenses_total` (INT, DEFAULT 0): Total coins spent on wages, supplies, etc. Computed from transactions of type 'expense', 'wage_payment'.
- `current_cash` (INT, DEFAULT 0): Current business account balance. Prevents overspending.
- `employee_count` (INT, DEFAULT 0): Current employee headcount (must be ≤ building.employment_capacity)
- `production_per_day` (INT, DEFAULT 0): Units produced daily (for factories)
- `inventory_items` (INT, DEFAULT 0): Current inventory count (for retail businesses)
- `status` (ENUM('operating', 'closed', 'bankrupt'), DEFAULT 'operating'): Business state. Bankrupt businesses cannot pay wages.
- `performance_rating` (DECIMAL(3,2)): Business rating 0.0-5.0 based on profit margin, customer satisfaction, etc.
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Record creation time
- `updated_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP): Last modification time
- **Indexes:** idx_city_id, idx_business_type, idx_status
- **Relationships:** One business occupies one building, employs many pigs (via employment table), receives transactions (sales, expense payments), owner is one pig (or NULL)

---

### Table 6: transactions
**Description:** Financial ledger recording all money movements in the city. Single source of truth for all coins transferred between pigs, businesses, and city treasury. Used for auditing, analytics, and balance validation.

**Attributes:**
- `transaction_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique transaction identifier
- `city_id` (INT, NOT NULL, FOREIGN KEY → cities.city_id ON DELETE CASCADE): City context
- `player_id` (INT, NOT NULL, FOREIGN KEY → players.player_id ON DELETE CASCADE): City owner (denormalized)
- `game_day` (INT): In-game day this transaction occurred
- `txn_type` (VARCHAR(50)): Transaction classification (salary, sale, purchase, tax, gift, fine, construction_cost, upgrade_cost, etc.). Used for filtering and analytics.
- `amount_coins` (INT): Coins transferred (always positive; direction determined by paid_by/paid_to fields)
- `paid_by` (VARCHAR(100)): Source entity name (pig name, business name, "system", "treasury", etc.)
- `paid_to` (VARCHAR(100)): Destination entity name
- `memo` (TEXT): Optional description (e.g., "Fluff Salon → Whiskers: Salary week 1", "Toki → Big Bronson Bank: Deposit")
- `related_pig_id` (INT, FOREIGN KEY → pigs.pig_id ON DELETE SET NULL): Associated pig (if relevant)
- `related_building_id` (INT, FOREIGN KEY → buildings.building_id ON DELETE SET NULL): Associated building (if construction/demolition)
- `related_business_id` (INT, FOREIGN KEY → businesses.business_id ON DELETE SET NULL): Associated business (if business transaction)
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Timestamp when transaction was recorded
- **Indexes:** idx_city_day (city_id, game_day), idx_txn_type, idx_created_at
- **Constraints:** Transactions are immutable after creation (no updates to preserve audit trail)
- **Relationships:** References one city, one player, optionally one pig/building/business. Part of ledger with bank_accounts (denormalized).

---

### Table 7: resources
**Description:** Resource stocks tracking materials in the city (hay, water, vegetables, grain, etc.). Tracks inventory levels, storage capacity, and market price. Used for farming mechanics and production planning.

**Attributes:**
- `resource_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique resource stock identifier
- `city_id` (INT, NOT NULL, FOREIGN KEY → cities.city_id ON DELETE CASCADE): City this resource is tracked in
- `player_id` (INT, NOT NULL, FOREIGN KEY → players.player_id ON DELETE CASCADE): City owner (denormalized)
- `resource_name` (VARCHAR(50)): Resource type (hay, water, vegetables, grain, straw, pellets, etc.)
- `quantity` (INT, DEFAULT 0): Current stock in storage (must be ≥ 0, ≤ storage_capacity)
- `unit` (VARCHAR(20)): Unit of measurement (bales, gallons, bundles, bags, etc.)
- `storage_capacity` (INT, DEFAULT 1000): Maximum storable quantity. Exceeded = waste.
- `price_per_unit` (INT): Market price per unit in coins (used for buying/selling at market)
- `last_updated` (DATETIME, DEFAULT CURRENT_TIMESTAMP): Last time quantity changed
- **Indexes:** idx_city_resource (city_id, resource_name)
- **Unique Constraints:** unique_city_resource (city_id, resource_name) — one entry per resource per city
- **Relationships:** One resource type per city; consumed by pigs/businesses, produced by farms, affects survival and production

---

### Table 8: employment
**Description:** Job assignments and work history. Link table tracking which pig works which job, employment duration, shifts completed, and earnings. Maintains career history even after employment ends.

**Attributes:**
- `employment_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique employment record identifier
- `pig_id` (INT, NOT NULL, FOREIGN KEY → pigs.pig_id ON DELETE CASCADE): Employee pig
- `city_id` (INT, NOT NULL, FOREIGN KEY → cities.city_id ON DELETE CASCADE): City context
- `job_title` (VARCHAR(50)): Job classification (banker, chef, farmer, waiter, etc.)
- `employer_id` (INT): Building ID or business ID that employed the pig (denormalized from business structure)
- `start_date` (DATE): First day of employment
- `end_date` (DATE): Last day of employment (NULL if currently employed)
- `shifts_completed` (INT, DEFAULT 0): Total shifts worked in this job (affects experience and performance rating)
- `total_earnings` (INT, DEFAULT 0): Total coins earned in this job position (computed from wage transactions)
- `status` (ENUM('active', 'completed', 'terminated'), DEFAULT 'active'): Employment state (active = current; completed = resigned; terminated = fired)
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Record creation time
- `updated_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP): Last modification time
- **Indexes:** idx_pig_id, idx_city_id, idx_status
- **Relationships:** One employment record per pig per job assignment; multiple records per pig show career history; references business/employer

---

### Table 9: happiness_history
**Description:** Temporal tracking of pig happiness changes over simulation time. Records why happiness changed (job success, marriage, treat, illness, etc.) and enables trend analysis and predictive modeling.

**Attributes:**
- `history_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique history record identifier
- `pig_id` (INT, NOT NULL, FOREIGN KEY → pigs.pig_id ON DELETE CASCADE): Pig whose happiness changed
- `city_id` (INT, NOT NULL, FOREIGN KEY → cities.city_id ON DELETE CASCADE): City context
- `game_day` (INT): In-game day of this change
- `happiness_level` (INT): Happiness value at this moment (0-100)
- `change_reason` (VARCHAR(100)): Why did it change? (job_success, marriage, treat, illness, death_of_friend, promotion, demotion, etc.) Used for analytics and causation analysis.
- `related_event_id` (INT): ID of the triggering event (employment_id, achievement_id, etc.) for drill-down
- `recorded_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Timestamp of recording
- **Indexes:** idx_pig_day (pig_id, game_day), idx_city_day (city_id, game_day)
- **Relationships:** References one pig and one city; optionally links to related event that caused change

---

### Table 10: achievements
**Description:** Unlocked player and pig milestones. Tracks accomplishments like career milestones, financial goals, social achievements, and happiness targets. Points contribute to player progression.

**Attributes:**
- `achievement_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique achievement identifier
- `city_id` (INT, NOT NULL, FOREIGN KEY → cities.city_id ON DELETE CASCADE): City where achievement was earned
- `pig_id` (INT, FOREIGN KEY → pigs.pig_id ON DELETE SET NULL): Pig who earned it (NULL if city-wide achievement)
- `player_id` (INT, NOT NULL, FOREIGN KEY → players.player_id ON DELETE CASCADE): Player who earned it
- `achievement_type` (VARCHAR(50)): Category (career, financial, social, happiness, population, construction, etc.)
- `achievement_name` (VARCHAR(100)): Achievement title (e.g., "Millionaire Pig", "Perfect Household", "Thriving City")
- `description` (TEXT): Achievement description and unlock criteria
- `earned_on` (DATE): Date achievement was unlocked
- `points_awarded` (INT, DEFAULT 0): Points toward player progression/leaderboard
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Record creation time
- **Indexes:** idx_city_id, idx_player_id, idx_achievement_type
- **Relationships:** References city, pig (optional), and player; contributes to player stats and leaderboard

---

### Table 11: game_save_history
**Description:** Version control for game saves. Maintains snapshots of complete game state for restore/rollback functionality. Enables players to load previous versions if something goes wrong.

**Attributes:**
- `save_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique save checkpoint identifier
- `city_id` (INT, NOT NULL, FOREIGN KEY → cities.city_id ON DELETE CASCADE): City this save belongs to
- `player_id` (INT, NOT NULL, FOREIGN KEY → players.player_id ON DELETE CASCADE): City owner
- `version` (INT): Sequential save version number (1, 2, 3, ...)
- `state` (JSON): Complete serialized game state snapshot at this point (all pigs, buildings, resources, transactions, etc.)
- `change_summary` (TEXT): Human-readable summary of changes since previous save (e.g., "Added 5 pigs, built 3 homes, 100 coins treasury income")
- `platform` (VARCHAR(20)): Platform where save originated (web, desktop, mobile)
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Timestamp of save creation
- **Indexes:** idx_city_version (city_id, version), idx_created_at
- **Unique Constraints:** unique_city_version (city_id, version) — version numbers sequential per city
- **Relationships:** References one city and one player; enables restore by loading state JSON

---

### Table 12: player_devices
**Description:** Cross-device play tracking. Maintains registry of all devices a player uses, enabling cloud sync and multi-device consistency. Tracks device type, OS, browser, and last active time.

**Attributes:**
- `device_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique device registration identifier
- `player_id` (INT, NOT NULL, FOREIGN KEY → players.player_id ON DELETE CASCADE): Device owner
- `device_identifier` (VARCHAR(255), NOT NULL, UNIQUE): Hardware-specific ID (fingerprint, UDID, etc.) to prevent duplicates
- `device_name` (VARCHAR(100)): User-friendly device name (e.g., "My MacBook", "iPad Mini")
- `device_type` (VARCHAR(20)): Category (web, desktop, mobile, tablet)
- `operating_system` (VARCHAR(50)): OS name (macOS, Windows, Linux, iOS, Android, etc.)
- `browser_name` (VARCHAR(50)): Browser used (Chrome, Safari, Firefox, Edge, etc., or "app" for native)
- `last_active` (DATETIME): Most recent activity on this device
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Device first registered
- `updated_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP): Last modification
- **Indexes:** idx_player_id, idx_last_active
- **Relationships:** References one player; used to sync saves across devices and detect multi-platform play

---

### Table 13: player_stats
**Description:** Aggregated player statistics and progression metrics. Computed summary of player accomplishments and play style. Used for leaderboards, recommendations, and player analytics.

**Attributes:**
- `stat_id` (INT, PRIMARY KEY, AUTO_INCREMENT): Unique player stats record identifier
- `player_id` (INT, NOT NULL, UNIQUE, FOREIGN KEY → players.player_id ON DELETE CASCADE): Stats owner
- `total_games_created` (INT, DEFAULT 0): Count of cities created across all time
- `total_games_deleted` (INT, DEFAULT 0): Count of cities deleted or abandoned
- `total_pigs_raised` (INT, DEFAULT 0): Cumulative pig count across all cities (lifetime)
- `total_buildings_built` (INT, DEFAULT 0): Cumulative buildings constructed (lifetime)
- `total_coins_earned` (INT, DEFAULT 0): Total coins earned across all cities (lifetime sum of pig earnings)
- `total_minutes_played` (INT, DEFAULT 0): Cumulative play time in minutes
- `games_exported` (INT, DEFAULT 0): Count of saves exported to file
- `games_imported` (INT, DEFAULT 0): Count of saves imported from file
- `achievements_list` (JSON): Array of achievement IDs or names earned
- `challenges_completed` (INT, DEFAULT 0): Count of special challenges completed
- `marriages_arranged` (INT, DEFAULT 0): Count of pig marriages facilitated
- `islands_created` (INT, DEFAULT 0): Count of islands created (if multi-island feature enabled)
- `highest_population` (INT, DEFAULT 0): Peak population reached in any single city
- `favorite_building` (VARCHAR(50)): Most-built building type by count
- `favorite_pig` (VARCHAR(50)): Most-played pig name (most shifts worked)
- `preferred_platform` (VARCHAR(20)): Most-used platform (web, desktop, mobile) based on play time
- `play_sessions` (INT, DEFAULT 0): Count of distinct play sessions (logins)
- `created_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP): Record creation time
- `updated_at` (TIMESTAMP, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP): Last modification time (updated via trigger when stats change)
- **Relationships:** One-to-one with players table; computed from achievement, employment, building, and transaction tables

---

## Analytical Views (Read-Only)

These views compute derived metrics and are exposed to the SQL Chat system for safe querying:

### View: v_cities
Summarizes key metrics for each city including population, building count, housing metrics.

**Columns:** city_id, player_id, city_name, current_day, treasury_coins, is_demo, population, building_count, business_count, home_count, total_housing_capacity, created_at, updated_at

---

### View: v_pigs
Detailed pig information including employment status, earnings, and relationships.

**Columns:** pig_id, city_id, player_id, name, age_in_days, skin, personality, job, happiness_level, earnings_total, spouse_name, health_status, home_building_name, lifetime_earnings, last_activity

---

### View: v_buildings
Active buildings with computed occupancy percentages.

**Columns:** building_id, city_id, player_id, name, building_type, level, x_coord, y_coord, base_cost, housing_capacity, current_residents, employment_capacity, current_employees, production_resource, production_rate_per_day, current_stock, condition_percent, status

---

### View: v_businesses
Business performance including profit calculation and occupancy percentage.

**Columns:** business_id, city_id, player_id, building_id, business_type, name, owner_pig_name, revenue_total, expenses_total, profit_total, current_cash, employee_count, inventory_items, status, occupancy_pct

---

### View: v_employment_summary
City-level employment metrics: total population, employed count, unemployment rate.

**Columns:** city_id, player_id, population, employed, unemployed, unemployment_rate_pct

---

### View: v_resource_stocks
Current resource inventory by city with storage utilization percentage.

**Columns:** resource_id, city_id, player_id, resource, quantity, unit, storage_capacity, price_per_unit, storage_pct

---

### View: v_transactions
Financial history ordered by game day descending.

**Columns:** transaction_id, city_id, player_id, game_day, txn_type, amount_coins, paid_by, paid_to, memo, related_pig_id, related_building_id, related_business_id, created_at

---

### View: v_city_daily_stats
Aggregate daily metrics: population, employment, buildings, treasury.

**Columns:** city_id, player_id, game_day, population, employed, buildings, businesses, treasury_coins, updated_at

---

## Indexing Strategy

**Purpose:** Optimize query performance for common access patterns in both CRUD operations and analytical queries.

**Indexes Created:**

| Index Name | Table | Columns | Purpose |
|-----------|-------|---------|---------|
| idx_email | players | email | Fast login lookups |
| idx_role | players | role | Filter users by permission level |
| idx_player_id | cities | player_id | List cities by owner |
| idx_created_at | cities | created_at | Sort/filter cities by date |
| idx_city_id | pigs | city_id | Find all pigs in a city |
| idx_player_id | pigs | player_id | Find all pigs owned by player |
| idx_job | pigs | job | Filter pigs by employment |
| idx_happiness | pigs | happiness_level | Find sad pigs, sort by happiness |
| idx_city_id | buildings | city_id | List buildings in city |
| idx_building_type | buildings | building_type | Filter by category |
| idx_coordinates | buildings | (x_coord, y_coord) | Check map occupancy |
| idx_city_id | businesses | city_id | List businesses in city |
| idx_business_type | businesses | business_type | Filter by industry |
| idx_status | businesses | status | Find operating/bankrupt businesses |
| idx_city_day | transactions | (city_id, game_day) | Query transactions by day range |
| idx_txn_type | transactions | txn_type | Filter transactions by type |
| idx_city_resource | resources | (city_id, resource_name) | Find resource stocks quickly |
| idx_pig_day | happiness_history | (pig_id, game_day) | Pig happiness trend analysis |
| idx_city_day | happiness_history | (city_id, game_day) | City happiness trends |
| idx_last_active | player_devices | last_active | Find recently active devices |

---

## Foreign Key Constraints and Cascade Rules

**Purpose:** Maintain referential integrity and define data deletion behavior.

| Constraint | Source Table | Target Table | Delete Behavior | Reason |
|-----------|--------------|--------------|-----------------|--------|
| player_id | cities | players | CASCADE | City belongs to player; delete player deletes their cities |
| city_id | pigs | cities | CASCADE | Pig belongs to city; delete city deletes all pigs |
| city_id | buildings | cities | CASCADE | Building belongs to city; delete city removes buildings |
| city_id | businesses | cities | CASCADE | Business belongs to city; delete city closes businesses |
| building_id | businesses | buildings | CASCADE | Business occupies building; delete building closes business |
| city_id | transactions | cities | CASCADE | Transaction belongs to city; delete city removes ledger |
| city_id | employment | cities | CASCADE | Employment record belongs to city context |
| pig_id | employment | pigs | CASCADE | Employment belongs to pig; delete pig removes job records |
| pig_id | happiness_history | pigs | CASCADE | History belongs to pig; delete pig removes history |
| city_id | happiness_history | cities | CASCADE | History belongs to city; delete city removes history |
| pig_id | achievements | pigs | SET NULL | Achievement may reference pig; deleting pig nulls reference |
| city_id | achievements | cities | CASCADE | Achievement belongs to city; delete city removes achievements |
| player_id | achievements | players | CASCADE | Achievement belongs to player; delete player removes achievements |
| city_id | game_save_history | cities | CASCADE | Save belongs to city; delete city removes saves |
| player_id | game_save_history | players | CASCADE | Save belongs to player; delete player removes saves |
| player_id | player_devices | players | CASCADE | Device belongs to player; delete player unregisters devices |
| player_id | player_stats | players | CASCADE | Stats belong to player; delete player removes stats |
| spouse_id | pigs | pigs | SET NULL | Marriage link; deleting spouse nulls the reference but keeps pig alive |
| home_building_id | pigs | buildings | SET NULL | Pig's home may be deleted; pig becomes homeless but isn't deleted |

---

## CHECK Constraints

**Purpose:** Enforce business logic and data validity at database level.

| Constraint | Table | Condition | Purpose |
|-----------|-------|-----------|---------|
| chk_happiness | pigs | happiness_level BETWEEN 0 AND 100 | Happiness must be valid percentage |
| chk_condition | buildings | condition_percent BETWEEN 0 AND 100 | Condition must be valid percentage |
| chk_self_marriage | pigs | spouse_id != pig_id (implicit in app logic) | Pig cannot marry itself |
| chk_treasury_nonnegative | cities | treasury_coins >= 0 | Treasury cannot be negative |

---

## Unique Constraints

**Purpose:** Prevent duplicate entities and ensure data uniqueness.

| Constraint | Table | Columns | Purpose |
|-----------|-------|---------|---------|
| unique_email | players | email | One account per email |
| unique_player_city | cities | (player_id, name) | One city name per player |
| unique_city_resource | resources | (city_id, resource_name) | One resource entry per city |
| unique_city_version | game_save_history | (city_id, version) | Save versions sequential per city |
| unique_device_id | player_devices | device_identifier | One registration per device |
| unique_player_stats | player_stats | player_id | One stats record per player |

---

## Data Type Standards

**Used across schema:**

- **IDs:** INT with AUTO_INCREMENT for primary keys; ensures uniqueness and sorting
- **Text:** VARCHAR(50-255) for names, enums; TEXT for long descriptions; JSON for complex structures
- **Money:** INT for coins (no decimals in Pig City economy)
- **Counts:** INT for population, inventory, transactions
- **Dates/Times:** DATE for game events; TIMESTAMP (UTC) for system events
- **Booleans:** BOOLEAN/TINYINT(1) for flags (is_demo, is_married, etc.)
- **Enums:** ENUM for restricted sets (role, status, health_status, txn_type)

---

## NULL Handling

**Columns that allow NULL (and why):**

- `description` (cities) — City may not have descriptive text
- `password_hash` (players) — Social login accounts may not have passwords
- `spouse_id` (pigs) — Pig may be unmarried
- `home_building_id` (pigs) — Pig may be homeless (but still alive and employed)
- `owner_pig_id` (businesses) — System-owned businesses without pig CEO
- `pig_id` (achievements) — City-wide achievements don't belong to individual pig
- `last_upgraded` (buildings) — Building never upgraded starts NULL
- `demolition_date` (buildings) — Standing buildings have NULL demolition date
- `end_date` (employment) — Currently employed pigs have NULL end_date
- `related_pig_id`, `related_building_id`, `related_business_id` (transactions) — Not all transactions relate to these entities
- `last_fed`, `last_petted` (pigs) — Newly created pigs start NULL
- `last_active` (player_devices) — Recently registered devices may show NULL initially

---

## Notes on Data Integrity

1. **Ledger Consistency:** The transactions table is immutable and is the single source of truth for all money movements. Account balances are computed from transactions, never stored directly.

2. **City Isolation:** All queries include city_id filtering to ensure players see only their own cities. Views enforce this automatically.

3. **Historical Preservation:** Deleted entities keep their related records (transactions, employment history, achievements) for audit trails. Demolition_date is set rather than row deletion.

4. **Atomicity:** Multi-step operations (construction, upgrade, employment) are wrapped in transactions to ensure consistency. If any step fails, all roll back.

5. **Cascading Relationships:** If a city is deleted, all dependent entities cascade (pigs, buildings, businesses, transactions). If a business is deleted, its jobs cascade. If a household is deleted, pigs become homeless (SET NULL) but survive.

---

**End of Data Dictionary**

*Total entities: 13 tables + 8 views | Total columns: 150+ | Total constraints: 25+ | Last verified: December 8, 2026*
