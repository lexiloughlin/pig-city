# Pig City Manager: Project Presentation Guide

**Presentation Duration:** 8 minutes + 2 minutes Q&A  
**Date:** [To be scheduled]  
**Course:** ITOM 6265 Database Design  
**Presenters:** Lexi Loughlin

---

## Table of Contents
1. Slide Deck Structure (Sections 1-2)
2. Live Demo Script (Section 3)
3. Timing Guide
4. Speaker Notes and Talking Points
5. Demo Troubleshooting Checklist

---

## SECTION 1: PROJECT OVERVIEW (1-2 minutes)

### Slide 1: Title Slide
**Visual:** Pig City logo or screenshot of main game  
**Content:**
- Title: "Pig City Manager: Relational Database for a Guinea Pig Town Simulator"
- Student: Lexi Loughlin
- Course: ITOM 6265 Database Design
- Date: Fall 2026

**Talking Points (30 seconds):**
"Good morning. I'm presenting Pig City Manager, a Streamlit web application that transforms a guinea pig town-building game from a JSON-blob architecture into a fully normalized relational database. This project is about solving a real database problem in a game I've been developing."

---

### Slide 2: The Problem We're Solving
**Visual:** Split screen showing before/after
- **Left (Before):** One large JSON blob icon labeled "1 JSON file = Entire city"
- **Right (After):** Database schema diagram showing 26 normalized tables

**Content (Bullet Points):**
- **Original Problem:** Game saved entire city state as one JSON document in PostgreSQL
- **What was broken:**
  - Couldn't answer analytical questions: "Which businesses are losing money?"
  - Couldn't join pig employment to business performance
  - Couldn't track financial history or trends
  - New features required parsing and modifying massive JSON
  - Single point of failure for the entire city
- **Our Solution:** Normalize into 26 related tables with 37 foreign keys

**Talking Points (45 seconds):**
"The original Pig City game stored each town as a single JSON blob—imagine trying to answer 'Who's unemployed?' or 'Which buildings are overcrowded?' from one file. You'd have to parse the entire JSON every time. We redesigned this into a normalized relational database where these questions become simple queries. Now a city admin can see that 5 of 12 businesses are losing money, and drill down to see that one business has high wages but low customer visits."

---

### Slide 3: Business Context and Target Users
**Visual:** Three icons/personas

**Content:**
1. **City Administrators**
   - Full CRUD access on demo cities
   - Use case: Game balancing, feature development, presentations
   - Permissions: Read all, create/update/delete any entity in demo cities

2. **Players**
   - Read and limited update on own protected cities
   - Use case: Monitor city growth, understand economics
   - Permissions: Read own city, update specific fields (names, homes)

3. **Knowledge Seekers**
   - Access to RAG knowledge assistant
   - Use case: Learn how Pig City works
   - Permissions: Ask questions only, no data modification

**Talking Points (45 seconds):**
"We have three user types. First, game admins who need full CRUD access to demo cities for testing and balancing. Second, players who own cities and can see analytics on their own world but can't break things—they're read-mostly, with selective update permissions. Third, knowledge seekers who just want to ask 'How do jobs work?' and get an answer. The application enforces permissions at three layers: the UI only shows relevant buttons, Python functions check permissions before executing, and the database account has restricted access. This layered approach means even if one layer is bypassed, the others catch it."

---

### Slide 4: Project Scope
**Visual:** Checklist or scope box diagram

**Content:**
**In Scope (What We Built):**
✅ 26 normalized tables (relational schema)  
✅ Sample data with realistic game progression (107+ records)  
✅ 8-page Streamlit application with role-based access  
✅ Two complete CRUD sets (Guinea Pigs, Buildings)  
✅ Interactive analytics with Plotly  
✅ SQL Chat (NL to SQL with safety validation)  
✅ RAG knowledge assistant (ChromaDB embeddings)  
✅ Comprehensive test suite (52+ tests)  

**Out of Scope (Future Features):**
❌ Stock market trading  
❌ Tax system implementation  
❌ Multiplayer features  
❌ Loading existing Supabase saves into MySQL  

**Talking Points (30 seconds):**
"The scope is focused on the relational foundation. We built a complete database schema, a fully functional Streamlit app with two independent AI assistants, and comprehensive analytics. We deliberately scoped out stock market trading and multiplayer to keep focus on database design and normalization. Everything we're showing today is working and tested."

---

## SECTION 2: DATABASE DESIGN (2-3 minutes)

### Slide 5: Entity-Relationship Diagram
**Visual:** DBML/ERD diagram showing:
- Central hierarchy: players → cities → islands → districts → map_squares
- Building hierarchy: building_types → buildings → upgrades
- Citizen hierarchy: households → citizens
- Economy: bank_accounts → transactions → transaction_entries
- Employment: job_roles → employments ← citizens
- Business: businesses → products, customer_visits

**Content:**
- 26 tables total
- 37 foreign key relationships
- 12 analytical views (read-only for AI queries)
- Color coding: Hierarchies in one color, finance tables another, AI tables third

**Talking Points (45 seconds):**
"Here's the ERD. The design has three main hierarchies. First, geographic: cities contain islands, which contain districts, which contain map squares. Second, buildings: a building type defines many building instances, which upgrade over time. Third, economy: we have a single account ledger that serves pigs, businesses, and city treasuries, all posting to one transaction table with entries.

The key insight is separation of catalogs from instances. We don't store the building cost on every building instance—we store it on building_types once, and every building references it. Same with job roles: defined once per business, referenced by multiple employment records.

The 12 analytical views computed from base tables are what we expose to our AI assistants. No AI touches raw tables directly."

---

### Slide 6: LLM-Assisted Design Process
**Visual:** Process flow diagram or timeline

**Content:**

**Phase 1: Initial Prompt (Our Input)**
- Master prompt: Five operational areas + 30 candidate entities
- Key instruction: "These are proposals, not mandates—design from first principles"
- Input requirements written, not schema

**Phase 2: LLM Generation (Claude's Work)**
- Generated initial DDL for 26 tables
- Wrote normalization patterns (composite keys, CHECK constraints)
- Proposed view definitions for derived values
- Loaded schema into real MySQL to test

**Phase 3: Iteration and Refinement (Designer's Work)**
- Three design alternatives evaluated:
  1. Redundant city_id on buildings → rejected
  2. Duplicate spend_coins on visits → rejected in favor of FK to transaction
  3. Separate account tables → rejected in favor of single account with CHECK
- Added constraints and indexes based on query patterns

**Phase 4: Validation**
- Schema deployed to MySQL 8
- Sample data generated and tested
- Views verified to compute correctly
- Wrote tests confirming normalization properties

**Talking Points (60 seconds):**
"We used an LLM to accelerate the design, but here's how: I gave Claude the problem statement—five operational areas of the game and thirty candidate entities—and said 'Design a normalized schema; these are proposals, not requirements.' Claude generated a first attempt, we tested it on a real MySQL server, found issues, and refined it.

Three design decisions show where the human designer's judgment mattered:

First, I rejected redundant city_id on buildings because a building's city is deterministic through district→island→city. If we stored both, they could drift and cause inconsistency.

Second, we initially had spend_coins on customer visits, but I changed it to a foreign key to the transaction instead, because one amount should be recorded once. This made accounting audits trivial.

Third, early designs had separate tables for pig accounts, business accounts, and city treasuries. We unified them into one bank_accounts table with three nullable owner columns and a CHECK constraint ensuring exactly one is non-NULL. This means we have one ledger, one transaction table, and all balance checking is uniform.

The lesson: LLM generated candidates and caught syntax errors, but the designer's understanding of the domain determined what actually got built."

---

### Slide 7: Normalization and Design Principles
**Visual:** Pyramid or layered diagram showing normalization levels

**Content:**

**First Normal Form (1NF):** Atomic values, no repeating groups
- Example: building_types table stores cost and capacity once
- Example: job_roles table stores base salary once
- Each building and employment references, not repeats

**Second Normal Form (2NF):** No partial key dependencies
- Example: building_upgrades composite key (building_id, upgrade_number)
- Every column depends on both keys, not just building_id
- Prevents storing building type on upgrade records

**Third Normal Form (3NF):** No transitive dependencies
- Example: Don't store profit on business records
- Compute profit from views: SELECT SUM(revenue) - SUM(expenses)
- Guarantees profit always equals actual ledger; prevents drift

**Applied to Pig City:**
- ✅ All game catalogs separated from instances (buildings, jobs, products)
- ✅ All derived values in views, never stored
- ✅ All temporal data in link tables (employments, customer_visits have dates)
- ⚠️ Three intentional denormalizations justified:
  1. bank_accounts.balance_coins (duplicates ledger sum for CHECK constraint)
  2. city_daily_stats (historical snapshots, can't recompute)
  3. citizens.city_id (denormalized for query optimization)

**Talking Points (45 seconds):**
"Normalization is about eliminating different types of dependency problems. In 3NF, profit isn't stored on the business record; it's computed from actual transactions. This guarantees consistency—if a transaction is added or removed, profit updates automatically.

We did make three deliberate denormalization decisions, each justified:

Balance coins on the account duplicates the transaction ledger sum, but we need it because a MySQL CHECK constraint validates `balance >= 0` before inserting a transaction. This is a safety gate—the app confirms balances match, so it's both accurate and protected.

City daily stats stores end-of-day aggregates because you can't recompute history. Tomorrow's pig employment can't be derived if tomorrow's hiring happens today.

Homeless pigs store city_id denormalized because they still belong to a city, and queries for 'all city citizens' are common.

Each exception has a reason. If we'd stored profit on business records for query speed, that profit would drift the moment a transaction wasn't reflected, and we'd lose correctness for speed."

---

### Slide 8: Key Schema Decisions
**Visual:** Constraint examples or index strategy diagram

**Content:**

**Relationships and Cardinality:**
- One-to-Many: city → islands, building → upgrades, business → products (34 relationships)
- One-to-One: city ↔ treasury account, building ↔ business (3 relationships)
- Many-to-Many: citizen ↔ job (resolved with employments link table with dates)

**Cascade Rules:** Show delete behavior
- RESTRICT: Preserves history (can't delete building with residents, can't delete account with transactions)
- CASCADE: Dependent deletion (delete business → delete job roles, delete pig from customer_visits)
- SET NULL: Optional links (delete household → pig.household_id = NULL, pig becomes homeless)

**27 CHECK Constraints Encoding Business Rules:**
- Happiness/health 0-100
- Levels ≥ 1
- Amounts > 0
- Self-relationships prevented
- Account uniqueness (exactly one owner non-NULL)

**18 Composite Indexes:**
- idx_citizens_city_employment: Find all unemployed pigs in a city instantly
- idx_transactions_account_day: Account history queries fast
- idx_customer_visits_business_day: Analyze customer trends
- idx_employments_citizen_active: Find current jobs (WHERE end_date IS NULL)

**Talking Points (45 seconds):**
"The schema isn't just tables and columns; it's constraints that encode business rules. We use CHECK constraints to prevent happiness values outside 0-100, to ensure a pig can't be in a relationship with itself, and to guarantee the exactly-one-owner pattern on accounts.

Foreign key cascade rules are critical. We use RESTRICT to prevent deleting a building if pigs live there or if it has a business—lose buildings and lose all context. We use CASCADE to clean up dependent records—delete a business, its unused job roles go with it. We use SET NULL for loose links—a household deleted makes pigs homeless, not deleted.

For performance, we index heavily on query paths. The employment table is indexed on citizen and on (citizen, active_flag) so finding 'current jobs for this pig' is instant. Transactions indexed on account and day, so account history is fast. The map location is indexed so we know immediately if a building already occupies a square."

---

### Slide 9: Sample Data and Realistic Scenarios
**Visual:** Sample data statistics dashboard or table showing key metrics

**Content:**

**Sample Data Coverage:**
- 30 total citizens (guinea pigs)
- 15 buildings across 3 districts
- 12 businesses (5 profitable, 7 losing money)
- 100+ transactions across 95 simulation days
- 20 save checkpoints showing progression
- Real income/expense relationships (ledger balances)

**Realistic Game Progression:**
- Day 1: 2 pigs, 1 job, 50 coins treasury
- Days 1-15: Hire more pigs, construct buildings, businesses open
- Days 15-50: Peak employment (100%), growing treasury
- Days 50-95: Some businesses struggle, unemployment rises to 16.7%, resource consumption increases

**Key Insights from Data:**
- 5 of 12 businesses losing money (41.7% failure rate)
- Highest earner: Toki at 12,000 coins (CEO salary)
- Lowest earner: Whiskers at 0 coins (unemployed, happiness at 45)
- Unemployment rate: 16.7% (5 unemployed out of 30 total)
- Housing crisis: Residential district at 100% capacity
- Resource depletion: Hay production declining from 8 bales/day to 2

**Challenges Creating Sample Data:**
- **Initial problem:** Random data doesn't balance—ledger entries sum to 0, but balances are inconsistent
- **Solution:** Simulation script that only records transactions affordable from current account balance
- **Result:** Realistic economic progression where:
  - Pigs earn wages only if business can pay
  - Budgets constraint spending
  - Unemployment naturally occurs when funds dry up
  - Supply/demand dynamics visible in production trends

**Talking Points (45 seconds):**
"Real sample data is hard. If you generate 20 random rows per table, your ledger won't balance, pigs will have negative money, and accounts won't reconcile.

We wrote a simulation script that runs 95 game days. Each day:
1. Pigs work shifts at their jobs and earn wages
2. Businesses pay employees from their operating budget
3. Pigs visit shops and make purchases
4. Farmers produce resources
5. Only transactions that the paying account can afford get recorded

This creates realistic economic constraints. By day 50, the five poorest businesses have no budget left for wages, so their employees get laid off. By day 95, we have 16.7% unemployment. The hay production peaks at day 25, then declines because we're harvesting more than producing.

When a city admin looks at the analytics, they see real economic dynamics, not random noise. They can ask 'Why is unemployment rising?' and there's a real answer: declining business profitability."

---

## SECTION 3: LIVE APPLICATION DEMO (4-5 minutes)

### Demo Part 1: Sign-In and City Overview (45 seconds)

**Preparation:**
1. Have Streamlit app running (`streamlit run city_manager/app.py`)
2. Pre-create two accounts if demoing permissions:
   - Admin account: (admin_user@demo.com / demo_password)
   - Player account: (player_user@demo.com / demo_password)
3. Have at least one demo city created with data populated

**Demo Steps:**

1. **Sign In (15 seconds)**
   - Show sign-in page
   - Enter admin credentials
   - Point out: "Email and password, secure authentication. In production, we hash with PBKDF2-SHA256 (310k iterations)."
   - After sign-in, sidebar shows: "Logged in as: [Name] (admin)"

2. **City Overview Dashboard (30 seconds)**
   - Sidebar shows city selector dropdown
   - Scroll through City Overview page
   - Point to each metric:
     - **Population:** 30 pigs total
     - **Employed:** 25 (83.3% employment rate)
     - **Treasury Balance:** 1,250 coins
     - **Game Day:** 95
   - Show mini-chart: Population trend over 95 days
   - Point out: "All metrics computed from views, not stored. If we add a transaction, they update instantly."

**Talking Points:**
"First, authentication. We're using email and password with PBKDF2 hashing, 310k iterations. After sign-in, the sidebar shows your role and city. Admins see all cities; players see only their own. This page is a dashboard: population, employment rate, treasury. All these metrics come from SQL views—if a transaction is added, the balance updates instantly."

---

### Demo Part 2: CRUD Set 1 - Guinea Pig Management (90 seconds)

**Preparation:**
- Have the Guinea Pigs page ready
- Have one unemployed pig in the demo city to update
- Have a demo pig available to delete

**Demo Steps:**

1. **CREATE a Pig (30 seconds)**
   - Click "Register New Pig" button
   - Fill form:
     - Name: "Whiskers Jr"
     - Breed: "Abyssinian"
     - Home: (select a household)
     - Initial happiness: 70
   - Click "Register"
   - **Show the generated SQL:**
     ```sql
     INSERT INTO citizens (city_id, name, breed, happiness_level, created_at)
     VALUES (1, 'Whiskers Jr', 'Abyssinian', 70, NOW())
     ```
   - Explain: "This is what the app executes. Full transparency—you see exactly what SQL runs."
   - New pig appears in table below

2. **READ Pigs (20 seconds)**
   - Show table: All pigs with Name, Breed, Happiness, Current Job, Earnings
   - Point to filter: "Find by name or employment status"
   - Type "Whiskers" in search
   - Table filters to show matching pigs
   - Explain: "The view automatically filters to your city. No pig from another city ever appears here."

3. **UPDATE a Pig (25 seconds)**
   - Click "Edit" on an unemployed pig (e.g., Whiskers)
   - Modal opens with:
     - Current name: "Whiskers"
     - Current happiness: 45
     - Current home: (selected)
     - Current job: (empty - unemployed)
   - Change: Assign job to "Restaurant Waiter"
   - Click "Save"
   - **Show SQL executed:**
     ```sql
     SELECT * FROM citizens WHERE citizen_id = 2 FOR UPDATE
     -- (validate job has open slot)
     UPDATE citizens SET job_role_id = 5, happiness_level = 50 WHERE citizen_id = 2
     INSERT INTO employments (citizen_id, job_role_id, hire_date, salary) 
     VALUES (2, 5, '2026-12-08', 25.00)
     ```
   - Explain: "The FOR UPDATE lock prevents race conditions. The job validation happens inside the transaction. If the transaction fails, nothing changes."
   - Table updates: Whiskers now shows "Restaurant Waiter" and 25 coins/shift

4. **DELETE a Pig (15 seconds)**
   - Click "Delete" on a demo pig (not used)
   - Confirm dialog: "This action is irreversible. Continue?"
   - Click confirm
   - Pig removed from table
   - **Show SQL:**
     ```sql
     SELECT * FROM citizens WHERE citizen_id = X FOR UPDATE
     -- (check: no active employment, demo city)
     DELETE FROM citizens WHERE citizen_id = X
     ```
   - Explain: "Only works on demo cities. Even if you call the function directly, the check is enforced at database level."

**Talking Points:**
"This is CRUD Set 1: Guinea Pigs. Create registers a new pig and assigns it a home. Read searches by name. Update changes details and assigns a job in an atomic transaction—if the job slot is full, it fails and nothing changes. Delete removes a demo pig but preserves its transaction history—you can still see what it earned.

Each operation shows the exact SQL, so you can see the application is not hiding anything. The job assignment uses a SELECT-FOR-UPDATE lock to prevent two simultaneous edits from stepping on each other."

---

### Demo Part 3: CRUD Set 2 - Buildings (90 seconds)

**Preparation:**
- Have the Buildings page ready
- Have an empty building available for demo
- Have one building available to upgrade
- Have demo city to allow deletions

**Demo Steps:**

1. **CREATE a Building (30 seconds)**
   - Click "Construct Building" button
   - Form appears:
     - Building type: "Residential Home" (select from dropdown, shows cost: 50 coins)
     - District: "Residential District"
     - Location: (map picker or X/Y input)
   - Point out: "Cost is defined on building_types. Every home costs 50 regardless of which one we build."
   - Click "Build"
   - **Show SQL executed:**
     ```sql
     BEGIN TRANSACTION
     INSERT INTO buildings (city_id, district_id, building_type_id, x, y, level, condition_percent)
     VALUES (1, 1, 2, 10, 15, 1, 100)
     SET @building_id = LAST_INSERT_ID()
     
     INSERT INTO transactions (city_id, account_id, type, amount, description)
     VALUES (1, (SELECT treasury_account_id FROM cities WHERE city_id=1), 'construction', 50, 'Built building #123')
     
     UPDATE bank_accounts SET balance_coins = balance_coins - 50 
     WHERE account_id = (SELECT treasury_account_id FROM cities WHERE city_id=1)
     COMMIT
     ```
   - Explain: "Three-step atomic transaction. If the treasury doesn't have 50 coins, the entire thing rolls back and the building is never created."
   - Building appears in list
   - Treasury balance decreases by 50

2. **READ Buildings (15 seconds)**
   - Show buildings table with columns:
     - Name, Type, District, Level, Capacity, Current Residents, Condition
   - Filter by type: "Show only farms"
   - Table updates to show only farm buildings
   - Point out: "Capacity is computed from building_types.capacity, so it's always consistent."

3. **UPDATE a Building (20 seconds)**
   - Click "Upgrade" on a level-1 building
   - Modal: "Upgrade to Level 2?" Shows cost: 25 coins
   - Click confirm
   - **Show SQL:**
     ```sql
     SELECT level FROM buildings WHERE building_id = 5 FOR UPDATE
     -- (validate level is 1)
     UPDATE buildings SET level = 2 WHERE building_id = 5
     INSERT INTO building_upgrades (building_id, upgrade_number, from_level, to_level, upgrade_date)
     VALUES (5, 1, 1, 2, NOW())
     INSERT INTO transactions (city_id, account_id, type, amount, description)
     VALUES (1, treasury_account_id, 'upgrade_cost', 25, 'Upgraded building #5')
     ```
   - Building in table now shows "Level 2"
   - Capacity increases (level 2 homes hold more pigs)
   - Upgrade history preserved in building_upgrades table

4. **DELETE a Building (25 seconds)**
   - Click "Demolish" on an empty level-1 building
   - Confirm dialog with refund: "50% refund (25 coins) will be returned to treasury"
   - Click confirm
   - **Show SQL:**
     ```sql
     SELECT * FROM buildings WHERE building_id = X FOR UPDATE
     -- (check: no households assigned, no business hosted, demo city)
     UPDATE buildings SET demolition_date = NOW() WHERE building_id = X
     INSERT INTO transactions (city_id, account_id, type, amount)
     VALUES (1, treasury_account_id, 'demolition_refund', 25)
     ```
   - Building removed from table or marked demolished
   - Treasury increases by 25 coins
   - Explain: "We keep the history—the building record stays in the database with demolition_date set. We can still query it and see it existed."

**Talking Points:**
"This is CRUD Set 2: Buildings. The design separates building types (catalog) from building instances. A residential home costs 50 coins—that cost is defined once on the type, not on every instance.

Create is a three-step transaction: insert building, record transaction, update account balance. If any step fails, all roll back. This prevents the case where a building exists but was never charged to the treasury.

Upgrade increases level and cost scales. Level 2 upgrades cost 25 coins; level 3 costs more. We track upgrade history, so you can see that this building was upgraded on day 15 and again on day 45.

Delete records demolition but keeps the history. This is different from a true deletion—we're being honest about what happened in the city."

---

### Demo Part 4: Analytics Dashboard (60 seconds)

**Preparation:**
- Have the Analytics page ready
- Pre-generate all Plotly charts

**Demo Steps:**

1. **Population and Employment Trend (20 seconds)**
   - Show line chart: Population and employed count over game days 1-95
   - Point to inflection points:
     - Day 1: 2 pigs, 100% employed
     - Day 20: 15 pigs, 100% employed
     - Day 50: 25 pigs, 92% employed
     - Day 95: 30 pigs, 83% employed
   - Hover over a data point: Tooltip shows exact values
   - Click "Download CSV" to show data export
   - Explain: "These numbers come from views that compute employment status. As transactions are added, the view updates and the chart reflects it."

2. **Business Profit Analysis (20 seconds)**
   - Show horizontal bar chart: Profit/loss by business
   - Point out:
     - Fluff Salon: +39 coins (green, most profitable)
     - Adam & Associates: -52 coins (red, worst performer)
     - 5 total in red (losing money)
   - Hover over bar: "Adam & Associates: Revenue 12, Expenses 64, Profit -52"
   - Click on a business bar (if interactive): Drill-down shows employees and their salaries
   - Explain: "These numbers come directly from transactions. We're not estimating or averaging—actual money in and out."

3. **Housing Occupancy by District (15 seconds)**
   - Show grouped bar chart: Capacity vs. Residents by district
   - Point out:
     - Residential: 10 capacity, 10 residents (100% full, overcrowded)
     - Parks: 5 capacity, 1 resident (20% occupied)
     - Downtown: 8 capacity, 4 residents (50% occupied)
   - Explain: "The capacity is computed from buildings in each district. If we upgrade a residential building, capacity increases and this chart updates immediately."

4. **Resource Production (5 seconds)**
   - Show area chart: Hay production vs. consumption over days
   - Peak production day 25 (8 bales), current day 95 (2 bales)
   - Consumption line steady at ~1.5 bales/day
   - Explain: "This shows a potential problem. Production is declining. At current rate, we'll run out in 2 months unless we build more farms."

**Talking Points:**
"Analytics are about insights. We use Plotly for interactivity—hover for details, click to drill down, download data. All numbers come from views, so they're always consistent with the database.

The business chart shows that half our businesses are losing money. This is a problem for city revenue. The housing chart shows Residential is overcrowded while Parks has capacity—maybe we should relocate some pigs. The resource chart shows production is declining—a leading indicator that we need to invest in farms.

The interesting part is that all these insights come from real transactions, not estimates."

---

### Demo Part 5: SQL Chat (LLM Integration #1) (60 seconds)

**Preparation:**
- Have the "Ask Your City" (SQL Chat) page ready
- Pre-populate 2-3 suggested questions
- Have the LLM provider configured (.env with API key set)

**Demo Steps:**

1. **Ask a Question (15 seconds)**
   - Point to suggested questions dropdown
   - Select: "Which pigs are unemployed?"
   - Explain: "These are pre-written suggestions to help users learn what's possible."

2. **LLM Generates SQL (20 seconds)**
   - Chat shows:
     - **User question:** "Which pigs are unemployed?"
     - **Generated SQL** (shown in a panel):
       ```sql
       SELECT name, happiness_level, breed 
       FROM v_citizen_employment_status 
       WHERE is_employed = FALSE 
       ORDER BY happiness_level DESC
       ```
   - Explain: "The LLM received the question and wrote this SQL query on approved views only. It never touches raw tables."

3. **Safety Validation (15 seconds)**
   - Point to validation details panel:
     - ✅ Statement check: Single SELECT allowed
     - ✅ Table check: v_citizen_employment_status is approved
     - ✅ Function check: Only SELECT, no INSERT/UPDATE/DELETE
     - ✅ City filter: Added `WHERE city_id = 1`
   - Explain: "Five layers of validation. The query is parsed, checked for statement type, table access, functions, and city isolation. Only then does it run."

4. **Results (10 seconds)**
   - Results table appears:
     | name | happiness_level | breed |
     |------|-----------------|-------|
     | Whiskers | 45 | Abyssinian |
     | Poke | 38 | Teddy |
     | Nugget | 52 | Peruvian |

   - Below results, LLM-generated explanation:
     "Three pigs in your city are currently unemployed. Whiskers has the lowest happiness (45), so hiring them might improve morale. Consider opening new jobs or upgrading businesses to increase employment."

   - Explain: "The model explains the results to the user, using the actual data as evidence."

5. **Ask a Follow-Up (optional, if time allows)**
   - User types: "Which businesses have the most employees?"
   - New SQL generated and executed
   - Results show employee counts per business

**Talking Points:**
"This is SQL Chat—natural language to SQL. A user types a question in English. The LLM generates a SELECT query on approved views only. We validate that query five ways: statement type (must be SELECT), table access (only approved views), functions (no dangerous ones), parameters (none allowed), and city context (we inject the user's city into the WHERE clause).

The key safety mechanism is that we don't trust the LLM. We parse its output, check it, rewrite it, and execute it as a read-only database account. If it tries to INSERT, UPDATE, DELETE, or SELECT from an unauthorized view, it fails.

The LLM also explains the results so the user understands what the query found. It's not just numbers—it's insights."

---

### Demo Part 6: Knowledge Assistant - RAG (LLM Integration #2) (45 seconds)

**Preparation:**
- Have the "Knowledge Assistant" (RAG) page ready
- Have ChromaDB loaded with knowledge documents
- Pre-compose 1-2 questions to ask

**Demo Steps:**

1. **Ask a Knowledge Question (10 seconds)**
   - Type question: "How do I improve pig happiness?"
   - Click "Ask"
   - Explain: "This isn't a data query. It's a question about game mechanics."

2. **Retrieval Process (10 seconds)**
   - Page shows "Retrieving knowledge..." briefly
   - Below: "Retrieved 4 passages, scores: [0.89, 0.84, 0.78, 0.71]"
   - Display retrievals panel showing:
     - [1] Score 0.89: "Happiness System" - Factors increasing happiness
     - [2] Score 0.84: "Relationships" - Married pigs have bonuses
     - [3] Score 0.78: "Housing" - Upgraded homes increase happiness
     - [4] Score 0.71: "Jobs" - Better-paying jobs increase happiness

3. **LLM-Generated Answer (15 seconds)**
   - Chat shows LLM response:
     > "To improve pig happiness, focus on these factors [1]: 
     >
     > 1. **Income**: Pigs earn wages from jobs. Higher-paying roles increase happiness more [4]. Consider upgrading your businesses or hiring your pig into a management position.
     >
     > 2. **Housing Quality**: Pigs living in upgraded homes (level 2+) have higher base happiness [3]. Build new homes or upgrade existing ones.
     >
     > 3. **Relationships**: Married pigs [2] have a natural happiness bonus. If your pig is lonely, matchmake them with a compatible personality type."
   - Explain: "Notice the citations [1], [2], [3], [4]. These reference the passages we retrieved. The model answers only from the knowledge base, and we can audit every source."

4. **Transparency (10 seconds)**
   - Click "Show Sources" panel:
     - [1] Document: "Citizens in Pig City", Section: "Happiness System", Updated: 2026-12-01
     - [2] Document: "Citizens in Pig City", Section: "Relationships", Updated: 2026-12-01
     - [3] Document: "Buildings in Pig City", Section: "Housing", Updated: 2026-12-01
     - [4] Document: "Employment", Section: "Jobs and Careers", Updated: 2026-12-01
   - Explain: "Full transparency. You can click on any source and read the original text. The model isn't inventing—it's pulling from verified documentation."

**Talking Points:**
"This is RAG: Retrieval-Augmented Generation. When a user asks 'How do I improve pig happiness?', we don't have a database query for that. Instead, we find relevant passages in our knowledge base using embeddings.

Here's how: We embedded the question using all-MiniLM-L6-v2, a 384-dimensional embedding model. We searched ChromaDB for passages with similar embeddings. We got four passages back. The highest scoring is 0.89 (very similar to the question). We passed all four passages to the LLM as context and asked it to answer the question using only those passages.

The key difference from SQL Chat: if no passages score above 0.65, we don't call the LLM. We tell the user the knowledge base doesn't cover that topic. This prevents the LLM from making things up."

---

## SECTION 4: TIMING GUIDE

**Total:** 10 minutes (8 min presentation + 2 min Q&A)

| Timing | Section | Duration | Slide Count |
|--------|---------|----------|-------------|
| 0:00–0:30 | Project Overview Intro | 0:30 | Slide 1 (Title) |
| 0:30–1:15 | The Problem | 0:45 | Slide 2 |
| 1:15–2:00 | Business Context | 0:45 | Slides 3-4 |
| 2:00–2:45 | ERD Explanation | 0:45 | Slide 5 |
| 2:45–3:30 | LLM-Assisted Design | 0:45 | Slide 6 |
| 3:30–4:15 | Normalization | 0:45 | Slide 7 |
| 4:15–5:00 | Schema Decisions | 0:45 | Slide 8 |
| 5:00–5:45 | Sample Data | 0:45 | Slide 9 |
| 5:45–6:30 | CRUD Set 1 (Pigs) | 0:45 | Live Demo |
| 6:30–7:15 | CRUD Set 2 (Buildings) | 0:45 | Live Demo |
| 7:15–8:00 | Analytics + SQL Chat + RAG | 0:45 | Live Demo |
| 8:00–8:30 | Buffer / Summary | 0:30 | — |
| 8:30–10:00 | Q&A | 1:30 | — |

---

## SECTION 5: SPEAKER NOTES AND TALKING POINTS

### Key Themes to Emphasize

**1. Database-First Development**
- "We designed the database before the UI"
- "Every feature is defined in DDL, then built in code"
- "The app is a view onto the database, not the other way around"

**2. Data Integrity and Constraints**
- "27 CHECK constraints encode business rules"
- "Foreign keys enforce relationships"
- "Cascade rules prevent orphaned data"
- "One transaction ledger, never duplicate amounts"

**3. Security Through Layers**
- "Authentication → role checks in code → database permissions"
- "SQL Chat query validation at five levels"
- "Read-only accounts for AI assistants"
- "City isolation at every layer"

**4. Real Data and Analytics**
- "Sample data simulated with realistic constraints"
- "Ledger balances perfectly (by design, not coincidence)"
- "Analytics reveal real problems (5 businesses losing money)"
- "Every number comes from actual transactions"

**5. LLM Assisted, Not LLM Generated**
- "LLM generated candidates; designer validated them"
- "Three design alternatives rejected after human review"
- "SQL Chat has safety layers; we don't trust the LLM alone"
- "RAG cites sources; it doesn't invent"

### Answers to Likely Q&A Questions

**Q: Why 26 tables? Couldn't you do this with fewer?**
A: "Yes, we could combine some tables, but we'd lose normal form. For example, storing the building cost on every building instance instead of on building_types means the cost could become inconsistent. We'd have to update dozens of rows if the cost changed. The normalized design maintains a single source of truth."

**Q: Why three layers of permission enforcement?**
A: "Because each layer can be bypassed. If we only hide buttons, an admin could call the function directly. If we only check permissions in code, someone could modify the session. If we only trust the database account, a bug in code could bypass permissions. All three together means that an attacker would have to break all three."

**Q: Why use an LLM if you're not trusting it?**
A: "The LLM is fast at generating candidate SQL. But fast and correct are different. By validating the output, we get the speed of LLM generation with the safety of explicit validation. It's cost-effective: the LLM does 90% of the work reliably, and we focus our security effort on the 10% that's risky."

**Q: Can players exploit the SQL Chat to see data they shouldn't?**
A: "No. SQL Chat uses a read-only account that can only access 11 approved views. We inject the user's city into the WHERE clause. Even if the user's LLM generated a query that referenced another city, the view would filter it out. We use multiple strategies: account permissions, query rewriting, and row-level filtering."

**Q: Why is the RAG similarity threshold 0.65?**
A: "Empirically determined. At 0.80, too many real questions fail (false negatives). At 0.50, too many irrelevant passages pass (false positives). 0.65 is a balance. If a passage doesn't pass the threshold, we tell the user the knowledge base doesn't cover it rather than inventing an answer."

**Q: What if you wanted to add taxes or stock market trading?**
A: "They're in the schema already—we have a tax_policy table and a securities table. The database design is extensible. Adding taxes would mean populating tax rules, adding transactions of type 'tax_payment', and updating views to include tax revenue. The foundation is there; we just haven't implemented the game logic."

---

## SECTION 6: DEMO TROUBLESHOOTING CHECKLIST

**Before the presentation, verify:**

### Environment Setup
- [ ] MySQL server running and accessible
- [ ] Streamlit app running: `streamlit run city_manager/app.py`
- [ ] `.env` file exists with:
  - [ ] MySQL connection string correct
  - [ ] LLM provider set (OPENAI_API_KEY or ANTHROPIC_API_KEY)
  - [ ] ChromaDB path correct
- [ ] Test database connection: Run `python -c "from city_manager.core.db import app_engine; print(app_engine())"`
- [ ] Test LLM connection: Try asking SQL Chat a simple question

### Data Preparation
- [ ] Demo admin account created and password known
- [ ] Demo player account created and password known
- [ ] At least one demo city populated with:
  - [ ] 25-30 citizens
  - [ ] 10-15 buildings
  - [ ] 5-10 businesses with varied profitability
  - [ ] 100+ transactions across 95 days
- [ ] One empty building available for deletion demo
- [ ] One low-level building available for upgrade demo
- [ ] One unemployed pig available for job assignment demo
- [ ] ChromaDB loaded with 22 knowledge documents (118 passages)

### Slide Deck Preparation
- [ ] PowerPoint/Google Slides prepared with 9 slides
- [ ] Slide deck includes:
  - [ ] Title slide
  - [ ] Problem statement with before/after diagram
  - [ ] Business context (3 personas)
  - [ ] Scope checklist
  - [ ] ERD diagram (from MASTER_ERD.md or DBML export)
  - [ ] LLM design process flow
  - [ ] Normalization levels explanation
  - [ ] Key schema decisions (cascade rules, indexes)
  - [ ] Sample data statistics
- [ ] Slide notes include full talking points
- [ ] All diagrams render correctly (test on projector if possible)

### Live Demo Checklist
- [ ] Streamlit app accessible and responsive
- [ ] Sign-in works with admin account
- [ ] City selector populated with demo city
- [ ] City Overview page loads with correct metrics
- [ ] Guinea Pigs page loads; table shows all pigs
- [ ] Can create a new pig (form opens, insert works)
- [ ] Can search/filter pigs by name
- [ ] Can update pig (assign job); FOR UPDATE works without error
- [ ] Can delete pig (only on demo city)
- [ ] Buildings page loads; can construct, upgrade, demolish
- [ ] Analytics page loads; all Plotly charts render
- [ ] SQL Chat generates valid SQL and executes
- [ ] SQL Chat validation rejects invalid queries (test: type DROP TABLE)
- [ ] Knowledge Assistant retrieves passages and generates citations
- [ ] All generated SQL is displayed correctly to user

### Network and Audio
- [ ] Presentation room has internet (for LLM API calls during demo)
- [ ] Backup plan if internet is unavailable (pre-recorded responses, cached results)
- [ ] Projector resolution acceptable (test Streamlit UI on projected display)
- [ ] Microphone audible and working
- [ ] No notifications/distractions on screen during demo

### Contingency Plans

**If SQL Chat LLM fails during demo:**
- Pre-generate response with screenshot
- Or manually show the safety validation UI
- Fallback: "In this scenario, the LLM generated this SQL: [show screenshot]"

**If RAG ChromaDB is unresponsive:**
- Pre-load one result and show retrieval details
- Or explain "Normally this would retrieve passages like..." and show mockup

**If MySQL connection drops:**
- Pre-recorded demo video as backup
- Or switch to player account (read-only) to continue demo

**If Streamlit app crashes:**
- Restart: `streamlit run city_manager/app.py --logger.level=debug`
- Or switch to screenshot walkthrough

---

## SECTION 7: SLIDE DECK OUTLINE (For PowerPoint/Google Slides)

### Slide 1: Title
```
Pig City Manager
Relational Database for a Guinea Pig Town Simulator

Lexi Loughlin
ITOM 6265 Database Design
Fall 2026
```

### Slide 2: The Problem We're Solving
```
Before: JSON Blob Architecture → After: Normalized Database

Problem: City saved as one JSON file
- Can't query relationships
- Can't analyze trends
- Can't join employment to business performance
- New features require parsing entire JSON

Solution: 26 normalized tables, 37 relationships
- Simple queries for complex questions
- Consistent data through constraints
- Extensible for new features
```

### Slide 3: Business Context
```
Three User Types:

1. City Administrators
   - Full CRUD on demo cities
   - Use: Game balancing, development, demos

2. Players
   - Read own protected city
   - Limited update (names, homes, jobs)
   - Use: Monitor growth, understand economics

3. Knowledge Seekers
   - Ask about game mechanics
   - RAG knowledge assistant
   - Use: Learn how Pig City works
```

### Slide 4: Project Scope
```
In Scope (What We Built):
✓ 26 normalized tables
✓ Sample data with realistic progression
✓ 8-page Streamlit application
✓ Two complete CRUD sets
✓ Interactive analytics with Plotly
✓ SQL Chat (NL to SQL)
✓ RAG knowledge assistant
✓ 52+ test cases

Out of Scope (Future):
✗ Stock market trading
✗ Tax system
✗ Multiplayer
✗ Existing save migration
```

### Slide 5: Entity-Relationship Diagram
```
[INSERT ERD IMAGE]

Key Hierarchies:
- Geographic: cities → islands → districts → squares
- Buildings: types → instances → upgrades
- Citizens: households → pigs
- Economy: accounts → transactions → entries

12 Views (read-only for AI)
37 Foreign Keys
27 CHECK Constraints
18 Composite Indexes
```

### Slide 6: LLM-Assisted Design Process
```
Phase 1: Initial Prompt
- Five operational areas
- 30 candidate entities
- Instruction: Design from first principles

Phase 2: LLM Generation
- Generated DDL
- Tested on MySQL
- Proposed constraints and views

Phase 3: Designer Iteration
- Rejected 3 design alternatives
- Added constraints and indexes
- Validated with sample data

Phase 4: Deployment
- Schema deployed to MySQL 8
- Views and indexes created
- Tests confirm normalization
```

### Slide 7: Normalization and Design Principles
```
1NF: Atomic values, no repeating groups
   → Building types defined once, referenced many times

2NF: No partial key dependencies
   → building_upgrades depends on (building_id, upgrade_number)

3NF: No transitive dependencies
   → Profit computed from views, not stored

Justified Denormalization:
1. bank_accounts.balance_coins (for CHECK constraint)
2. city_daily_stats (historical snapshots)
3. citizens.city_id (query optimization)
```

### Slide 8: Key Schema Decisions
```
Relationships: 34 one-to-many, 3 one-to-one
Link tables resolve many-to-many (employments, customer_visits)

Cascade Rules:
- RESTRICT: Preserves history
- CASCADE: Dependent deletion
- SET NULL: Optional links

27 CHECK Constraints:
- Happiness 0-100
- Amounts > 0
- Self-relationships prevented
- Exactly-one-owner validation

18 Composite Indexes:
- City + employment status
- Account + day
- Building + location
```

### Slide 9: Sample Data and Realistic Scenarios
```
30 Citizens, 15 Buildings, 12 Businesses
100+ Transactions across 95 Simulation Days

Key Insights:
- 5 of 12 businesses losing money (41.7%)
- Unemployment: 16.7%
- Housing crisis: Residential 100% full
- Resource depletion: Hay production declining

Data Quality:
- Ledger balances perfectly
- Realistic economic constraints
- Natural unemployment emerges
- Supply/demand dynamics visible
```

---

## SECTION 8: QUICK REFERENCE CARDS (During Presentation)

**Card 1: Permission Checks**
```
Admin: CREATE any entity in demo city
Player: READ own city, UPDATE specific fields
Knowledge Seeker: READ knowledge base only

Three-layer enforcement:
1. UI shows/hides buttons
2. Python functions check auth.require()
3. Database account has restricted access
```

**Card 2: SQL Chat Safety**
```
Five validation layers:
1. Statement type (must be SELECT)
2. Table access (approved views only)
3. Function whitelist (COUNT, SUM, etc.)
4. No parameters allowed
5. City filter injected: WHERE city_id = :city

Read-only account
3-second timeout
200-row limit
```

**Card 3: RAG Setup**
```
Knowledge base: 22 Markdown documents
Chunks: 118 passages split at H2 headers
Embedding model: all-MiniLM-L6-v2 (384-dim)
Vector store: ChromaDB
Retrieval: Top-5 passages, score > 0.65
LLM generation: Answer with citations [1], [2], etc.
```

---

**End of Presentation Guide**

*Last Updated: December 8, 2026*  
*Total slides: 9 | Total demo time: 4-5 minutes | Total speaking time: 8 minutes*
