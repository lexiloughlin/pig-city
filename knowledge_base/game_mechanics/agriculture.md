---
title: Hay, veggies and water
category: game_mechanics
feature: agriculture
status: partial
updated: 2026-12-01
---

# Hay, veggies and water

## In the game
Hay fields make hay, veggie gardens make veggies and water towers collect water. Pigs eat and drink from these stocks on their own. Rain helps gardens and water towers and winter slows the hay.

## In the database
Three resources exist: Hay (bales), Veggies (baskets) and Water (buckets). `resource_movements` has one row each time a building produces or consumes a resource on a day. `city_resource_stocks` holds the current amount per city. The Analytics page charts production and consumption by day and output by farm building.

## What determines the price of hay
Nothing yet. Hay has no price in the game's database or the manager database. A commodity market where hay supply changes hay prices is a planned feature, not a working one.
