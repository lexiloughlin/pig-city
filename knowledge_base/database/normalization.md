---
title: Normalization and design decisions
category: database
feature: normalization
status: implemented
updated: 2026-12-01
---

# Normalization and design decisions

## Normal forms
The tables are in third normal form. Every table has a single-purpose key, every other column depends on the whole key, and no column depends on another non-key column.

## Examples
- A building's city is not stored on the building. It is found through district, then island, then city, so a building can never claim a city its district does not belong to.
- Building facts that are the same for every cottage (base cost, base housing capacity, top level) live once in `building_types`.
- What a customer spent is not stored on the visit. The visit points to its transaction and the amount is read from there.
- Housing capacity, residents, revenue, expenses and profit are never stored. Views calculate them.
- Many-to-many links have their own tables: `citizen_relationships` (pig to pig), `employments` (pig to job role over time), `customer_visits` (pig to business).

## Deliberate exceptions
- `bank_accounts.balance_coins` repeats what the transactions add up to. It is kept for speed and because a CHECK constraint on it stops overspending. A data quality check compares the two.
- `city_daily_stats` stores end-of-day totals, because history cannot be recalculated once the current rows change.
- `citizens.city_id` is stored even though a housed pig's city could be found through its home, because a pig without a home still needs a city.

## Indexing strategy
Every foreign key column is indexed so joins and cascades are fast. Extra indexes follow the questions the app asks: transactions by account and day, transactions by day and type, visits by business and day, employments by citizen and by role with the end day, upgrades by building and day. Unique indexes enforce business rules: one building per map square in a district, one pig name per city, one treasury account per city.
