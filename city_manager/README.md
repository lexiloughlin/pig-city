# Pig City Manager (Streamlit)

A web app for the Pig City database (ITOM 6265 project). It runs in your browser from your own computer and talks to a local MySQL database. It is separate from the Pig City game and never touches the game's saves.

## What works (tested 2026-12-01)

| Page | What it does |
|---|---|
| Sign in | Email and password. Two roles: **admin** (create, read, update, delete) and **player** (read and update only). Players see only their own cities. |
| City overview | Population, buildings, businesses, treasury, employment, housing, recent money movements |
| Guinea pigs | CRUD set 1: search, register, update (details, home, job), remove. Shows the SQL that ran. |
| Buildings | CRUD set 2: inspect, build, upgrade or rename, remove. Costs are paid from the treasury in one transaction. Shows the SQL that ran. |
| Businesses | Owners, staff, products, customers and money per business. Product CRUD (add, change price and stock, remove) with the SQL shown. |
| Analytics | Interactive Plotly charts with day and industry filters: population and jobs, businesses, farms, money |
| Ask your city | SQL Chat: question → SQL from the model → safety check → read-only run → explanation. Needs an API key (below). |
| Knowledge assistant | RAG: answers how-it-works questions from `knowledge_base/` using ChromaDB, with cited sources, match scores and a technical panel. Admins can refresh the index. Needs an API key for written answers. |
| Database explorer | Tables, columns, keys, CHECK rules, indexes, foreign keys, row counts, data quality checks |

**Not yet run with a real language model.** SQL Chat and the Knowledge assistant are built and their safety checks, database account, indexing, retrieval and screens are tested, but writing SQL and writing answers need your API key. The Knowledge assistant's retrieval was tested with the offline `hashing` embeddings; the `local` and `openai` embedding models could not be downloaded or called in the build environment, so try a few questions after setup.

## Set up (once)

1. Install MySQL 8 and Python 3.11 or newer.
2. Create the database and load the three SQL files, from the repository's top folder:
   ```
   mysql -u root -p -e "CREATE DATABASE pig_city CHARACTER SET utf8mb4;"
   mysql -u root -p pig_city < academic/mysql/01_schema.sql
   mysql -u root -p pig_city < academic/mysql/02_seed.sql
   mysql -u root -p pig_city < academic/mysql/03_views_and_roles.sql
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

## Turn on the Knowledge assistant

1. In `.env` keep `EMBEDDINGS=local` (free; downloads a small model the first time, so be online once). Use `hashing` if you must work fully offline.
2. Sign in as the admin, open **Knowledge assistant** and press **Refresh knowledge base**. Only changed files are re-indexed after that.
3. Written answers use the same `LLM_PROVIDER`, `LLM_MODEL` and API key as SQL Chat.

## Cities in the sample data

| City | Owner | Changes allowed? |
|---|---|---|
| Pig Hamlet (sample) | admin | No. Protected, read-only, used for analytics and chat. |
| Demo Sandbox | admin | Yes. Use this for the CRUD demo. It has one business, Sandbox Snack Stand, for product changes. |
| Visitor Village | player | Yes (the player can update, not create or delete). |

To reset everything to the starting data, drop and recreate the `pig_city` database, load the three SQL files again (step 2) and repeat step 5.

## Tests

`pytest` from this folder (needs MySQL; set `TEST_DB_USER` / `TEST_DB_PASSWORD` if root needs a password). It builds a throwaway `pig_city_test` database and never touches `pig_city`. 72 tests cover the SQL checker (unsafe queries, other cities' data, system tables, unsafe functions), the read-only account, sign-in, roles, both CRUD sets, treasury consistency, database constraints, rate limits, failure handling, and the Knowledge assistant's indexing, versions, duplicates, retrieval, citations and unanswerable questions.

## Files

| File | Purpose |
|---|---|
| `app.py` | Sign-in, sidebar, navigation |
| `views/` | One file per page |
| `core/crud.py` | All create/read/update/delete SQL, with permission checks |
| `core/auth.py` | Password hashing, roles, city access |
| `core/sql_guard.py` | The SQL Chat safety checker |
| `core/sql_chat.py` | The SQL Chat steps and logging |
| `core/rag.py` | Knowledge assistant: chunking, embeddings, ChromaDB, retrieval, cited answers |
| `core/llm.py` | OpenAI, Anthropic or Ollama behind one function |
| `core/config.py`, `core/db.py` | Settings and database connections |
| `manage.py` | Set passwords, unlock the chat account |

### Town Hall

The briefing combines city-scoped snapshots, building positions, district totals and rule-based alerts. Grid coordinates are local to the selected district. The housing preview uses the existing building-type price and capacity rules. Demo-city approvals run through the existing transaction and reject stale level quotes. The supply preview uses the market bundle price and recent consumption and production.

### Manage the town from Town Hall

The **Manage** section opens the same resident, staffing, construction, and product tools used by the existing Manager pages. Administrators can register households in finished homes, register a business in an available commercial or farm building, and post its first jobs. **Supplies** places fixed-price market orders and **Treasury** approves business grants. Both update balances and their matching treasury record in one transaction. Supply receipts record the imported quantity in the transaction memo, separate from local production and consumption. Writes are limited to authorized demo cities.

### Day & taxes

Apply `academic/mysql/05_mayor_turns.sql` inside an existing Manager database, then open **Town Hall → Day & taxes**. In a demo city, save a 0–20% visitor tax and advance one simulation day at a time. Each turn settles visitor purchases and payroll, runs local supply production and consumption, and stores the tax rate and the resulting business, supply and treasury totals. Modeled outdoor visitors bring coins into the town economy. The open and assigned job counts use the existing role and employment records. The report also distinguishes funded shifts from job assignments.
