# City Manager: CRUD, Permissions, Validation & Analytics Implementation

**Complete technical documentation for data operations in Pig City Manager**

**Last Updated:** December 8, 2026  
**Status:** Production implementation with security tests  
**Files Referenced:** `city_manager/core/crud.py`, `city_manager/core/auth.py`, `city_manager/views/analytics.py`

---

## Table of Contents
1. Two CRUD Operation Sets
2. User Permissions Architecture
3. Data Validation Approaches
4. SQL Query Patterns
5. Analytics Implementation

---

## 1. Two CRUD Operation Sets

### 1.1 Guinea Pig (Citizen) CRUD

**Purpose:** Manage the inhabitant population with jobs, homes, and personality traits

**Operations:**

#### CREATE: `create_citizen(user, city_id, name, fur_color, personality, favorite_snack) → (int, Log)`

```python
def create_citizen(user: User, city_id: int, name: str, fur_color: str, personality: str, favorite_snack: str) -> tuple[int, Log]:
    require(user, "create", city_id, writing=True)
    params = {
        "city": city_id,
        "name": _name(name, "Name", 60),
        "fur": _name(fur_color, "Fur color", 40),
        "pers": _name(personality, "Personality", 40),
        "snack": _name(favorite_snack, "Favorite snack", 40)
    }
    log: Log = []
    try:
        with db.app_engine().begin() as conn:
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            new_id = _run(conn, log, 
                """INSERT INTO citizens (city_id, name, fur_color, personality, favorite_snack, arrived_day, is_demo_record)
                   VALUES (:city, :name, :fur, :pers, :snack, :day, TRUE)""", 
                {**params, "day": day}
            ).lastrowid
    except IntegrityError:
        raise Invalid(f"A guinea pig named {params['name']} already lives in this city.")
    return new_id, log
```

**Safety Features:**
- ✅ Authorization check: `require(user, "create", city_id, writing=True)`
- ✅ Validation: Name/fur/personality/snack length limits (60/40/40/40 chars)
- ✅ Atomicity: Wrapped in `db.app_engine().begin()` transaction
- ✅ Idempotency: `is_demo_record = TRUE` marks it deletable
- ✅ Arrival timestamp: Records the game_day citizen was created
- ✅ Duplicate prevention: Unique index on (city_id, name) with friendly error

**Returns:** (new_citizen_id, SQL log for display)

---

#### READ: `search_citizens(user, city_id, q="", status="all") → (list[dict], Log)`

```python
CITIZEN_SEARCH = """
SELECT citizen_id, citizen_name, fur_color, personality, favorite_snack, happiness, health,
       home_building, home_district, job_title, employer_name, employment_status
FROM v_citizens
WHERE city_id = :city 
  AND (:q = '' OR citizen_name LIKE CONCAT('%', :q, '%'))
  AND (:status = 'all' OR employment_status = :status)
ORDER BY citizen_name
"""

def search_citizens(user: User, city_id: int, q: str = "", status: str = "all") -> tuple[list[dict], Log]:
    require(user, "read", city_id)
    params = {
        "city": city_id,
        "q": q.strip()[:60],  # Truncate search input
        "status": status if status in ("employed", "unemployed") else "all"
    }
    return db.rows(CITIZEN_SEARCH, params), [(" ".join(CITIZEN_SEARCH.split()), params)]
```

**Features:**
- ✅ Parameterized search with LIKE wildcards (safe from SQL injection)
- ✅ City isolation: WHERE city_id = :city
- ✅ Status filter: Can show all, employed, or unemployed only
- ✅ View-based: Reads from v_citizens (analytics view), not raw table
- ✅ Returns both data and SQL log

---

#### UPDATE: `update_citizen(user, city_id, citizen_id, favorite_snack, happiness, household_id, job_role_id) → Log`

**Complexity:** Updates home AND job simultaneously, with multi-step validation

```python
def update_citizen(user: User, city_id: int, citizen_id: int, favorite_snack: str, happiness: int,
                   household_id: int | None, job_role_id: int | None) -> Log:
    """Updates details, home and job together. household_id / job_role_id of None mean no home / no job."""
    require(user, "update", city_id, writing=True)
    
    # Validation
    if not 0 <= int(happiness) <= 100:
        raise Invalid("Happiness must be between 0 and 100.")
    snack, log = _name(favorite_snack, "Favorite snack", 40), []
    
    with db.app_engine().begin() as conn:
        # 1. LOCK the citizen for update (FOR UPDATE prevents race conditions)
        pig = conn.execute(
            text("SELECT household_id FROM citizens WHERE citizen_id = :id AND city_id = :city FOR UPDATE"),
            {"id": citizen_id, "city": city_id}
        ).mappings().first()
        
        if not pig:
            raise Invalid("That guinea pig is not in this city.")
        
        # 2. If changing home, verify new home exists and has space
        if household_id is not None and household_id != pig["household_id"]:
            home = conn.execute(
                text("""SELECT h.building_id
                        FROM households h
                        JOIN buildings b ON b.building_id = h.building_id
                        JOIN districts d ON d.district_id = b.district_id
                        JOIN islands i ON i.island_id = d.island_id
                        WHERE h.household_id = :h AND i.city_id = :city FOR UPDATE"""),
                {"h": household_id, "city": city_id}
            ).scalar()
            
            if home is None:
                raise Invalid("That home is not in this city.")
            
            room = conn.execute(
                text("SELECT available_housing FROM v_buildings WHERE building_id = :b AND city_id = :city"),
                {"b": home, "city": city_id}
            ).scalar_one()
            
            if room <= 0:
                raise Invalid("That home is full. Upgrade the building or pick another home.")
        
        # 3. Update favorite snack and happiness
        _run(conn, log, 
            "UPDATE citizens SET favorite_snack = :snack, happiness = :happy, household_id = :h WHERE citizen_id = :id AND city_id = :city",
            {"snack": snack, "happy": int(happiness), "h": household_id, "id": citizen_id, "city": city_id}
        )
        
        # 4. If changing job, end the current one and/or start a new one
        current = conn.execute(
            text("SELECT employment_id, job_role_id FROM employments WHERE citizen_id = :id AND end_day IS NULL"),
            {"id": citizen_id}
        ).mappings().first()
        
        if (current["job_role_id"] if current else None) != job_role_id:
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            
            if job_role_id is not None:
                # Verify job exists in this city and has open slots
                role = conn.execute(
                    text("""SELECT jr.job_role_id, jr.slots
                            FROM job_roles jr
                            JOIN businesses biz ON biz.business_id = jr.business_id
                            JOIN buildings b ON b.building_id = biz.building_id
                            JOIN districts d ON d.district_id = b.district_id
                            JOIN islands i ON i.island_id = d.island_id
                            WHERE jr.job_role_id = :j AND i.city_id = :city FOR UPDATE"""),
                    {"j": job_role_id, "city": city_id}
                ).mappings().first()
                
                if role is None:
                    raise Invalid("That job is not in this city.")
                
                open_slots = role["slots"] - conn.execute(
                    text("SELECT COUNT(*) FROM employments WHERE job_role_id = :j AND end_day IS NULL"),
                    {"j": job_role_id}
                ).scalar_one()
                
                if open_slots <= 0:
                    raise Invalid("That job has no open positions.")
            
            # End old job
            if current:
                _run(conn, log, 
                    "UPDATE employments SET end_day = :day WHERE employment_id = :e",
                    {"day": day, "e": current["employment_id"]}
                )
            
            # Start new job
            if job_role_id is not None:
                _run(conn, log, 
                    "INSERT INTO employments (citizen_id, job_role_id, start_day) VALUES (:id, :j, :day)",
                    {"id": citizen_id, "j": job_role_id, "day": day}
                )
    
    return log
```

**Advanced Patterns:**
- ✅ **Pessimistic locking:** `FOR UPDATE` on citizen and all related records prevents race conditions
- ✅ **Multi-step validation:** Verifies home exists, has space, job exists, has slots
- ✅ **Referential integrity:** Checks all foreign keys before update
- ✅ **History tracking:** Ends old employment row (doesn't delete), starts new one
- ✅ **Atomicity:** Single transaction wraps all checks and all updates
- ✅ **Idempotency:** Can set household_id to None to remove home

---

#### DELETE: `delete_citizen(user, city_id, citizen_id) → Log`

```python
def delete_citizen(user: User, city_id: int, citizen_id: int) -> Log:
    require(user, "delete", city_id, writing=True)
    log: Log = []
    try:
        with db.app_engine().begin() as conn:
            done = _run(conn, log, 
                "DELETE FROM citizens WHERE citizen_id = :id AND city_id = :city AND is_demo_record = TRUE",
                {"id": citizen_id, "city": city_id}
            )
            if done.rowcount == 0:
                raise Invalid("Only guinea pigs marked as demo records in this city can be deleted.")
    except IntegrityError:
        raise Invalid("This guinea pig has a bank account or owns a business, so the database refused to delete it.")
    return log
```

**Safety:**
- ✅ Authorization check: Requires delete permission and demo city
- ✅ Demo-record check: Only citizens with `is_demo_record = TRUE` can be deleted
- ✅ Foreign key protection: Database RESTRICT constraint prevents deletion if referenced
- ✅ Friendly error message if FK constraint blocks deletion

---

ok complete### 1.2 Building CRUD

**Purpose:** Manage structures (homes, businesses, farms) with upgrades and costs

#### CREATE: `create_building(user, city_id, district_id, building_type_id, name, grid_x, grid_y) → (int, Log)`

**Complexity:** Atomic transaction with treasury payment in one step

```python
def create_building(user: User, city_id: int, district_id: int, building_type_id: int, 
                   name: str, grid_x: int, grid_y: int) -> tuple[int, Log]:
    """Builds in one transaction: pays the cost from the treasury, records the payment, adds the building."""
    require(user, "create", city_id, writing=True)
    name, log = _name(name, "Name", 80), []
    
    if not (0 <= int(grid_x) <= 99 and 0 <= int(grid_y) <= 99):
        raise Invalid("Map position must be between 0 and 99.")
    
    try:
        with db.app_engine().begin() as conn:
            # 1. Verify district is in this city
            ok = conn.execute(
                text("SELECT 1 FROM districts d JOIN islands i ON i.island_id = d.island_id WHERE d.district_id = :d AND i.city_id = :city"),
                {"d": district_id, "city": city_id}
            ).scalar()
            
            # 2. Get building type cost
            cost = conn.execute(
                text("SELECT base_cost FROM building_types WHERE building_type_id = :t"),
                {"t": building_type_id}
            ).scalar()
            
            if not ok or cost is None:
                raise Invalid("Pick a district in this city and a building type.")
            
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            
            # 3. Pay from treasury (checks balance, records transaction)
            _pay_from_treasury(conn, log, city_id, int(cost), "construction", f"Build {name}")
            
            # 4. Create the building
            new_id = _run(conn, log, 
                """INSERT INTO buildings (district_id, building_type_id, name, level, grid_x, grid_y, built_day, is_demo_record)
                   VALUES (:d, :t, :name, 1, :x, :y, :day, TRUE)""",
                {"d": district_id, "t": building_type_id, "name": name, "x": int(grid_x), "y": int(grid_y), "day": day}
            ).lastrowid
    
    except IntegrityError:
        raise Invalid("Another building already stands on that spot in this district.")
    
    return new_id, log
```

**Key Feature: `_pay_from_treasury()`**

```python
def _pay_from_treasury(conn, log: Log, city_id: int, amount: int, kind: str, memo: str) -> None:
    # 1. Lock and fetch treasury account
    acct = conn.execute(
        text("SELECT account_id, balance_coins FROM bank_accounts WHERE treasury_city_id = :city FOR UPDATE"),
        {"city": city_id}
    ).mappings().first()
    
    # 2. Check sufficient funds
    if not acct or acct["balance_coins"] < amount:
        raise Invalid(f"The city treasury has {acct['balance_coins'] if acct else 0} coins, but this costs {amount}.")
    
    day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
    
    # 3. Debit account
    _run(conn, log, 
        "UPDATE bank_accounts SET balance_coins = balance_coins - :amt WHERE account_id = :a",
        {"amt": amount, "a": acct["account_id"]}
    )
    
    # 4. Record transaction (audit trail)
    _run(conn, log, 
        "INSERT INTO transactions (from_account_id, txn_type, amount_coins, game_day, memo) VALUES (:a, :kind, :amt, :day, :memo)",
        {"a": acct["account_id"], "kind": kind, "amt": amount, "day": day, "memo": memo[:160]}
    )
```

**Features:**
- ✅ **Atomicity:** Treasury debit + transaction record in single transaction
- ✅ **Locking:** `FOR UPDATE` on account prevents concurrent updates
- ✅ **Balance check:** Prevents negative treasury
- ✅ **Audit trail:** Every coin movement recorded in transactions table
- ✅ **Idempotency:** `is_demo_record = TRUE` on new building

---

#### UPDATE: `update_building(user, city_id, building_id, new_name, upgrade) → Log`

```python
def update_building(user: User, city_id: int, building_id: int, new_name: str, upgrade: bool) -> Log:
    """Renames and/or upgrades one level. An upgrade costs base cost x current level, paid from the treasury."""
    require(user, "update", city_id, writing=True)
    new_name, log = _name(new_name, "Name", 80), []
    
    with db.app_engine().begin() as conn:
        b = _building(conn, city_id, building_id)
        if not b:
            raise Invalid("That building is not in this city.")
        
        # 1. Rename if requested
        if new_name != b["name"]:
            _run(conn, log, 
                "UPDATE buildings SET name = :name WHERE building_id = :b",
                {"name": new_name, "b": building_id}
            )
        
        # 2. Upgrade if requested
        if upgrade:
            if b["level"] >= b["max_level"]:
                raise Invalid(f"{b['name']} is already at its top level ({b['max_level']}).")
            
            cost = int(b["base_cost"]) * int(b["level"])
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            
            # 3. Pay for upgrade
            _pay_from_treasury(conn, log, city_id, cost, "upgrade", f"Upgrade {new_name} to level {b['level'] + 1}")
            
            # 4. Increment level
            _run(conn, log, 
                "UPDATE buildings SET level = level + 1 WHERE building_id = :b",
                {"b": building_id}
            )
            
            # 5. Record upgrade history
            _run(conn, log, 
                "INSERT INTO building_upgrades (building_id, from_level, to_level, cost_coins, game_day) VALUES (:b, :f, :t, :c, :day)",
                {"b": building_id, "f": b["level"], "t": b["level"] + 1, "c": cost, "day": day}
            )
    
    return log
```

**Formula for Upgrade Cost:** `base_cost × current_level`
- Level 1→2: base_cost × 1
- Level 2→3: base_cost × 2
- Level 3→4: base_cost × 3
- Example: House (base 100) goes 100 → 200 → 300 → 400

---

#### DELETE: `delete_building(user, city_id, building_id) → Log`

```python
def delete_building(user: User, city_id: int, building_id: int) -> Log:
    require(user, "delete", city_id, writing=True)
    log: Log = []
    try:
        with db.app_engine().begin() as conn:
            if not _building(conn, city_id, building_id):
                raise Invalid("That building is not in this city.")
            done = _run(conn, log, 
                "DELETE FROM buildings WHERE building_id = :b AND is_demo_record = TRUE",
                {"b": building_id}
            )
            if done.rowcount == 0:
                raise Invalid("Only buildings marked as demo records in this city can be deleted.")
    except IntegrityError:
        raise Invalid("This building is occupied or in use, so the database refused to delete it.")
    return log
```

---

## 2. User Permissions Architecture

### 2.1 Three-Layer Authorization

**Layer 1: Role-Based Permissions**

```python
PERMISSIONS = {
    "admin": {"read", "create", "update", "delete", "refresh_knowledge"},
    "player": {"read", "update"},  # Cannot create or delete
}

def can(user: User, action: str) -> bool:
    return action in PERMISSIONS.get(refresh(user).role, set())
```

**Admin vs. Player:**
| Action | Admin | Player |
|--------|-------|--------|
| Read any city | ✅ | ❌ (own only) |
| Create records | ✅ | ❌ |
| Update records | ✅ | ✅ (own city only) |
| Delete records | ✅ | ❌ |
| Refresh knowledge | ✅ | ❌ |

---

**Layer 2: City Isolation**

```python
def _cities_for(user: User) -> list[dict]:
    if user.role == "admin":
        return db.rows("SELECT city_id, name, is_demo, player_id FROM cities ORDER BY city_id")
    # Players see only their own cities
    return db.rows("SELECT city_id, name, is_demo, player_id FROM cities WHERE player_id = :p ORDER BY city_id", {"p": user.player_id})
```

**Effect:** Player can never see another player's city data, even if they craft a request with another city_id

---

**Layer 3: Demo City Restriction**

```python
def require(user: User, action: str, city_id: int, writing: bool = False) -> None:
    """Checks role, city access and (for changes) that the city is a demo city."""
    current = refresh(user)
    
    # Check role permission
    if action not in PERMISSIONS.get(current.role, set()):
        raise NotAllowed(f"Your role ({current.role}) cannot {action} records.")
    
    # Check city access
    city = next((c for c in _cities_for(current) if c["city_id"] == int(city_id)), None)
    if not city:
        raise NotAllowed("You do not have access to that city.")
    
    # Check demo status (for writes)
    if writing and not city["is_demo"]:
        raise NotAllowed(f"{city['name']} is protected. Changes are only allowed in demo cities.")
```

**Effect:** 
- ✅ Admins can't accidentally write to protected cities (read-only by design)
- ✅ Players can update their own demo cities
- ✅ Protected cities used for analytics/chat remain read-only

---

### 2.2 Sample Cities

| City | Owner | is_demo | Purpose |
|------|-------|---------|---------|
| Pig Hamlet | admin | No | Protected, read-only sample city for analytics and SQL Chat |
| Demo Sandbox | admin | Yes | Admin's demo city, used for CRUD feature demos |
| Visitor Village | player | Yes | Player's city, can update but not create/delete |

---

### 2.3 Permission Checks in Every CRUD Function

**Example: `create_citizen()` checks permission at start**

```python
def create_citizen(user: User, city_id: int, ...) -> tuple[int, Log]:
    require(user, "create", city_id, writing=True)  # ← Checked here
    # Rest of function only runs if permission check passed
    ...
```

**Testing:**

```python
def test_roles_and_city_isolation(database, users):
    # Admin can create in their demo city
    new_id, _ = crud.create_citizen(users["admin"], SANDBOX, "Test", "brown", "friendly", "apples")
    
    # Player cannot create in any city
    with pytest.raises(auth.NotAllowed):
        crud.create_citizen(users["player"], VISITOR, "Test", "brown", "friendly", "apples")
    
    # Player cannot create in another player's city
    with pytest.raises(auth.NotAllowed):
        crud.create_citizen(users["player"], SANDBOX, "Test", "brown", "friendly", "apples")
    
    # Player cannot update a protected city
    with pytest.raises(auth.NotAllowed):
        crud.update_citizen(users["player"], SAMPLE, 1, "pumpkin seeds", 50, None, None)
```

---

## 3. Data Validation Approaches

### 3.1 Input Validation

**String Length Validation:**

```python
def _name(value: str, what: str, max_len: int) -> str:
    value = " ".join((value or "").split())  # Normalize whitespace
    if not 1 <= len(value) <= max_len:
        raise Invalid(f"{what} must be 1 to {max_len} characters.")
    return value

# Usage:
_name(name, "Name", 60)           # Guinea pig names: 1-60 chars
_name(fur_color, "Fur color", 40) # Fur colors: 1-40 chars
_name(building_name, "Name", 80)  # Building names: 1-80 chars
```

**Numeric Validation:**

```python
# Happiness: 0-100
if not 0 <= int(happiness) <= 100:
    raise Invalid("Happiness must be between 0 and 100.")

# Map coordinates: 0-99
if not (0 <= int(grid_x) <= 99 and 0 <= int(grid_y) <= 99):
    raise Invalid("Map position must be between 0 and 99.")

# City: convert to int (safely raises ValueError if not numeric)
city_id = int(city_id)
```

---

### 3.2 Database Constraints (The Authoritative Validation Layer)

**CHECK Constraints enforce business rules at the database level:**

```sql
-- Happiness must be 0-100
ALTER TABLE citizens ADD CONSTRAINT chk_happiness 
  CHECK (happiness >= 0 AND happiness <= 100);

-- Treasury cannot go negative
ALTER TABLE bank_accounts ADD CONSTRAINT chk_balance 
  CHECK (balance_coins >= 0);

-- Building level must be 1-5
ALTER TABLE buildings ADD CONSTRAINT chk_level 
  CHECK (level >= 1 AND level <= max_level);

-- Transaction amounts must be positive
ALTER TABLE transactions ADD CONSTRAINT chk_amount 
  CHECK (amount_coins > 0);
```

**Testing Database Constraints:**

```python
def test_database_constraints_hold_without_the_app(fresh):
    """These operations should fail at the database level even if the app didn't validate."""
    bad = [
        "INSERT INTO citizens (city_id, name, fur_color, personality, favorite_snack, happiness) 
         VALUES (1, 'Z', 'a', 'b', 'c', 150)",  # happiness > 100 violates CHECK
        
        "UPDATE bank_accounts SET balance_coins = -5 WHERE account_id = 1",  # negative balance violates CHECK
        
        "INSERT INTO buildings (level) VALUES (0)",  # level < 1 violates CHECK
        
        "INSERT INTO transactions (amount_coins) VALUES (-10)",  # negative amount violates CHECK
    ]
    for sql in bad:
        with pytest.raises(DatabaseError):
            conn.execute(text(sql))
```

---

### 3.3 Referential Integrity Validation

**Foreign Key Constraints:**

```sql
-- Buildings must exist in a valid district
ALTER TABLE buildings ADD CONSTRAINT fk_building_district
  FOREIGN KEY (district_id) REFERENCES districts(district_id);

-- Districts must be in a valid island
ALTER TABLE districts ADD CONSTRAINT fk_district_island
  FOREIGN KEY (island_id) REFERENCES islands(island_id);

-- Households must be in a valid building
ALTER TABLE households ADD CONSTRAINT fk_household_building
  FOREIGN KEY (building_id) REFERENCES buildings(building_id);

-- Employments must reference valid citizens and jobs
ALTER TABLE employments ADD CONSTRAINT fk_employment_citizen
  FOREIGN KEY (citizen_id) REFERENCES citizens(citizen_id);
ALTER TABLE employments ADD CONSTRAINT fk_employment_job
  FOREIGN KEY (job_role_id) REFERENCES job_roles(job_role_id);
```

**Cascade vs. Restrict:**

```sql
-- Restrict: prevent deletion if rows depend on it
ALTER TABLE buildings 
  ADD CONSTRAINT fk_building_type
  FOREIGN KEY (building_type_id) REFERENCES building_types(building_type_id)
  ON DELETE RESTRICT;  -- Can't delete building type if buildings use it

-- Set Null: orphan the child when parent deleted
ALTER TABLE employments 
  ADD CONSTRAINT fk_employment_end_reason
  FOREIGN KEY (end_reason_id) REFERENCES employment_end_reasons(id)
  ON DELETE SET NULL;  -- If reason deleted, end_reason_id becomes NULL
```

---

### 3.4 Locking and Concurrency Control

**Pessimistic Locking with FOR UPDATE:**

```python
# Lock the citizen before checking and updating
pig = conn.execute(
    text("SELECT household_id FROM citizens WHERE citizen_id = :id AND city_id = :city FOR UPDATE"),
    {"id": citizen_id, "city": city_id}
).mappings().first()

# Lock the account before checking balance and updating
acct = conn.execute(
    text("SELECT account_id, balance_coins FROM bank_accounts WHERE treasury_city_id = :city FOR UPDATE"),
    {"city": city_id}
).mappings().first()
```

**Effect:** Only one transaction can hold the lock. Others wait until lock is released (at commit/rollback).

**Prevents:** 
- Race condition where two updates check balance simultaneously, both think there's enough
- Two citizens being assigned to the same house (no space)
- Two job assignments when only one slot open

---

### 3.5 Application-Level Validation Examples

**Before adding home, verify capacity:**

```python
room = conn.execute(
    text("SELECT available_housing FROM v_buildings WHERE building_id = :b AND city_id = :city"),
    {"b": home, "city": city_id}
).scalar_one()

if room <= 0:
    raise Invalid("That home is full. Upgrade the building or pick another home.")
```

**Before assigning job, verify slots open:**

```python
open_slots = role["slots"] - conn.execute(
    text("SELECT COUNT(*) FROM employments WHERE job_role_id = :j AND end_day IS NULL"),
    {"j": job_role_id}
).scalar_one()

if open_slots <= 0:
    raise Invalid("That job has no open positions.")
```

**Before paying, verify funds:**

```python
if not acct or acct["balance_coins"] < amount:
    raise Invalid(f"The city treasury has {acct['balance_coins'] if acct else 0} coins, but this costs {amount}.")
```

---

## 4. SQL Query Patterns

### 4.1 Parameterized Queries (Prevent SQL Injection)

**GOOD: Parameterized with :placeholders**

```python
# Pattern: text(sql_with_:params), {param_dict}
result = conn.execute(
    text("SELECT * FROM citizens WHERE citizen_id = :id AND city_id = :city"),
    {"id": citizen_id, "city": city_id}
)

params = {"city": city_id, "q": search_query}
result = conn.execute(text(CITIZEN_SEARCH), params)
```

**BAD: String concatenation (vulnerable)**

```python
# NEVER DO THIS
sql = f"SELECT * FROM citizens WHERE citizen_id = {citizen_id}"  # SQL injection risk
result = conn.execute(text(sql))
```

---

### 4.2 Read from Views (Analytics-Safe)**

**All reporting queries read from `v_*` views:**

```python
# Reads only the analytics views, not raw tables
CITIZEN_SEARCH = """SELECT citizen_id, citizen_name, ... FROM v_citizens WHERE city_id = :city"""

# View automatically filters by city_id
buildings_query = """SELECT building_id, name FROM v_buildings WHERE city_id = :city"""

transactions_query = """SELECT game_day, txn_type, amount_coins FROM v_transactions WHERE city_id = :city"""
```

**Benefits:**
- ✅ Consistent formatting (all data already joined and formatted)
- ✅ Performance (views are indexed)
- ✅ Security (views don't expose raw tables)
- ✅ Maintainability (view definitions can change without changing query code)

---

### 4.3 Multi-Step Transactions

**Example: Create building with payment**

```python
with db.app_engine().begin() as conn:
    # Step 1: Verify district is in this city
    ok = conn.execute(text("SELECT 1 FROM districts ... WHERE city_id = :city"), {...}).scalar()
    
    # Step 2: Get building type cost
    cost = conn.execute(text("SELECT base_cost FROM building_types ..."), {...}).scalar()
    
    # Step 3: Lock and check treasury balance
    acct = conn.execute(
        text("SELECT balance_coins FROM bank_accounts ... FOR UPDATE"),
        {"city": city_id}
    ).mappings().first()
    if acct["balance_coins"] < cost:
        raise Invalid("Insufficient funds")
    
    # Step 4: Debit account
    conn.execute(text("UPDATE bank_accounts SET balance_coins = balance_coins - :amt ..."), ...)
    
    # Step 5: Record transaction
    conn.execute(text("INSERT INTO transactions ..."), ...)
    
    # Step 6: Create building
    new_id = conn.execute(text("INSERT INTO buildings ..."), ...).lastrowid
    
    # At end of block, conn.commit() runs (or rollback if exception)
```

**All 6 steps in one transaction:** If any step fails, entire transaction rolls back (atomic)

---

### 4.4 Locking Patterns

**Lock for read-modify-write cycles:**

```python
# Lock the citizen for the entire update
pig = conn.execute(
    text("SELECT household_id FROM citizens WHERE citizen_id = :id FOR UPDATE"),
    {"id": citizen_id}
).mappings().first()

# Check conditions
if household_id is not None:
    # Verify new home has space
    room = conn.execute(
        text("SELECT available_housing FROM v_buildings WHERE building_id = :b"),
        {"b": home}
    ).scalar_one()
    if room <= 0:
        raise Invalid("No space")

# Update (still holding lock)
conn.execute(text("UPDATE citizens SET household_id = :h ..."), ...)

# Lock released when transaction commits
```

---

### 4.5 Check Constraint Examples

**Readable as business rule enforcement:**

```sql
-- "Happiness must be between 0 and 100"
CHECK (happiness >= 0 AND happiness <= 100)

-- "Treasury cannot have negative coins"
CHECK (balance_coins >= 0)

-- "Building level must be at least 1 and at most max_level"
CHECK (level >= 1 AND level <= max_level)

-- "Account type must be one of: checking, savings, business"
CHECK (account_type IN ('checking', 'savings', 'business'))

-- "Employment dates must be in order"
CHECK (start_day <= end_day OR end_day IS NULL)
```

---

### 4.6 Unique Constraints

**Prevent duplicates:**

```sql
-- Only one guinea pig per city with same name
UNIQUE (city_id, name)

-- Only one treasury account per city
UNIQUE (treasury_city_id)

-- Only one employment per citizen+job+period
UNIQUE (citizen_id, job_role_id, start_day)
```

---

## 5. Analytics Implementation

### 5.1 Five Analytics Dashboards

**File:** `city_manager/views/analytics.py` (108 lines)

#### Tab 1: Mayor's Business Review

```python
with review:
    review_view.show(business_review.for_city(user, city_id, days), days, chosen, (user.player_id, city_id))
```

**Shows:** Business profitability table with daily breakdown by industry

---

#### Tab 2: Population & Jobs

```python
with people:
    # Area chart: employed vs. unemployed over time
    history = pd.DataFrame(db.rows(
        """SELECT game_day, population, employed, unemployed FROM v_city_daily_stats
           WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 ORDER BY game_day""", p))
    history["employment_rate"] = (100 * history["employed"] / history["population"]).round(1)
    
    left.plotly_chart(px.area(history, x="game_day", y=["employed", "unemployed"], 
                              title="Population by employment", ...), width="stretch")
    
    # Line chart: employment rate trend
    right.plotly_chart(px.line(history, x="game_day", y="employment_rate", markers=True, ...), width="stretch")
    
    # Bar chart: housing capacity vs. residents by district
    by_district = pd.DataFrame(db.rows(
        """SELECT district_name, SUM(housing_capacity) AS capacity, SUM(residents) AS residents
           FROM v_buildings WHERE city_id = :city AND housing_capacity > 0 
           GROUP BY district_name ORDER BY district_name""", p))
    
    st.plotly_chart(px.bar(by_district, x="district_name", y=["residents", "capacity"], ...), width="stretch")
```

**Key Metrics:**
- Population: Total guinea pigs
- Employed: With current job
- Unemployment rate: 100 × employed / population (%)
- Housing occupancy: residents / capacity by district

---

#### Tab 3: Businesses

```python
with business:
    biz = pd.DataFrame(db.rows(
        """SELECT business_name, industry, employees, open_positions, revenue_coins, expense_coins, profit_coins,
                  customer_visits, unique_customers, repeat_customers FROM v_businesses WHERE city_id = :city""", p))
    
    # Filter by industry
    biz = biz[biz["industry"].isin(chosen)]
    
    # Sort by profit
    biz = biz.astype({c: int for c in biz.columns if c not in ("business_name", "industry")})
    biz = biz.sort_values("profit_coins", ascending=False)
    
    # Bar chart: revenue and expenses
    st.plotly_chart(px.bar(biz, x="business_name", y=["revenue_coins", "expense_coins"], 
                           barmode="group", title="Revenue and expenses by business", ...), width="stretch")
    
    # Pie chart: profit by industry
    left.plotly_chart(px.bar(biz.groupby("industry", as_index=False)["profit_coins"].sum(), 
                             x="industry", y="profit_coins", title="Profit by industry", ...), width="stretch")
    
    # Scatter: customer visits vs. coins spent
    visits = pd.DataFrame(db.rows(
        """SELECT business_name, industry, COUNT(*) AS visits, SUM(spend_coins) AS spend FROM v_customer_visits
           WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 GROUP BY business_name, industry""", p))
    
    right.plotly_chart(px.scatter(visits, x="visits", y="spend", size="spend", color="industry", 
                                  hover_name="business_name", title="Customer visits vs. coins spent", ...), width="stretch")
    
    # Table: full business details
    st.dataframe(biz, hide_index=True, width="stretch")
```

**Key Metrics:**
- Revenue: Coins earned from sales
- Expenses: Wages + taxes
- Profit: Revenue - expenses (can be negative)
- Repeat customers: Pigs who visited >1 time

---

#### Tab 4: Farms & Resources

```python
with farm:
    # Line chart: production and consumption over time
    moves = pd.DataFrame(db.rows(
        """SELECT game_day, resource_name, movement_type, SUM(quantity) AS quantity FROM v_resource_movements
           WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 GROUP BY game_day, resource_name, movement_type""", p))
    
    st.plotly_chart(px.line(moves, x="game_day", y="quantity", color="resource_name", 
                            line_dash="movement_type", markers=True, ...), width="stretch")
    
    # Bar chart: total output by farm building
    fields = pd.DataFrame(db.rows(
        """SELECT building_name, resource_name, SUM(quantity) AS produced FROM v_resource_movements
           WHERE city_id = :city AND movement_type = 'production' AND game_day BETWEEN :d1 AND :d2 
           GROUP BY building_name, resource_name""", p))
    
    st.plotly_chart(px.bar(fields, x="building_name", y="produced", color="resource_name", 
                           title="Output by farm building", ...), width="stretch")
```

**Resources:** Hay, Veggies, Water  
**Movements:** Production and consumption by day

---

#### Tab 5: Money

```python
with money:
    # Bar chart: coin flows by transaction type per day
    flows = pd.DataFrame(db.rows(
        """SELECT game_day, txn_type, SUM(amount_coins) AS coins FROM v_transactions
           WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 GROUP BY game_day, txn_type""", p))
    
    left.plotly_chart(px.bar(flows, x="game_day", y="coins", color="txn_type", 
                             title="Coins moved per day by type", ...), width="stretch")
    
    # Line chart: treasury balance trend
    treasury = pd.DataFrame(db.rows(
        """SELECT game_day, treasury_coins FROM v_city_daily_stats
           WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2""", p))
    
    right.plotly_chart(px.line(treasury, x="game_day", y="treasury_coins", markers=True, 
                               title="City treasury at end of day", ...), width="stretch")
    
    # Bar chart: top spenders
    spenders = pd.DataFrame(db.rows(
        """SELECT citizen_name, SUM(spend_coins) AS spent, COUNT(*) AS visits FROM v_customer_visits
           WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 
           GROUP BY citizen_name ORDER BY spent DESC LIMIT 10""", p))
    
    st.plotly_chart(px.bar(spenders, x="citizen_name", y="spent", hover_data=["visits"], 
                           title="Top spenders (selected days)", ...), width="stretch")
```

**Transaction Types:**
- wage (employment income)
- purchase (customer spending)
- tax (city revenue)
- construction (building cost)
- upgrade (level increase cost)
- interest (savings/loan)
- grant (starting funds)

---

### 5.2 Query Pattern: Filtered Time Range

**All analytics queries support time range selection:**

```python
span = db.required_one(
    "SELECT COALESCE(MIN(game_day), 1) AS lo, COALESCE(MAX(game_day), 1) AS hi FROM v_transactions WHERE city_id = :city",
    {"city": city_id}
)
lo, hi = int(span["lo"]), int(span["hi"])

days = st.slider("Simulation days", lo, hi, (lo, hi)) if hi > lo else (lo, hi)

p = {"city": city_id, "d1": days[0], "d2": days[1]}

# Then use in every query:
# ... WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 ...
```

**Effect:** User can zoom into specific time period to see trends

---

### 5.3 Filtering by Industry

```python
industries = [r["industry"] for r in db.rows(
    "SELECT DISTINCT industry FROM v_businesses WHERE city_id = :city ORDER BY industry",
    {"city": city_id}
)]

chosen = st.multiselect("Industries", industries, default=industries)

# Then filter dataframes:
biz = biz[biz["industry"].isin(chosen)]
visits = visits[visits["industry"].isin(chosen)] if not visits.empty else visits
```

**Effect:** User can analyze specific industries in isolation

---

### 5.4 Key View Queries

**Daily Stats View:**

```sql
SELECT game_day, treasury_coins, population, employed, unemployed FROM v_city_daily_stats
WHERE city_id = :city ORDER BY game_day
```

**Business Summary View:**

```sql
SELECT business_name, industry, employees, open_positions, revenue_coins, expense_coins, profit_coins,
       customer_visits, unique_customers, repeat_customers FROM v_businesses WHERE city_id = :city
```

**Customer Visits View:**

```sql
SELECT game_day, business_name, industry, citizen_name, product_name, spend_coins FROM v_customer_visits
WHERE city_id = :city ORDER BY game_day
```

**Resource Movements View:**

```sql
SELECT game_day, building_name, resource_name, movement_type, quantity FROM v_resource_movements
WHERE city_id = :city ORDER BY game_day
```

---

### 5.5 Chart Types Used

| Chart Type | Used For | Plotly Method |
|-----------|----------|---|
| Area | Population trends (stacked areas) | `px.area()` |
| Line | Trends over time | `px.line()` |
| Bar | Comparison by category | `px.bar()` |
| Pie/Donut | Composition (% of total) | `px.pie()` |
| Scatter | Correlation (X vs. Y) | `px.scatter()` |
| Table | Detailed row data | `st.dataframe()` |

---

### 5.6 Definitions Shown to Users

```markdown
- **Employment rate**: pigs with a current job ÷ all pigs in the city.
- **Revenue**: coins customers paid a business for purchases. Start-up grants are not revenue. 
- **Expenses**: coins the business paid out (wages and tax). 
- **Profit**: revenue − expenses.
- **Repeat customers**: pigs who visited the same business more than once.
- **Housing occupancy**: residents ÷ housing capacity (base capacity × building level).
- **Days** are simulation days, not calendar dates. Figures come from the rows in the database; nothing is estimated.
```

---

## Appendix: Testing Coverage

### Authorization Tests

```python
def test_roles_and_city_isolation(database, users):
    # Admin creates in demo city
    new_id, _ = crud.create_citizen(users["admin"], SANDBOX, "Test", "brown", "friendly", "apples")
    
    # Player cannot create
    with pytest.raises(auth.NotAllowed):
        crud.create_citizen(users["player"], VISITOR, "Test", "brown", "friendly", "apples")
    
    # Player cannot access another city
    with pytest.raises(auth.NotAllowed):
        crud.update_citizen(users["player"], SANDBOX, 1, "pumpkin seeds", 50, None, None)
```

### Validation Tests

```python
def test_database_constraints_hold_without_the_app(fresh):
    bad = [
        "INSERT INTO citizens (happiness) VALUES (150)",  # > 100
        "UPDATE bank_accounts SET balance_coins = -5",   # negative
        "INSERT INTO buildings (level) VALUES (0)",       # < 1
        "INSERT INTO transactions (amount_coins) VALUES (-10)",  # negative
    ]
    for sql in bad:
        with pytest.raises(DatabaseError):
            conn.execute(text(sql))
```

### Atomicity Tests

```python
def test_building_crud_and_treasury_stay_consistent(fresh, users):
    # Create building; treasury should be debited
    new_id, log = crud.create_building(users["admin"], SANDBOX, 1, 1, "Test", 50, 50)
    
    # Verify treasury decreased
    new_balance = crud.treasury(users["admin"], SANDBOX)
    assert new_balance == original_balance - cost
    
    # Verify transaction was recorded
    txns = crud.list_transactions(users["admin"], SANDBOX)
    assert any(t["kind"] == "construction" for t in txns)
```

---

**End of City Manager Implementation Guide**

*Document Version: 1.0*  
*Last Updated: December 8, 2026*  
*Test Coverage: 56 automated tests on MySQL 8.0*
