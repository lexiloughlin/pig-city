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

To reset everything to the starting data, load the three SQL files again and repeat step 5.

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
