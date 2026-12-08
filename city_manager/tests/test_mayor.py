"""The mayor's dashboard: the rules in core/mayor.py (no database) and the page itself (against the test database)."""
import pytest

from core import mayor


def city(**over):
    base = {"population": 20, "employed": 20, "unemployed": 0, "homeless": 0, "capacity": 30, "housed": 20, "open_jobs": 0, "businesses": 4, "losing": [],
            "treasury": 500, "treasury_per_day": 10.0, "avg_happiness": 80.0, "unhappy": 0, "resources": []}
    base.update(over)
    return base


def titles(s):
    return [a.title for a in mayor.alerts(s)]


def test_a_healthy_city_is_all_clear_and_thriving():
    found = mayor.alerts(city())
    assert [a.severity for a in found] == ["good"]
    assert mayor.scores(city())["label"] == "Thriving"


def test_unemployment_levels():
    assert "High unemployment" in titles(city(employed=17, unemployed=3))                                  # 15%: warning
    found = mayor.alerts(city(employed=10, unemployed=10))                                                 # 50%: critical
    assert found[0].severity == "critical" and found[0].page == "businesses"                               # no open jobs: open a business
    assert mayor.alerts(city(employed=10, unemployed=10, open_jobs=4))[0].page == "guinea-pigs"           # open jobs: match pigs
    assert titles(city(employed=19, unemployed=1, open_jobs=2)) == ["Jobs and job seekers can be matched"]


def test_treasury_runway():
    soon = mayor.alerts(city(treasury=20, treasury_per_day=-10.0))[0]
    assert soon.severity == "critical" and "2 day" in soon.detail
    assert mayor.alerts(city(treasury=60, treasury_per_day=-10.0))[0].severity == "warning"
    assert "The treasury is shrinking" not in titles(city(treasury=100, treasury_per_day=-1.0))             # 100 days of money
    assert "The treasury is shrinking" not in titles(city(treasury_per_day=None))                          # not enough history


def test_housing_businesses_resources_and_happiness():
    assert "Housing is nearly full" in titles(city(housed=29, capacity=30))
    assert "Pigs without a home" in titles(city(homeless=2))
    losing = [{"business_name": "Hay Hut", "profit_coins": -40}, {"business_name": "Cafe", "profit_coins": -5}]
    found = {a.title: a for a in mayor.alerts(city(losing=losing))}
    assert "2 of 4 businesses are losing money" in found and "Hay Hut (-40)" in found["2 of 4 businesses are losing money"].detail
    hay = {"resource": "Hay", "quantity": 8.0, "unit": "bales", "net_per_day": -4.0}
    assert mayor.alerts(city(resources=[hay]))[0].severity == "critical"                                   # 8 / 4 = 2 days left (< 3)
    assert mayor.alerts(city(resources=[{**hay, "quantity": 24.0}]))[0].severity == "warning"              # 6 days left (< 7)
    assert "Hay is running down" not in titles(city(resources=[{**hay, "quantity": 100.0}]))               # 25 days left
    assert "Out of hay" in titles(city(resources=[{**hay, "quantity": 0.0}]))
    assert "Unhappy pigs" in titles(city(unhappy=3))


def test_alerts_are_sorted_most_urgent_first():
    found = mayor.alerts(city(employed=10, unemployed=10, homeless=1, treasury=20, treasury_per_day=-10.0))
    order = [mayor.SEVERITY_ORDER[a.severity] for a in found]
    assert order == sorted(order) and found[0].severity == "critical"


def test_scores_skip_parts_with_no_data_and_stay_in_range():
    empty = mayor.scores(city(population=0, employed=0, businesses=0, avg_happiness=0))
    assert set(empty["parts"]) == {"Treasury"} and 0 <= empty["overall"] <= 100
    bad = mayor.scores(city(employed=0, unemployed=20, homeless=20, avg_happiness=10, losing=[{}] * 4, treasury=0, treasury_per_day=-5.0))
    assert bad["overall"] < 40 and bad["label"] == "Struggling"


@pytest.mark.parametrize("stock,change,expected", [(10, -5, 2.0), (10, 0, None), (10, 3, None), (10, None, None), (-4, -2, 0.0)])
def test_runway_days(stock, change, expected):
    assert mayor.runway_days(stock, change) == expected


def test_dashboard_data_matches_the_database(users):
    from views import overview
    d = overview.load(1)
    snap = overview.snapshot(d)
    assert snap["population"] == 18 and snap["employed"] == 15 and snap["unemployed"] == 3     # same as v_employment_summary for the sample city
    assert snap["treasury"] == int(d["info"]["treasury_coins"])
    assert snap["businesses"] == len(d["biz"]) and len(snap["losing"]) == int((d["biz"]["profit_coins"] < 0).sum())
    assert mayor.alerts(snap) and 0 <= mayor.scores(snap)["overall"] <= 100


def test_dashboard_page_renders_for_every_city_and_role(users):
    from pathlib import Path

    from streamlit.testing.v1 import AppTest

    from core import auth
    app = str(Path(__file__).resolve().parents[1] / "app.py")
    for role in ("admin", "player"):
        for city in auth.cities_for(users[role]):
            at = AppTest.from_file(app, default_timeout=90)
            at.session_state["user"] = users[role]
            at.session_state["city_id"] = city["city_id"]
            at.run()
            assert not at.exception, (role, city["name"], [e.value for e in at.exception])
            assert any(f"<h1>Town Hall · {city['name']}</h1>" in m.value for m in at.markdown), (role, city["name"])
            assert any("Priority queue" in heading.value for heading in at.subheader)


def test_town_hall_housing_approval_checks_quote_and_permissions(fresh, users):
    from core import auth, crud, db

    admin = users["admin"]
    city = 2
    original = crud.treasury(admin, city)
    home = db.one("""SELECT v.building_id, v.level, v.housing_capacity, bt.base_cost
                     FROM v_buildings v JOIN buildings b ON b.building_id = v.building_id
                     JOIN building_types bt ON bt.building_type_id = b.building_type_id
                     WHERE v.city_id = :city AND v.housing_capacity > 0 AND v.level < v.max_level
                     ORDER BY v.building_id LIMIT 1""", {"city": city})
    level, building = home["level"], home["building_id"]
    with pytest.raises(auth.NotAllowed):
        crud.update_building(admin, 1, building, None, True, expected_level=level)
    cost = home["base_cost"] * level
    crud.update_building(admin, city, building, None, True, expected_level=level)
    with pytest.raises(crud.Invalid, match="changed since the quote"):
        crud.update_building(admin, city, building, None, True, expected_level=level)
    assert crud.treasury(admin, city) == original - cost
    updated = db.one("SELECT level, housing_capacity FROM v_buildings WHERE building_id = :id", {"id": building})
    assert updated == {"level": level + 1, "housing_capacity": home["housing_capacity"] * (level + 1) // level}


def test_full_town_actions_update_inventory_jobs_housing_and_treasury(fresh, users):
    from concurrent.futures import ThreadPoolExecutor
    from uuid import uuid4
    from core import auth, crud, db

    admin, player = users["admin"], users["player"]
    town, protected = 2, 1
    treasury = crud.treasury(admin, town)
    hay = next(row for row in crud.supply_catalog(admin, town) if row["code"] == "hay")
    operation = str(uuid4())
    with pytest.raises(auth.NotAllowed):
        crud.buy_city_supplies(admin, protected, "hay", 1, operation)
    with pytest.raises(auth.NotAllowed):
        crud.buy_city_supplies(player, town, "hay", 1, operation)
    with pytest.raises(crud.Invalid):
        crud.buy_city_supplies(admin, town, "hay", 100, operation)

    with ThreadPoolExecutor(max_workers=2) as pool:
        writes = list(pool.map(lambda _: crud.buy_city_supplies(admin, town, "hay", 1, operation), range(2)))
    assert sum(bool(log) for log in writes) == 1
    assert crud.treasury(admin, town) == treasury - hay["price"]
    assert next(row["stock"] for row in crud.supply_catalog(admin, town) if row["code"] == "hay") == hay["stock"] + hay["bundle"]

    site = crud.business_sites(admin, town)[0]["building_id"]
    with pytest.raises(crud.Invalid):
        crud.register_business(admin, town, 1, "Wrong city", "food", "Cook", 5, 1)
    biz, _ = crud.register_business(admin, town, site, "First Harvest", "agriculture", "Grower", 8, 2)
    assert any(row["business_id"] == biz and row["open_positions"] == 2 for row in crud.list_businesses(admin, town))
    with pytest.raises(crud.Invalid, match="already"):
        crud.register_business(admin, town, site, "Duplicate", "food", "Cook", 5, 1)

    grant_id = str(uuid4())
    crud.grant_business_funds(admin, town, biz, 8, grant_id)
    assert not crud.grant_business_funds(admin, town, biz, 8, grant_id)
    assert crud.business_detail(admin, town, biz)["balance"] == 8
    assert crud.treasury(admin, town) == treasury - hay["price"] - 8

    district = crud.districts(admin, town)[0]["district_id"]
    home_type = next(row for row in crud.building_types() if row["category"] == "home")
    home, _ = crud.create_building(admin, town, district, home_type["building_type_id"], "New Cottage", 30, 30)
    crud.register_household(admin, town, home, "New Neighbors")
    assert any(row["household_name"] == "New Neighbors" for row in crud.housing_options(admin, town))
    assert db.one("SELECT COUNT(*) AS n FROM households WHERE building_id = :id", {"id": home})["n"] == 1
    with pytest.raises(crud.Invalid):
        crud.register_household(admin, town, home, "Duplicate")
