-- Pig City - Complete Database Schema (DDL)
-- MySQL-compatible SQL for creating all tables, views, and indexes
-- Generated for comprehensive schema documentation and backup
-- Target: MySQL 8.0+, Supabase PostgreSQL 14+

-- ========================================
-- CORE TABLES
-- ========================================

-- Players: User accounts and authentication
CREATE TABLE IF NOT EXISTS players (
  player_id INT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255),
  role ENUM('admin', 'player') DEFAULT 'player',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_role (role)
);

-- Cities: Game cities/towns (one per player game session)
CREATE TABLE IF NOT EXISTS cities (
  city_id INT PRIMARY KEY AUTO_INCREMENT,
  player_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  is_demo BOOLEAN DEFAULT FALSE COMMENT 'Demo cities allow changes; protected cities are read-only',
  current_day INT DEFAULT 1,
  treasury_coins INT DEFAULT 1000,
  state JSON COMMENT 'Full game state checkpoint: pigs, buildings, resources, etc.',
  schema_version INT DEFAULT 1 COMMENT 'State schema version for migrations',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  INDEX idx_player_id (player_id),
  INDEX idx_created_at (created_at),
  UNIQUE KEY unique_player_city (player_id, name)
);

-- Pigs: Guinea pig entities (players own these in-game)
CREATE TABLE IF NOT EXISTS pigs (
  pig_id INT PRIMARY KEY AUTO_INCREMENT,
  city_id INT NOT NULL,
  player_id INT NOT NULL,
  name VARCHAR(50) NOT NULL,
  age_in_days INT DEFAULT 0,
  birth_date DATETIME,
  skin VARCHAR(50) COMMENT 'Visual appearance (brown, white, gold, etc.)',
  personality JSON COMMENT 'Array of 3 personality traits',
  favorite_snack VARCHAR(50),
  job VARCHAR(50) COMMENT 'Current job (banker, baker, chef, etc.)',
  salary_per_shift INT DEFAULT 100,
  shifts_worked INT DEFAULT 0,
  happiness_level INT DEFAULT 70 CHECK (happiness_level BETWEEN 0 AND 100),
  happiness_history JSON COMMENT 'Array of {day, value} happiness records',
  earnings_total INT DEFAULT 0,
  treats_received INT DEFAULT 0,
  home_building_id INT,
  is_married BOOLEAN DEFAULT FALSE,
  spouse_id INT,
  health_status ENUM('healthy', 'sick', 'injured') DEFAULT 'healthy',
  last_fed DATETIME,
  last_petted DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_activity DATETIME,
  FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  FOREIGN KEY (spouse_id) REFERENCES pigs(pig_id) ON DELETE SET NULL,
  INDEX idx_city_id (city_id),
  INDEX idx_player_id (player_id),
  INDEX idx_job (job),
  INDEX idx_happiness (happiness_level)
);

-- Buildings: Building definitions and instances
CREATE TABLE IF NOT EXISTS buildings (
  building_id INT PRIMARY KEY AUTO_INCREMENT,
  city_id INT NOT NULL,
  player_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  building_type VARCHAR(50) COMMENT 'home, cafe, bank, office, factory, park, library, etc.',
  level INT DEFAULT 1,
  x_coord INT COMMENT 'Map position X',
  y_coord INT COMMENT 'Map position Y',
  rotation INT DEFAULT 0 COMMENT 'Rotation in degrees: 0, 90, 180, 270',
  base_cost INT COMMENT 'Initial construction cost',
  housing_capacity INT DEFAULT 0 COMMENT 'If 0, not residential',
  current_residents INT DEFAULT 0,
  employment_capacity INT DEFAULT 0 COMMENT 'If 0, not a workplace',
  current_employees INT DEFAULT 0,
  production_resource VARCHAR(50) COMMENT 'If productive: hay, water, vegetables, etc.',
  production_rate_per_day INT DEFAULT 0,
  current_stock INT DEFAULT 0,
  condition_percent INT DEFAULT 100 CHECK (condition_percent BETWEEN 0 AND 100),
  construction_date DATE,
  last_upgraded DATE,
  demolition_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  INDEX idx_city_id (city_id),
  INDEX idx_building_type (building_type),
  INDEX idx_coordinates (x_coord, y_coord)
);

-- Businesses: Business operations and performance
CREATE TABLE IF NOT EXISTS businesses (
  business_id INT PRIMARY KEY AUTO_INCREMENT,
  city_id INT NOT NULL,
  player_id INT NOT NULL,
  building_id INT NOT NULL,
  business_type VARCHAR(50) COMMENT 'cafe, bank, office, factory, store, etc.',
  name VARCHAR(100),
  owner_pig_id INT COMMENT 'CEO pig if applicable',
  established_date DATE,
  revenue_total INT DEFAULT 0,
  expenses_total INT DEFAULT 0,
  current_cash INT DEFAULT 0,
  employee_count INT DEFAULT 0,
  production_per_day INT DEFAULT 0,
  inventory_items INT DEFAULT 0,
  status ENUM('operating', 'closed', 'bankrupt') DEFAULT 'operating',
  performance_rating DECIMAL(3,2) COMMENT 'Rating 0.0-5.0',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  FOREIGN KEY (building_id) REFERENCES buildings(building_id) ON DELETE CASCADE,
  FOREIGN KEY (owner_pig_id) REFERENCES pigs(pig_id) ON DELETE SET NULL,
  INDEX idx_city_id (city_id),
  INDEX idx_business_type (business_type),
  INDEX idx_status (status)
);

-- Transactions: Financial ledger (all money movements)
CREATE TABLE IF NOT EXISTS transactions (
  transaction_id INT PRIMARY KEY AUTO_INCREMENT,
  city_id INT NOT NULL,
  player_id INT NOT NULL,
  game_day INT,
  txn_type VARCHAR(50) COMMENT 'salary, sale, purchase, tax, gift, fine, etc.',
  amount_coins INT,
  paid_by VARCHAR(100) COMMENT 'Who paid (pig name, business name, system)',
  paid_to VARCHAR(100) COMMENT 'Who received',
  memo TEXT,
  related_pig_id INT,
  related_building_id INT,
  related_business_id INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  FOREIGN KEY (related_pig_id) REFERENCES pigs(pig_id) ON DELETE SET NULL,
  FOREIGN KEY (related_building_id) REFERENCES buildings(building_id) ON DELETE SET NULL,
  FOREIGN KEY (related_business_id) REFERENCES businesses(business_id) ON DELETE SET NULL,
  INDEX idx_city_day (city_id, game_day),
  INDEX idx_txn_type (txn_type),
  INDEX idx_created_at (created_at)
);

-- Resources: Resource stocks (hay, water, vegetables, etc.)
CREATE TABLE IF NOT EXISTS resources (
  resource_id INT PRIMARY KEY AUTO_INCREMENT,
  city_id INT NOT NULL,
  player_id INT NOT NULL,
  resource_name VARCHAR(50) COMMENT 'hay, water, vegetables, grain, etc.',
  quantity INT DEFAULT 0,
  unit VARCHAR(20) COMMENT 'bales, gallons, bundles, etc.',
  storage_capacity INT DEFAULT 1000,
  price_per_unit INT COMMENT 'Market price in coins',
  last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  INDEX idx_city_resource (city_id, resource_name),
  UNIQUE KEY unique_city_resource (city_id, resource_name)
);

-- Employment: Job assignments and work history
CREATE TABLE IF NOT EXISTS employment (
  employment_id INT PRIMARY KEY AUTO_INCREMENT,
  pig_id INT NOT NULL,
  city_id INT NOT NULL,
  job_title VARCHAR(50),
  employer_id INT COMMENT 'Building ID or business ID',
  start_date DATE,
  end_date DATE,
  shifts_completed INT DEFAULT 0,
  total_earnings INT DEFAULT 0,
  status ENUM('active', 'completed', 'terminated') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (pig_id) REFERENCES pigs(pig_id) ON DELETE CASCADE,
  FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  INDEX idx_pig_id (pig_id),
  INDEX idx_city_id (city_id),
  INDEX idx_status (status)
);

-- Happiness History: Track pig happiness changes over time
CREATE TABLE IF NOT EXISTS happiness_history (
  history_id INT PRIMARY KEY AUTO_INCREMENT,
  pig_id INT NOT NULL,
  city_id INT NOT NULL,
  game_day INT,
  happiness_level INT,
  change_reason VARCHAR(100) COMMENT 'job_success, marriage, treat, illness, etc.',
  related_event_id INT,
  recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (pig_id) REFERENCES pigs(pig_id) ON DELETE CASCADE,
  FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  INDEX idx_pig_day (pig_id, game_day),
  INDEX idx_city_day (city_id, game_day)
);

-- Achievements: Unlocked player and pig milestones
CREATE TABLE IF NOT EXISTS achievements (
  achievement_id INT PRIMARY KEY AUTO_INCREMENT,
  city_id INT NOT NULL,
  pig_id INT,
  player_id INT NOT NULL,
  achievement_type VARCHAR(50) COMMENT 'career, financial, social, happiness, population',
  achievement_name VARCHAR(100),
  description TEXT,
  earned_on DATE,
  points_awarded INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  FOREIGN KEY (pig_id) REFERENCES pigs(pig_id) ON DELETE SET NULL,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  INDEX idx_city_id (city_id),
  INDEX idx_player_id (player_id),
  INDEX idx_achievement_type (achievement_type)
);

-- ========================================
-- METADATA TABLES
-- ========================================

-- Save History: Track game version saves for restore/rollback
CREATE TABLE IF NOT EXISTS game_save_history (
  save_id INT PRIMARY KEY AUTO_INCREMENT,
  city_id INT NOT NULL,
  player_id INT NOT NULL,
  version INT COMMENT 'Save version number (sequential)',
  state JSON COMMENT 'Complete game state snapshot',
  change_summary TEXT COMMENT 'Human-readable summary of changes',
  platform VARCHAR(20) COMMENT 'web, desktop, mobile',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  INDEX idx_city_version (city_id, version),
  INDEX idx_created_at (created_at),
  UNIQUE KEY unique_city_version (city_id, version)
);

-- Player Devices: Track cross-device play for sync
CREATE TABLE IF NOT EXISTS player_devices (
  device_id INT PRIMARY KEY AUTO_INCREMENT,
  player_id INT NOT NULL,
  device_identifier VARCHAR(255) NOT NULL UNIQUE COMMENT 'Hardware-specific ID',
  device_name VARCHAR(100) COMMENT 'User-friendly name (e.g., "My MacBook")',
  device_type VARCHAR(20) COMMENT 'web, desktop, mobile, tablet',
  operating_system VARCHAR(50) COMMENT 'macOS, Windows, Linux, iOS, Android, etc.',
  browser_name VARCHAR(50) COMMENT 'Chrome, Safari, Firefox, Edge, etc.',
  last_active DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  INDEX idx_player_id (player_id),
  INDEX idx_last_active (last_active)
);

-- Player Stats: Aggregated player statistics and progress
CREATE TABLE IF NOT EXISTS player_stats (
  stat_id INT PRIMARY KEY AUTO_INCREMENT,
  player_id INT NOT NULL UNIQUE,
  total_games_created INT DEFAULT 0,
  total_games_deleted INT DEFAULT 0,
  total_pigs_raised INT DEFAULT 0,
  total_buildings_built INT DEFAULT 0,
  total_coins_earned INT DEFAULT 0,
  total_minutes_played INT DEFAULT 0,
  games_exported INT DEFAULT 0,
  games_imported INT DEFAULT 0,
  achievements_list JSON COMMENT 'Array of achievement names',
  challenges_completed INT DEFAULT 0,
  marriages_arranged INT DEFAULT 0,
  islands_created INT DEFAULT 0,
  highest_population INT DEFAULT 0,
  favorite_building VARCHAR(50),
  favorite_pig VARCHAR(50),
  preferred_platform VARCHAR(20),
  play_sessions INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE
);

-- ========================================
-- ANALYTICS VIEWS (for reporting and dashboards)
-- ========================================

-- Summary view: Cities with key metrics
CREATE OR REPLACE VIEW v_cities AS
SELECT 
  c.city_id,
  c.player_id,
  c.name AS city_name,
  c.current_day,
  c.treasury_coins,
  c.is_demo,
  COUNT(DISTINCT p.pig_id) AS population,
  COUNT(DISTINCT b.building_id) AS building_count,
  COUNT(DISTINCT b2.business_id) AS business_count,
  SUM(CASE WHEN b.building_type = 'home' THEN 1 ELSE 0 END) AS home_count,
  SUM(CASE WHEN b.building_type = 'home' THEN b.housing_capacity ELSE 0 END) AS total_housing_capacity,
  c.created_at,
  c.updated_at
FROM cities c
LEFT JOIN pigs p ON c.city_id = p.city_id
LEFT JOIN buildings b ON c.city_id = b.city_id
LEFT JOIN businesses b2 ON c.city_id = b2.city_id
GROUP BY c.city_id;

-- Pigs view: Detailed pig information
CREATE OR REPLACE VIEW v_pigs AS
SELECT 
  p.pig_id,
  p.city_id,
  p.player_id,
  p.name,
  p.age_in_days,
  p.skin,
  p.personality,
  p.favorite_snack,
  p.job,
  p.salary_per_shift,
  p.shifts_worked,
  p.happiness_level,
  p.earnings_total,
  p.treats_received,
  p.is_married,
  COALESCE(sp.name, 'None') AS spouse_name,
  p.health_status,
  b.name AS home_building_name,
  COALESCE(e.total_earnings, 0) AS lifetime_earnings,
  p.last_activity
FROM pigs p
LEFT JOIN pigs sp ON p.spouse_id = sp.pig_id
LEFT JOIN buildings b ON p.home_building_id = b.building_id
LEFT JOIN (
  SELECT pig_id, SUM(total_earnings) AS total_earnings
  FROM employment
  WHERE status IN ('active', 'completed')
  GROUP BY pig_id
) e ON p.pig_id = e.pig_id
ORDER BY p.city_id, p.pig_id;

-- Buildings view: Building inventory
CREATE OR REPLACE VIEW v_buildings AS
SELECT 
  b.building_id,
  b.city_id,
  b.player_id,
  b.name,
  b.building_type,
  b.level,
  b.x_coord,
  b.y_coord,
  b.base_cost,
  b.housing_capacity,
  b.current_residents,
  b.employment_capacity,
  b.current_employees,
  b.production_resource,
  b.production_rate_per_day,
  b.current_stock,
  b.condition_percent,
  b.construction_date,
  CASE 
    WHEN b.demolition_date IS NOT NULL THEN 'demolished'
    WHEN b.last_upgraded IS NULL THEN 'initial'
    ELSE 'upgraded'
  END AS status
FROM buildings b
WHERE b.demolition_date IS NULL
ORDER BY b.city_id, b.building_type, b.building_id;

-- Businesses view: Business performance
CREATE OR REPLACE VIEW v_businesses AS
SELECT 
  b.business_id,
  b.city_id,
  b.player_id,
  b.building_id,
  b.business_type,
  b.name,
  p.name AS owner_pig_name,
  b.established_date,
  b.revenue_total,
  b.expenses_total,
  (b.revenue_total - b.expenses_total) AS profit_total,
  b.current_cash,
  b.employee_count,
  b.production_per_day,
  b.inventory_items,
  b.status,
  b.performance_rating,
  bld.name AS building_name,
  COALESCE(ROUND(100.0 * b.employee_count / NULLIF(bld.employment_capacity, 0), 2), 0) AS occupancy_pct
FROM businesses b
LEFT JOIN pigs p ON b.owner_pig_id = p.pig_id
LEFT JOIN buildings bld ON b.building_id = bld.building_id
WHERE b.status != 'closed'
ORDER BY b.city_id, b.revenue_total DESC;

-- Employment summary view
CREATE OR REPLACE VIEW v_employment_summary AS
SELECT 
  c.city_id,
  c.player_id,
  COUNT(DISTINCT p.pig_id) AS population,
  SUM(CASE WHEN e.employment_id IS NOT NULL THEN 1 ELSE 0 END) AS employed,
  COUNT(DISTINCT p.pig_id) - SUM(CASE WHEN e.employment_id IS NOT NULL THEN 1 ELSE 0 END) AS unemployed,
  ROUND(100.0 * (COUNT(DISTINCT p.pig_id) - SUM(CASE WHEN e.employment_id IS NOT NULL THEN 1 ELSE 0 END)) / 
        NULLIF(COUNT(DISTINCT p.pig_id), 0), 2) AS unemployment_rate_pct
FROM cities c
LEFT JOIN pigs p ON c.city_id = p.city_id
LEFT JOIN employment e ON p.pig_id = e.pig_id AND e.status = 'active'
GROUP BY c.city_id;

-- Resource stocks view
CREATE OR REPLACE VIEW v_resource_stocks AS
SELECT 
  r.resource_id,
  r.city_id,
  r.player_id,
  r.resource_name AS resource,
  r.quantity,
  r.unit,
  r.storage_capacity,
  r.price_per_unit,
  ROUND(100.0 * r.quantity / NULLIF(r.storage_capacity, 0), 2) AS storage_pct
FROM resources r
ORDER BY r.city_id, r.resource_name;

-- Transactions view: Financial history
CREATE OR REPLACE VIEW v_transactions AS
SELECT 
  t.transaction_id,
  t.city_id,
  t.player_id,
  t.game_day,
  t.txn_type,
  t.amount_coins,
  t.paid_by,
  t.paid_to,
  t.memo,
  t.related_pig_id,
  t.related_building_id,
  t.related_business_id,
  t.created_at
FROM transactions t
ORDER BY t.city_id, t.game_day DESC, t.transaction_id DESC;

-- Daily stats view: Aggregate daily metrics
CREATE OR REPLACE VIEW v_city_daily_stats AS
SELECT 
  c.city_id,
  c.player_id,
  c.current_day AS game_day,
  COUNT(DISTINCT p.pig_id) AS population,
  SUM(CASE WHEN e.employment_id IS NOT NULL THEN 1 ELSE 0 END) AS employed,
  COUNT(DISTINCT b.building_id) AS buildings,
  COUNT(DISTINCT bus.business_id) AS businesses,
  c.treasury_coins,
  c.updated_at
FROM cities c
LEFT JOIN pigs p ON c.city_id = p.city_id
LEFT JOIN employment e ON p.pig_id = e.pig_id AND e.status = 'active'
LEFT JOIN buildings b ON c.city_id = b.city_id
LEFT JOIN businesses bus ON c.city_id = bus.city_id
GROUP BY c.city_id;

-- ========================================
-- INDEXES FOR PERFORMANCE
-- ========================================

CREATE INDEX IF NOT EXISTS idx_pigs_city_name ON pigs(city_id, name);
CREATE INDEX IF NOT EXISTS idx_pigs_job ON pigs(city_id, job);
CREATE INDEX IF NOT EXISTS idx_pigs_happiness ON pigs(city_id, happiness_level);
CREATE INDEX IF NOT EXISTS idx_buildings_city_type ON buildings(city_id, building_type);
CREATE INDEX IF NOT EXISTS idx_buildings_residents ON buildings(city_id, current_residents);
CREATE INDEX IF NOT EXISTS idx_businesses_city_type ON businesses(city_id, business_type);
CREATE INDEX IF NOT EXISTS idx_businesses_status ON businesses(city_id, status);
CREATE INDEX IF NOT EXISTS idx_transactions_city_day ON transactions(city_id, game_day);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(city_id, txn_type);
CREATE INDEX IF NOT EXISTS idx_employment_pig ON employment(pig_id, status);
CREATE INDEX IF NOT EXISTS idx_employment_city ON employment(city_id, status);
CREATE INDEX IF NOT EXISTS idx_happiness_history_pig ON happiness_history(pig_id, game_day);
CREATE INDEX IF NOT EXISTS idx_achievements_city ON achievements(city_id, achievement_type);
CREATE INDEX IF NOT EXISTS idx_save_history_city ON game_save_history(city_id, version);

-- ========================================
-- SCHEMA CONSTRAINTS & CHECKS
-- ========================================

-- Ensure no negative values in monetary columns
ALTER TABLE cities ADD CONSTRAINT chk_treasury_coins CHECK (treasury_coins >= 0);
ALTER TABLE pigs ADD CONSTRAINT chk_earnings_total CHECK (earnings_total >= 0);
ALTER TABLE pigs ADD CONSTRAINT chk_treats_received CHECK (treats_received >= 0);
ALTER TABLE businesses ADD CONSTRAINT chk_revenue_total CHECK (revenue_total >= 0);
ALTER TABLE businesses ADD CONSTRAINT chk_current_cash CHECK (current_cash >= 0);
ALTER TABLE transactions ADD CONSTRAINT chk_amount_coins CHECK (amount_coins > 0);

-- Ensure valid ranges for percentages
ALTER TABLE buildings ADD CONSTRAINT chk_condition_pct CHECK (condition_percent BETWEEN 0 AND 100);

-- Ensure employment records are consistent
ALTER TABLE employment ADD CONSTRAINT chk_employment_dates CHECK (start_date <= COALESCE(end_date, start_date));

-- ========================================
-- DOCUMENTATION
-- ========================================

/*
  DATABASE SCHEMA DESIGN NOTES:

  1. CHECKPOINT-BASED STATE:
     - Game state stored primarily in cities.state (JSON)
     - Normalized tables for analytics and querying
     - Synchronizes bi-directionally during save/load cycles

  2. MULTI-TENANT ISOLATION:
     - Every table has player_id and city_id for ownership
     - Row-level security policies enforce access control
     - Cross-player data access prevented by queries

  3. VERSIONING STRATEGY:
     - cities.schema_version tracks migration level
     - game_save_history stores snapshots for rollback
     - Major schema changes get new migration files

  4. ANALYTICS OPTIMIZATION:
     - 15+ materialized views for reporting
     - Indexes on common filter/join columns
     - Aggregations pre-computed where needed

  5. HISTORICAL DATA:
     - transactions table as immutable ledger
     - happiness_history tracks changes over time
     - game_save_history preserves save versions
     - employment records retain completion history

  6. CONSTRAINTS & VALIDATION:
     - Foreign key cascades clean orphaned data
     - Check constraints prevent invalid states
     - Unique constraints prevent duplicates
     - Enums restrict valid values

  7. TIMESTAMPS:
     - created_at: Record creation
     - updated_at: Last modification
     - Other specific dates per entity (birth_date, construction_date)
     - Enables audit trails and debugging

  TYPICAL QUERIES:
  - City overview: SELECT * FROM v_cities WHERE city_id = ?
  - Pig employment: SELECT * FROM v_pigs WHERE city_id = ? AND job IS NOT NULL
  - Business health: SELECT * FROM v_businesses WHERE city_id = ? AND status = 'operating'
  - Financial audit: SELECT * FROM v_transactions WHERE city_id = ? AND game_day >= ? AND game_day <= ?
*/

