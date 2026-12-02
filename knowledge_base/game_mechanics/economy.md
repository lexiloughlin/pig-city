---
title: The Pig City economy: coins, treasury and transactions
category: game_mechanics
feature: economy
status: implemented
updated: 2026-12-01
---

# The Pig City economy: coins, treasury and transactions

## Coins
Coins are the only currency. In the manager database every pig, every business and every city treasury has a bank account with a balance that can never be negative.

## How money moves
Every movement of coins is one row in `transactions` with an amount, a day, a type and the accounts it moved between. The types are: wage (a business pays a worker), purchase (a pig pays a business), tax (a business pays the city), upgrade and construction (the city pays for buildings), interest, and grant (coins entering the economy, such as a founding grant). A transaction with no paying account means coins entered the economy. One with no receiving account means coins left it.

## Business revenue, expenses and profit
Revenue is the total of purchase transactions customers paid into a business's account. A start-up grant is money in the account but is not revenue. Expenses are the total paid out of the account, mostly wages and tax. Profit is revenue minus expenses. A business is losing money when its profit is negative.

## How historical transactions are stored
Transactions are never edited or summed away. Balances are stored on accounts for speed, and the Database explorer has a check that every balance equals the sum of its transactions. End-of-day totals for population, jobs and treasury are kept in `city_daily_stats`, because past totals cannot be rebuilt from current rows.
