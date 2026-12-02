# Pig City Manager (Streamlit)

A web app for the Pig City database (ITOM 6265 project). It runs in your browser from your own computer and talks to a local MySQL database. It is separate from the Pig City game and never touches the game's saves.

## What works (tested 2026-12-01)

| Page | What it does |
|---|---|
| Sign in | Email and password. Two roles: **admin** (create, read, update, delete) and **player** (read and update only). Players see only their own cities. |
| City overview | Population, buildings, businesses, treasury, employment, housing, recent money movements |
| Guinea pigs | CRUD set 1: search, register, update (details, home, job), remove. Shows the SQL that ran. |
| Buildings | CRUD set 2: inspect, build, upgrade or rename, remove. Costs are paid from the treasury in one transaction. Shows the SQL that ran. |
| Analytics | Interactive Plotly charts with day and industry filters: population and jobs, businesses, farms, money |
| Ask your city | SQL Chat: question → SQL from the model → safety check → read-only run → explanation. Needs an API key (below). |
| Database explorer | Tables, columns, keys, CHECK rules, indexes, foreign keys, row counts, data quality checks |

Not built yet: the RAG knowledge assistant.

SQL Chat's safety checks, database account and screen are tested. **It has not been run against a real language model yet**, because that needs your API key.

## Set up (once)

1. Install MySQL 8 and Python 3.11 or newer.
2. Load the database, from the repository's top folder:
   ```
   mysql -u root -p < academic/mysql/01_schema.sql
   mysql -u root -p < academic/mysql/02_seed.sql
   mysql -u root -p < academic/mysql/03_views_and_roles.sql
   ```
3. In this folder: `pip install -r requirements.txt`
4. Copy `.env.example` to `.env` and fill in your MySQL user, password and port (the class setup uses port 3307).
5. Give the two sample accounts passwords (typed at a hidden prompt):
   ```
   python manage.py set-password mayor@pigcity.example      # admin
   python manage.py set-password visitor@pigcity.example    # player
   ```
6. Start it: `streamlit run app.py`

## Turn on SQL Chat

1. `python manage.py enable-chat-user` and choose a password. This unlocks `pig_chat_ro`, an account that can only read the analytics views.
2. In `.env` set `CHAT_DB_USER=pig_chat_ro`, `CHAT_DB_PASSWORD=<that password>`, `LLM_PROVIDER`, `LLM_MODEL` and the matching API key.
3. Restart the app.

## Cities in the sample data

| City | Owner | Changes allowed? |
|---|---|---|
| Pig Hamlet (sample) | admin | No. Protected, read-only, used for analytics and chat. |
| Demo Sandbox | admin | Yes. Use this for the CRUD demo. |
| Visitor Village | player | Yes (the player can update, not create or delete). |

To reset everything to the starting data, load the three SQL files again and repeat step 5.

## Tests

`pytest` from this folder (needs MySQL; set `TEST_DB_USER` / `TEST_DB_PASSWORD` if root needs a password). It builds a throwaway `pig_city_test` database and never touches `pig_city`. 56 tests cover the SQL checker (unsafe queries, other cities' data, system tables, unsafe functions), the read-only account, sign-in, roles, both CRUD sets, treasury consistency, database constraints, rate limits and failure handling.

## Files

| File | Purpose |
|---|---|
| `app.py` | Sign-in, sidebar, navigation |
| `views/` | One file per page |
| `core/crud.py` | All create/read/update/delete SQL, with permission checks |
| `core/auth.py` | Password hashing, roles, city access |
| `core/sql_guard.py` | The SQL Chat safety checker |
| `core/sql_chat.py` | The SQL Chat steps and logging |
| `core/llm.py` | OpenAI, Anthropic or Ollama behind one function |
| `core/config.py`, `core/db.py` | Settings and database connections |
| `manage.py` | Set passwords, unlock the chat account |
