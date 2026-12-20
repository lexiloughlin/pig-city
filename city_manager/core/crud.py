"""Create, read, update and delete for guinea pigs and buildings.

Every function:
  * checks the user's role and city access itself (auth.require), and refuses changes outside demo cities;
  * uses bound parameters only (no string-built values), so user input cannot change the SQL;
  * runs multi-step changes in one transaction;
  * returns the SQL it ran, as a list of (statement, parameters), so the app can show it.
"""
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from . import db
from .auth import NotAllowed, User, require


class Invalid(Exception):
    """The input broke a rule. The message is safe to show."""


Log = list[tuple[str, dict]]


def _run(conn, log: Log, sql: str, params: dict):
    log.append((" ".join(sql.split()), dict(params)))
    return conn.execute(text(sql), params)


def _name(value: str, what: str, max_len: int) -> str:
    value = " ".join((value or "").split())
    if not 1 <= len(value) <= max_len:
        raise Invalid(f"{what} must be 1 to {max_len} characters.")
    return value


# ---------------------------------------------------------------- guinea pigs
CITIZEN_SEARCH = """SELECT citizen_id, citizen_name, fur_color, personality, favorite_snack, happiness, health,
       home_building, home_district, job_title, employer_name, employment_status
FROM v_citizens
WHERE city_id = :city AND (:q = '' OR citizen_name LIKE CONCAT('%', :q, '%'))
  AND (:status = 'all' OR employment_status = :status)
ORDER BY citizen_name"""


def search_citizens(user: User, city_id: int, q: str = "", status: str = "all") -> tuple[list[dict], Log]:
    require(user, "read", city_id)
    params = {"city": city_id, "q": q.strip()[:60], "status": status if status in ("employed", "unemployed") else "all"}
    return db.rows(CITIZEN_SEARCH, params), [(" ".join(CITIZEN_SEARCH.split()), params)]


def get_citizen(user: User, city_id: int, citizen_id: int) -> dict | None:
    require(user, "read", city_id)
    return db.one("SELECT * FROM citizens WHERE citizen_id = :id AND city_id = :city", {"id": citizen_id, "city": city_id})


def create_citizen(user: User, city_id: int, name: str, fur_color: str, personality: str, favorite_snack: str) -> tuple[int, Log]:
    require(user, "create", city_id, writing=True)
    params = {"city": city_id, "name": _name(name, "Name", 60), "fur": _name(fur_color, "Fur color", 40),
              "pers": _name(personality, "Personality", 40), "snack": _name(favorite_snack, "Favorite snack", 40)}
    log: Log = []
    try:
        with db.app_engine().begin() as conn:
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            new_id = _run(conn, log, """INSERT INTO citizens (city_id, name, fur_color, personality, favorite_snack, arrived_day, is_demo_record)
                                        VALUES (:city, :name, :fur, :pers, :snack, :day, TRUE)""", {**params, "day": day}).lastrowid
    except IntegrityError:
        raise Invalid(f"A guinea pig named {params['name']} already lives in this city.")
    return new_id, log


def housing_options(user: User, city_id: int) -> list[dict]:
    require(user, "read", city_id)
    return db.rows("""SELECT h.household_id, h.name AS household_name, b.building_name, b.available_housing
                      FROM households h JOIN v_buildings b ON b.building_id = h.building_id
                      WHERE b.city_id = :city ORDER BY h.name""", {"city": city_id})


def job_options(user: User, city_id: int) -> list[dict]:
    require(user, "read", city_id)
    return db.rows("""SELECT jr.job_role_id, jr.title, biz.business_name, jr.wage_coins,
                             jr.slots - (SELECT COUNT(*) FROM employments e WHERE e.job_role_id = jr.job_role_id AND e.end_day IS NULL) AS open_slots
                      FROM job_roles jr JOIN v_businesses biz ON biz.business_id = jr.business_id
                      WHERE biz.city_id = :city ORDER BY biz.business_name, jr.title""", {"city": city_id})


def update_citizen(user: User, city_id: int, citizen_id: int, favorite_snack: str, happiness: int,
                   household_id: int | None, job_role_id: int | None) -> Log:
    """Updates details, home and job together. household_id / job_role_id of None mean no home / no job."""
    require(user, "update", city_id, writing=True)
    if not 0 <= int(happiness) <= 100:
        raise Invalid("Happiness must be between 0 and 100.")
    snack, log = _name(favorite_snack, "Favorite snack", 40), []
    with db.app_engine().begin() as conn:
        pig = conn.execute(text("SELECT household_id FROM citizens WHERE citizen_id = :id AND city_id = :city FOR UPDATE"),
                           {"id": citizen_id, "city": city_id}).mappings().first()
        if not pig:
            raise Invalid("That guinea pig is not in this city.")
        if household_id is not None and household_id != pig["household_id"]:
            home = conn.execute(text("""SELECT h.building_id
                                        FROM households h
                                        JOIN buildings b ON b.building_id = h.building_id
                                        JOIN districts d ON d.district_id = b.district_id
                                        JOIN islands i ON i.island_id = d.island_id
                                        WHERE h.household_id = :h AND i.city_id = :city
                                        FOR UPDATE"""), {"h": household_id, "city": city_id}).scalar()
            if home is None:
                raise Invalid("That home is not in this city.")
            room = conn.execute(text("""SELECT available_housing FROM v_buildings
                                        WHERE building_id = :b AND city_id = :city"""),
                                {"b": home, "city": city_id}).scalar_one()
            if room <= 0:
                raise Invalid("That home is full. Upgrade the building or pick another home.")
        _run(conn, log, "UPDATE citizens SET favorite_snack = :snack, happiness = :happy, household_id = :h WHERE citizen_id = :id AND city_id = :city",
             {"snack": snack, "happy": int(happiness), "h": household_id, "id": citizen_id, "city": city_id})
        current = conn.execute(text("SELECT employment_id, job_role_id FROM employments WHERE citizen_id = :id AND end_day IS NULL"), {"id": citizen_id}).mappings().first()
        if (current["job_role_id"] if current else None) != job_role_id:
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            if job_role_id is not None:
                role = conn.execute(text("""SELECT jr.job_role_id, jr.slots
                                            FROM job_roles jr
                                            JOIN businesses biz ON biz.business_id = jr.business_id
                                            JOIN buildings b ON b.building_id = biz.building_id
                                            JOIN districts d ON d.district_id = b.district_id
                                            JOIN islands i ON i.island_id = d.island_id
                                            WHERE jr.job_role_id = :j AND i.city_id = :city
                                            FOR UPDATE"""),
                                    {"j": job_role_id, "city": city_id}).mappings().first()
                if role is None:
                    raise Invalid("That job is not in this city.")
                open_slots = role["slots"] - conn.execute(
                    text("SELECT COUNT(*) FROM employments WHERE job_role_id = :j AND end_day IS NULL"),
                    {"j": job_role_id}).scalar_one()
                if open_slots <= 0:
                    raise Invalid("That job has no open positions.")
            if current:
                _run(conn, log, "UPDATE employments SET end_day = :day WHERE employment_id = :e", {"day": day, "e": current["employment_id"]})
            if job_role_id is not None:
                _run(conn, log, "INSERT INTO employments (citizen_id, job_role_id, start_day) VALUES (:id, :j, :day)", {"id": citizen_id, "j": job_role_id, "day": day})
    return log


def delete_citizen(user: User, city_id: int, citizen_id: int) -> Log:
    require(user, "delete", city_id, writing=True)
    log: Log = []
    try:
        with db.app_engine().begin() as conn:
            done = _run(conn, log, "DELETE FROM citizens WHERE citizen_id = :id AND city_id = :city AND is_demo_record = TRUE", {"id": citizen_id, "city": city_id})
            if done.rowcount == 0:
                raise Invalid("Only guinea pigs marked as demo records in this city can be deleted.")
    except IntegrityError:
        raise Invalid("This guinea pig has a bank account or owns a business, so the database refused to delete it.")
    return log


# ---------------------------------------------------------------- buildings
BUILDING_LIST = """SELECT building_id, building_name, building_type, category, level, max_level, district_name, island_name,
       housing_capacity, residents, available_housing, built_day
FROM v_buildings WHERE city_id = :city AND (:cat = 'all' OR category = :cat) ORDER BY district_name, building_name"""


def list_buildings(user: User, city_id: int, category: str = "all") -> tuple[list[dict], Log]:
    require(user, "read", city_id)
    params = {"city": city_id, "cat": category if category in ("home", "business", "farm", "civic", "decor") else "all"}
    return db.rows(BUILDING_LIST, params), [(" ".join(BUILDING_LIST.split()), params)]


def building_types() -> list[dict]:
    return db.rows("SELECT building_type_id, name, category, base_cost, base_housing_capacity, max_level FROM building_types ORDER BY category, name")


def districts(user: User, city_id: int) -> list[dict]:
    require(user, "read", city_id)
    return db.rows("SELECT district_id, district_name, island_name FROM v_districts WHERE city_id = :city ORDER BY island_name, district_name", {"city": city_id})


def treasury(user: User, city_id: int) -> int:
    require(user, "read", city_id)
    row = db.required_one("SELECT treasury_coins FROM v_cities WHERE city_id = :city", {"city": city_id})
    return int(row["treasury_coins"])


def _pay_from_treasury(conn, log: Log, city_id: int, amount: int, kind: str, memo: str, recipient: int | None = None) -> None:
    acct = conn.execute(text("SELECT account_id, balance_coins FROM bank_accounts WHERE treasury_city_id = :city FOR UPDATE"), {"city": city_id}).mappings().first()
    if not acct or acct["balance_coins"] < amount:
        raise Invalid(f"The city treasury has {acct['balance_coins'] if acct else 0} coins, but this costs {amount}.")
    day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
    _run(conn, log, "UPDATE bank_accounts SET balance_coins = balance_coins - :amt WHERE account_id = :a", {"amt": amount, "a": acct["account_id"]})
    _run(conn, log, "INSERT INTO transactions (from_account_id, to_account_id, txn_type, amount_coins, game_day, memo) VALUES (:a, :recipient, :kind, :amt, :day, :memo)",
         {"a": acct["account_id"], "recipient": recipient, "kind": kind, "amt": amount, "day": day, "memo": memo[:160]})


def create_building(user: User, city_id: int, district_id: int, building_type_id: int, name: str, grid_x: int, grid_y: int) -> tuple[int, Log]:
    """Builds in one transaction: pays the cost from the treasury, records the payment, adds the building."""
    require(user, "create", city_id, writing=True)
    name, log = _name(name, "Name", 80), []
    if not (0 <= int(grid_x) <= 99 and 0 <= int(grid_y) <= 99):
        raise Invalid("Map position must be between 0 and 99.")
    try:
        with db.app_engine().begin() as conn:
            ok = conn.execute(text("SELECT 1 FROM districts d JOIN islands i ON i.island_id = d.island_id WHERE d.district_id = :d AND i.city_id = :city"),
                              {"d": district_id, "city": city_id}).scalar()
            cost = conn.execute(text("SELECT base_cost FROM building_types WHERE building_type_id = :t"), {"t": building_type_id}).scalar()
            if not ok or cost is None:
                raise Invalid("Pick a district in this city and a building type.")
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            _pay_from_treasury(conn, log, city_id, int(cost), "construction", f"Build {name}")
            new_id = _run(conn, log, """INSERT INTO buildings (district_id, building_type_id, name, level, grid_x, grid_y, built_day, is_demo_record)
                                        VALUES (:d, :t, :name, 1, :x, :y, :day, TRUE)""",
                          {"d": district_id, "t": building_type_id, "name": name, "x": int(grid_x), "y": int(grid_y), "day": day}).lastrowid
    except IntegrityError:
        raise Invalid("Another building already stands on that spot in this district.")
    return new_id, log


def _building(conn, city_id: int, building_id: int):
    return conn.execute(text("""SELECT b.building_id, b.name, b.level, bt.max_level, bt.base_cost FROM buildings b
                                JOIN building_types bt ON bt.building_type_id = b.building_type_id
                                JOIN districts d ON d.district_id = b.district_id JOIN islands i ON i.island_id = d.island_id
                                WHERE b.building_id = :b AND i.city_id = :city FOR UPDATE"""), {"b": building_id, "city": city_id}).mappings().first()


def update_building(user: User, city_id: int, building_id: int, new_name: str | None, upgrade: bool, *, expected_level: int | None = None) -> Log:
    """Renames and/or upgrades one level. An upgrade costs base cost x current level, paid from the treasury."""
    require(user, "update", city_id, writing=True)
    if new_name is not None:
        new_name = _name(new_name, "Name", 80)
    log = []
    with db.app_engine().begin() as conn:
        b = _building(conn, city_id, building_id)
        if not b:
            raise Invalid("That building is not in this city.")
        if expected_level is not None and b["level"] != expected_level:
            raise Invalid("This home changed since the quote was displayed. Review the new upgrade price.")
        if new_name is not None and new_name != b["name"]:
            _run(conn, log, "UPDATE buildings SET name = :name WHERE building_id = :b", {"name": new_name, "b": building_id})
        if upgrade:
            if b["level"] >= b["max_level"]:
                raise Invalid(f"{b['name']} is already at its top level ({b['max_level']}).")
            cost = int(b["base_cost"]) * int(b["level"])
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            _pay_from_treasury(conn, log, city_id, cost, "upgrade", f"Upgrade {new_name or b['name']} to level {b['level'] + 1}")
            _run(conn, log, "UPDATE buildings SET level = level + 1 WHERE building_id = :b", {"b": building_id})
            _run(conn, log, "INSERT INTO building_upgrades (building_id, from_level, to_level, cost_coins, game_day) VALUES (:b, :f, :t, :c, :day)",
                 {"b": building_id, "f": b["level"], "t": b["level"] + 1, "c": cost, "day": day})
    return log


def delete_building(user: User, city_id: int, building_id: int) -> Log:
    require(user, "delete", city_id, writing=True)
    log: Log = []
    try:
        with db.app_engine().begin() as conn:
            if not _building(conn, city_id, building_id):
                raise Invalid("That building is not in this city.")
            done = _run(conn, log, "DELETE FROM buildings WHERE building_id = :b AND is_demo_record = TRUE", {"b": building_id})
            if done.rowcount == 0:
                raise Invalid("Only buildings marked as demo records can be deleted.")
    except IntegrityError:
        raise Invalid("A household lives here or a business operates here, so the database refused to delete it. Move them first.")
    return log


__all__ = ["Invalid", "NotAllowed"]


# ---------------------------------------------------------------- businesses and products
def list_businesses(user: User, city_id: int) -> list[dict]:
    require(user, "read", city_id)
    return db.rows("""SELECT business_id, business_name, industry, owner_name, building_name, district_name, opened_day, employees, job_slots,
                             open_positions, revenue_coins, expense_coins, profit_coins, customer_visits, unique_customers, repeat_customers
                      FROM v_businesses WHERE city_id = :city ORDER BY business_name""", {"city": city_id})


def _business_in_city(conn, city_id: int, business_id: int) -> bool:
    return bool(conn.execute(text("""SELECT 1 FROM businesses biz JOIN buildings b ON b.building_id = biz.building_id
                                     JOIN districts d ON d.district_id = b.district_id JOIN islands i ON i.island_id = d.island_id
                                     WHERE biz.business_id = :biz AND i.city_id = :city"""), {"biz": business_id, "city": city_id}).scalar())


def business_detail(user: User, city_id: int, business_id: int) -> dict:
    """Team, products, customers and daily money for one business in the user's city."""
    require(user, "read", city_id)
    p = {"biz": business_id, "city": city_id}
    with db.app_engine().connect() as conn:
        if not _business_in_city(conn, city_id, business_id):
            raise Invalid("That business is not in this city.")
    return {
        "team": db.rows("""SELECT jr.title, jr.wage_coins, jr.slots, z.name AS guinea_pig, e.start_day
                           FROM job_roles jr LEFT JOIN employments e ON e.job_role_id = jr.job_role_id AND e.end_day IS NULL
                           LEFT JOIN citizens z ON z.citizen_id = e.citizen_id WHERE jr.business_id = :biz ORDER BY jr.title, z.name""", p),
        "past_team": db.rows("""SELECT z.name AS guinea_pig, jr.title, e.start_day, e.end_day FROM employments e JOIN job_roles jr ON jr.job_role_id = e.job_role_id
                                JOIN citizens z ON z.citizen_id = e.citizen_id WHERE jr.business_id = :biz AND e.end_day IS NOT NULL ORDER BY e.end_day DESC""", p),
        "products": db.rows("""SELECT pr.product_id, pr.name, pr.price_coins, pr.stock_qty,
                                      (SELECT COUNT(*) FROM customer_visits v WHERE v.product_id = pr.product_id AND v.transaction_id IS NOT NULL) AS times_sold,
                                      (SELECT COALESCE(SUM(t.amount_coins), 0) FROM customer_visits v JOIN transactions t ON t.transaction_id = v.transaction_id
                                        WHERE v.product_id = pr.product_id) AS sales_coins
                               FROM products pr WHERE pr.business_id = :biz ORDER BY pr.name""", p),
        "customers": db.rows("""SELECT z.name AS guinea_pig, COUNT(*) AS visits, COALESCE(SUM(t.amount_coins), 0) AS spent_coins, MAX(v.game_day) AS last_visit_day
                                FROM customer_visits v JOIN citizens z ON z.citizen_id = v.citizen_id LEFT JOIN transactions t ON t.transaction_id = v.transaction_id
                                WHERE v.business_id = :biz GROUP BY z.citizen_id, z.name ORDER BY spent_coins DESC, visits DESC""", p),
        "money": db.rows("""SELECT t.game_day, t.txn_type, CASE WHEN a_to.business_id = :biz THEN 'in' ELSE 'out' END AS direction, SUM(t.amount_coins) AS coins
                            FROM transactions t LEFT JOIN bank_accounts a_to ON a_to.account_id = t.to_account_id LEFT JOIN bank_accounts a_from ON a_from.account_id = t.from_account_id
                            WHERE a_to.business_id = :biz OR a_from.business_id = :biz GROUP BY t.game_day, t.txn_type, direction ORDER BY t.game_day""", p),
        "balance": db.required_one("SELECT COALESCE(MAX(balance_coins), 0) AS coins FROM bank_accounts WHERE business_id = :biz", p)["coins"],
    }


def _price_stock(price, stock) -> tuple[int, int]:
    price, stock = int(price), int(stock)
    if not 0 <= price <= 10000:
        raise Invalid("Price must be between 0 and 10,000 coins.")
    if not 0 <= stock <= 100000:
        raise Invalid("Stock must be between 0 and 100,000.")
    return price, stock


def create_product(user: User, city_id: int, business_id: int, name: str, price_coins: int, stock_qty: int) -> tuple[int, Log]:
    require(user, "create", city_id, writing=True)
    name, (price, stock), log = _name(name, "Product name", 80), _price_stock(price_coins, stock_qty), []
    try:
        with db.app_engine().begin() as conn:
            if not _business_in_city(conn, city_id, business_id):
                raise Invalid("That business is not in this city.")
            new_id = _run(conn, log, "INSERT INTO products (business_id, name, price_coins, stock_qty) VALUES (:biz, :name, :price, :stock)",
                          {"biz": business_id, "name": name, "price": price, "stock": stock}).lastrowid
    except IntegrityError:
        raise Invalid(f"This business already sells something called {name}.")
    return new_id, log


def update_product(user: User, city_id: int, business_id: int, product_id: int, price_coins: int, stock_qty: int) -> Log:
    require(user, "update", city_id, writing=True)
    (price, stock), log = _price_stock(price_coins, stock_qty), []
    with db.app_engine().begin() as conn:
        if not _business_in_city(conn, city_id, business_id):
            raise Invalid("That business is not in this city.")
        done = _run(conn, log, "UPDATE products SET price_coins = :price, stock_qty = :stock WHERE product_id = :p AND business_id = :biz",
                    {"price": price, "stock": stock, "p": product_id, "biz": business_id})
        if done.rowcount == 0 and not conn.execute(text("SELECT 1 FROM products WHERE product_id = :p AND business_id = :biz"), {"p": product_id, "biz": business_id}).scalar():
            raise Invalid("That product does not belong to this business.")
    return log


def delete_product(user: User, city_id: int, business_id: int, product_id: int) -> Log:
    """Removes a product. Past visits that bought it are kept; their product link is cleared by the database (ON DELETE SET NULL)."""
    require(user, "delete", city_id, writing=True)
    log: Log = []
    with db.app_engine().begin() as conn:
        if not _business_in_city(conn, city_id, business_id):
            raise Invalid("That business is not in this city.")
        if _run(conn, log, "DELETE FROM products WHERE product_id = :p AND business_id = :biz", {"p": product_id, "biz": business_id}).rowcount == 0:
            raise Invalid("That product does not belong to this business.")
    return log


SUPPLY_BUNDLES = {"hay": (5, 10), "water": (5, 6), "veg": (3, 12)}
BUSINESS_INDUSTRIES = ("food", "retail", "finance", "legal", "arts", "agriculture", "services", "entertainment")
MAX_SIGNED_INT = 2_147_483_647


def supply_catalog(user: User, city_id: int) -> list[dict]:
    require(user, "read", city_id)
    rows = db.rows("""SELECT r.code, r.name, r.unit, COALESCE(s.quantity, 0) AS stock
                      FROM resources r LEFT JOIN city_resource_stocks s
                      ON s.resource_id = r.resource_id AND s.city_id = :city
                      ORDER BY r.name""", {"city": city_id})
    return [dict(row, bundle=SUPPLY_BUNDLES[row["code"]][0], price=SUPPLY_BUNDLES[row["code"]][1])
            for row in rows if row["code"] in SUPPLY_BUNDLES]


def _operation_suffix(operation: str) -> str:
    try:
        return f" [order:{UUID(operation).hex}]"
    except (ValueError, TypeError, AttributeError):
        raise Invalid("The order reference is invalid. Reopen the form and try again.") from None


def _existing_order(conn, city_id: int, suffix: str, memo: str, amount: int) -> bool:
    # The caller locks the town row before checking receipts and writing an order.
    row = conn.execute(text("""
        SELECT t.memo, t.amount_coins FROM transactions t
        JOIN bank_accounts a ON a.account_id = t.from_account_id
        WHERE a.treasury_city_id = :city AND RIGHT(t.memo, :length) = :suffix
        LIMIT 1
    """), {"city": city_id, "length": len(suffix), "suffix": suffix}).mappings().first()
    if not row:
        return False
    if row["memo"] != memo or row["amount_coins"] != amount:
        raise Invalid("This order was already used. Refresh the form before submitting a different order.")
    return True


def buy_city_supplies(user: User, city_id: int, code: str, bundles: int, operation: str) -> Log:
    """Pay for market stock and receive the goods in one city-scoped transaction."""
    require(user, "update", city_id, writing=True)
    if code not in SUPPLY_BUNDLES or type(bundles) is not int or not 1 <= bundles <= 100:
        raise Invalid("Choose a market supply and enter 1 to 100 bundles.")
    units, price = SUPPLY_BUNDLES[code]
    quantity, amount = units * bundles, price * bundles
    suffix = _operation_suffix(operation)
    log: Log = []
    with db.app_engine().begin() as conn:
        conn.execute(text("SELECT city_id FROM cities WHERE city_id = :city FOR UPDATE"), {"city": city_id}).scalar_one()
        resource = conn.execute(text("SELECT resource_id, name, unit FROM resources WHERE code = :code"),
                                {"code": code}).mappings().first()
        if not resource:
            raise Invalid("This supply is unavailable.")
        memo = f"Supply order: {quantity} {resource['unit']} of {resource['name']}{suffix}"
        if _existing_order(conn, city_id, suffix, memo, amount):
            return log
        p = {"city": city_id, "resource": resource["resource_id"], "amount": quantity}
        stock = conn.execute(text("""SELECT quantity FROM city_resource_stocks WHERE city_id = :city
                                   AND resource_id = :resource FOR UPDATE"""), p).scalar()
        if (stock or 0) + quantity > MAX_SIGNED_INT:
            raise Invalid("There is no room for that order in the stock register.")
        _pay_from_treasury(conn, log, city_id, amount, "purchase", memo)
        _run(conn, log, """INSERT INTO city_resource_stocks (city_id, resource_id, quantity)
                          VALUES (:city, :resource, :amount)
                          ON DUPLICATE KEY UPDATE quantity = city_resource_stocks.quantity + :amount""", p)
    return log


def business_sites(user: User, city_id: int) -> list[dict]:
    require(user, "read", city_id)
    return db.rows("""SELECT v.building_id, v.building_name, v.district_name FROM v_buildings v
                      LEFT JOIN businesses b ON b.building_id = v.building_id
                      WHERE v.city_id = :city AND v.category IN ('business', 'farm') AND b.business_id IS NULL
                      ORDER BY v.building_name""", {"city": city_id})


def register_business(user: User, city_id: int, building_id: int, name: str, industry: str,
                      first_job: str, wage: int, positions: int) -> tuple[int, Log]:
    """Open a business, create its account and post its first role."""
    require(user, "create", city_id, writing=True)
    name, first_job = _name(name, "Business name", 80), _name(first_job, "Job title", 60)
    if industry not in BUSINESS_INDUSTRIES or type(wage) is not int or not 0 <= wage <= 10000:
        raise Invalid("Choose an industry and set a wage from 0 to 10,000 coins.")
    if type(positions) is not int or not 1 <= positions <= 100:
        raise Invalid("The first role must offer 1 to 100 positions.")
    log: Log = []
    try:
        with db.app_engine().begin() as conn:
            if not _building(conn, city_id, building_id):
                raise Invalid("That building is outside this city.")
            eligible = conn.execute(text("""SELECT 1 FROM buildings b JOIN building_types t USING (building_type_id)
                                          WHERE b.building_id = :site AND t.category IN ('business', 'farm')"""),
                                    {"site": building_id}).scalar()
            if not eligible:
                raise Invalid("Select a commercial or farm building.")
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            biz = _run(conn, log, """INSERT INTO businesses (building_id, name, industry, opened_day)
                                    VALUES (:site, :name, :industry, :day)""",
                       {"site": building_id, "name": name, "industry": industry, "day": day}).lastrowid
            _run(conn, log, "INSERT INTO bank_accounts (business_id, account_type) VALUES (:biz, 'business')", {"biz": biz})
            _run(conn, log, """INSERT INTO job_roles (business_id, title, wage_coins, slots)
                              VALUES (:biz, :title, :wage, :slots)""",
                 {"biz": biz, "title": first_job, "wage": wage, "slots": positions})
    except IntegrityError:
        raise Invalid("This location already has a registered business.")
    return biz, log


def homes_without_households(user: User, city_id: int) -> list[dict]:
    require(user, "read", city_id)
    return db.rows("""SELECT v.building_id, v.building_name, v.district_name FROM v_buildings v
                      LEFT JOIN households h ON h.building_id = v.building_id
                      WHERE v.city_id = :city AND v.housing_capacity > 0 AND h.household_id IS NULL
                      ORDER BY v.building_name""", {"city": city_id})


def register_household(user: User, city_id: int, building_id: int, name: str) -> Log:
    require(user, "create", city_id, writing=True)
    name, log = _name(name, "Household name", 80), []
    with db.app_engine().begin() as conn:
        if not _building(conn, city_id, building_id):
            raise Invalid("That building is outside this city.")
        available = conn.execute(text("""SELECT v.housing_capacity FROM v_buildings v
                                        LEFT JOIN households h ON h.building_id = v.building_id
                                        WHERE v.building_id = :site AND h.household_id IS NULL"""),
                                 {"site": building_id}).scalar()
        if not available:
            raise Invalid("Choose a home with no existing household.")
        _run(conn, log, "INSERT INTO households (building_id, name) VALUES (:site, :name)", {"site": building_id, "name": name})
    return log


def grant_business_funds(user: User, city_id: int, business_id: int, amount: int, operation: str) -> Log:
    require(user, "create", city_id, writing=True)
    if type(amount) is not int or not 1 <= amount <= 100_000:
        raise Invalid("Enter a grant from 1 to 100,000 coins.")
    suffix, log = _operation_suffix(operation), []
    with db.app_engine().begin() as conn:
        conn.execute(text("SELECT city_id FROM cities WHERE city_id = :city FOR UPDATE"), {"city": city_id}).scalar_one()
        if not _business_in_city(conn, city_id, business_id):
            raise Invalid("That business is outside this city.")
        p = {"biz": business_id}
        recipient = conn.execute(text("""SELECT a.account_id, a.balance_coins, b.name FROM bank_accounts a
                                         JOIN businesses b ON b.business_id = a.business_id
                                         WHERE a.business_id = :biz AND a.account_type = 'business'
                                         ORDER BY a.account_id LIMIT 1 FOR UPDATE"""), p).mappings().first()
        if not recipient:
            raise Invalid("This business needs an account before it can receive a grant.")
        memo = f"Business grant #{business_id}: {recipient['name'][:68]}{suffix}"
        if _existing_order(conn, city_id, suffix, memo, amount):
            return log
        if recipient["balance_coins"] + amount > MAX_SIGNED_INT:
            raise Invalid("The business account cannot hold that grant.")
        _pay_from_treasury(conn, log, city_id, amount, "grant", memo, recipient=recipient["account_id"])
        _run(conn, log, "UPDATE bank_accounts SET balance_coins = balance_coins + :amount WHERE account_id = :id",
             {"amount": amount, "id": recipient["account_id"]})
    return log
