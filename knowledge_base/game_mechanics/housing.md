---
title: Housing and capacity
category: game_mechanics
feature: housing
status: implemented
updated: 2026-12-01
---

# Housing and capacity

## Homes
Guinea pigs live in homes such as cottages and townhouses. In the Pig City Manager database a household is a group of pigs living in one home building, and a pig without a household has no home yet.

## How occupancy is calculated
Housing capacity of a building is its type's base housing capacity multiplied by its level. A Cottage has a base capacity of 2 and a Townhouse 3. Residents is the number of pigs whose household is in that building. Available housing is capacity minus residents. Housing occupancy for a city is total residents divided by total capacity.

## Increasing housing capacity
There are two ways: build another home, or upgrade an existing home by one level, which adds its base capacity again. In the manager, moving a pig into a full home is refused with a message to upgrade the building or pick another home.

## Note on the game
The capacity rule above is the rule of the manager's MySQL database. The game computes who lives where from its own save data and can show a town as over capacity.
