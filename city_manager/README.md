# Pig City Manager (Streamlit)

A web app for the Pig City database (ITOM 6265 project). It runs in your browser from your own computer and talks to a local MySQL database. It is separate from the Pig City game and never touches the game's saves.

## Class demo sign-in

`start_class_demo.command` sets `DEMO_NAME_ONLY=1`, so the sign-in page asks only for a name (no email or password) and opens the sample mayor account with that name shown. The flag is never set by default: every normal run still requires an email and password. Use it only on the disposable local demo database.

## Present the analytics and LLM demo

On the class Mac, open the repository in VS Code and press **⌘⇧B** to run **Pig City: Open mayor’s business review**. You can also double-click `start_business_review.command` in Finder. Keep the task running while you present. The launcher uses the existing class Python environment and the installed Ollama model, `qwen2.5:3b`. A local model requires no API key.

1. Start with all industries and simulation days 1–14. Pig Hamlet recorded 528 coins of sales and 540 coins of expenses. Five of twelve businesses lost coins. Adam & Associates had the largest loss, with 0 coins in sales, 52 in expenses and two visits.
2. Select only **food**. Mochi Bakery lost 29 coins (28 sales less 57 expenses). Hay Latte Café earned 4 coins (48 less 44). Review the bakery first and check which of its eight customer visits produced a sale.
3. Click **Explain these results**. The local model receives the filtered ledger totals and visit counts, then writes a short explanation and a follow-up question. Expand **See the figures behind the chart** to verify its claims. Changing a filter hides the previous answer.
4. For the signed-in MySQL version, open **Analytics → Mayor’s business review**. The standalone demo loads the relevant INSERT statements from `academic/mysql/02_seed.sql` into memory. Both entry points run the same SQL. The sample launcher needs neither MySQL nor a sign-in.

The report reads existing records and keeps the generated briefing in the current Streamlit session. There is no schema migration. On another Mac, install the dependencies in `requirements.txt`, activate that Python environment, and install Ollama and its model (`ollama pull qwen2.5:3b`) before launching. Charts also work when the model is unavailable.

## City Manager pages

| Page | What it does |
|---|---|
| Sign in | Email and password. Two roles: **admin** (create, read, update, delete) and **player** (read and update only). Players see only their own cities. |
| City overview | Population, buildings, businesses, treasury, employment, housing, recent money movements |
| Guinea pigs | CRUD set 1: search, register, update (details, home, job), remove. Shows the SQL that ran. |
| Buildings | CRUD set 2: inspect, build, upgrade or rename, remove. Costs are paid from the treasury in one transaction. Shows the SQL that ran. |
| Businesses | Owners, staff, products, customers and money per business. Product CRUD (add, change price and stock, remove) with the SQL shown. |
| Analytics | Interactive Plotly charts with day and industry filters: population and jobs, businesses, farms, money |
| Ask your city | SQL Chat: question → SQL from the model → safety check → read-only run → explanation. Uses the configured language model. |
| Knowledge assistant | RAG: answers how-it-works questions from `knowledge_base/` using ChromaDB, with cited sources, match scores and a technical panel. Admins can refresh the index. Uses the configured language model for written answers. |
| Database explorer | Tables, columns, keys, CHECK rules, indexes, foreign keys, row counts, data quality checks |

The original SQL Chat and Knowledge assistant checks covered query validation, the database account, indexing, retrieval and screens. Their live generation depends on the configured provider. The Knowledge assistant's retrieval was tested with the offline `hashing` embeddings; the `local` and `openai` embedding models could not be downloaded or called in the build environment, so try a few questions after setup.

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
2. In `.env` set `CHAT_DB_USER=pig_chat_ro`, `CHAT_DB_PASSWORD=<that password>`, `LLM_PROVIDER`, `LLM_MODEL` and, for a hosted provider, its matching API key.
3. Restart the app.

## Turn on the Knowledge assistant

1. In `.env` keep `EMBEDDINGS=local` (free; downloads a small model the first time, so be online once). Use `hashing` if you must work fully offline.
2. Sign in as the admin, open **Knowledge assistant** and press **Refresh knowledge base**. Only changed files are re-indexed after that.
3. Written answers use the same `LLM_PROVIDER`, `LLM_MODEL` and provider credentials as SQL Chat.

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
