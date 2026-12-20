from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import text

from core import auth, crud, db, town_day


def test_tax_policy_validates_city_permissions_and_rate(fresh, users):
    admin, visitor = users["admin"], users["player"]
    assert town_day.policy(admin, 2) == 0
    with pytest.raises(auth.NotAllowed):
        town_day.set_tax(admin, 1, 20)
    with pytest.raises(auth.NotAllowed):
        town_day.advance_day(visitor, 2, 3)
    with pytest.raises(crud.Invalid):
        town_day.set_tax(admin, 2, 7)
    town_day.set_tax(admin, 2, 20)
    assert town_day.policy(admin, 2) == 20
    assert town_day.policy(admin, 3) == 0


def test_advancing_day_reconciles_sales_tax_payroll_and_stock(fresh, users):
    admin = users["admin"]
    city = 2
    start = db.one("SELECT current_day FROM cities WHERE city_id=2")["current_day"]
    before = crud.treasury(admin, city)
    town_day.set_tax(admin, city, 20)
    resident = crud.get_citizen(admin, city, 19)
    crud.update_citizen(admin, city, 19, resident["favorite_snack"], resident["happiness"], resident["household_id"], 15)

    def attempt(_):
        try:
            return town_day.advance_day(admin, city, start)
        except crud.Invalid as error:
            assert "already advanced" in str(error)
            return None

    with ThreadPoolExecutor(max_workers=2) as executor:
        assert sorted(x for x in executor.map(attempt, (1, 2)) if x) == [start + 1]

    [turn] = town_day.history(admin, city)
    supplies, shops = town_day.details(admin, city, start + 1)
    assert turn["treasury_before"] == before
    assert turn["tax_coins"] > 0 and turn["tax_declines"] > 0 and turn["sales_coins"] > 0
    assert turn["paid_shifts"] > 0 and turn["wages_paid"] > 0
    assert before + turn["tax_coins"] == turn["treasury_after"] == crud.treasury(admin, city)
    assert len(supplies) == 3
    assert all(row["stock_before"] + row["production"] == row["consumption"] + row["stock_after"] for row in supplies)
    assert any(row["production"] > 0 for row in supplies)
    assert all(turn[key] == sum(b[key] for b in shops) for key in ["tax_coins", "sales_coins", "wages_paid", "units_sold", "tax_declines"])
    row = db.one("""SELECT treasury_coins,employed FROM city_daily_stats WHERE city_id=:city AND game_day=:day""",
                 {"city": city, "day": start + 1})
    assert row == {"treasury_coins": turn["treasury_after"], "employed": turn["assigned_jobs"]}

    town_day.set_tax(admin, city, 0)
    assert town_day.advance_day(admin, city, start + 1) == start + 2
    newer, older = town_day.history(admin, city)
    assert newer["visitor_tax_pct"] == newer["tax_coins"] == 0
    assert older["visitor_tax_pct"] == 20
    assert newer["units_sold"] > older["units_sold"]


def test_settlement_failure_rolls_back_everything(monkeypatch, fresh, users):
    admin = users["admin"]
    baseline = crud.supply_catalog(admin, 2)
    amount = crud.treasury(admin, 2)
    original = town_day._business_day

    def fail_after_sales(*args):
        original(*args)
        raise crud.Invalid("Test interruption")

    monkeypatch.setattr(town_day, "_business_day", fail_after_sales)
    with pytest.raises(crud.Invalid, match="Test interruption"):
        town_day.advance_day(admin, 2, 3)
    assert crud.supply_catalog(admin, 2) == baseline
    assert crud.treasury(admin, 2) == amount
    assert not town_day.history(admin, 2)
    assert db.one("SELECT current_day FROM cities WHERE city_id=2")["current_day"] == 3
    with db.app_engine().connect() as conn:
        assert conn.execute(text("SELECT COUNT(*) FROM city_daily_stats WHERE city_id=2 AND game_day=4")).scalar() == 0
