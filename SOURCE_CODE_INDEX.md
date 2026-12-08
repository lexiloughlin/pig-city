# Pig City Project: Complete Source Code Index

## Project Overview
Pig City is a turn-based city simulation game with a Streamlit-based management dashboard, SQL chat interface, knowledge assistant (RAG), and cloud backend via Supabase/PostgreSQL.

**Tech Stack:**
- **Frontend:** JavaScript (HTML5 Canvas), Electron (desktop), Web browser
- **Backend Management:** Python (Streamlit web app)
- **Database:** PostgreSQL (Supabase cloud), MySQL (local development)
- **LLM Integration:** OpenAI/Anthropic/Ollama
- **Embeddings:** Local (free) or OpenAI
- **Vector Store:** ChromaDB

---

## Python Source Files (city_manager/)

### Core Modules

#### `app.py` (Main Entry Point)
- **Purpose:** Streamlit application main entry point
- **Functions:** 
  - Multi-page routing with navigation
  - Sign-in/authentication page
  - City selection with sidebar
  - Page imports and navigation setup
- **Dependencies:** streamlit, auth, views
- **Pages:** Overview, Guinea Pigs, Buildings, Businesses, Analytics, SQL Chat, Knowledge Assistant, Database Explorer

#### `manage.py` (Admin CLI)
- **Purpose:** Command-line administration utilities
- **Commands:**
  - `set-password <email>` - Set/change player password
  - `list-users` - Show all accounts and signin capability
  - `enable-chat-user` - Unlock read-only SQL Chat account
- **Security:** PBKDF2-SHA256 password hashing, getpass for secure input

#### `core/auth.py` (Authentication & Authorization)
- **Purpose:** User authentication and role-based access control
- **Classes:**
  - `User` - Dataclass for signed-in user (player_id, email, display_name, role)
  - `NotAllowed` - Exception for permission denials
- **Functions:**
  - `hash_password(password)` - PBKDF2-SHA256 (310k iterations)
  - `verify_password(password, stored)` - Constant-time comparison
  - `sign_in(email, password)` - Authenticate user
  - `refresh(user)` - Verify user still exists
  - `can(user, action)` - Check role permissions
  - `cities_for(user)` - List cities user can access
  - `require(user, action, city_id, writing)` - Enforce permissions
- **Roles:** `admin` (full CRUD), `player` (read/update only)
- **Permissions Matrix:**
  ```
  admin:  {read, create, update, delete, refresh_knowledge}
  player: {read, update}
  ```

#### `core/db.py` (Database Connection)
- **Purpose:** SQLAlchemy database connection management
- **Engines:**
  - `app_engine()` - App's own account (read/write)
  - `chat_engine()` - Read-only account for SQL Chat
- **Functions:**
  - `rows(sql, params)` - Execute query, return list of dicts
  - `one(sql, params)` - Execute query, return single dict or None
  - `required_one(sql, params, message)` - Execute query, raise if not found
- **Features:** Connection pooling, charset UTF-8mb4, 30min recycle

#### `core/config.py` (Configuration)
- **Purpose:** Environment variable loading and validation
- **Settings:**
  - Database: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
  - Chat: CHAT_DB_USER, CHAT_DB_PASSWORD
  - LLM: LLM_PROVIDER (openai/anthropic/ollama), LLM_MODEL, API keys
  - Limits: LLM_MAX_OUTPUT_TOKENS, LLM_TIMEOUT_SECONDS, CHAT limits
  - Embeddings: EMBEDDINGS (local/openai), OPENAI_EMBEDDING_MODEL
  - RAG: RAG_TOP_K
- **Methods:** `llm_ready()`, `chat_db_ready()`, `embeddings_ready()`

#### `core/sql_chat.py` (SQL Chat LLM Integration)
- **Purpose:** Natural language to SQL conversion with safety checking
- **Classes:**
  - `ChatResult` - Query result with explanation, duration, truncation info
- **Functions:**
  - `start_conversation(user, city_id)` - Create new conversation context
  - `ask(user, city_id, conversation, question)` - Process natural language question
  - LLM integration with provider selection
- **Safety:** SQL validation, view whitelist enforcement, row limits

#### `core/sql_guard.py` (SQL Validation)
- **Purpose:** Restrict SQL queries to safe analytics views
- **Features:**
  - Whitelist of allowed views (v_cities, v_pigs, v_buildings, etc.)
  - Function whitelist (COUNT, SUM, AVG, MAX, MIN, etc.)
  - City ID injection to prevent cross-town access
  - Row limit enforcement
  - Automatic `WHERE city_id = X` injection

#### `core/rag.py` (RAG - Retrieval Augmented Generation)
- **Purpose:** Knowledge assistant with vector embeddings
- **Classes:**
  - `Answer` - Response with text, sources, scores
  - `Source` - Citation info (title, section, path, score, status)
- **Functions:**
  - `start_conversation(user, city_id, mode)` - Create conversation context
  - `ask(user, city_id, conversation, question)` - Ask knowledge assistant
  - `ingest(user)` - Index knowledge base from markdown files
  - `stats()` - Get knowledge base statistics
- **Embeddings:** Local (free, downloads model) or OpenAI
- **Vector Store:** ChromaDB with persistence

#### `core/crud.py` (Data Operations)
- **Purpose:** Create, read, update, delete operations for game entities
- **Functions:**
  - Pig operations (create, update, list)
  - Building operations (list, upgrade)
  - Business operations (list, update)
  - Financial operations (record transactions)
- **Safety:** All functions call `auth.require()` for permission checks

### View Modules (ui/dashboards)

#### `views/ui.py` (Common UI Components)
- **Purpose:** Reusable Streamlit UI components
- **Components:**
  - `user()` - Get current signed-in user from session
  - `city()` - Get selected city from session
  - `table(rows)` - Dataframe display
  - `card(title, value, icon)` - Metric cards
- **Styling:** Consistent formatting, pagination

#### `views/overview.py` (City Dashboard)
- **Purpose:** High-level city status and KPIs
- **Displays:**
  - Population, buildings, businesses, treasury
  - Employment rate, unemployment, housing occupancy
  - Population/jobs over time (line chart)
  - Resource stocks (hay, water, vegetables)
  - Recent transactions (last 12)

#### `views/pigs.py` (Guinea Pig Management)
- **Purpose:** Pig details, employment, happiness tracking
- **Features:**
  - List all pigs with filters
  - Individual pig profiles (job, salary, happiness)
  - Happiness history chart
  - Employment status and shifts worked
  - Relationship/family tracking
  - Admin can assign/reassign jobs

#### `views/buildings.py` (Building Management)
- **Purpose:** Building inventory and upgrades
- **Features:**
  - List buildings by type (homes, businesses, services)
  - Building details (level, capacity, resources)
  - Upgrade interface (admin only)
  - Building performance metrics
  - Cost/benefit analysis

#### `views/businesses.py` (Business Analytics)
- **Purpose:** Business performance and economics
- **Features:**
  - List active businesses
  - Revenue tracking
  - Employee count per business
  - Profit/loss summary
  - Business type analytics

#### `views/analytics.py` (Advanced Analytics)
- **Purpose:** Detailed economic and demographic analysis
- **Charts:**
  - Revenue trends over time
  - Resource consumption patterns
  - Employment distribution by sector
  - Building type distribution
  - Happiness distribution
- **Tables:**
  - Detailed transaction history
  - Daily summaries
  - Sector performance

#### `views/chat.py` (SQL Chat Interface)
- **Purpose:** Ask questions in natural language, get SQL queries
- **Features:**
  - Chat interface with suggested questions
  - Query explanation from LLM
  - Safety status (ok, rejected, error)
  - Query visualization (charts/tables)
  - View generated and executed SQL
  - Conversation history within session

#### `views/knowledge.py` (Knowledge Assistant)
- **Purpose:** RAG-based help on how Pig City works
- **Features:**
  - Suggested questions
  - Citation of knowledge base passages
  - Passage scoring and matching
  - Knowledge base statistics
  - Admin knowledge refresh
  - Embedding method display

#### `views/explorer.py` (Database Explorer)
- **Purpose:** Browse database schema and tables
- **Features:**
  - List all tables and views
  - Column names and types
  - Row count per table
  - Basic table preview
  - Schema documentation

#### `views/business_review.py` (Business Review Dashboard)
- **Purpose:** Detailed business performance review
- **Features:**
  - Business selection/filtering
  - Revenue breakdown
  - Employee analysis
  - Profit margins
  - Performance vs benchmarks

### Test Files

#### `tests/test_app_logic.py`
- **Purpose:** Unit tests for CRUD operations and business logic
- **Tests:** Auth, permissions, data validation

#### `tests/test_rag.py`
- **Purpose:** Test RAG embedding and retrieval
- **Tests:** Knowledge base indexing, vector search

#### `tests/test_sql_chat.py`
- **Purpose:** Test SQL generation and validation
- **Tests:** Query parsing, safety checks, LLM integration

---

## Configuration Files

### `requirements.txt`
```
chromadb==1.5.9
mysql-connector-python==26.10.0
pandas==3.0.5
plotly==7.2.0
pytest==9.1.1
python-dotenv==1.2.3
requests==2.34.2
SQLAlchemy==2.1.9
sqlglot==30.36.0
streamlit==1.68.0
```

**Key Dependencies:**
- **Data:** pandas (3.0.5), SQLAlchemy (2.1.9)
- **Database:** mysql-connector-python (26.10.0)
- **UI:** streamlit (1.68.0), plotly (7.2.0)
- **LLM/RAG:** chromadb (1.5.9), requests (for API calls)
- **Utilities:** python-dotenv (1.2.3), sqlglot (SQL parsing)
- **Testing:** pytest (9.1.1)

### `.env.example`
Configuration template (copy to `.env` and fill in):

```ini
# --- MySQL (the app's own account) ---
DB_HOST=localhost
DB_PORT=3306
DB_NAME=pig_city
DB_USER=root
DB_PASSWORD=

# --- Read-only account used only by SQL Chat ---
CHAT_DB_USER=pig_chat_ro
CHAT_DB_PASSWORD=

# --- Language model. Pick one provider. ---
LLM_PROVIDER=openai  # or anthropic, ollama
LLM_MODEL=gpt-4-turbo  # Check provider's model page
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
OLLAMA_URL=http://localhost:11434

# --- Limits (optional; these are defaults) ---
LLM_MAX_OUTPUT_TOKENS=700
LLM_TIMEOUT_SECONDS=40
CHAT_MAX_ROWS=200
CHAT_TIMEOUT_MS=3000
CHAT_REQUESTS_PER_MINUTE=8
CHAT_REQUESTS_PER_DAY=200

# --- Knowledge assistant (RAG) ---
EMBEDDINGS=local  # or openai, hashing
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
RAG_TOP_K=4
```

---

## Database Files

### DDL (Data Definition Language)
**File:** `supabase/ddl/pig_city_schema.sql`

Contains MySQL-compatible CREATE TABLE statements:
- `players` - User accounts
- `cities` - Game cities/towns
- `pigs` - Guinea pig entities
- `buildings` - Structure definitions and instances
- `businesses` - Business operations
- `transactions` - Financial ledger
- `resources` - Resource stocks (hay, water, vegetables)
- `employment` - Job assignments
- `happiness_history` - Pig happiness tracking
- Views: v_cities, v_pigs, v_buildings, v_businesses, v_employment_summary, etc.

**Key Features:**
- Foreign key constraints
- Indexes on frequently queried columns (city_id, player_id, game_day)
- Check constraints for valid enums
- Cascading deletes
- Timestamp columns (created_at, updated_at)

### DML (Data Manipulation Language)
**File:** `supabase/dml/sample_data.sql`

Sample data with 107 total records:
- **Players:** 10 user accounts (Alice, Bob, Carol, etc.)
- **Games/Towns:** 15 cities with varying development stages
- **Player Stats:** 10 stat records (achievements, play time, etc.)
- **Pigs:** 27 guinea pigs with jobs, happiness, relationships, earnings
- **Achievements:** 15 pig achievements (Career, Financial, Social, Happiness)
- **Save History:** 20 game version snapshots with progression
- **Devices:** 10 cross-device play records

**Data demonstrates:**
- Full player lifecycle (new→experienced)
- Multiple game towns per player
- Complete pig employment & economic tracking
- Marriage relationships
- Achievement progression
- Economic progression metrics
- Cross-device play patterns

---

## JavaScript Source Files

### Frontend Files (Game UI)
- **index.html** - Main game UI, rendering engine, event handlers
- **assets/js/\*.js** - Modular game systems:
  - Pig behavior and AI
  - Building placement and upgrades
  - Economic simulation
  - Mayor decisions system
  - Market/trading
  - Mini-games (Hay Harvest, Pressure Rush)
  - Save/load mechanics

### Mayor Decisions System
**File:** `assets/js/mayor-decisions.js`
- **Version:** v3 schema (backward compatible with v1, v2)
- **Features:**
  - Housing approvals (capacity increase)
  - Visitor sales tax (0-20%)
  - Supply ordering (hay, water, vegetables)
  - Emergency funding (fire, police, health)
  - Business incentives
  - Healthcare initiatives
  - City events hosting
  - Infrastructure investment
- **Tracking:** Decision history (30-entry limit), daily revenue, spending stats
- **API Functions:** `setTax()`, `approveHousingUpgrade()`, `orderSupplies()`, `fundEmergencyServices()`, `incentivizeBusiness()`, `improveHealthcare()`, `hostCityEvent()`, `investInInfrastructure()`, `getMayorStats()`, `getMayorSpending()`

### Game Framework
**Entry point:** `index.html` with main game loop
- Canvas rendering
- Event handling (mouse, keyboard)
- State management (G object)
- Checkpoint-based persistence
- Cloud save integration (optional Supabase)

---

## Documentation Files

### Schema & Design
- `MASTER_DATABASE_ARCHITECTURE.md` - Complete data model design
- `MASTER_ERD.md` - Entity relationship diagrams
- `DATA_DICTIONARY.md` - Column definitions and business logic
- `DATABASE_MIGRATION_HISTORY.md` - All schema version changes
- `DATABASE_EXPANSION_ROADMAP.md` - Planned features

### Game Documentation
- `MAYOR_DECISIONS_GUIDE.md` - Player guide for mayor system
- `ECONOMY_CONFIGURATION.md` - Economic system parameters
- `FEATURE_IMPLEMENTATION_CHECKLIST.md` - Feature completion gates
- `GAME_SYSTEMS_GUIDE.md` - All game mechanics explained

### Project Management
- `README.md` - Project overview
- `QUICK_START.md` - Setup instructions
- `DEVELOPMENT_LOG.md` - Development notes and history
- `SESSION_SUMMARY.md` - Recent work summary

---

## Deployment & Build Files

### Desktop App (Electron)
- `electron/main.js` - Electron main process
- `electron/preload.js` - Security context
- `build/electron-builder.dev.yml` - Dev build config
- `build/entitlements.mas.template.plist` - macOS signing

### Web Deployment
- `index.html` - Web game UI
- `package.json` - Project metadata and version
- Node dependencies for build tools

---

## Project Statistics

| Category | Count | Details |
|----------|-------|---------|
| Python files | 20+ | Core, views, auth, LLM, RAG |
| Database migrations | 20+ | Schema evolution versioning |
| JavaScript modules | 50+ | Game systems and UI |
| SQL views | 30+ | Analytics and reporting |
| Test files | 5+ | Unit and integration tests |
| Documentation | 15+ | Architecture, guides, checklists |
| Sample data records | 107 | 10 players, 15 cities, 27 pigs |
| Configuration templates | 2 | .env.example, build configs |

---

## Setup Instructions

### Local Development Setup

1. **Clone repository:**
   ```bash
   git clone https://github.com/lexiloughlin/pig-city.git
   cd pig-city
   ```

2. **Set up Python environment:**
   ```bash
   cd city_manager
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. **Configure database:**
   ```bash
   cp .env.example .env
   # Edit .env with your database credentials and API keys
   ```

4. **Set up MySQL database:**
   ```bash
   mysql -u root -p < supabase/ddl/pig_city_schema.sql
   mysql -u root -p pig_city < supabase/dml/sample_data.sql
   ```

5. **Create user account:**
   ```bash
   python manage.py set-password your.email@example.com
   ```

6. **Run Streamlit app:**
   ```bash
   streamlit run app.py
   # Navigate to http://localhost:8501
   ```

---

## Git Version Control

**Current version:** 1.0.1 (from package.json)
**Branch:** feature/beach-resort
**Remote:** https://github.com/lexiloughlin/pig-city

**Recent commits:**
- v1.0.1: Database schema updates, economic tier system
- Mayor decisions system: Housing approvals, tax policy, supply orders
- Beach resort features: Island mechanics, resort buildings
- Economic scaling: Wage multipliers, tier progression

---

## Security Notes

⚠️ **CRITICAL:**
- Never commit `.env` file (contains passwords and API keys)
- Use `.env.example` as template only
- Passwords hashed with PBKDF2-SHA256 (310k iterations)
- SQL Chat uses read-only database account
- SQL queries validated against whitelist before execution
- Role-based access control enforced server-side

---

## Next Steps & Roadmap

- [ ] Supabase cloud deployment (PostgreSQL migration)
- [ ] Cross-device save synchronization
- [ ] Production owner-isolation validation
- [ ] Analytics and reporting dashboard
- [ ] Mobile app support
- [ ] Multiplayer features
- [ ] Advanced AI NPC behaviors

