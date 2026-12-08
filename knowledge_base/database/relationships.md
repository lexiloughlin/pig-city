---
title: Relationship definitions
category: database
feature: relationships
status: implemented
updated: 2026-12-08
---

# Relationship definitions

Every foreign key in the database, written in words. Generated from the live database.

## One-to-many and one-to-one relationships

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

## Many-to-many relationships

- Guinea pigs RELATE TO other guinea pigs (M:N) through `citizen_relationships`: one pig can have many friends and family links, and be on the other side of many.
- Guinea pigs WORK IN job roles (M:N over time) through `employments`: a pig can hold several jobs over its life and a role is held by many pigs, but a pig has at most one current job.
- Guinea pigs VISIT businesses (M:N) through `customer_visits`: a pig visits many businesses and a business is visited by many pigs.
- Cities STOCK resources (M:N) through `city_resource_stocks`: each city has an amount of each resource.
- AI answers CITE knowledge documents (M:N) through `ai_message_citations`.
- Played days TRACK resources (M:N) through `city_mayor_day_supplies`: each played day has one stock line per resource.
- Played days COVER businesses (M:N) through `city_mayor_day_businesses`: each played day has one result line per business that operated.
