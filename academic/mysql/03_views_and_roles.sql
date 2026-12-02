-- Pig City academic database: analytics views and the read-only SQL Chat role (MySQL 8.0).
-- SQL Chat may read ONLY these views. Every view exposes city_id so the app can scope each query to one city.
USE pig_city;

CREATE OR REPLACE VIEW v_cities AS
SELECT c.city_id, c.name AS city_name, c.current_day, c.is_demo,
       COALESCE(t.balance_coins, 0) AS treasury_coins
FROM cities c LEFT JOIN bank_accounts t ON t.treasury_city_id = c.city_id;

CREATE OR REPLACE VIEW v_districts AS
SELECT i.city_id, d.district_id, d.name AS district_name, d.district_type, i.name AS island_name,
       (SELECT COUNT(*) FROM buildings b WHERE b.district_id = d.district_id) AS building_count,
       (SELECT COUNT(*) FROM citizens z JOIN households h ON h.household_id = z.household_id
          JOIN buildings b ON b.building_id = h.building_id WHERE b.district_id = d.district_id) AS population
FROM districts d JOIN islands i ON i.island_id = d.island_id;

CREATE OR REPLACE VIEW v_buildings AS
SELECT i.city_id, b.building_id, b.name AS building_name, bt.name AS building_type, bt.category,
       b.level, bt.max_level, d.name AS district_name, i.name AS island_name, b.built_day,
       bt.base_housing_capacity * b.level AS housing_capacity,
       (SELECT COUNT(*) FROM citizens z JOIN households h ON h.household_id = z.household_id
          WHERE h.building_id = b.building_id) AS residents,
       bt.base_housing_capacity * b.level
         - (SELECT COUNT(*) FROM citizens z JOIN households h ON h.household_id = z.household_id
              WHERE h.building_id = b.building_id) AS available_housing
FROM buildings b
JOIN building_types bt ON bt.building_type_id = b.building_type_id
JOIN districts d ON d.district_id = b.district_id
JOIN islands i ON i.island_id = d.island_id;

CREATE OR REPLACE VIEW v_citizens AS
SELECT z.city_id, z.citizen_id, z.name AS citizen_name, z.fur_color, z.personality, z.favorite_snack,
       z.happiness, z.health, z.is_founder, z.arrived_day,
       h.name AS household_name, hb.name AS home_building, d.name AS home_district,
       jr.title AS job_title, biz.name AS employer_name, jr.wage_coins,
       CASE WHEN e.employment_id IS NULL THEN 'unemployed' ELSE 'employed' END AS employment_status
FROM citizens z
LEFT JOIN households h ON h.household_id = z.household_id
LEFT JOIN buildings hb ON hb.building_id = h.building_id
LEFT JOIN districts d ON d.district_id = hb.district_id
LEFT JOIN employments e ON e.citizen_id = z.citizen_id AND e.end_day IS NULL
LEFT JOIN job_roles jr ON jr.job_role_id = e.job_role_id
LEFT JOIN businesses biz ON biz.business_id = jr.business_id;

CREATE OR REPLACE VIEW v_employment_summary AS
SELECT z.city_id, COUNT(*) AS population,
       SUM(e.employment_id IS NOT NULL) AS employed,
       SUM(e.employment_id IS NULL) AS unemployed,
       ROUND(100 * SUM(e.employment_id IS NULL) / COUNT(*), 1) AS unemployment_rate_pct
FROM citizens z
LEFT JOIN employments e ON e.citizen_id = z.citizen_id AND e.end_day IS NULL
GROUP BY z.city_id;

-- Revenue counts sales only (purchases paid in). Start-up grants are money in the account but not revenue.
CREATE OR REPLACE VIEW v_businesses AS
SELECT i.city_id, biz.business_id, biz.name AS business_name, biz.industry, o.name AS owner_name,
       b.name AS building_name, d.name AS district_name, biz.opened_day,
       (SELECT COALESCE(SUM(jr.slots), 0) FROM job_roles jr WHERE jr.business_id = biz.business_id) AS job_slots,
       (SELECT COUNT(*) FROM employments e JOIN job_roles jr ON jr.job_role_id = e.job_role_id
          WHERE jr.business_id = biz.business_id AND e.end_day IS NULL) AS employees,
       (SELECT COALESCE(SUM(jr.slots), 0) FROM job_roles jr WHERE jr.business_id = biz.business_id)
         - (SELECT COUNT(*) FROM employments e JOIN job_roles jr ON jr.job_role_id = e.job_role_id
              WHERE jr.business_id = biz.business_id AND e.end_day IS NULL) AS open_positions,
       (SELECT COALESCE(SUM(t.amount_coins), 0) FROM transactions t JOIN bank_accounts a ON a.account_id = t.to_account_id
          WHERE a.business_id = biz.business_id AND t.txn_type = 'purchase') AS revenue_coins,
       (SELECT COALESCE(SUM(t.amount_coins), 0) FROM transactions t JOIN bank_accounts a ON a.account_id = t.from_account_id
          WHERE a.business_id = biz.business_id) AS expense_coins,
       (SELECT COALESCE(SUM(t.amount_coins), 0) FROM transactions t JOIN bank_accounts a ON a.account_id = t.to_account_id
          WHERE a.business_id = biz.business_id AND t.txn_type = 'purchase')
         - (SELECT COALESCE(SUM(t.amount_coins), 0) FROM transactions t JOIN bank_accounts a ON a.account_id = t.from_account_id
              WHERE a.business_id = biz.business_id) AS profit_coins,
       (SELECT COUNT(*) FROM customer_visits v WHERE v.business_id = biz.business_id) AS customer_visits,
       (SELECT COUNT(DISTINCT v.citizen_id) FROM customer_visits v WHERE v.business_id = biz.business_id) AS unique_customers,
       (SELECT COUNT(*) FROM (SELECT v.business_id, v.citizen_id FROM customer_visits v
                               GROUP BY v.business_id, v.citizen_id HAVING COUNT(*) > 1) r
          WHERE r.business_id = biz.business_id) AS repeat_customers
FROM businesses biz
JOIN buildings b ON b.building_id = biz.building_id
JOIN districts d ON d.district_id = b.district_id
JOIN islands i ON i.island_id = d.island_id
LEFT JOIN citizens o ON o.citizen_id = biz.owner_citizen_id;

CREATE OR REPLACE VIEW v_customer_visits AS
SELECT z.city_id, v.visit_id, v.game_day, biz.name AS business_name, biz.industry,
       z.name AS citizen_name, p.name AS product_name, COALESCE(t.amount_coins, 0) AS spend_coins
FROM customer_visits v
JOIN businesses biz ON biz.business_id = v.business_id
JOIN citizens z ON z.citizen_id = v.citizen_id
LEFT JOIN products p ON p.product_id = v.product_id
LEFT JOIN transactions t ON t.transaction_id = v.transaction_id;

CREATE OR REPLACE VIEW v_account_owners AS
SELECT a.account_id, a.account_type, a.balance_coins,
       COALESCE(z.city_id, bi.city_id, a.treasury_city_id) AS city_id,
       COALESCE(z.name, biz.name, 'City treasury') AS owner_name,
       CASE WHEN a.citizen_id IS NOT NULL THEN 'citizen' WHEN a.business_id IS NOT NULL THEN 'business' ELSE 'treasury' END AS owner_kind
FROM bank_accounts a
LEFT JOIN citizens z ON z.citizen_id = a.citizen_id
LEFT JOIN businesses biz ON biz.business_id = a.business_id
LEFT JOIN buildings bb ON bb.building_id = biz.building_id
LEFT JOIN districts bd ON bd.district_id = bb.district_id
LEFT JOIN islands bi ON bi.island_id = bd.island_id;

CREATE OR REPLACE VIEW v_transactions AS
SELECT COALESCE(f.city_id, t2.city_id) AS city_id, t.transaction_id, t.game_day, t.txn_type, t.amount_coins,
       f.owner_name AS paid_by, f.owner_kind AS paid_by_kind,
       t2.owner_name AS paid_to, t2.owner_kind AS paid_to_kind, t.memo
FROM transactions t
LEFT JOIN v_account_owners f ON f.account_id = t.from_account_id
LEFT JOIN v_account_owners t2 ON t2.account_id = t.to_account_id;

CREATE OR REPLACE VIEW v_resource_stocks AS
SELECT s.city_id, r.name AS resource_name, s.quantity, r.unit
FROM city_resource_stocks s JOIN resources r ON r.resource_id = s.resource_id;

CREATE OR REPLACE VIEW v_resource_movements AS
SELECT i.city_id, m.game_day, r.name AS resource_name, m.movement_type, m.quantity, r.unit,
       b.name AS building_name, d.name AS district_name
FROM resource_movements m
JOIN resources r ON r.resource_id = m.resource_id
JOIN buildings b ON b.building_id = m.building_id
JOIN districts d ON d.district_id = b.district_id
JOIN islands i ON i.island_id = d.island_id;

CREATE OR REPLACE VIEW v_city_daily_stats AS
SELECT city_id, game_day, population, employed, population - employed AS unemployed, treasury_coins
FROM city_daily_stats;

-- ---------- read-only role for SQL Chat ----------
-- The account is created locked, with no usable password. An administrator sets a password and unlocks it:
--   ALTER USER 'pig_chat_ro'@'localhost' IDENTIFIED BY '<choose one>' ACCOUNT UNLOCK;
-- It can SELECT from the views above and nothing else: no base tables, no writes, no other schemas.
CREATE USER IF NOT EXISTS 'pig_chat_ro'@'localhost' IDENTIFIED WITH caching_sha2_password AS '' ACCOUNT LOCK;
GRANT SELECT ON pig_city.v_cities TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_districts TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_buildings TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_citizens TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_employment_summary TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_businesses TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_customer_visits TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_transactions TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_resource_stocks TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_resource_movements TO 'pig_chat_ro'@'localhost';
GRANT SELECT ON pig_city.v_city_daily_stats TO 'pig_chat_ro'@'localhost';
