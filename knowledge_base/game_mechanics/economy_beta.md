---
title: Economy beta: farms, deliveries, warehouses and the bakery
category: game_mechanics
feature: economy_beta
status: partial
updated: 2026-12-01
---

# Economy beta: farms, deliveries, warehouses and the bakery

## Three stages, kept separate
Pig City's supply-chain economy exists at three different stages. They must not be confused.
1. Implemented gameplay: features that run in the game today and are saved inside the town's save.
2. Validated staging SQL: database designs that were tested on a throwaway PostgreSQL 17 database but are not deployed.
3. Deployed production database: what actually exists on the live Supabase project.

## Stage 1: what works in the game (opt-in beta)
The economy beta is turned on per town and is optional; the town's save is protected when it is switched on. It adds:
- Individual farm inventories: each farm keeps its own harvest reserve instead of one shared town stock.
- Road-routed deliveries: shipments travel along connected roads from farms to businesses.
- Warehouses: the Wheek Distribution Center is a 2 by 2 building costing 180 coins that stores ingredients and distributes them to businesses along connected roads. It holds 24 units of each ingredient per level and receives stock only from real shipments or returned cargo.
- Mochi Bakery: interactive production and shopping inside the bakery, supplied by deliveries.
- Residential interiors were repaired so homes can be entered and used again.
In this beta, transfers between farms, warehouses and the bakery are internal. They do not charge or pay coins. There is no paid wholesale, payroll, or business banking in the game yet.

## Stage 2: database designs that are tested but not deployed
Normalized PostgreSQL drafts exist in `docs/economy_v2_schema.sql`, `docs/economy_v2_operations.sql` and `docs/economy_v2_banking.sql`. They define a private schema with tables for building instances, products, recipes and recipe ingredients, business inventory, business accounts, suppliers, purchase orders, money transfers, inventory movements and production orders, with balanced accounting. They passed automated checks against a disposable PostgreSQL 17 database. They have not been applied to the live database and no player balances are changed by them.

## Stage 3: the live database
No economy migration has been applied to production Supabase. The live database still stores each town as a save checkpoint, with the citizens and resource projections, gameplay events, shared city snapshots and the Main Pig tables. The game's save remains the only authority for economy data.

## Still pending
Live business banking, paid wholesale transactions, payroll, the cutover from the save to normalized tables, connecting the stock exchange, and a Mayor's Dashboard for analytics.

## How this relates to the Pig City Manager
The manager's MySQL database is a separate class-project model with its own sample data. Its businesses, wages, purchases and resource movements are sample rows, not the game's beta economy. Questions about a city's numbers in the manager are answered from that sample database.
