---
title: Saving, backups and recovering a city
category: game_mechanics
feature: saving
status: implemented
updated: 2026-12-01
---

# Saving, backups and recovering a city

## How the game saves
The town saves automatically in the browser every few seconds, and the Mac app saves to a file. A backup of the previous save is kept on the device. When signed in with Cloud save, the town is also uploaded to the player's account about every 30 seconds, and the cloud keeps the last 20 versions plus one per day for 30 days. A player can have up to 10 cloud towns.

## How to recover a saved city
1. In the How it works panel, use Export town regularly to keep a file copy. Import town loads such a file.
2. If a save looks wrong, the game offers to recover the backup kept on the device, and makes a backup of the current town first.
3. If the town was saved to the cloud, sign in on any browser to load it.
A town saved by a newer version of the game opens read-only so it cannot be damaged.

## Resetting the manager's sample data
The Pig City Manager uses its own MySQL database, separate from the game. To reset it, run `DROP DATABASE pig_city;`, create it again with `CREATE DATABASE pig_city CHARACTER SET utf8mb4;` and load the three SQL files in `academic/mysql` into it, then set the account passwords again with `python manage.py set-password`.
