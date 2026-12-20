-- Pig City academic database: MySQL 8.0 DDL
-- Tested against MySQL 8.0.46. Requires 8.0.16+ (CHECK constraints are enforced from that version).
-- This is a separate academic schema. The live game keeps using PostgreSQL on Supabase.
-- See academic/README.md for the differences between the two.

-- Create an empty database named pig_city first (03_views_and_roles.sql grants on pig_city.*), then load this file into it:
--   CREATE DATABASE pig_city CHARACTER SET utf8mb4;
--   mysql -u root -p pig_city < academic/mysql/01_schema.sql

-- ---------- players and places ----------
CREATE TABLE players (
  player_id      INT AUTO_INCREMENT PRIMARY KEY,
  email          VARCHAR(255) NOT NULL,
  display_name   VARCHAR(80)  NOT NULL,
  role           ENUM('player','admin') NOT NULL DEFAULT 'player',
  avatar_key     ENUM('pip','bun','mouse','hedgehog','fox','bear','panda','chick') NOT NULL DEFAULT 'pip' COMMENT 'Which guinea-pig-friendly avatar the player picked on the profile page.',
  avatar_color   CHAR(7) NOT NULL DEFAULT '#F7C6D3' COMMENT 'Avatar background color as a #RRGGBB hex code.',
  password_hash  VARCHAR(255) NULL COMMENT 'PBKDF2 hash set by city_manager/manage.py. NULL means the account cannot sign in.',
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_players_email UNIQUE (email),
  CONSTRAINT ck_players_avatar_color CHECK (avatar_color REGEXP '^#[0-9A-Fa-f]{6}$')
) ENGINE=InnoDB;

CREATE TABLE player_sign_ins (
  sign_in_id     INT AUTO_INCREMENT PRIMARY KEY,
  player_id      INT NOT NULL,
  signed_in_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_signins_player FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE INDEX ix_signins_player ON player_sign_ins(player_id, signed_in_at);

CREATE TABLE cities (
  city_id        INT AUTO_INCREMENT PRIMARY KEY,
  player_id      INT NOT NULL,
  name           VARCHAR(80) NOT NULL,
  is_demo        BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Only demo cities accept CRUD writes from the Streamlit app.',
  current_day    INT NOT NULL DEFAULT 1 COMMENT 'Simulation day counter.',
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cities_player FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE RESTRICT,
  CONSTRAINT uq_cities_player_name UNIQUE (player_id, name),
  CONSTRAINT ck_cities_day CHECK (current_day >= 1)
) ENGINE=InnoDB;

CREATE TABLE islands (
  island_id      INT AUTO_INCREMENT PRIMARY KEY,
  city_id        INT NOT NULL,
  name           VARCHAR(80) NOT NULL,
  theme          VARCHAR(40) NOT NULL,
  CONSTRAINT fk_islands_city FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE RESTRICT,
  CONSTRAINT uq_islands_city_name UNIQUE (city_id, name)
) ENGINE=InnoDB;

CREATE TABLE districts (
  district_id    INT AUTO_INCREMENT PRIMARY KEY,
  island_id      INT NOT NULL,
  name           VARCHAR(80) NOT NULL,
  district_type  ENUM('residential','commercial','downtown','farm','resort','civic') NOT NULL,
  CONSTRAINT fk_districts_island FOREIGN KEY (island_id) REFERENCES islands(island_id) ON DELETE RESTRICT,
  CONSTRAINT uq_districts_island_name UNIQUE (island_id, name)
) ENGINE=InnoDB;

-- ---------- buildings ----------
CREATE TABLE building_types (
  building_type_id       INT AUTO_INCREMENT PRIMARY KEY,
  code                   VARCHAR(40) NOT NULL COMMENT 'Matches the type key used by the game.',
  name                   VARCHAR(80) NOT NULL,
  category               ENUM('home','business','farm','civic','decor') NOT NULL,
  base_cost              INT NOT NULL,
  base_housing_capacity  INT NOT NULL DEFAULT 0 COMMENT 'Pigs housed at level 1. Capacity = base x level.',
  max_level              TINYINT NOT NULL DEFAULT 3,
  CONSTRAINT uq_building_types_code UNIQUE (code),
  CONSTRAINT ck_building_types_cost CHECK (base_cost >= 0),
  CONSTRAINT ck_building_types_cap CHECK (base_housing_capacity >= 0),
  CONSTRAINT ck_building_types_level CHECK (max_level BETWEEN 1 AND 10)
) ENGINE=InnoDB;

CREATE TABLE buildings (
  building_id      INT AUTO_INCREMENT PRIMARY KEY,
  district_id      INT NOT NULL,
  building_type_id INT NOT NULL,
  name             VARCHAR(80) NOT NULL,
  level            TINYINT NOT NULL DEFAULT 1,
  grid_x           INT NOT NULL,
  grid_y           INT NOT NULL,
  built_day        INT NOT NULL DEFAULT 1,
  is_demo_record   BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Only demo records can be deleted from the Streamlit app.',
  CONSTRAINT fk_buildings_district FOREIGN KEY (district_id) REFERENCES districts(district_id) ON DELETE RESTRICT,
  CONSTRAINT fk_buildings_type FOREIGN KEY (building_type_id) REFERENCES building_types(building_type_id) ON DELETE RESTRICT,
  CONSTRAINT uq_buildings_spot UNIQUE (district_id, grid_x, grid_y),
  CONSTRAINT ck_buildings_level CHECK (level BETWEEN 1 AND 10),
  CONSTRAINT ck_buildings_day CHECK (built_day >= 1)
) ENGINE=InnoDB;
CREATE INDEX ix_buildings_type ON buildings(building_type_id);

CREATE TABLE building_upgrades (
  upgrade_id   INT AUTO_INCREMENT PRIMARY KEY,
  building_id  INT NOT NULL,
  from_level   TINYINT NOT NULL,
  to_level     TINYINT NOT NULL,
  cost_coins   INT NOT NULL,
  game_day     INT NOT NULL,
  CONSTRAINT fk_upgrades_building FOREIGN KEY (building_id) REFERENCES buildings(building_id) ON DELETE CASCADE,
  CONSTRAINT ck_upgrades_levels CHECK (to_level = from_level + 1),
  CONSTRAINT ck_upgrades_cost CHECK (cost_coins >= 0)
) ENGINE=InnoDB;
CREATE INDEX ix_upgrades_building ON building_upgrades(building_id, game_day);

-- ---------- guinea pigs ----------
CREATE TABLE households (
  household_id  INT AUTO_INCREMENT PRIMARY KEY,
  building_id   INT NOT NULL COMMENT 'The home this household lives in.',
  name          VARCHAR(80) NOT NULL,
  CONSTRAINT fk_households_building FOREIGN KEY (building_id) REFERENCES buildings(building_id) ON DELETE RESTRICT
) ENGINE=InnoDB;
CREATE INDEX ix_households_building ON households(building_id);

CREATE TABLE citizens (
  citizen_id      INT AUTO_INCREMENT PRIMARY KEY,
  city_id         INT NOT NULL,
  household_id    INT NULL COMMENT 'NULL means the pig has no home yet.',
  name            VARCHAR(60) NOT NULL,
  fur_color       VARCHAR(40) NOT NULL,
  personality     VARCHAR(40) NOT NULL,
  favorite_snack  VARCHAR(40) NOT NULL,
  happiness       TINYINT UNSIGNED NOT NULL DEFAULT 80,
  health          TINYINT UNSIGNED NOT NULL DEFAULT 100,
  is_founder      BOOLEAN NOT NULL DEFAULT FALSE,
  arrived_day     INT NOT NULL DEFAULT 1,
  is_demo_record  BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Only demo records can be deleted from the Streamlit app.',
  CONSTRAINT fk_citizens_city FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE RESTRICT,
  CONSTRAINT fk_citizens_household FOREIGN KEY (household_id) REFERENCES households(household_id) ON DELETE SET NULL,
  CONSTRAINT uq_citizens_city_name UNIQUE (city_id, name),
  CONSTRAINT ck_citizens_happiness CHECK (happiness <= 100),
  CONSTRAINT ck_citizens_health CHECK (health <= 100),
  CONSTRAINT ck_citizens_day CHECK (arrived_day >= 1)
) ENGINE=InnoDB;
CREATE INDEX ix_citizens_household ON citizens(household_id);

CREATE TABLE citizen_relationships (
  citizen_id          INT NOT NULL,
  related_citizen_id  INT NOT NULL,
  relationship_type   ENUM('parent_of','best_friend','friend','partner') NOT NULL,
  since_day           INT NOT NULL DEFAULT 1,
  PRIMARY KEY (citizen_id, related_citizen_id, relationship_type),
  CONSTRAINT fk_rel_citizen FOREIGN KEY (citizen_id) REFERENCES citizens(citizen_id) ON DELETE CASCADE,
  CONSTRAINT fk_rel_related FOREIGN KEY (related_citizen_id) REFERENCES citizens(citizen_id) ON DELETE CASCADE,
  CONSTRAINT ck_rel_not_self CHECK (citizen_id <> related_citizen_id)
) ENGINE=InnoDB;
CREATE INDEX ix_rel_related ON citizen_relationships(related_citizen_id);

-- ---------- businesses and work ----------
CREATE TABLE businesses (
  business_id       INT AUTO_INCREMENT PRIMARY KEY,
  building_id       INT NOT NULL,
  owner_citizen_id  INT NULL,
  name              VARCHAR(80) NOT NULL,
  industry          ENUM('food','retail','finance','legal','arts','agriculture','services','entertainment') NOT NULL,
  opened_day        INT NOT NULL DEFAULT 1,
  CONSTRAINT fk_businesses_building FOREIGN KEY (building_id) REFERENCES buildings(building_id) ON DELETE RESTRICT,
  CONSTRAINT fk_businesses_owner FOREIGN KEY (owner_citizen_id) REFERENCES citizens(citizen_id) ON DELETE SET NULL,
  CONSTRAINT uq_businesses_building UNIQUE (building_id)
) ENGINE=InnoDB;
CREATE INDEX ix_businesses_owner ON businesses(owner_citizen_id);

CREATE TABLE job_roles (
  job_role_id  INT AUTO_INCREMENT PRIMARY KEY,
  business_id  INT NOT NULL,
  title        VARCHAR(60) NOT NULL,
  wage_coins   INT NOT NULL COMMENT 'Coins paid per payday.',
  slots        INT NOT NULL COMMENT 'How many pigs can hold this role at once.',
  CONSTRAINT fk_job_roles_business FOREIGN KEY (business_id) REFERENCES businesses(business_id) ON DELETE CASCADE,
  CONSTRAINT uq_job_roles_title UNIQUE (business_id, title),
  CONSTRAINT ck_job_roles_wage CHECK (wage_coins >= 0),
  CONSTRAINT ck_job_roles_slots CHECK (slots >= 1)
) ENGINE=InnoDB;

CREATE TABLE employments (
  employment_id  INT AUTO_INCREMENT PRIMARY KEY,
  citizen_id     INT NOT NULL,
  job_role_id    INT NOT NULL,
  start_day      INT NOT NULL,
  end_day        INT NULL COMMENT 'NULL means the pig still holds the job.',
  CONSTRAINT fk_employments_citizen FOREIGN KEY (citizen_id) REFERENCES citizens(citizen_id) ON DELETE CASCADE,
  CONSTRAINT fk_employments_role FOREIGN KEY (job_role_id) REFERENCES job_roles(job_role_id) ON DELETE RESTRICT,
  CONSTRAINT ck_employments_days CHECK (end_day IS NULL OR end_day >= start_day)
) ENGINE=InnoDB;
CREATE INDEX ix_employments_citizen ON employments(citizen_id, end_day);
CREATE INDEX ix_employments_role ON employments(job_role_id, end_day);

CREATE TABLE products (
  product_id   INT AUTO_INCREMENT PRIMARY KEY,
  business_id  INT NOT NULL,
  name         VARCHAR(80) NOT NULL,
  price_coins  INT NOT NULL,
  stock_qty    INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_products_business FOREIGN KEY (business_id) REFERENCES businesses(business_id) ON DELETE CASCADE,
  CONSTRAINT uq_products_name UNIQUE (business_id, name),
  CONSTRAINT ck_products_price CHECK (price_coins >= 0),
  CONSTRAINT ck_products_stock CHECK (stock_qty >= 0)
) ENGINE=InnoDB;

-- ---------- money ----------
CREATE TABLE bank_accounts (
  account_id        INT AUTO_INCREMENT PRIMARY KEY,
  citizen_id        INT NULL,
  business_id       INT NULL,
  treasury_city_id  INT NULL,
  account_type      ENUM('checking','savings','business','treasury') NOT NULL,
  balance_coins     INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_accounts_citizen FOREIGN KEY (citizen_id) REFERENCES citizens(citizen_id) ON DELETE RESTRICT,
  CONSTRAINT fk_accounts_business FOREIGN KEY (business_id) REFERENCES businesses(business_id) ON DELETE RESTRICT,
  CONSTRAINT fk_accounts_city FOREIGN KEY (treasury_city_id) REFERENCES cities(city_id) ON DELETE RESTRICT,
  CONSTRAINT uq_accounts_treasury UNIQUE (treasury_city_id),
  CONSTRAINT ck_accounts_one_owner CHECK (
    (citizen_id IS NOT NULL) + (business_id IS NOT NULL) + (treasury_city_id IS NOT NULL) = 1),
  CONSTRAINT ck_accounts_balance CHECK (balance_coins >= 0)
) ENGINE=InnoDB;
CREATE INDEX ix_accounts_citizen ON bank_accounts(citizen_id);
CREATE INDEX ix_accounts_business ON bank_accounts(business_id);

CREATE TABLE transactions (
  transaction_id   INT AUTO_INCREMENT PRIMARY KEY,
  from_account_id  INT NULL COMMENT 'NULL means coins entered the economy (for example a town reward).',
  to_account_id    INT NULL COMMENT 'NULL means coins left the economy.',
  txn_type         ENUM('wage','purchase','tax','upgrade','construction','interest','grant') NOT NULL,
  amount_coins     INT NOT NULL,
  game_day         INT NOT NULL,
  memo             VARCHAR(160) NULL,
  CONSTRAINT fk_txn_from FOREIGN KEY (from_account_id) REFERENCES bank_accounts(account_id) ON DELETE RESTRICT,
  CONSTRAINT fk_txn_to FOREIGN KEY (to_account_id) REFERENCES bank_accounts(account_id) ON DELETE RESTRICT,
  CONSTRAINT ck_txn_amount CHECK (amount_coins > 0),
  CONSTRAINT ck_txn_sides CHECK (from_account_id IS NOT NULL OR to_account_id IS NOT NULL),
  CONSTRAINT ck_txn_distinct CHECK (from_account_id IS NULL OR to_account_id IS NULL OR from_account_id <> to_account_id)
) ENGINE=InnoDB;
CREATE INDEX ix_txn_from ON transactions(from_account_id, game_day);
CREATE INDEX ix_txn_to ON transactions(to_account_id, game_day);
CREATE INDEX ix_txn_day_type ON transactions(game_day, txn_type);

CREATE TABLE customer_visits (
  visit_id        INT AUTO_INCREMENT PRIMARY KEY,
  business_id     INT NOT NULL,
  citizen_id      INT NOT NULL,
  product_id      INT NULL,
  transaction_id  INT NULL COMMENT 'The purchase made on this visit, if any. The amount lives on the transaction.',
  game_day        INT NOT NULL,
  CONSTRAINT fk_visits_business FOREIGN KEY (business_id) REFERENCES businesses(business_id) ON DELETE CASCADE,
  CONSTRAINT fk_visits_citizen FOREIGN KEY (citizen_id) REFERENCES citizens(citizen_id) ON DELETE CASCADE,
  CONSTRAINT fk_visits_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE SET NULL,
  CONSTRAINT fk_visits_txn FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id) ON DELETE SET NULL,
  CONSTRAINT uq_visits_txn UNIQUE (transaction_id)
) ENGINE=InnoDB;
CREATE INDEX ix_visits_business_day ON customer_visits(business_id, game_day);
CREATE INDEX ix_visits_citizen ON customer_visits(citizen_id);

-- ---------- resources ----------
CREATE TABLE resources (
  resource_id  INT AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(20) NOT NULL,
  name         VARCHAR(40) NOT NULL,
  unit         VARCHAR(20) NOT NULL,
  CONSTRAINT uq_resources_code UNIQUE (code)
) ENGINE=InnoDB;

CREATE TABLE city_resource_stocks (
  city_id      INT NOT NULL,
  resource_id  INT NOT NULL,
  quantity     INT NOT NULL DEFAULT 0,
  PRIMARY KEY (city_id, resource_id),
  CONSTRAINT fk_stocks_city FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  CONSTRAINT fk_stocks_resource FOREIGN KEY (resource_id) REFERENCES resources(resource_id) ON DELETE RESTRICT,
  CONSTRAINT ck_stocks_qty CHECK (quantity >= 0)
) ENGINE=InnoDB;

CREATE TABLE resource_movements (
  movement_id    INT AUTO_INCREMENT PRIMARY KEY,
  building_id    INT NOT NULL COMMENT 'The building that produced or used the resource.',
  resource_id    INT NOT NULL,
  movement_type  ENUM('production','consumption') NOT NULL,
  quantity       INT NOT NULL,
  game_day       INT NOT NULL,
  CONSTRAINT fk_moves_building FOREIGN KEY (building_id) REFERENCES buildings(building_id) ON DELETE CASCADE,
  CONSTRAINT fk_moves_resource FOREIGN KEY (resource_id) REFERENCES resources(resource_id) ON DELETE RESTRICT,
  CONSTRAINT ck_moves_qty CHECK (quantity > 0)
) ENGINE=InnoDB;
CREATE INDEX ix_moves_resource_day ON resource_movements(resource_id, game_day);
CREATE INDEX ix_moves_building ON resource_movements(building_id);

-- ---------- history ----------
CREATE TABLE city_daily_stats (
  city_id         INT NOT NULL,
  game_day        INT NOT NULL,
  population      INT NOT NULL,
  employed        INT NOT NULL,
  treasury_coins  INT NOT NULL,
  PRIMARY KEY (city_id, game_day),
  CONSTRAINT fk_daily_city FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  CONSTRAINT ck_daily_counts CHECK (population >= 0 AND employed >= 0 AND employed <= population)
) ENGINE=InnoDB COMMENT='End-of-day snapshot. History cannot be rebuilt from current rows, so it is stored.';

-- ---------- Pig City AI ----------
CREATE TABLE ai_conversations (
  conversation_id  INT AUTO_INCREMENT PRIMARY KEY,
  player_id        INT NOT NULL,
  city_id          INT NOT NULL,
  assistant        ENUM('sql_chat','rag','unified') NOT NULL,
  started_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_aiconv_player FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
  CONSTRAINT fk_aiconv_city FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE INDEX ix_aiconv_player ON ai_conversations(player_id, started_at);

CREATE TABLE ai_messages (
  message_id       INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id  INT NOT NULL,
  role             ENUM('user','assistant') NOT NULL,
  content          TEXT NOT NULL,
  model            VARCHAR(80) NULL,
  input_tokens     INT NULL,
  output_tokens    INT NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_aimsg_conv FOREIGN KEY (conversation_id) REFERENCES ai_conversations(conversation_id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE INDEX ix_aimsg_conv ON ai_messages(conversation_id, created_at);

CREATE TABLE ai_query_executions (
  execution_id      INT AUTO_INCREMENT PRIMARY KEY,
  message_id        INT NOT NULL COMMENT 'The user question that led to this query.',
  generated_sql     TEXT NULL,
  executed_sql      TEXT NULL COMMENT 'The validated, city-scoped SQL that actually ran.',
  status            ENUM('ok','rejected','db_error','llm_error','rate_limited') NOT NULL,
  rejection_reason  VARCHAR(255) NULL,
  row_count         INT NULL,
  duration_ms       INT NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_aiexec_msg FOREIGN KEY (message_id) REFERENCES ai_messages(message_id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE INDEX ix_aiexec_msg ON ai_query_executions(message_id);
CREATE INDEX ix_aiexec_status ON ai_query_executions(status, created_at);

-- ---------- knowledge assistant (RAG) ----------
CREATE TABLE knowledge_documents (
  document_id   INT AUTO_INCREMENT PRIMARY KEY,
  path          VARCHAR(255) NOT NULL COMMENT 'File path inside knowledge_base/.',
  title         VARCHAR(160) NOT NULL,
  category      VARCHAR(40)  NOT NULL,
  feature       VARCHAR(60)  NOT NULL,
  status        ENUM('implemented','partial','planned') NOT NULL COMMENT 'Whether the feature described exists today.',
  content_hash  CHAR(64) NOT NULL COMMENT 'SHA-256 of the cleaned text. Used to skip unchanged files and spot duplicates.',
  version       INT NOT NULL DEFAULT 1 COMMENT 'Goes up by one each time the content changes.',
  chunk_count   INT NOT NULL DEFAULT 0,
  indexed_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_knowledge_path UNIQUE (path),
  CONSTRAINT ck_knowledge_version CHECK (version >= 1 AND chunk_count >= 0)
) ENGINE=InnoDB COMMENT='One row per indexed knowledge-base file. The passages and vectors live in ChromaDB.';
CREATE INDEX ix_knowledge_hash ON knowledge_documents(content_hash);

CREATE TABLE ai_message_citations (
  message_id       INT NOT NULL COMMENT 'The assistant answer that used the passage.',
  citation_number  TINYINT NOT NULL,
  document_id      INT NOT NULL,
  section          VARCHAR(160) NOT NULL,
  score            DECIMAL(5,4) NOT NULL COMMENT 'Similarity between the question and the passage, 0 to 1.',
  PRIMARY KEY (message_id, citation_number),
  CONSTRAINT fk_citation_message FOREIGN KEY (message_id) REFERENCES ai_messages(message_id) ON DELETE CASCADE,
  CONSTRAINT fk_citation_document FOREIGN KEY (document_id) REFERENCES knowledge_documents(document_id) ON DELETE CASCADE,
  CONSTRAINT ck_citation_score CHECK (score BETWEEN 0 AND 1)
) ENGINE=InnoDB;
CREATE INDEX ix_citation_document ON ai_message_citations(document_id);
