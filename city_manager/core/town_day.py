"""Set visitor taxes and settle one reproducible City Manager simulation day."""
from collections import defaultdict

from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from . import auth, crud, db

TAX_RATES = (0, 5, 10, 15, 20)
# Production per building level and resident demand per unit.
RESOURCES = {"hay": ("hayfield", 4, 3), "water": ("watertower", 5, 2), "veg": ("garden", 3, 4)}


def _rows(conn, sql, **params):
    return conn.execute(text(sql), params).mappings().all()


def _exec(conn, sql, **params):
    return conn.execute(text(sql), params)


def _locked_town(conn, city_id):
    row = _rows(conn, "SELECT current_day, is_demo FROM cities WHERE city_id=:city FOR UPDATE", city=city_id)
    if not row or not row[0]["is_demo"]:
        raise auth.NotAllowed("Only demo cities can advance or change tax policy.")
    return int(row[0]["current_day"])


def _rate(conn, city_id):
    value = _exec(conn, "SELECT visitor_tax_pct FROM city_mayor_policies WHERE city_id=:city", city=city_id).scalar()
    return int(value or 0)


def policy(user, city_id):
    auth.require(user, "read", city_id)
    with db.app_engine().connect() as conn:
        return _rate(conn, city_id)


def set_tax(user, city_id, rate):
    auth.require(user, "update", city_id, writing=True)
    if type(rate) is not int or rate not in TAX_RATES:
        raise crud.Invalid("Choose a visitor tax rate of 0%, 5%, 10%, 15% or 20%.")
    with db.app_engine().begin() as conn:
        _locked_town(conn, city_id)
        _exec(conn, """INSERT INTO city_mayor_policies (city_id, visitor_tax_pct, updated_by)
                       VALUES (:city, :rate, :actor)
                       ON DUPLICATE KEY UPDATE visitor_tax_pct=:rate, updated_by=:actor""",
              city=city_id, rate=rate, actor=user.player_id)


def tariff(pretax_coins, rate):
    return (pretax_coins * rate + 50) // 100


def visitor_demand(population, staff, rate):
    demand = min(population, 20) + 3 * staff
    return demand, (demand * (100 - rate)) // 100


def _ledger(conn, day, source, destination, kind, amount, memo):
    if not amount:
        return
    if source:
        _exec(conn, "UPDATE bank_accounts SET balance_coins=balance_coins-:amount WHERE account_id=:id",
              amount=amount, id=source)
    if destination:
        _exec(conn, "UPDATE bank_accounts SET balance_coins=balance_coins+:amount WHERE account_id=:id",
              amount=amount, id=destination)
    _exec(conn, """INSERT INTO transactions (from_account_id,to_account_id,txn_type,amount_coins,game_day,memo)
                   VALUES (:src,:dst,:kind,:amount,:day,:memo)""",
          src=source, dst=destination, kind=kind, amount=amount, day=day, memo=memo)


def _supply_day(conn, city_id, day, population, buildings):
    results = []
    for resource in _rows(conn, "SELECT resource_id, code FROM resources ORDER BY resource_id"):
        code, resource_id = resource["code"], resource["resource_id"]
        if code not in RESOURCES:
            continue
        producer_type, output, consumers_per_unit = RESOURCES[code]
        produced = sum(b["level"] * output for b in buildings if b["code"] == producer_type)
        previous = _exec(conn, """SELECT quantity FROM city_resource_stocks WHERE city_id=:city AND resource_id=:res FOR UPDATE""",
                         city=city_id, res=resource_id).scalar() or 0
        needed = (population + consumers_per_unit - 1) // consumers_per_unit
        used = min(previous + produced, needed)
        end = previous + produced - used
        if end > crud.MAX_SIGNED_INT:
            raise crud.Invalid(f"The {code} stock register is full.")
        _exec(conn, """INSERT INTO city_resource_stocks (city_id, resource_id, quantity)
                       VALUES (:city,:res,:stock) ON DUPLICATE KEY UPDATE quantity=:stock""",
              city=city_id, res=resource_id, stock=end)
        for building in buildings:
            if building["code"] == producer_type:
                _exec(conn, """INSERT INTO resource_movements (building_id,resource_id,movement_type,quantity,game_day)
                               VALUES (:building,:res,'production',:quantity,:day)""",
                      building=building["building_id"], res=resource_id, quantity=building["level"] * output, day=day)
        # Citywide consumption is attributed to the Town Hall, or the first home if a hall is absent.
        site = next((b for b in buildings if b["code"] == "townhall"), None)
        site = site or next((b for b in buildings if b["category"] == "home"), None)
        if used and site:
            _exec(conn, """INSERT INTO resource_movements (building_id,resource_id,movement_type,quantity,game_day)
                           VALUES (:building,:res,'consumption',:quantity,:day)""",
                  building=site["building_id"], res=resource_id, quantity=used, day=day)
        results.append(dict(res=resource_id, before=previous, produced=produced, consumed=used, unmet=needed-used, after=end))
    return results


def _accounts(conn, city_id):
    rows = _rows(conn, """
        SELECT a.account_id,a.balance_coins,a.citizen_id,a.business_id,a.treasury_city_id,a.account_type
        FROM bank_accounts a LEFT JOIN citizens z ON z.citizen_id=a.citizen_id
        LEFT JOIN businesses b ON b.business_id=a.business_id
        LEFT JOIN buildings s ON s.building_id=b.building_id
        LEFT JOIN districts d ON d.district_id=s.district_id
        LEFT JOIN islands i ON i.island_id=d.island_id
        WHERE a.treasury_city_id=:city OR z.city_id=:city OR i.city_id=:city
        ORDER BY a.account_id FOR UPDATE OF a
    """, city=city_id)
    return [dict(r) for r in rows]


def _business_day(conn, city_id, day, rate, population, treasury, accounts):
    towns_businesses = _rows(conn, """SELECT v.business_id,v.business_name,v.open_positions,z.citizen_id AS resident_owner
                                     FROM v_businesses v JOIN businesses b USING (business_id)
                                     LEFT JOIN citizens z ON z.citizen_id=b.owner_citizen_id AND z.city_id=v.city_id
                                     WHERE v.city_id=:city ORDER BY v.business_id""", city=city_id)
    products = defaultdict(list)
    for row in _rows(conn, """SELECT p.business_id,p.product_id,p.stock_qty,p.price_coins FROM products p
                              JOIN v_businesses b ON b.business_id=p.business_id WHERE b.city_id=:city
                              ORDER BY p.product_id FOR UPDATE OF p""", city=city_id):
        products[row["business_id"]].append(row)
    staff = defaultdict(list)
    for row in _rows(conn, """SELECT b.business_id,e.citizen_id,j.wage_coins FROM employments e
                              JOIN job_roles j ON j.job_role_id=e.job_role_id
                              JOIN v_businesses b ON b.business_id=j.business_id
                              JOIN citizens c ON c.citizen_id=e.citizen_id AND c.city_id=b.city_id
                              WHERE b.city_id=:city AND e.end_day IS NULL AND e.start_day<=:day
                              ORDER BY e.employment_id""", city=city_id, day=day):
        staff[row["business_id"]].append(row)

    business_accounts, wallets = {}, {}
    for account in accounts:
        if account["account_type"] == "business":
            business_accounts.setdefault(account["business_id"], account)
        if account["account_type"] == "checking":
            wallets.setdefault(account["citizen_id"], account["account_id"])

    results, assigned_people = [], set()
    for business in towns_businesses:
        biz_id, name = business["business_id"], business["business_name"]
        workers = staff[biz_id]
        assigned_people.update(worker["citizen_id"] for worker in workers)
        summary = dict(biz=biz_id, assigned=len(workers), paid=0, wages=0, sales=0, sold=0, tax=0, declines=0, shortages=0)
        account = business_accounts.get(biz_id)
        coverage = len(workers) or int(business["resident_owner"] is not None)
        if account and coverage:
            total, allowed = visitor_demand(population, coverage, rate)
            catalog = products[biz_id]
            available = sum(p["stock_qty"] for p in catalog)
            summary["declines"] = min(total, available) - min(allowed, available)
            to_sell = min(allowed, available)
            summary["shortages"] = allowed - to_sell if catalog else 0
            for item in catalog:
                sold = min(item["stock_qty"], to_sell)
                if not sold:
                    continue
                _exec(conn, "UPDATE products SET stock_qty=stock_qty-:sold WHERE product_id=:id",
                      sold=sold, id=item["product_id"])
                to_sell -= sold
                summary["sold"] += sold
                summary["sales"] += sold * item["price_coins"]
            summary["tax"] = tariff(summary["sales"], rate)
            shop = account["account_id"]
            _ledger(conn, day, None, shop, "purchase", summary["sales"], f"Visitor sales: {name}")
            _ledger(conn, day, None, treasury, "tax", summary["tax"], f"Visitor sales tax: {name}")
            funds = account["balance_coins"] + summary["sales"]
            for worker in workers:
                citizen, wage = worker["citizen_id"], worker["wage_coins"]
                if wage <= 0 or funds < wage:
                    continue
                if citizen not in wallets:
                    wallets[citizen] = _exec(conn, "INSERT INTO bank_accounts (citizen_id,account_type) VALUES (:citizen,'checking')",
                                             citizen=citizen).lastrowid
                _ledger(conn, day, shop, wallets.get(citizen), "wage", wage, f"Daily shift: {name}")
                funds -= wage
                summary["wages"] += wage
                summary["paid"] += 1
        results.append(summary)
    return results, len(assigned_people), sum(max(0, b["open_positions"]) for b in towns_businesses)


def advance_day(user, city_id, expected_day):
    """Transactionally record one day. A stale click cannot advance a second day."""
    auth.require(user, "update", city_id, writing=True)
    try:
        with db.app_engine().begin() as conn:
            current = _locked_town(conn, city_id)
            if current != expected_day:
                raise crud.Invalid("This town already advanced. Review the latest day before continuing.")
            day, rate = current + 1, _rate(conn, city_id)
            if day > crud.MAX_SIGNED_INT:
                raise crud.Invalid("This town has reached the simulation day limit.")
            if _exec(conn, "SELECT 1 FROM city_daily_stats WHERE city_id=:city AND game_day=:day",
                     city=city_id, day=day).scalar():
                raise crud.Invalid("The next day already has a snapshot. The existing history was preserved.")
            accounts = _accounts(conn, city_id)
            treasury = next((a for a in accounts if a["treasury_city_id"] == city_id), None)
            if not treasury:
                raise crud.Invalid("This city needs a treasury account before advancing.")
            population = _exec(conn, "SELECT COUNT(*) FROM citizens WHERE city_id=:city", city=city_id).scalar()
            buildings = _rows(conn, """SELECT b.building_id,b.level,t.code,t.category FROM buildings b
                                       JOIN building_types t USING (building_type_id)
                                       JOIN districts d USING (district_id) JOIN islands i USING (island_id)
                                       WHERE i.city_id=:city ORDER BY b.building_id""", city=city_id)
            supplies = _supply_day(conn, city_id, day, population, buildings)
            shops, assigned, vacancies = _business_day(conn, city_id, day, rate, population, treasury["account_id"], accounts)
            totals = {key: sum(b[key] for b in shops) for key in ("paid","wages","sales","sold","tax","declines")}
            balance = treasury["balance_coins"] + totals["tax"]
            _exec(conn, """INSERT INTO city_daily_stats (city_id,game_day,population,employed,treasury_coins)
                           VALUES (:city,:day,:population,:assigned,:balance)""",
                  city=city_id, day=day, population=population, assigned=assigned, balance=balance)
            _exec(conn, """INSERT INTO city_mayor_days (city_id,game_day,advanced_by,visitor_tax_pct,tax_coins,treasury_before,
                           treasury_after,assigned_jobs,open_jobs,paid_shifts,wages_paid,sales_coins,units_sold,tax_declines)
                           VALUES (:city,:day,:actor,:rate,:tax,:before,:balance,:assigned,:vacancies,:paid,:wages,:sales,:sold,:declines)""",
                  city=city_id, day=day, actor=user.player_id, rate=rate, before=treasury["balance_coins"],
                  balance=balance, assigned=assigned, vacancies=vacancies, **totals)
            for resource in supplies:
                _exec(conn, """INSERT INTO city_mayor_day_supplies (city_id,game_day,resource_id,stock_before,production,consumption,unmet,stock_after)
                               VALUES (:city,:day,:res,:before,:produced,:consumed,:unmet,:after)""", city=city_id, day=day, **resource)
            for shop in shops:
                _exec(conn, """INSERT INTO city_mayor_day_businesses (city_id,game_day,business_id,assigned_jobs,paid_shifts,
                               wages_paid,sales_coins,units_sold,tax_coins,tax_declines,supply_declines)
                               VALUES (:city,:day,:biz,:assigned,:paid,:wages,:sales,:sold,:tax,:declines,:shortages)""",
                      city=city_id, day=day, **shop)
            _exec(conn, "UPDATE cities SET current_day=:day WHERE city_id=:city", day=day, city=city_id)
            return day
    except DBAPIError as error:
        if getattr(error.orig, "errno", None) in (1205, 1213):
            raise crud.Invalid("The town was busy. No day was advanced. Try again.") from error
        raise


def history(user, city_id):
    auth.require(user, "read", city_id)
    return db.rows("""SELECT game_day,visitor_tax_pct,tax_coins,treasury_before,treasury_after,assigned_jobs,open_jobs,
                     paid_shifts,wages_paid,sales_coins,units_sold,tax_declines FROM city_mayor_days
                     WHERE city_id=:city ORDER BY game_day DESC LIMIT 30""", {"city":city_id})


def details(user, city_id, day):
    auth.require(user, "read", city_id)
    p = {"city":city_id,"day":day}
    supplies = db.rows("""SELECT r.name AS resource,r.unit,s.stock_before,s.production,s.consumption,s.unmet,s.stock_after
                          FROM city_mayor_day_supplies s JOIN resources r USING (resource_id)
                          WHERE s.city_id=:city AND s.game_day=:day ORDER BY r.name""", p)
    shops = db.rows("""SELECT b.name AS business,s.assigned_jobs,s.paid_shifts,s.wages_paid,s.sales_coins,s.units_sold,
                       s.tax_coins,s.tax_declines,s.supply_declines FROM city_mayor_day_businesses s JOIN businesses b USING (business_id)
                       WHERE s.city_id=:city AND s.game_day=:day ORDER BY b.name""", p)
    return supplies, shops
