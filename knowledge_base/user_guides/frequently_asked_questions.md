---
title: Frequently asked questions
category: user_guides
feature: faq
status: implemented
updated: 2026-12-01
---

# Frequently asked questions

## Why can't I change Pig Hamlet (sample)?
It is a protected city. Changes are only allowed in demo cities so demonstrations cannot damage it.

## Why does SQL Chat say it is not set up?
It needs a language model provider, model name and API key in `.env`, and the read-only database account unlocked with `python manage.py enable-chat-user`.

## Why was my question blocked?
The generated query broke a safety rule, for example it tried to change data or read a table outside the approved views. Rephrase the question to ask for information.

## How do I unlock new buildings in the game?
Some buildings depend on others: the PCSE stock tab opens once Masaki Capital is built, and Bronson arrives once Bron Corp opens in Job City. The manager database has no unlock rules; any building type can be built there if the treasury can pay.

## Are farms, warehouses and deliveries in the database?
In the game they work as an optional beta saved inside the town's save. Their database tables are designed and tested but not deployed, so the live database does not hold them yet. The manager's database has its own sample resource movements instead.

## Does the manager change my real game town?
No. The manager uses its own MySQL database with sample data. The game's saves are in the browser, the Mac app and Supabase.

## How does Emma's art studio work?
In the game, Emma's Art Studio offers painting, pottery and art lessons and employs studio assistants, and the Art Gallery employs a curator. In the manager database both are ordinary businesses with products such as Art Lesson and Small Painting.
