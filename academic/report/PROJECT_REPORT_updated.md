# Pig City Manager: Project Documentation Report

ITOM 6265 Database Design for Business · Lexi Loughlin · Fall 2026

> Drafted with an LLM (Claude) that read the project's SQL files, DBML, Python code and test results, as the course instructions require. Every figure was checked on 2026-12-08 by loading the submitted SQL into MySQL 8.0 and running the application and its tests.

## a. Project overview and scope

**What it is.** Pig City is a city-building game I have been developing, populated entirely by guinea pigs. This project designs the relational database behind the city and builds **Pig City Manager**, a Streamlit web application where the mayor runs and analyzes it.

**Update to the proposal.** I proposed extending the game's Supabase (PostgreSQL) database around five areas: city and property, business operations, residents and employment, finance and resources, and player profiles. All five are delivered, but as a separate, normalized **MySQL 8** model, because the course requires MySQL and the live game's saves must not be put at risk. Two items I had listed as future work are included: a mayor's dashboard and a tax.

**Business problem and goals.** Each town was saved as one large JSON document, so housing, jobs, businesses and money could not be connected. A mayor cannot ask "which businesses are losing money?" of a blob; in a normalized database that is one query. The goals: a third-normal-form model with rules enforced by the database, one screen showing the mayor what needs attention, safe changes with the SQL visible, and plain-English questions that cannot damage or leak data.

**Users and use cases.** *City admins* (the mayor, or me as developer) read a daily briefing, register pigs and households, build and upgrade, open businesses, order supplies, set a visitor tax and advance the simulation a day at a time. *Players* can read and update their own city only. *Anyone curious* can ask the two AI assistants about the data or how the game works.

**Scope.** 31 tables: 27 in `01_schema.sql` plus 4 Town Hall tables in `05_mayor_turns.sql`. The app provides sign-in with roles, three CRUD sets, a mayor's dashboard, analytics, SQL Chat, a RAG assistant, player profiles and a database explorer. Out of scope: stock and commodity markets, loading a real saved town, and trained predictive models.

## b. Database design and implementation

### Conceptual design: LLM-assisted ERD

**Prompts.** Starting from my proposal, I gave Claude a master prompt, preserved word for word in `docs/prompts/` and indexed in `LLM_PROMPTS.md`. It opened: "Continue developing my existing Pig City application into a fully functioning, persistent, database-driven city simulation, intelligent city management platform, and advanced analytics application." It listed about thirty candidate domains with one firm instruction: "These are proposed domains, not instructions to blindly create separate tables for every item." It also set the rule I kept throughout: "Every new feature must be designed into the relational database before its frontend implementation." The LLM proposed entities, wrote the DDL and tested it on a real MySQL server. The DBML and PDF diagram are generated from the live database by a script.

**Iterations.** Three alternatives were rejected:
- `city_id` on every building. A building's city is reached through district → island → city, so the two can never disagree.
- A `spend_coins` column on customer visits. Replaced by a link to the purchase transaction, so an amount is stored once.
- Separate account tables for pigs, businesses and treasuries. Replaced by one table with a CHECK that exactly one owner column is filled.

Later iterations were schema-first too: two knowledge tables before the RAG code, `player_sign_ins` and avatar columns before the profile page, and four `city_mayor_*` tables before the tax and day-advance screens.

**LLM insight versus my decisions.** The LLM contributed constraint patterns (the exactly-one-owner CHECK, composite keys on link tables, read-only views as the only surface for AI queries) and caught its own errors by running the schema. The decisions were mine: which systems matter, that real saves are never touched, the database-first rule, that demonstrations may only change demo cities, and that dashboard alerts are fixed rules, not model guesses.

**Entities and why.** *players → cities → islands → districts* mirror the game's layout. *building_types* (catalog) and *buildings* (instances) are separate so cost and capacity are defined once. *households* group *citizens* (the pigs) into a home. *businesses* occupy a building and offer *job_roles*; *employments* record who holds which role and when. *products* and *customer_visits* capture demand; *bank_accounts* and *transactions* form a ledger; three resource tables cover hay, veggies and water. *city_daily_stats* stores history, *city_mayor_policies* the tax rate, and *city_mayor_days* with two detail tables what each simulated day produced. *player_sign_ins* feeds the profile page, and five AI tables log conversations, generated SQL, citations and indexed documents.

**Relationships and cardinality.** 46 foreign keys: 41 one-to-many and 5 one-to-one (a city has one treasury account and one tax policy; a building hosts at most one business; a purchase pays for at most one visit; a played day extends one daily snapshot). Seven many-to-many relationships are resolved with link tables: pig–pig, pig–job over time, pig–business, city–resource, answer–document, day–resource and day–business. All are written in words in Appendix a.

### Logical design

**ERD to tables.** Each entity became an InnoDB table with an `AUTO_INCREMENT` key; link and history tables use composite primary keys, and the Town Hall tables a composite foreign key `(city_id, game_day)`. Every foreign key states its delete rule: 18 `RESTRICT` where history must survive (a building with a household cannot be deleted), 22 `CASCADE` for dependent detail and 6 `SET NULL` where the link is optional (a pig whose household is removed becomes homeless).

**Normalization.** The schema is in third normal form. Repeating facts live in catalogs (1NF/2NF) and derived values are not stored (3NF): housing capacity, residents, revenue, expenses, profit, unemployment rate and repeat customers are computed by twelve views.

**Deliberate denormalization.** `bank_accounts.balance_coins` duplicates the sum of transactions because `CHECK (balance_coins >= 0)` on it stops overspending inside a transaction; a data-quality check confirms balances equal their ledgers. `city_daily_stats` and `city_mayor_days` store end-of-day totals because history cannot be recomputed once current rows change. `citizens.city_id` is kept because a homeless pig still belongs to a city.

**Constraints and indexing.** 32 CHECK constraints encode rules such as happiness 0–100, an upgrade raising a level by exactly one, a tax rate of 0, 5, 10, 15 or 20, and opening stock plus production equal to closing stock plus consumption. 14 UNIQUE constraints add others: one building per map square, one pig name per city, one treasury per city. Every foreign key is indexed, and composite indexes follow the app's queries: transactions by account and day, visits by business and day, employments by role and `end_day` (to find current jobs), sign-ins by player and time.

## c. Application architecture

**Layout and navigation.** The sidebar shows the user's avatar, role and a city selector, then nine pages: Town Hall, My profile, Guinea pigs, Buildings, Businesses, Analytics, Mayor's assistant (SQL Chat), Knowledge assistant (RAG) and Database explorer. Town Hall has nine sections, from Briefing, Day & taxes and Manage to Records. Code is layered: `views/` (screens), `core/crud.py` and `core/town_day.py` (all data-changing SQL), `core/mayor.py` (scoring rules), `core/auth.py` and the AI modules.

**User workflow.** The mayor signs in and lands on the Briefing: a health score, a priority queue of alerts, a district map and trends. Each alert has one button that opens the section that fixes it and one that sends a ready-made question to the assistant. The mayor then acts in Manage, sets a tax rate, advances the day and reads its results (screenshots in Appendix c).

**Roles.** *Admins* can create, read, update and delete. *Players* can read and update only, and see only their own cities. Each city is either *protected* (read-only) or a *demo* city that accepts changes, so a demonstration cannot damage the sample city. `auth.require()` enforces this inside every data function, not only by hiding buttons.

**CRUD.** *Set 1, Guinea pigs:* register a pig; search by name and employment status; update details, home and job in one transaction; remove a demo pig. *Set 2, Buildings:* construct a building, paying from the treasury; list by category; rename or upgrade one level; remove an empty demo building. *Set 3, Products:* add, reprice, restock and remove per business. Town Hall adds more writes: register a household, open a business, order supplies, grant funds and set the tax policy. The CRUD pages display the exact SQL and parameters that ran.

**Validation.** Three layers: form checks (lengths, ranges); business rules in Python (a full home or a filled job is refused; the treasury must afford a cost); and database constraints as the final authority. Stale clicks are refused: a day advance carries the day the user saw, and a supply order carries a one-time reference so a double click is charged once.

**SQL patterns.** Bound parameters everywhere; multi-step changes in one transaction with `SELECT … FOR UPDATE`, so a failed step leaves nothing half-done; `INSERT … ON DUPLICATE KEY UPDATE` for the tax policy and stock; most reads go through the views.

## d. Analytics implementation

I chose visualizations, built with Plotly. No ML or DL model is trained, so there is no feature engineering or evaluation metric to report.

**Town Hall health score.** Five 0–100 parts (Jobs, Housing, Happiness, Business, Treasury) are averaged into a label from Thriving to Struggling. Alerts are fixed thresholds on stored counts: unemployment at 10% (critical at 25%), housing 95% full, a business with negative profit, pigs with no home, happiness below 40, and a treasury or resource that will run out within 7 days. The rules are plain Python with their own tests, and the page states them.

**Analytics page.** Four tabs filtered by a simulation-day slider and an industry selector: population and employment over time; housing capacity versus residents by district; revenue, expenses and profit by business and industry; visits versus spend; resource production and consumption; coins moved per day by type; and top spenders.

**Interactive features.** Hover details, filters, a selectable district map, a chart comparing sales, tax receipts and wages across played days, automatic charts on assistant answers, and CSV downloads.

**Insights from the sample data.** Pig Hamlet scores 83 of 100 (Thriving), yet 5 of its 12 businesses lose money (Adam & Associates has no sales against 52 coins of costs, while Fluff Salon clears 39 coins of profit), and 3 of 18 pigs (16.7%) are unemployed while 6 jobs are open.

## e. LLM integration strategy

**Architecture and API.** One function, `llm.complete()`, hides the provider behind plain HTTPS calls: OpenAI's Chat Completions API, Anthropic's Messages API or a local Ollama model, chosen in `.env`. My setup uses OpenAI with the model named in `LLM_MODEL`. Both assistants log questions, generated SQL, statuses and citations to the database.

**SQL Chat: prompt engineering.** The system prompt gives the rules (only the listed views, never filter by city, time is in simulation days, money is in coins, return SQL only, or the exact word `CANNOT_ANSWER`) followed by the column lists of eleven approved views, read live from MySQL so the prompt cannot drift from the schema. A second call explains the *returned rows*, with a short briefing of the dashboard's open alerts so it can suggest a next step.

**Security.** The model's output is treated as untrusted text. It is parsed with `sqlglot` and must be a single SELECT on approved views, with approved functions only, no variables and no locks. Each view is rewritten to `(SELECT * FROM view WHERE city_id = <signed-in city>)` and a row limit is enforced. It runs as `pig_chat_ro`, a MySQL account that can only read those views, in a read-only transaction with a 3-second limit. Rows are passed to the model as data, with an instruction to ignore instructions inside them, and requests are rate-limited per player.

**Error handling.** Every answer has one of five statuses (ok, rejected, database error, model unavailable, rate limited), and a failure is shown as a failure; nothing is invented. If only the explanation fails, the real rows are still shown.

**RAG.** The knowledge base is 22 Markdown documents, each labeled implemented, partial or planned. They are split at `##` headings (long sections at paragraph breaks, 1,100 characters with 150 overlap) into 124 passages with metadata. Passages are embedded with all-MiniLM-L6-v2 and stored in a persistent ChromaDB collection using cosine similarity. MySQL keeps a hash and version per document, so refreshes are incremental. The four closest passages are retrieved; if none reaches a 0.30 similarity score, the assistant says the knowledge base does not cover the question and the model is not called. Otherwise the model answers only from numbered passages and cites them.

**API management.** Keys live only in `.env` (git-ignored), are read on the server and sent only in request headers; error messages never contain them. `.env.example` documents every setting.

**Verification.** All 90 automated tests pass on MySQL 8.0. They cover the SQL checker, the read-only account, roles, CRUD, treasury consistency, the scoring rules, the day advance and RAG indexing, retrieval and citations, using scripted model replies so results are repeatable. Sample conversations are in Appendix d.

## f. Challenges and learnings

- **PostgreSQL versus MySQL.** The game uses PostgreSQL with Row Level Security; MySQL has none. I reproduced isolation with views that expose `city_id`, a SELECT-only account and query rewriting.
- **Trusting an LLM with a database.** Testing found a hole in the first SQL checker: a `WITH` clause named like a view hid the view from the city filter. Safety must come from code and database permissions, never from asking the model.
- **Sample data that behaves.** Unrelated rows would not produce believable analytics, and a ledger must add up. A generator simulates fourteen days and only records payments the payer can afford, so balances always equal their transactions.
- **Honest AI.** Making the assistants say "I can't answer that" took as much work as making them answer, and keeping dashboard alerts as fixed rules made every number testable.
- **Future work.** Load a real exported town; train a model that forecasts business profit; add stock and commodity markets so hay supply moves prices; let the assistants take confirmed actions.
