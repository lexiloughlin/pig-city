-- Town Hall policy and observed daily outcomes for the City Manager simulation.
-- Apply inside the existing Pig City MySQL database.
CREATE TABLE IF NOT EXISTS city_mayor_policies (
  city_id INT PRIMARY KEY,
  visitor_tax_pct TINYINT UNSIGNED NOT NULL DEFAULT 0,
  updated_by INT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT ck_mayor_tax_pct CHECK (visitor_tax_pct IN (0, 5, 10, 15, 20)),
  CONSTRAINT fk_mayor_policy_city FOREIGN KEY (city_id) REFERENCES cities(city_id) ON DELETE CASCADE,
  CONSTRAINT fk_mayor_policy_actor FOREIGN KEY (updated_by) REFERENCES players(player_id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS city_mayor_days (
  city_id INT NOT NULL,
  game_day INT NOT NULL,
  advanced_by INT NULL,
  played_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  visitor_tax_pct TINYINT UNSIGNED NOT NULL,
  tax_coins INT UNSIGNED NOT NULL,
  treasury_before INT UNSIGNED NOT NULL,
  treasury_after INT UNSIGNED NOT NULL,
  assigned_jobs INT UNSIGNED NOT NULL,
  open_jobs INT UNSIGNED NOT NULL,
  paid_shifts INT UNSIGNED NOT NULL,
  wages_paid INT UNSIGNED NOT NULL,
  sales_coins INT UNSIGNED NOT NULL,
  units_sold INT UNSIGNED NOT NULL,
  tax_declines INT UNSIGNED NOT NULL,
  PRIMARY KEY (city_id, game_day),
  CONSTRAINT ck_mayor_day_tax_pct CHECK (visitor_tax_pct IN (0, 5, 10, 15, 20)),
  CONSTRAINT ck_mayor_day_shifts CHECK (paid_shifts <= assigned_jobs),
  CONSTRAINT fk_mayor_day_snapshot FOREIGN KEY (city_id, game_day) REFERENCES city_daily_stats(city_id, game_day) ON DELETE CASCADE,
  CONSTRAINT fk_mayor_day_actor FOREIGN KEY (advanced_by) REFERENCES players(player_id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS city_mayor_day_supplies (
  city_id INT NOT NULL,
  game_day INT NOT NULL,
  resource_id INT NOT NULL,
  stock_before INT UNSIGNED NOT NULL,
  production INT UNSIGNED NOT NULL,
  consumption INT UNSIGNED NOT NULL,
  unmet INT UNSIGNED NOT NULL,
  stock_after INT UNSIGNED NOT NULL,
  PRIMARY KEY (city_id, game_day, resource_id),
  CONSTRAINT ck_mayor_day_stock CHECK (stock_before + production = stock_after + consumption),
  CONSTRAINT fk_mayor_supply_day FOREIGN KEY (city_id, game_day) REFERENCES city_mayor_days(city_id, game_day) ON DELETE CASCADE,
  CONSTRAINT fk_mayor_supply_resource FOREIGN KEY (resource_id) REFERENCES resources(resource_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS city_mayor_day_businesses (
  city_id INT NOT NULL,
  game_day INT NOT NULL,
  business_id INT NOT NULL,
  assigned_jobs INT UNSIGNED NOT NULL,
  paid_shifts INT UNSIGNED NOT NULL,
  wages_paid INT UNSIGNED NOT NULL,
  sales_coins INT UNSIGNED NOT NULL,
  units_sold INT UNSIGNED NOT NULL,
  tax_coins INT UNSIGNED NOT NULL,
  tax_declines INT UNSIGNED NOT NULL,
  supply_declines INT UNSIGNED NOT NULL,
  PRIMARY KEY (city_id, game_day, business_id),
  CONSTRAINT fk_mayor_business_day FOREIGN KEY (city_id, game_day) REFERENCES city_mayor_days(city_id, game_day) ON DELETE CASCADE,
  CONSTRAINT fk_mayor_business_id FOREIGN KEY (business_id) REFERENCES businesses(business_id) ON DELETE RESTRICT
) ENGINE=InnoDB;
