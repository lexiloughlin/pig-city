---
title: Getting started with the Pig City Manager
category: user_guides
feature: getting_started
status: implemented
updated: 2026-12-01
---

# Getting started with the Pig City Manager

## Starting the app
Load the three SQL files in `academic/mysql` into MySQL, install the Python packages with `pip install -r requirements.txt`, copy `.env.example` to `.env` and fill in the database settings, set account passwords with `python manage.py set-password <email>`, then run `streamlit run app.py` in the `city_manager` folder.

## Signing in
Use an account email and password. The sample data has an admin, mayor@pigcity.example, and a player, visitor@pigcity.example.

## Choosing a city
The sidebar lists the cities you may see. A lock means the city is protected and read-only. Demo cities accept changes. Use Demo Sandbox for trying things out.

## Pages
City overview shows the main numbers. Guinea pigs, Buildings and Businesses are where records are managed. Analytics has the charts. Ask your city answers data questions. Knowledge assistant answers how-to questions. Database explorer shows tables, keys and data quality checks.
