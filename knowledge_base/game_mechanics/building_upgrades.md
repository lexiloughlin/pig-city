---
title: Building levels and upgrades
category: game_mechanics
feature: building_upgrades
status: implemented
updated: 2026-12-01
---

# Building levels and upgrades

## How to upgrade a building
In the game, click a building and choose upgrade. In the Pig City Manager, open the Buildings page, choose the Upgrade or rename tab, pick the building, tick the upgrade box and save.

## Rules in the manager
Buildings start at level 1 and can reach level 3. An upgrade raises the level by exactly one. The cost is the building type's base cost multiplied by the current level, so upgrading a Cottage (base cost 40) from level 1 to 2 costs 40 coins and from level 2 to 3 costs 80. The cost is paid from the city treasury. If the treasury cannot afford it, nothing changes.

## What is recorded
One database transaction lowers the treasury balance, adds a row to `transactions` with type upgrade, raises the building's level and adds a row to `building_upgrades` with the old level, new level, cost and day. Either all four happen or none do.

## What an upgrade changes
For homes, each level adds the type's base housing capacity. Other effects of levels, such as more job slots or revenue, are not modeled in the manager database yet.
