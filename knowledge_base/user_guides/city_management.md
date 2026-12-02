---
title: Managing guinea pigs and buildings
category: user_guides
feature: city_management
status: implemented
updated: 2026-12-01
---

# Managing guinea pigs and buildings

## Registering a guinea pig
Admins only. On the Guinea pigs page open Register, enter a name, fur color, personality and favorite snack, and press Register guinea pig. Names must be unique within a city.

## Updating a guinea pig
Admins and players. Open Update, pick the pig, change its snack, happiness, home or job and save. A full home or a job with no open positions is refused.

## Removing a guinea pig
Admins only. Only pigs marked as demo records can be removed, and only when they have no bank account and own no business.

## Constructing a building or a new neighborhood
Admins only. On the Buildings page open Build, enter a name, choose a type and a district, set the map column and row, and press Build. The cost is paid from the city treasury. Two buildings cannot share a map square in the same district. To grow a neighborhood, build several homes in the same residential district. Creating a brand-new district is done in the game or in SQL, not in the manager.

## Removing a building
Admins only. Only demo buildings with no household and no business can be removed.

## Managing a business's products
On the Businesses page pick a business and open Products. Admins and players can change a product's price and stock. Admins can add and remove products. Removing a product keeps its past sales: the visits and payments stay, and only their link to the product is cleared.

## Seeing the SQL
After every action the page shows the SQL statements that ran and their parameters.
