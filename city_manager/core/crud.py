"""Create, read, update and delete for guinea pigs and buildings.

Every function:
  * checks the user's role and city access itself (auth.require), and refuses changes outside demo cities;
  * uses bound parameters only (no string-built values), so user input cannot change the SQL;
  * runs multi-step changes in one transaction;
  * returns the SQL it ran, as a list of (statement, parameters), so the app can show it.
"""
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
            room = conn.execute(text("""SELECT b.available_housing FROM households h JOIN v_buildings b ON b.building_id = h.building_id
                                        WHERE h.household_id = :h AND b.city_id = :city"""), {"h": household_id, "city": city_id}).scalar()
            if room is None:
                raise Invalid("That home is not in this city.")
            if room <= 0:
                raise Invalid("That home is full. Upgrade the building or pick another home.")
        _run(conn, log, "UPDATE citizens SET favorite_snack = :snack, happiness = :happy, household_id = :h WHERE citizen_id = :id AND city_id = :city",
             {"snack": snack, "happy": int(happiness), "h": household_id, "id": citizen_id, "city": city_id})
        current = conn.execute(text("SELECT employment_id, job_role_id FROM employments WHERE citizen_id = :id AND end_day IS NULL"), {"id": citizen_id}).mappings().first()
        if (current["job_role_id"] if current else None) != job_role_id:
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            if job_role_id is not None:
                open_slots = conn.execute(text("""SELECT jr.slots - (SELECT COUNT(*) FROM employments e WHERE e.job_role_id = jr.job_role_id AND e.end_day IS NULL)
                                                  FROM job_roles jr JOIN v_businesses biz ON biz.business_id = jr.business_id
                                                  WHERE jr.job_role_id = :j AND biz.city_id = :city"""), {"j": job_role_id, "city": city_id}).scalar()
                if open_slots is None:
                    raise Invalid("That job is not in this city.")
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
    return int(db.one("SELECT treasury_coins FROM v_cities WHERE city_id = :city", {"city": city_id})["treasury_coins"])


def _pay_from_treasury(conn, log: Log, city_id: int, amount: int, kind: str, memo: str) -> None:
    acct = conn.execute(text("SELECT account_id, balance_coins FROM bank_accounts WHERE treasury_city_id = :city FOR UPDATE"), {"city": city_id}).mappings().first()
    if not acct or acct["balance_coins"] < amount:
        raise Invalid(f"The city treasury has {acct['balance_coins'] if acct else 0} coins, but this costs {amount}.")
    day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
    _run(conn, log, "UPDATE bank_accounts SET balance_coins = balance_coins - :amt WHERE account_id = :a", {"amt": amount, "a": acct["account_id"]})
    _run(conn, log, "INSERT INTO transactions (from_account_id, txn_type, amount_coins, game_day, memo) VALUES (:a, :kind, :amt, :day, :memo)",
         {"a": acct["account_id"], "kind": kind, "amt": amount, "day": day, "memo": memo[:160]})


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


def update_building(user: User, city_id: int, building_id: int, new_name: str, upgrade: bool) -> Log:
    """Renames and/or upgrades one level. An upgrade costs base cost x current level, paid from the treasury."""
    require(user, "update", city_id, writing=True)
    new_name, log = _name(new_name, "Name", 80), []
    with db.app_engine().begin() as conn:
        b = _building(conn, city_id, building_id)
        if not b:
            raise Invalid("That building is not in this city.")
        if new_name != b["name"]:
            _run(conn, log, "UPDATE buildings SET name = :name WHERE building_id = :b", {"name": new_name, "b": building_id})
        if upgrade:
            if b["level"] >= b["max_level"]:
                raise Invalid(f"{b['name']} is already at its top level ({b['max_level']}).")
            cost = int(b["base_cost"]) * int(b["level"])
            day = conn.execute(text("SELECT current_day FROM cities WHERE city_id = :city"), {"city": city_id}).scalar_one()
            _pay_from_treasury(conn, log, city_id, cost, "upgrade", f"Upgrade {new_name} to level {b['level'] + 1}")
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
