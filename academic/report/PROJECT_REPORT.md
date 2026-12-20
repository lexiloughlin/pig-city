# Pig City Manager: Project Documentation Report

ITOM 6265 Database Design · Lexi Loughlin · Fall 2026

> This report was drafted with an LLM (Claude) that read the project's SQL schema, DBML, Python code and test results. Every figure and feature below was checked against the code and a running MySQL 8 database on 2026-12-01.

## a. Project overview and scope

**What it is.** Pig City is a city-building game I have been developing, populated entirely by guinea pigs: players build neighborhoods, open businesses and manage a town. The game already stored accounts and cloud saves in Supabase (PostgreSQL), but each town was saved as one large JSON document. This project designs the relational database behind the city and builds **Pig City Manager**, a Streamlit web application that manages and analyzes it.

**Business problem.** As the game grew, its systems (housing, jobs, businesses, money, farming) could not be connected or analyzed because their data lived together in one blob. A mayor cannot ask "which businesses are losing money?" or "who is unemployed?" of a JSON file. A normalized database makes those questions one query, and makes it safe to keep adding features.

**Target users.** (1) *City admins* (the player who owns a city, or me as developer) who register guinea pigs, construct and upgrade buildings, and study the city's performance. (2) *Players* with read-and-update access to their own city. (3) Anyone curious about how the city works, through two AI assistants.

**Scope.** The submitted database is a MySQL 8 schema of 26 tables covering players and places, buildings, guinea pigs, businesses and employment, money, resources, daily history and AI features. The application provides sign-in with roles, two full CRUD sets, interactive analytics, natural-language SQL Chat, a RAG knowledge assistant and a database explorer. The live game keeps its PostgreSQL database; the MySQL schema is a separate, fully normalized model of the same city. Stock and commodity markets, taxes as a player-set policy, and loading a real saved town into MySQL are out of scope.

## b. Database design and implementation

### Conceptual design: LLM-assisted ERD

**Process.** I began from my written proposal, which named five operational areas (city and property, business operations, residents and employment, finance and resources, player profiles). I then gave Claude a long master prompt (preserved word for word in `LLM_PROMPTS.md`) that listed about thirty candidate domains and one firm instruction: these are *proposed domains, not instructions to create a table for each*; inspect what exists and choose a normalized design. The LLM proposed the entities, wrote the DDL, loaded it into a real MySQL server and tested it. The DBML and the PDF diagram are generated *from the live database* by a script, so the ERD cannot drift from the submitted schema.

**Refinement.** Three alternatives that were considered and rejected while the design was being worked out:
- Storing `city_id` on every building. Rejected: a building's city is reached through district → island → city, so a building can never claim a city its district is not in.
- Giving customer visits a `spend_coins` column. Replaced by a link to the purchase transaction, so an amount is stored once.
- Separate account tables for pigs, businesses and city treasuries. Replaced by one table with three nullable owner columns and a CHECK constraint that exactly one is filled.

Later additions came from building features: the two knowledge-assistant tables were added to the schema before the RAG code was written.

**LLM insight versus my decisions.** The LLM contributed constraint patterns (the exactly-one-owner CHECK, composite keys on link tables, read-only views as the only surface for AI queries) and caught its own errors by running the schema. The decisions were mine: what the game is and which systems matter, that the game's real saves must never be touched, that every feature must be designed in the database before the screen, and that demonstrations may only change designated demo cities.

**Entities and why.** *players → cities → islands → districts* mirror how the game is laid out. *building_types* (catalog) and *buildings* (instances) are separated so cost and capacity are defined once. *households* group pigs into a home; *citizens* are the pigs. *businesses* occupy a building and offer *job_roles*; *employments* record who holds which role and when. *products* and *customer_visits* capture demand. *bank_accounts* and *transactions* form a ledger. *resources*, *city_resource_stocks* and *resource_movements* cover hay, veggies and water. *city_daily_stats* stores history. Five AI tables log conversations, generated SQL, citations and indexed documents.

**Relationships and cardinality.** There are 37 foreign keys: 34 one-to-many and 3 one-to-one (a city has one treasury account; a building hosts at most one business; a purchase transaction pays for at most one visit). Five many-to-many relationships are resolved with link tables: pig–pig (`citizen_relationships`), pig–job over time (`employments`), pig–business (`customer_visits`), city–resource (`city_resource_stocks`) and answer–document (`ai_message_citations`). All are written in words in the Appendix.

### Logical design

**ERD to tables.** Each entity became an InnoDB table with an `AUTO_INCREMENT` integer key; link tables use composite primary keys. Every foreign key states its delete rule: `RESTRICT` where history must survive (a building with a household cannot be deleted), `CASCADE` for dependent detail (upgrade history goes with its building), `SET NULL` where the link is optional (a pig whose household is removed becomes homeless, not deleted).

**Normalization.** The schema is in third normal form. Repeating facts live in catalogs (1NF/2NF), and derived values are never stored (3NF): housing capacity, residents, available housing, revenue, expenses, profit, unemployment rate and repeat customers are all computed by views (twelve in total, eleven of them exposed to SQL Chat).

**Deliberate denormalization.** `bank_accounts.balance_coins` duplicates the sum of transactions, because a `CHECK (balance_coins >= 0)` on it is what stops overspending inside a transaction; a data-quality check in the app confirms balances equal their ledgers. `city_daily_stats` stores end-of-day totals because history cannot be recomputed once current rows change. `citizens.city_id` is kept because a homeless pig still belongs to a city.

**Constraints.** 27 CHECK constraints encode rules: happiness and health 0–100, levels within range, an upgrade raises a level by exactly one, amounts positive, a pig cannot relate to itself, a transaction has at least one side. UNIQUE constraints encode others: one building per map square per district, one pig name per city, one treasury per city.

**Indexing.** Every foreign key is indexed. Additional composite indexes follow the application's queries: transactions by account and day and by day and type, visits by business and day, employments by citizen and by role including `end_day` (to find current jobs), upgrades by building and day.

## c. Application architecture

**Layout and navigation.** A sidebar shows the signed-in user, role, a city selector and eight pages: City overview, Guinea pigs, Buildings, Businesses, Analytics, Ask your city (SQL Chat), Knowledge assistant (RAG) and Database explorer. Code is layered: `views/` (screens), `core/crud.py` (all data-changing SQL), `core/auth.py`, and the AI modules.

**Roles.** *Admins* can create, read, update and delete. *Players* can read and update only, and see only their own cities. Each city is either *protected* (read-only) or a *demo* city that accepts changes, so a demonstration cannot damage the main sample city. These rules are enforced inside every data function, not only by hiding buttons; tests confirm a player is refused even when calling the function directly.

**CRUD set 1: Guinea pigs.** Create registers a pig; Read searches by name and employment status; Update changes details, home and job in one transaction; Delete removes a demo pig. **CRUD set 2: Buildings.** Create constructs a building and pays its cost from the city treasury; Read lists by category; Update renames or upgrades one level; Delete removes an empty demo building. A third set manages each business's **products** (add, change price and stock, remove) on the Businesses page, which also shows owners, staff, customers and money in and out. After every action the page displays the exact SQL statements and parameters that ran.

**Validation.** Three layers: form checks (lengths, ranges); business rules in Python (a full home or a job with no open slot is refused; the treasury must afford a cost); and database constraints as the final authority (foreign keys refuse deleting a building someone lives in).

**SQL patterns.** Bound parameters everywhere; multi-step changes in a single transaction with `SELECT … FOR UPDATE` on the rows being changed, so a failed step leaves nothing half-done (tested: a build the treasury cannot afford creates no building and no charge).

## d. Analytics implementation

Analytics are interactive Plotly visualizations over the views, filtered by simulation-day range and industry: population by employment and employment rate over time; housing capacity versus residents by district; revenue and expenses by business; profit by industry; customer visits versus spend; production and consumption of hay, veggies and water by day; output per farm building; coins moved per day by type; treasury balance; and top spenders. Each metric is defined on the page. Insights from the sample data include that five of the twelve businesses are losing money (Adam & Associates has no sales against 52 coins of wages and tax, while Fluff Salon clears 39 coins of profit) and that unemployment is 16.7%.

## e. LLM integration strategy

**Architecture.** One function, `llm.complete()`, hides the provider (OpenAI, Anthropic or a local Ollama model), chosen in `.env`. Both assistants log to the database.

**ML/DL models (scope note).** Pig City Manager does not train any machine-learning or deep-learning model, so there is no feature engineering, training loop or train/test evaluation to report. It uses two pretrained models as components: a language model that turns questions into one SELECT and explains the returned rows, and the sentence-embedding model all-MiniLM-L6-v2 that powers RAG retrieval. The problem is therefore framed as retrieval and constrained text-to-SQL rather than prediction, and quality is judged by testable behavior instead of accuracy metrics: a similarity threshold below which the assistant declines to answer, numbered citations checked against the retrieved passages, and a SQL validator that rejects anything but a single approved SELECT. Results reach the user as tables, a plain-language explanation, cited sources and a technical panel. Forecasting and trained models (for example predicting business profit) are listed under future work.

**SQL Chat.** The model receives only the column lists of eleven approved views (read live from MySQL) and writes one SELECT. Its output is treated as untrusted text: it is parsed into a syntax tree with `sqlglot` and must be a single SELECT, on approved views only, with approved functions only, no variables, no locks. Each view is then rewritten to `(SELECT * FROM view WHERE city_id = <signed-in city>)`, and a row limit is enforced. It runs as a MySQL account that can only read those views, inside a read-only transaction with a time limit. Finally the model explains the *returned rows*, which are passed as data with an instruction to ignore instructions inside them. Errors are shown as errors: a blocked query, a database error or an unavailable model never produces an invented answer.

**RAG.** The knowledge base is 22 Markdown documents written from verified project facts, each labeled implemented, partial or planned. Documents are split at headings into 118 passages with metadata (document, section, category, feature, status, version, date), embedded with all-MiniLM-L6-v2 through ChromaDB (or OpenAI embeddings), and stored in a persistent ChromaDB collection. MySQL keeps a content hash and version per document so refreshes are incremental and duplicates are detected. At question time the closest passages are retrieved; if none passes a similarity threshold the assistant says the knowledge base does not cover the question and the model is not called. Otherwise the model answers only from numbered passages and cites them, and the page shows sources, scores and a technical panel.

**API management.** Keys live only in `.env` (git-ignored) and are read on the server; `.env.example` documents every setting. Token limits, timeouts, retries and per-minute and per-day request limits are configurable.

**Verification.** The December 1 project run recorded 72 passing tests and browser checks of every page. A subsequent isolated regression check exercised six model replies and verified the displayed answer status and citation writes. It covered valid, missing, unknown, mixed and malformed references, plus an explicit insufficient-evidence reply. It used a scripted model and mocked database connection. The full suite has not been rerun since the citation change. Calls to a real language model had not been run when this report was written, because no API key was available in the build environment; the conversations in the Appendix are to be captured from the running app.

## f. Challenges and learnings

- **PostgreSQL versus MySQL.** The game runs on PostgreSQL with Row Level Security; the class requires MySQL, which has none. I learned to reproduce isolation another way: views that expose `city_id`, a SELECT-only account, and query rewriting.
- **Trusting an LLM with a database.** The first SQL checker had a hole found by testing: a `WITH` clause named like a view hid the view from the city filter. The fix and a test for it are in the code. The lesson is that safety must come from code and database permissions, never from asking the model.
- **Sample data that behaves.** Twenty unrelated rows per table would not produce believable analytics, and a ledger must add up. A generator script simulates fourteen days (wages, purchases, tax, upgrades, production) and only records a payment when the paying account can afford it, so balances always equal their transactions. Its first run failed because no business was open on day 1, which is the kind of edge a simulation exposes. The 10–20 row minimum applies to the transactional and main entities; players, cities, islands and resources (and the per-city resource stocks) are deliberately small lookup tables, because the sample world has two accounts, three cities, six islands and three resources.
- **Honest AI.** Making the assistants say "I can't answer that" took as much work as making them answer.
- **Future work.** Load a real exported town into the relational model; add taxes and a budget; model the stock and commodity markets so hay supply moves prices; let the assistants take confirmed actions.
