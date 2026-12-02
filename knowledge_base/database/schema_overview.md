---
title: Database schema overview
category: database
feature: schema
status: implemented
updated: 2026-12-01
---

# Database schema overview

## Two databases
The live game stores each town as one JSON save in PostgreSQL on Supabase, with relational tables for accounts, save versions, a citizens projection and the Main Pig. The class project database is a separate MySQL 8 database named `pig_city` with the same ideas modeled as fully normalized tables. The Pig City Manager app uses the MySQL database. A third set of tables, the normalized economy design for the game (inventories, recipes, supplier orders, deliveries, production, business accounts), exists only as tested SQL drafts in `docs/` and is not deployed.

## Groups of tables in the MySQL database
- Players and places: `players`, `cities`, `islands`, `districts`.
- Buildings: `building_types`, `buildings`, `building_upgrades`.
- Guinea pigs: `households`, `citizens`, `citizen_relationships`.
- Businesses and work: `businesses`, `job_roles`, `employments`, `products`, `customer_visits`.
- Money: `bank_accounts`, `transactions`.
- Resources: `resources`, `city_resource_stocks`, `resource_movements`.
- History: `city_daily_stats`.
- AI features: `ai_conversations`, `ai_messages`, `ai_query_executions`, `ai_message_citations`, `knowledge_documents`.

## Purpose of the citizens table
`citizens` holds one row per guinea pig. It links the pig to its city and, through `household_id`, to the home it lives in. Jobs, friendships, bank accounts and customer visits all point back to a citizen.

## How businesses are connected to employees
A business sits in one building. It has job roles. An employment row links one citizen to one job role with a start day and an end day. Current employees of a business are the employments without an end day whose role belongs to that business.

## Analytics views
Eleven views whose names start with `v_` join these tables into readable shapes, each with a `city_id` column. SQL Chat may read only these views.
