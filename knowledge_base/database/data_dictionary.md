---
title: Data dictionary
category: database
feature: data_dictionary
status: implemented
updated: 2026-12-08
---

# Data dictionary

Every table in the MySQL `pig_city` database. Generated from the live database by `academic/tools/build_docs.py`.

## Table: players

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
- Check: regexp_like(avatar_color,_latin1\'^#[0-9A-Fa-f]{6}$\')

## Table: player_sign_ins

Description: One row each time a player signs in. Powers the profile page activity.

Attributes:

- sign_in_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the sign-in.
- player_id (INT, FOREIGN KEY → players.player_id, NOT NULL): The player this row belongs to.
- signed_in_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the sign-in happened.

## Table: cities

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

## Table: islands

Description: Land areas inside a city, such as Home Town or Job City.

Attributes:

- island_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the island.
- city_id (INT, FOREIGN KEY → cities.city_id, NOT NULL): The city this row belongs to.
- name (VARCHAR(80), NOT NULL): Name.
- theme (VARCHAR(40), NOT NULL): Style of the island.
- Unique together: (city_id, name)

## Table: districts

Description: Neighborhoods on an island.

Attributes:

- district_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the district.
- island_id (INT, FOREIGN KEY → islands.island_id, NOT NULL): The island this row belongs to.
- name (VARCHAR(80), NOT NULL): Name.
- district_type (ENUM('RESIDENTIAL','COMMERCIAL','DOWNTOWN','FARM','RESORT','CIVIC'), NOT NULL): Kind of district.
- Unique together: (island_id, name)

## Table: building_types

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

## Table: buildings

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

## Table: building_upgrades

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

## Table: households

Description: A group of guinea pigs living together in one home building.

Attributes:

- household_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the household.
- building_id (INT, FOREIGN KEY → buildings.building_id, NOT NULL): The home this household lives in.
- name (VARCHAR(80), NOT NULL): Name.

## Table: citizens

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

## Table: citizen_relationships

Description: Friendship and family links between two guinea pigs.

Attributes:

- citizen_id (INT, PRIMARY KEY, FOREIGN KEY → citizens.citizen_id): The guinea pig this row belongs to.
- related_citizen_id (INT, PRIMARY KEY, FOREIGN KEY → citizens.citizen_id): The other guinea pig in the relationship.
- relationship_type (ENUM('PARENT_OF','BEST_FRIEND','FRIEND','PARTNER'), PRIMARY KEY): parent_of, best_friend, friend or partner.
- since_day (INT, NOT NULL, DEFAULT 1): Simulation day the relationship began.
- Check: (citizen_id <> related_citizen_id)

## Table: businesses

Description: A business operating in a building.

Attributes:

- business_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the business.
- building_id (INT, FOREIGN KEY → buildings.building_id, NOT NULL, UNIQUE): The building this row belongs to.
- owner_citizen_id (INT, FOREIGN KEY → citizens.citizen_id): The guinea pig this row belongs to.
- name (VARCHAR(80), NOT NULL): Name.
- industry (ENUM('FOOD','RETAIL','FINANCE','LEGAL','ARTS','AGRICULTURE','SERVICES','ENTERTAINMENT'), NOT NULL): Line of business.
- opened_day (INT, NOT NULL, DEFAULT 1): Simulation day it opened.

## Table: job_roles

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

## Table: employments

Description: Which guinea pig holds or held which job, and when.

Attributes:

- employment_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the employment.
- citizen_id (INT, FOREIGN KEY → citizens.citizen_id, NOT NULL): The guinea pig this row belongs to.
- job_role_id (INT, FOREIGN KEY → job_roles.job_role_id, NOT NULL): The job role this row belongs to.
- start_day (INT, NOT NULL): Simulation day the job began.
- end_day (INT): NULL means the pig still holds the job.
- Check: ((end_day is null) or (end_day >= start_day))

## Table: products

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

## Table: customer_visits

Description: Each visit a guinea pig makes to a business.

Attributes:

- visit_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the customer visit.
- business_id (INT, FOREIGN KEY → businesses.business_id, NOT NULL): The business this row belongs to.
- citizen_id (INT, FOREIGN KEY → citizens.citizen_id, NOT NULL): The guinea pig this row belongs to.
- product_id (INT, FOREIGN KEY → products.product_id): The product this row belongs to.
- transaction_id (INT, FOREIGN KEY → transactions.transaction_id, UNIQUE): The purchase made on this visit, if any. The amount lives on the transaction.
- game_day (INT, NOT NULL): Simulation day the row refers to.

## Table: bank_accounts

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

## Table: transactions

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

## Table: resources

Description: Catalog of resources: hay, veggies and water.

Attributes:

- resource_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the resource.
- code (VARCHAR(20), NOT NULL, UNIQUE): Short stable code.
- name (VARCHAR(40), NOT NULL): Name.
- unit (VARCHAR(20), NOT NULL): Unit of measure.

## Table: city_resource_stocks

Description: How much of each resource a city has now.

Attributes:

- city_id (INT, PRIMARY KEY, FOREIGN KEY → cities.city_id): The city this row belongs to.
- resource_id (INT, PRIMARY KEY, FOREIGN KEY → resources.resource_id): The resource this row belongs to.
- quantity (INT, NOT NULL, DEFAULT 0): Amount, in the resource's unit.
- Check: (quantity >= 0)

## Table: resource_movements

Description: Resource production and consumption by building and day.

Attributes:

- movement_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the resource movement.
- building_id (INT, FOREIGN KEY → buildings.building_id, NOT NULL): The building that produced or used the resource.
- resource_id (INT, FOREIGN KEY → resources.resource_id, NOT NULL): The resource this row belongs to.
- movement_type (ENUM('PRODUCTION','CONSUMPTION'), NOT NULL): production or consumption.
- quantity (INT, NOT NULL): Amount, in the resource's unit.
- game_day (INT, NOT NULL): Simulation day the row refers to.
- Check: (quantity > 0)

## Table: city_daily_stats

Description: End-of-day snapshot of population, jobs and treasury.

Attributes:

- city_id (INT, PRIMARY KEY, FOREIGN KEY → cities.city_id): The city this row belongs to.
- game_day (INT, PRIMARY KEY): Simulation day the row refers to.
- population (INT, NOT NULL): Guinea pigs living in the city that day.
- employed (INT, NOT NULL): Guinea pigs with a job that day.
- treasury_coins (INT, NOT NULL): Treasury balance at the end of the day.
- Check: ((population >= 0) and (employed >= 0) and (employed <= population))

## Table: city_mayor_policies

Description: The visitor sales tax rate the mayor has set for a city. One row per city.

Attributes:

- city_id (INT, PRIMARY KEY, FOREIGN KEY → cities.city_id): The city this policy belongs to.
- visitor_tax_pct (TINYINT UNSIGNED, NOT NULL, DEFAULT 0): Visitor sales tax rate in percent.
- updated_by (INT, FOREIGN KEY → players.player_id): Player who last changed the rate.
- updated_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the rate was last changed.
- Check: (visitor_tax_pct in (0,5,10,15,20))

## Table: city_mayor_days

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

## Table: city_mayor_day_supplies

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

## Table: city_mayor_day_businesses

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

## Table: ai_conversations

Description: A chat session between a player and an AI assistant.

Attributes:

- conversation_id (INT, PRIMARY KEY, AUTO_INCREMENT): Unique identifier of the AI conversation.
- player_id (INT, FOREIGN KEY → players.player_id, NOT NULL): The player this row belongs to.
- city_id (INT, FOREIGN KEY → cities.city_id, NOT NULL): The city this row belongs to.
- assistant (ENUM('SQL_CHAT','RAG','UNIFIED'), NOT NULL): Which assistant: sql_chat, rag or unified.
- started_at (TIMESTAMP, NOT NULL, DEFAULT CURRENT_TIMESTAMP): When the conversation began.

## Table: ai_messages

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

## Table: ai_query_executions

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

## Table: ai_message_citations

Description: Knowledge passages an assistant answer cited.

Attributes:

- message_id (INT, PRIMARY KEY, FOREIGN KEY → ai_messages.message_id): The assistant answer that used the passage.
- citation_number (TINYINT, PRIMARY KEY): Position of the citation in the answer.
- document_id (INT, FOREIGN KEY → knowledge_documents.document_id, NOT NULL): The knowledge document this row belongs to.
- section (VARCHAR(160), NOT NULL): Section of the document that was cited.
- score (DECIMAL(5,4), NOT NULL): Similarity between the question and the passage, 0 to 1.
- Check: (score between 0 and 1)

## Table: knowledge_documents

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
