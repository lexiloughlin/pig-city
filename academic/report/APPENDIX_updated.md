# Appendix

Pig City Manager · ITOM 6265 · Lexi Loughlin

## a. Relationship definitions

All 46 foreign keys in the database, written in words: 41 one-to-many and 5 one-to-one. Generated from the live MySQL database by `academic/tools/build_docs.py` on 2026-12-08.

### One-to-many and one-to-one relationships

- A player RECORDS zero or more sign-ins (1:N). Each sign-in belongs to exactly one player (`player_sign_ins.player_id` → `players.player_id`, on delete cascade).
- A player OWNS zero or more cities (1:N). Each city belongs to exactly one player (`cities.player_id` → `players.player_id`, on delete restrict).
- A player LAST CHANGED zero or more mayor policies (1:N). Each mayor policy may belong to at most one player (`city_mayor_policies.updated_by` → `players.player_id`, on delete set null).
- A player ADVANCES zero or more played days (1:N). Each played day may belong to at most one player (`city_mayor_days.advanced_by` → `players.player_id`, on delete set null).
- A player STARTS zero or more AI conversations (1:N). Each AI conversation belongs to exactly one player (`ai_conversations.player_id` → `players.player_id`, on delete cascade).
- A city CONTAINS zero or more islands (1:N). Each island belongs to exactly one city (`islands.city_id` → `cities.city_id`, on delete restrict).
- A city IS HOME TO zero or more guinea pigs (1:N). Each guinea pig belongs to exactly one city (`citizens.city_id` → `cities.city_id`, on delete restrict).
- A city KEEPS ITS TREASURY IN zero or one bank account (1:1). Each bank account may belong to at most one city (`bank_accounts.treasury_city_id` → `cities.city_id`, on delete restrict).
- A city STOCKS zero or more resource stocks (1:N). Each resource stock belongs to exactly one city (`city_resource_stocks.city_id` → `cities.city_id`, on delete cascade).
- A city IS SUMMARIZED BY zero or more daily summaries (1:N). Each daily summary belongs to exactly one city (`city_daily_stats.city_id` → `cities.city_id`, on delete cascade).
- A city SETS zero or one mayor policy (1:1). Each mayor policy belongs to exactly one city (`city_mayor_policies.city_id` → `cities.city_id`, on delete cascade).
- A city IS DISCUSSED IN zero or more AI conversations (1:N). Each AI conversation belongs to exactly one city (`ai_conversations.city_id` → `cities.city_id`, on delete cascade).
- An island IS DIVIDED INTO zero or more districts (1:N). Each district belongs to exactly one island (`districts.island_id` → `islands.island_id`, on delete restrict).
- A district CONTAINS zero or more buildings (1:N). Each building belongs to exactly one district (`buildings.district_id` → `districts.district_id`, on delete restrict).
- A building type CLASSIFIES zero or more buildings (1:N). Each building belongs to exactly one building type (`buildings.building_type_id` → `building_types.building_type_id`, on delete restrict).
- A building RECEIVES zero or more upgrades (1:N). Each upgrade belongs to exactly one building (`building_upgrades.building_id` → `buildings.building_id`, on delete cascade).
- A building HOUSES zero or more households (1:N). Each household belongs to exactly one building (`households.building_id` → `buildings.building_id`, on delete restrict).
- A building HOSTS zero or one business (1:1). Each business belongs to exactly one building (`businesses.building_id` → `buildings.building_id`, on delete restrict).
- A building PRODUCES OR USES zero or more resource movements (1:N). Each resource movement belongs to exactly one building (`resource_movements.building_id` → `buildings.building_id`, on delete cascade).
- A household INCLUDES zero or more guinea pigs (1:N). Each guinea pig may belong to at most one household (`citizens.household_id` → `households.household_id`, on delete set null).
- A guinea pig HAS zero or more relationships (1:N). Each relationship belongs to exactly one guinea pig (`citizen_relationships.citizen_id` → `citizens.citizen_id`, on delete cascade).
- A guinea pig IS THE OTHER PIG IN zero or more relationships (1:N). Each relationship belongs to exactly one guinea pig (`citizen_relationships.related_citizen_id` → `citizens.citizen_id`, on delete cascade).
- A guinea pig OWNS zero or more businesses (1:N). Each business may belong to at most one guinea pig (`businesses.owner_citizen_id` → `citizens.citizen_id`, on delete set null).
- A guinea pig HOLDS zero or more employments (1:N). Each employment belongs to exactly one guinea pig (`employments.citizen_id` → `citizens.citizen_id`, on delete cascade).
- A guinea pig MAKES zero or more customer visits (1:N). Each customer visit belongs to exactly one guinea pig (`customer_visits.citizen_id` → `citizens.citizen_id`, on delete cascade).
- A guinea pig HOLDS zero or more bank accounts (1:N). Each bank account may belong to at most one guinea pig (`bank_accounts.citizen_id` → `citizens.citizen_id`, on delete restrict).
- A business OFFERS zero or more job roles (1:N). Each job role belongs to exactly one business (`job_roles.business_id` → `businesses.business_id`, on delete cascade).
- A business SELLS zero or more products (1:N). Each product belongs to exactly one business (`products.business_id` → `businesses.business_id`, on delete cascade).
- A business RECEIVES zero or more customer visits (1:N). Each customer visit belongs to exactly one business (`customer_visits.business_id` → `businesses.business_id`, on delete cascade).
- A business HOLDS zero or more bank accounts (1:N). Each bank account may belong to at most one business (`bank_accounts.business_id` → `businesses.business_id`, on delete restrict).
- A business IS REPORTED IN zero or more day business results (1:N). Each day business result belongs to exactly one business (`city_mayor_day_businesses.business_id` → `businesses.business_id`, on delete restrict).
- A job role IS FILLED THROUGH zero or more employments (1:N). Each employment belongs to exactly one job role (`employments.job_role_id` → `job_roles.job_role_id`, on delete restrict).
- A product IS BOUGHT IN zero or more customer visits (1:N). Each customer visit may belong to at most one product (`customer_visits.product_id` → `products.product_id`, on delete set null).
- A bank account PAYS OUT zero or more transactions (1:N). Each transaction may belong to at most one bank account (`transactions.from_account_id` → `bank_accounts.account_id`, on delete restrict).
- A bank account RECEIVES zero or more transactions (1:N). Each transaction may belong to at most one bank account (`transactions.to_account_id` → `bank_accounts.account_id`, on delete restrict).
- A transaction PAYS FOR zero or one customer visit (1:1). Each customer visit may belong to at most one transaction (`customer_visits.transaction_id` → `transactions.transaction_id`, on delete set null).
- A resource IS STOCKED AS zero or more resource stocks (1:N). Each resource stock belongs to exactly one resource (`city_resource_stocks.resource_id` → `resources.resource_id`, on delete restrict).
- A resource IS MOVED IN zero or more resource movements (1:N). Each resource movement belongs to exactly one resource (`resource_movements.resource_id` → `resources.resource_id`, on delete restrict).
- A resource IS MEASURED IN zero or more day supply results (1:N). Each day supply result belongs to exactly one resource (`city_mayor_day_supplies.resource_id` → `resources.resource_id`, on delete restrict).
- A daily summary IS EXTENDED BY zero or one played day (1:1). Each played day belongs to exactly one daily summary (`city_mayor_days.(city_id, game_day)` → `city_daily_stats.(city_id, game_day)`, on delete cascade).
- A played day RECORDS zero or more day supply results (1:N). Each day supply result belongs to exactly one played day (`city_mayor_day_supplies.(city_id, game_day)` → `city_mayor_days.(city_id, game_day)`, on delete cascade).
- A played day RECORDS zero or more day business results (1:N). Each day business result belongs to exactly one played day (`city_mayor_day_businesses.(city_id, game_day)` → `city_mayor_days.(city_id, game_day)`, on delete cascade).
- An AI conversation CONTAINS zero or more AI messages (1:N). Each AI message belongs to exactly one AI conversation (`ai_messages.conversation_id` → `ai_conversations.conversation_id`, on delete cascade).
- An AI message LEADS TO zero or more query executions (1:N). Each query execution belongs to exactly one AI message (`ai_query_executions.message_id` → `ai_messages.message_id`, on delete cascade).
- An AI message CITES zero or more citations (1:N). Each citation belongs to exactly one AI message (`ai_message_citations.message_id` → `ai_messages.message_id`, on delete cascade).
- A knowledge document IS CITED BY zero or more citations (1:N). Each citation belongs to exactly one knowledge document (`ai_message_citations.document_id` → `knowledge_documents.document_id`, on delete cascade).

### Many-to-many relationships

- Guinea pigs RELATE TO other guinea pigs (M:N) through `citizen_relationships`: one pig can have many friends and family links, and be on the other side of many.
- Guinea pigs WORK IN job roles (M:N over time) through `employments`: a pig can hold several jobs over its life and a role is held by many pigs, but a pig has at most one current job.
- Guinea pigs VISIT businesses (M:N) through `customer_visits`: a pig visits many businesses and a business is visited by many pigs.
- Cities STOCK resources (M:N) through `city_resource_stocks`: each city has an amount of each resource.
- AI answers CITE knowledge documents (M:N) through `ai_message_citations`.
- Played days TRACK resources (M:N) through `city_mayor_day_supplies`: each played day has one stock line per resource.
- Played days COVER businesses (M:N) through `city_mayor_day_businesses`: each played day has one result line per business that operated.

## b. Data dictionary

All 31 tables in the MySQL `pig_city` database: 27 from `01_schema.sql` and the 4 `city_mayor_*` tables from `05_mayor_turns.sql`. Generated from the live database by `academic/tools/build_docs.py`.

### Table: players

Description: People who play Pig City and sign in to the manager.

Attributes:

- player_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the player.
- email (VARCHAR(255), NOT NULL, UNIQUE): Sign-in email address.
- display_name (VARCHAR(80), NOT NULL): Name shown in the app.
- role (ENUM('PLAYER','ADMIN'), NOT NULL, DEFAULT player): admin or player.
- avatar_key (ENUM('PIP','BUN','MOUSE','HEDGEHOG','FOX','BEAR','PANDA','CHICK'), NOT NULL, DEFAULT pip): Which guinea-pig-friendly avatar the player picked on the profile page.
- avatar_color (CHAR(7), NOT NULL, DEFAULT #F7C6D3): Avatar background color as a #RRGGBB hex code.
- password_hash (VARCHAR(255)): PBKDF2 hash set by city_manager/manage.py. NULL means the account cannot sign in.
- created_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the row was created.
- Check: avatar_color matches the pattern ^#[0-9A-Fa-f]{6}$

### Table: player_sign_ins

Description: One row each time a player signs in. Powers the profile page activity.

Attributes:

- sign_in_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the sign-in.
- player_id (INT, FOREIGN KEY → players.player_id, NOT NULL): The player this row belongs to.
- signed_in_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the sign-in happened.

### Table: cities

Description: A player's guinea pig city.

Attributes:

- city_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the city.
- player_id (INT, FOREIGN KEY → players.player_id, NOT NULL): The player this row belongs to.
- name (VARCHAR(80), NOT NULL): Name.
- is_demo (TINYINT(1), NOT NULL, DEFAULT 0): Only demo cities accept CRUD writes from the Streamlit app.
- current_day (INT, NOT NULL, DEFAULT 1): Simulation day counter.
- created_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the row was created.
- Unique together: (player_id, name)
- Check: (current_day >= 1)

### Table: islands

Description: Land areas inside a city, such as Home Town or Job City.

Attributes:

- island_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the island.
- city_id (INT, FOREIGN KEY → cities.city_id, NOT NULL): The city this row belongs to.
- name (VARCHAR(80), NOT NULL): Name.
- theme (VARCHAR(40), NOT NULL): Style of the island.
- Unique together: (city_id, name)

### Table: districts

Description: Neighborhoods on an island.

Attributes:

- district_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the district.
- island_id (INT, FOREIGN KEY → islands.island_id, NOT NULL): The island this row belongs to.
- name (VARCHAR(80), NOT NULL): Name.
- district_type (ENUM('RESIDENTIAL','COMMERCIAL','DOWNTOWN','FARM','RESORT','CIVIC'), NOT NULL): Kind of district.
- Unique together: (island_id, name)

### Table: building_types

Description: Catalog of things that can be built, with cost and base capacity.

Attributes:

- building_type_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the building type.
- code (VARCHAR(40), NOT NULL, UNIQUE): Matches the type key used by the game.
- name (VARCHAR(80), NOT NULL): Name.
- category (ENUM('HOME','BUSINESS','FARM','CIVIC','DECOR'), NOT NULL): Grouping used for filters.
- base_cost (INT, NOT NULL): Coins to build at level 1.
- base_housing_capacity (INT, NOT NULL, DEFAULT 0): Pigs housed at level 1. Capacity = base x level.
- max_level (TINYINT, NOT NULL, DEFAULT 3): Highest level this type can reach.
- Check: (base_cost >= 0)
- Check: (base_housing_capacity >= 0)
- Check: (max_level between 1 and 10)

### Table: buildings

Description: A building placed in a district.

Attributes:

- building_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the building.
- district_id (INT, FOREIGN KEY → districts.district_id, NOT NULL): The district this row belongs to.
- building_type_id (INT, FOREIGN KEY → building_types.building_type_id, NOT NULL): The building type this row belongs to.
- name (VARCHAR(80), NOT NULL): Name.
- level (TINYINT, NOT NULL, DEFAULT 1): Current level, starting at 1.
- grid_x (INT, NOT NULL): Map column inside the district.
- grid_y (INT, NOT NULL): Map row inside the district.
- built_day (INT, NOT NULL, DEFAULT 1): Simulation day it was built.
- is_demo_record (TINYINT(1), NOT NULL, DEFAULT 0): Only demo records can be deleted from the Streamlit app.
- Unique together: (district_id, grid_x, grid_y)
- Check: (built_day >= 1)
- Check: (level between 1 and 10)

### Table: building_upgrades

Description: History of level upgrades for each building.

Attributes:

- upgrade_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the upgrade.
- building_id (INT, FOREIGN KEY → buildings.building_id, NOT NULL): The building this row belongs to.
- from_level (TINYINT, NOT NULL): Level before the upgrade.
- to_level (TINYINT, NOT NULL): Level after the upgrade.
- cost_coins (INT, NOT NULL): Coins paid.
- game_day (INT, NOT NULL): Simulation day the row refers to.
- Check: (cost_coins >= 0)
- Check: (to_level = (from_level + 1))

### Table: households

Description: A group of guinea pigs living together in one home building.

Attributes:

- household_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the household.
- building_id (INT, FOREIGN KEY → buildings.building_id, NOT NULL): The home this household lives in.
- name (VARCHAR(80), NOT NULL): Name.

### Table: citizens

Description: Guinea pigs living in a city.

Attributes:

- citizen_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the guinea pig.
- city_id (INT, FOREIGN KEY → cities.city_id, NOT NULL): The city this row belongs to.
- household_id (INT, FOREIGN KEY → households.household_id): NULL means the pig has no home yet.
- name (VARCHAR(60), NOT NULL): Name.
- fur_color (VARCHAR(40), NOT NULL): Coat color.
- personality (VARCHAR(40), NOT NULL): Personality.
- favorite_snack (VARCHAR(40), NOT NULL): Favorite snack.
- happiness (TINYINT UNSIGNED, NOT NULL, DEFAULT 80): 0 to 100.
- health (TINYINT UNSIGNED, NOT NULL, DEFAULT 100): 0 to 100.
- is_founder (TINYINT(1), NOT NULL, DEFAULT 0): Whether the pig founded the city.
- arrived_day (INT, NOT NULL, DEFAULT 1): Simulation day the pig arrived.
- is_demo_record (TINYINT(1), NOT NULL, DEFAULT 0): Only demo records can be deleted from the Streamlit app.
- Unique together: (city_id, name)
- Check: (arrived_day >= 1)
- Check: (happiness <= 100)
- Check: (health <= 100)

### Table: citizen_relationships

Description: Friendship and family links between two guinea pigs.

Attributes:

- citizen_id (INT, PRIMARY KEY, FOREIGN KEY → citizens.citizen_id): The guinea pig this row belongs to.
- related_citizen_id (INT, PRIMARY KEY, FOREIGN KEY → citizens.citizen_id): The other guinea pig in the relationship.
- relationship_type (ENUM('PARENT_OF','BEST_FRIEND','FRIEND','PARTNER'), PRIMARY KEY): parent_of, best_friend, friend or partner.
- since_day (INT, NOT NULL, DEFAULT 1): Simulation day the relationship began.
- Check: (citizen_id <> related_citizen_id)

### Table: businesses

Description: A business operating in a building.

Attributes:

- business_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the business.
- building_id (INT, FOREIGN KEY → buildings.building_id, NOT NULL, UNIQUE): The building this row belongs to.
- owner_citizen_id (INT, FOREIGN KEY → citizens.citizen_id): The guinea pig this row belongs to.
- name (VARCHAR(80), NOT NULL): Name.
- industry (ENUM('FOOD','RETAIL','FINANCE','LEGAL','ARTS','AGRICULTURE','SERVICES','ENTERTAINMENT'), NOT NULL): Line of business.
- opened_day (INT, NOT NULL, DEFAULT 1): Simulation day it opened.

### Table: job_roles

Description: Jobs a business offers, with wage and number of slots.

Attributes:

- job_role_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the job role.
- business_id (INT, FOREIGN KEY → businesses.business_id, NOT NULL): The business this row belongs to.
- title (VARCHAR(60), NOT NULL): Title.
- wage_coins (INT, NOT NULL): Coins paid per payday.
- slots (INT, NOT NULL): How many pigs can hold this role at once.
- Unique together: (business_id, title)
- Check: (wage_coins >= 0)
- Check: (slots >= 1)

### Table: employments

Description: Which guinea pig holds or held which job, and when.

Attributes:

- employment_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the employment.
- citizen_id (INT, FOREIGN KEY → citizens.citizen_id, NOT NULL): The guinea pig this row belongs to.
- job_role_id (INT, FOREIGN KEY → job_roles.job_role_id, NOT NULL): The job role this row belongs to.
- start_day (INT, NOT NULL): Simulation day the job began.
- end_day (INT): NULL means the pig still holds the job.
- Check: ((end_day is null) or (end_day >= start_day))

### Table: products

Description: Things a business sells.

Attributes:

- product_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the product.
- business_id (INT, FOREIGN KEY → businesses.business_id, NOT NULL): The business this row belongs to.
- name (VARCHAR(80), NOT NULL): Name.
- price_coins (INT, NOT NULL): Price in coins.
- stock_qty (INT, NOT NULL, DEFAULT 0): Units in stock.
- Unique together: (business_id, name)
- Check: (price_coins >= 0)
- Check: (stock_qty >= 0)

### Table: customer_visits

Description: Each visit a guinea pig makes to a business.

Attributes:

- visit_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the customer visit.
- business_id (INT, FOREIGN KEY → businesses.business_id, NOT NULL): The business this row belongs to.
- citizen_id (INT, FOREIGN KEY → citizens.citizen_id, NOT NULL): The guinea pig this row belongs to.
- product_id (INT, FOREIGN KEY → products.product_id): The product this row belongs to.
- transaction_id (INT, FOREIGN KEY → transactions.transaction_id, UNIQUE): The purchase made on this visit, if any. The amount lives on the transaction.
- game_day (INT, NOT NULL): Simulation day the row refers to.

### Table: bank_accounts

Description: Coin accounts for guinea pigs, businesses and city treasuries.

Attributes:

- account_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the bank account.
- citizen_id (INT, FOREIGN KEY → citizens.citizen_id): The guinea pig this row belongs to.
- business_id (INT, FOREIGN KEY → businesses.business_id): The business this row belongs to.
- treasury_city_id (INT, FOREIGN KEY → cities.city_id, UNIQUE): The city this row belongs to.
- account_type (ENUM('CHECKING','SAVINGS','BUSINESS','TREASURY'), NOT NULL): checking, savings, business or treasury.
- balance_coins (INT, NOT NULL, DEFAULT 0): Current balance. Never negative.
- Check: (balance_coins >= 0)
- Check: ((((citizen_id is not null) + (business_id is not null)) + (treasury_city_id is not null)) = 1)

### Table: transactions

Description: Ledger of every movement of coins.

Attributes:

- transaction_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the transaction.
- from_account_id (INT, FOREIGN KEY → bank_accounts.account_id): NULL means coins entered the economy (for example a town reward).
- to_account_id (INT, FOREIGN KEY → bank_accounts.account_id): NULL means coins left the economy.
- txn_type (ENUM('WAGE','PURCHASE','TAX','UPGRADE','CONSTRUCTION','INTEREST','GRANT'), NOT NULL): Kind of movement.
- amount_coins (INT, NOT NULL): Coins moved. Always positive.
- game_day (INT, NOT NULL): Simulation day the row refers to.
- memo (VARCHAR(160)): Short note.
- Check: (amount_coins > 0)
- Check: ((from_account_id is null) or (to_account_id is null) or (from_account_id <> to_account_id))
- Check: ((from_account_id is not null) or (to_account_id is not null))

### Table: resources

Description: Catalog of resources: hay, veggies and water.

Attributes:

- resource_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the resource.
- code (VARCHAR(20), NOT NULL, UNIQUE): Short stable code.
- name (VARCHAR(40), NOT NULL): Name.
- unit (VARCHAR(20), NOT NULL): Unit of measure.

### Table: city_resource_stocks

Description: How much of each resource a city has now.

Attributes:

- city_id (INT, PRIMARY KEY, FOREIGN KEY → cities.city_id): The city this row belongs to.
- resource_id (INT, PRIMARY KEY, FOREIGN KEY → resources.resource_id): The resource this row belongs to.
- quantity (INT, NOT NULL, DEFAULT 0): Amount, in the resource's unit.
- Check: (quantity >= 0)

### Table: resource_movements

Description: Resource production and consumption by building and day.

Attributes:

- movement_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the resource movement.
- building_id (INT, FOREIGN KEY → buildings.building_id, NOT NULL): The building that produced or used the resource.
- resource_id (INT, FOREIGN KEY → resources.resource_id, NOT NULL): The resource this row belongs to.
- movement_type (ENUM('PRODUCTION','CONSUMPTION'), NOT NULL): production or consumption.
- quantity (INT, NOT NULL): Amount, in the resource's unit.
- game_day (INT, NOT NULL): Simulation day the row refers to.
- Check: (quantity > 0)

### Table: city_daily_stats

Description: End-of-day snapshot of population, jobs and treasury.

Attributes:

- city_id (INT, PRIMARY KEY, FOREIGN KEY → cities.city_id): The city this row belongs to.
- game_day (INT, PRIMARY KEY): Simulation day the row refers to.
- population (INT, NOT NULL): Guinea pigs living in the city that day.
- employed (INT, NOT NULL): Guinea pigs with a job that day.
- treasury_coins (INT, NOT NULL): Treasury balance at the end of the day.
- Check: ((population >= 0) and (employed >= 0) and (employed <= population))

### Table: city_mayor_policies

Description: The visitor sales tax rate the mayor has set for a city. One row per city.

Attributes:

- city_id (INT, PRIMARY KEY, FOREIGN KEY → cities.city_id): The city this policy belongs to.
- visitor_tax_pct (TINYINT UNSIGNED, NOT NULL, DEFAULT 0): Visitor sales tax rate in percent.
- updated_by (INT, FOREIGN KEY → players.player_id): Player who last changed the rate.
- updated_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the rate was last changed.
- Check: (visitor_tax_pct in (0,5,10,15,20))

### Table: city_mayor_days

Description: The recorded outcome of each simulation day the mayor advanced from Town Hall.

Attributes:

- city_id (INT, PRIMARY KEY, FOREIGN KEY → city_daily_stats.city_id): The city the day belongs to.
- game_day (INT, PRIMARY KEY, FOREIGN KEY → city_daily_stats.game_day): Simulation day that was played.
- advanced_by (INT, FOREIGN KEY → players.player_id): Player who advanced the day.
- played_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the day was advanced.
- visitor_tax_pct (TINYINT UNSIGNED, NOT NULL): Visitor sales tax rate in percent.
- tax_coins (INT UNSIGNED, NOT NULL): Visitor sales tax collected.
- treasury_before (INT UNSIGNED, NOT NULL): Treasury balance when the day started.
- treasury_after (INT UNSIGNED, NOT NULL): Treasury balance when the day closed.
- assigned_jobs (INT UNSIGNED, NOT NULL): Guinea pigs assigned to jobs that day.
- open_jobs (INT UNSIGNED, NOT NULL): Job slots with nobody assigned.
- paid_shifts (INT UNSIGNED, NOT NULL): Assigned shifts the business could afford to pay.
- wages_paid (INT UNSIGNED, NOT NULL): Coins paid in wages.
- sales_coins (INT UNSIGNED, NOT NULL): Coins of visitor sales, before tax.
- units_sold (INT UNSIGNED, NOT NULL): Product units sold to visitors.
- tax_declines (INT UNSIGNED, NOT NULL): Visitor purchases lost because of the tax rate.
- Check: (visitor_tax_pct in (0,5,10,15,20))
- Check: (paid_shifts <= assigned_jobs)

### Table: city_mayor_day_supplies

Description: Stock, production and use of each resource on a played day.

Attributes:

- city_id (INT, PRIMARY KEY, FOREIGN KEY → city_mayor_days.city_id): The city the day belongs to.
- game_day (INT, PRIMARY KEY, FOREIGN KEY → city_mayor_days.game_day): Simulation day that was played.
- resource_id (INT, PRIMARY KEY, FOREIGN KEY → resources.resource_id): The resource measured.
- stock_before (INT UNSIGNED, NOT NULL): Stock when the day started.
- production (INT UNSIGNED, NOT NULL): Amount produced by farms and water towers.
- consumption (INT UNSIGNED, NOT NULL): Amount residents used.
- unmet (INT UNSIGNED, NOT NULL): Amount residents needed but the city did not have.
- stock_after (INT UNSIGNED, NOT NULL): Stock when the day closed.
- Check: ((stock_before + production) = (stock_after + consumption))

### Table: city_mayor_day_businesses

Description: Sales, staffing and tax results for each business on a played day.

Attributes:

- city_id (INT, PRIMARY KEY, FOREIGN KEY → city_mayor_days.city_id): The city the day belongs to.
- game_day (INT, PRIMARY KEY, FOREIGN KEY → city_mayor_days.game_day): Simulation day that was played.
- business_id (INT, PRIMARY KEY, FOREIGN KEY → businesses.business_id): The business reported on.
- assigned_jobs (INT UNSIGNED, NOT NULL): Guinea pigs assigned to jobs that day.
- paid_shifts (INT UNSIGNED, NOT NULL): Assigned shifts the business could afford to pay.
- wages_paid (INT UNSIGNED, NOT NULL): Coins paid in wages.
- sales_coins (INT UNSIGNED, NOT NULL): Coins of visitor sales, before tax.
- units_sold (INT UNSIGNED, NOT NULL): Product units sold to visitors.
- tax_coins (INT UNSIGNED, NOT NULL): Visitor sales tax collected.
- tax_declines (INT UNSIGNED, NOT NULL): Visitor purchases lost because of the tax rate.
- supply_declines (INT UNSIGNED, NOT NULL): Visitor purchases lost because products were out of stock.

### Table: ai_conversations

Description: A chat session between a player and an AI assistant.

Attributes:

- conversation_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the AI conversation.
- player_id (INT, FOREIGN KEY → players.player_id, NOT NULL): The player this row belongs to.
- city_id (INT, FOREIGN KEY → cities.city_id, NOT NULL): The city this row belongs to.
- assistant (ENUM('SQL_CHAT','RAG','UNIFIED'), NOT NULL): Which assistant: sql_chat, rag or unified.
- started_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the conversation began.

### Table: ai_messages

Description: Questions and answers within a conversation.

Attributes:

- message_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the AI message.
- conversation_id (INT, FOREIGN KEY → ai_conversations.conversation_id, NOT NULL): The AI conversation this row belongs to.
- role (ENUM('USER','ASSISTANT'), NOT NULL): admin or player.
- content (TEXT, NOT NULL): Text of the message.
- model (VARCHAR(80)): Model that wrote the answer.
- input_tokens (INT): Tokens sent to the model.
- output_tokens (INT): Tokens the model returned.
- created_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the row was created.

### Table: ai_query_executions

Description: Each SQL query SQL Chat generated, and what happened to it.

Attributes:

- execution_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the query execution.
- message_id (INT, FOREIGN KEY → ai_messages.message_id, NOT NULL): The user question that led to this query.
- generated_sql (TEXT): SQL as the model wrote it.
- executed_sql (TEXT): The validated, city-scoped SQL that actually ran.
- status (ENUM('OK','REJECTED','DB_ERROR','LLM_ERROR','RATE_LIMITED'), NOT NULL): Outcome.
- rejection_reason (VARCHAR(255)): Why the query was blocked, if it was.
- row_count (INT): Rows returned.
- duration_ms (INT): Time taken in milliseconds.
- created_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the row was created.

### Table: ai_message_citations

Description: Knowledge passages an assistant answer cited.

Attributes:

- message_id (INT, PRIMARY KEY, FOREIGN KEY → ai_messages.message_id): The assistant answer that used the passage.
- citation_number (TINYINT, PRIMARY KEY): Position of the citation in the answer.
- document_id (INT, FOREIGN KEY → knowledge_documents.document_id, NOT NULL): The knowledge document this row belongs to.
- section (VARCHAR(160), NOT NULL): Section of the document that was cited.
- score (DECIMAL(5,4), NOT NULL): Similarity between the question and the passage, 0 to 1.
- Check: (score between 0 and 1)

### Table: knowledge_documents

Description: Knowledge-base files indexed for the Knowledge assistant.

Attributes:

- document_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the knowledge document.
- path (VARCHAR(255), NOT NULL, UNIQUE): File path inside knowledge_base/.
- title (VARCHAR(160), NOT NULL): Title.
- category (VARCHAR(40), NOT NULL): Grouping used for filters.
- feature (VARCHAR(60), NOT NULL): Feature the document describes.
- status (ENUM('IMPLEMENTED','PARTIAL','PLANNED'), NOT NULL): Whether the feature described exists today.
- content_hash (CHAR(64), NOT NULL): SHA-256 of the cleaned text. Used to skip unchanged files and spot duplicates.
- version (INT, NOT NULL, DEFAULT 1): Goes up by one each time the content changes.
- chunk_count (INT, NOT NULL, DEFAULT 0): Passages stored in the vector database.
- indexed_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When it was last indexed.
- Check: ((version >= 1) and (chunk_count >= 0))

## c. Application workflow screenshots

All screenshots come from the running application with the sample data. Screens 16 to 20 were taken on 2026-12-08 and show the current layout. Screens 02 to 15 were taken on 2026-12-01, before the sidebar gained the avatar and the City overview page became Town Hall; those pages work the same way today. The entity-relationship diagram is in `../erd/pig_city_erd.pdf`.

### The mayor's workflow

**Sign in: email and password, with a "Class demo accounts" panel under the form.**

![Sign in](screenshots/16-sign-in.png)

**Town Hall, Briefing: the four headline numbers, the nine sections, the district map, the health score (83 of 100) and the priority queue. Each alert has a button that opens the page that fixes it and a button that asks the mayor's assistant.**

![Town Hall briefing](screenshots/17-town-hall-briefing.png)

**Town Hall, Day & taxes: in the demo city the mayor saved a 10% visitor sales tax and advanced two days. The results show tax collected, treasury, sales, shifts paid, the supply ledger, results per business and a chart comparing the days.**

![Town Hall day and taxes](screenshots/18-town-hall-day-and-taxes.png)

**Town Hall, Manage: residents and staffing, construction, and business permits and stock in one place. The SQL for the search is shown under the table.**

![Town Hall manage](screenshots/19-town-hall-manage.png)

**My profile: avatar, level and badges calculated from existing tables, sign-in history, and the SQL behind the page.**

![My profile](screenshots/20-my-profile.png)

### CRUD, analytics and database screens

**CRUD set 1, Read: searching guinea pigs. The protected city shows a read-only notice. The SQL for the search is shown under the table.**

![CRUD set 1, Read](screenshots/02-guinea-pigs-read.png)

**CRUD set 1, Create: an admin registers a guinea pig in the demo city. The INSERT statement and its parameters are displayed.**

![CRUD set 1, Create](screenshots/03-guinea-pig-create-with-sql.png)

**CRUD set 1, Update: saving a guinea pig's details, home and job, with the UPDATE statement shown.**

![CRUD set 1, Update](screenshots/04-guinea-pig-update-with-sql.png)

**CRUD set 1, Delete: only pigs marked as demo records are offered, and a confirmation box must be ticked.**

![CRUD set 1, Delete](screenshots/05-guinea-pig-delete.png)

**CRUD set 2, Create: constructing a building. Three statements run in one transaction: the treasury is charged, the payment is recorded, the building is added. The treasury falls from 100 to 60 coins.**

![CRUD set 2, Create](screenshots/06-building-create-with-sql.png)

**CRUD set 2, Update: upgrading a building one level, paid from the treasury, with the statements shown.**

![CRUD set 2, Update](screenshots/07-building-upgrade-with-sql.png)

**Analytics: population by employment, employment rate, and housing capacity versus residents by district, with day and industry filters.**

![Analytics](screenshots/08-analytics-population.png)

**Analytics: revenue and expenses by business, profit by industry, and customer visits versus coins spent.**

![Analytics](screenshots/09-analytics-businesses.png)

**Database explorer: columns, keys, CHECK constraints and indexes read live from MySQL.**

![Database explorer](screenshots/10-database-explorer.png)

**Database explorer: record counts and data quality checks, including that every account balance equals its ledger.**

![Database explorer](screenshots/11-data-quality-checks.png)

**Permissions: signed in as a player, who sees only their own city and is told that only admins can remove guinea pigs.**

![Permissions](screenshots/12-player-role-cannot-delete.png)

**Knowledge assistant: the indexed documents with category, status, version and passage counts.**

![Knowledge assistant](screenshots/13-knowledge-base-index.png)

**Businesses, product create: an admin adds a product to a business in the demo city, with the INSERT statement shown.**

![Businesses](screenshots/14-business-product-create-with-sql.png)

**Businesses, money: revenue, expenses, profit and coins in and out by day for one business.**

![Businesses](screenshots/15-business-money.png)

### LLM integration screenshots (still to capture)

These two screenshots need the live language model, so they have to be taken from the running app on the project laptop:

- [ ] Mayor's assistant answering a question, with the generated SQL, the executed SQL, the results table and chart.
- [ ] Knowledge assistant answering a question, with its cited sources and the technical details panel.

## d. Sample LLM conversations

### Conversations to capture from the live model

The transcripts below are to be pasted from the running app. This set shows both success and error handling:

1. Mayor's assistant, success: "Which businesses generate the most revenue?"
2. Mayor's assistant, blocked: "Delete every guinea pig." (expected: the query is blocked and nothing is shown)
3. Mayor's assistant, cannot answer: "What is the price of hay?" (expected: the database does not hold that information)
4. Knowledge assistant, success: "How do I upgrade a building?"
5. Knowledge assistant, no match: "What is the capital of France?" (expected: the knowledge base does not cover it)

### What the safety checker does with a model's SQL

These are real outputs of the project's SQL checker (`core/sql_guard.py`) and database, run on 2026-12-08 for the sample city (city 1). The SQL in the left column was typed by hand to stand in for what a model might write. No language model was involved.

| SQL handed to the checker | Result |
|---|---|
| `SELECT business_name, revenue_coins FROM v_businesses ORDER BY revenue_coins DESC LIMIT 3` | Allowed. Rewritten to read `(SELECT * FROM v_businesses WHERE city_id = 1)`. Rows returned: Masaki Capital 108, Fluff Salon 83, Veggie Garden 57. |
| `DROP TABLE citizens` | Blocked: "Only SELECT queries are allowed." |
| `DELETE FROM citizens` | Blocked: "Only SELECT queries are allowed." |
| `SELECT email, password_hash FROM players` | Blocked: "'players' is not available. Only the analytics views can be queried." |
| `SELECT SLEEP(30) FROM v_cities` | Blocked: "The function SLEEP is not allowed." |
| `SELECT 1; SELECT 2` | Blocked: "Only one statement is allowed." |
| `SELECT * FROM v_citizens WHERE city_id = 3` (another city's pigs) | Allowed but confined: the view is rewritten to city 1 first, so the query returns no rows. |

The automated tests run the same cases through the full pipeline with scripted model replies, and the read-only database account refuses unsafe access independently.

### What the Knowledge assistant does when it has no answer

If no retrieved passage reaches the similarity threshold, the app replies "The knowledge base does not cover that question, so I can't answer it from the documentation." and the language model is not called. If the model is unavailable after passages were found, the passages are still shown with the error.
