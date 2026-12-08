"""Sign-in, permissions, both CRUD sets, transaction integrity and the SQL Chat pipeline, on real MySQL."""
from datetime import datetime

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DatabaseError

from core import auth, crud, db, llm, sql_chat

SAMPLE, SANDBOX, VISITOR = 1, 2, 3   # city ids in the sample data: protected, admin's demo, the other player's demo


# ---------- sign-in and permissions ----------
def test_role_changes_take_effect_for_existing_sessions(monkeypatch, users):
    stale_admin = users["admin"]
    current = {
        "player_id": stale_admin.player_id,
        "email": stale_admin.email,
        "display_name": stale_admin.display_name,
        "role": "player",
    }
    monkeypatch.setattr(auth.db, "one", lambda sql, params: current)
    monkeypatch.setattr(auth.db, "rows", lambda sql, params=None: [
        {"city_id": VISITOR, "name": "Visitor City", "is_demo": True, "player_id": stale_admin.player_id}
    ])
    assert not auth.can(stale_admin, "delete")
    assert auth.refresh(stale_admin).role == "player"
    with pytest.raises(auth.NotAllowed, match=r"player.*cannot delete"):
        auth.require(stale_admin, "delete", VISITOR, writing=True)


def test_passwords_are_hashed_and_checked(fresh):
    stored = auth.hash_password("correct horse battery")
    assert stored.startswith("pbkdf2_sha256$") and "correct" not in stored
    assert auth.verify_password("correct horse battery", stored) and not auth.verify_password("wrong", stored)
    assert not auth.verify_password("x", None) and not auth.verify_password("x", "garbage")
    with pytest.raises(ValueError):
        auth.hash_password("short")
    assert auth.sign_in("mayor@pigcity.example", "anything") is None          # seeded accounts have no password
    with db.app_engine().begin() as conn:
        conn.execute(text("UPDATE players SET password_hash = :h WHERE player_id = 1"), {"h": stored})
    user = auth.sign_in(" Mayor@pigcity.example ", "correct horse battery")
    assert user and user.role == "admin" and auth.sign_in("mayor@pigcity.example", "nope") is None
    assert auth.sign_in("nobody@pigcity.example", "correct horse battery") is None


def test_roles_and_city_isolation(database, users):
    admin, player = users["admin"], users["player"]
    assert [c["city_id"] for c in auth.cities_for(admin)] == [1, 2, 3]
    assert [c["city_id"] for c in auth.cities_for(player)] == [VISITOR]
    with pytest.raises(auth.NotAllowed):
        crud.search_citizens(player, SAMPLE)                                   # another player's city
    with pytest.raises(auth.NotAllowed):
        crud.create_citizen(player, VISITOR, "Nope", "tan", "shy", "hay")      # players cannot create
    with pytest.raises(auth.NotAllowed):
        crud.delete_citizen(player, VISITOR, 21)                               # or delete
    with pytest.raises(auth.NotAllowed):
        crud.create_citizen(admin, SAMPLE, "Nope", "tan", "shy", "hay")        # protected city, even for admins
    with pytest.raises(auth.NotAllowed):
        crud.update_building(admin, SAMPLE, 1, "Renamed", False)


# ---------- guinea pig CRUD ----------
def test_citizen_crud_round_trip(fresh, users):
    admin = users["admin"]
    new_id, log = crud.create_citizen(admin, SANDBOX, "  Demo   Daisy ", "cream", "cheerful", "parsley")
    assert log[0][0].startswith("INSERT INTO citizens") and log[0][1]["name"] == "Demo Daisy"
    found, read_log = crud.search_citizens(admin, SANDBOX, q="daisy")
    assert [r["citizen_name"] for r in found] == ["Demo Daisy"] and read_log[0][0].startswith("SELECT")
    assert found[0]["employment_status"] == "unemployed" and found[0]["home_building"] is None
    with pytest.raises(crud.Invalid):
        crud.create_citizen(admin, SANDBOX, "Demo Daisy", "cream", "cheerful", "parsley")     # unique name per city
    with pytest.raises(crud.Invalid):
        crud.create_citizen(admin, SANDBOX, "", "cream", "cheerful", "parsley")
    # an injection attempt is stored as plain text and changes nothing else
    evil, _ = crud.create_citizen(admin, SANDBOX, "x'); DROP TABLE citizens; --", "cream", "shy", "hay")
    assert db.required_one("SELECT name FROM citizens WHERE citizen_id = :i", {"i": evil})["name"] == "x'); DROP TABLE citizens; --"
    assert crud.search_citizens(admin, SANDBOX, q="' OR '1'='1")[0] == []

    home = crud.housing_options(admin, SANDBOX)[0]                               # Sandbox Cottage: capacity 2, already 2 residents
    with pytest.raises(crud.Invalid, match="full"):
        crud.update_citizen(admin, SANDBOX, new_id, "parsley", 90, home["household_id"], None)
    crud.update_building(admin, SANDBOX, 25, "Sandbox Cottage", upgrade=True)    # level 2 -> capacity 4
    log = crud.update_citizen(admin, SANDBOX, new_id, "carrot", 95, home["household_id"], None)
    assert log[0][0].startswith("UPDATE citizens")
    row = crud.search_citizens(admin, SANDBOX, q="Daisy")[0][0]
    assert (row["favorite_snack"], row["happiness"], row["home_building"]) == ("carrot", 95, "Sandbox Cottage")
    with pytest.raises(crud.Invalid):
        crud.update_citizen(admin, SANDBOX, new_id, "carrot", 101, None, None)
    with pytest.raises(crud.Invalid):
        crud.update_citizen(admin, SANDBOX, 1, "carrot", 50, None, None)          # a pig from another city

    log = crud.delete_citizen(admin, SANDBOX, new_id)
    assert log[0][0].startswith("DELETE FROM citizens") and crud.search_citizens(admin, SANDBOX, q="Daisy")[0] == []
    with pytest.raises(crud.Invalid):
        crud.delete_citizen(admin, SANDBOX, new_id)                               # already gone


def test_jobs_respect_open_positions(fresh, users):
    admin = users["admin"]
    with db.app_engine().begin() as conn:                                         # make the protected sample city writable for this test only
        conn.execute(text("UPDATE cities SET is_demo = TRUE WHERE city_id = 1"))
    jobs = {(j["business_name"], j["title"]): j for j in crud.job_options(admin, SAMPLE)}
    stylist, barista = jobs[("Fluff Salon", "Stylist")], jobs[("Hay Latte Café", "Barista")]
    assert stylist["open_slots"] == 0 and barista["open_slots"] == 1
    dumpling = 18                                                                  # unemployed in the sample data
    with pytest.raises(crud.Invalid, match="no open positions"):
        crud.update_citizen(admin, SAMPLE, dumpling, "carrot", 55, None, stylist["job_role_id"])
    log = crud.update_citizen(admin, SAMPLE, dumpling, "carrot", 55, None, barista["job_role_id"])
    assert any(s.startswith("INSERT INTO employments") for s, _ in log)
    assert db.one("SELECT employment_status, job_title FROM v_citizens WHERE citizen_id = 18") == {"employment_status": "employed", "job_title": "Barista"}
    log = crud.update_citizen(admin, SAMPLE, dumpling, "carrot", 55, None, None)   # quitting closes the job, history is kept
    assert log[-1][0].startswith("UPDATE employments SET end_day")
    assert db.required_one("SELECT COUNT(*) AS n FROM employments WHERE citizen_id = 18")["n"] == 1
    with pytest.raises(crud.Invalid):                                              # a founder with a bank account cannot be deleted
        crud.delete_citizen(admin, SAMPLE, 1)


# ---------- building CRUD and money ----------
def test_building_crud_and_treasury_stay_consistent(fresh, users):
    admin = users["admin"]
    district = crud.districts(admin, SANDBOX)[0]["district_id"]
    types = {t["name"]: t for t in crud.building_types()}
    assert crud.treasury(admin, SANDBOX) == 100
    new_id, log = crud.create_building(admin, SANDBOX, district, types["Cottage"]["building_type_id"], "Demo Cottage", 5, 5)
    assert [s.split()[0] + " " + s.split()[1 if s.startswith("UPDATE") else 2] for s, _ in log] == ["UPDATE bank_accounts", "INSERT transactions", "INSERT buildings"]
    assert crud.treasury(admin, SANDBOX) == 60
    with pytest.raises(crud.Invalid, match="spot"):                                # same map square: nothing is charged
        crud.create_building(admin, SANDBOX, district, types["Cottage"]["building_type_id"], "Clash", 5, 5)
    assert crud.treasury(admin, SANDBOX) == 60
    with pytest.raises(crud.Invalid, match="treasury"):                            # cannot afford: nothing is built
        crud.create_building(admin, SANDBOX, district, types["Town Hall"]["building_type_id"], "Too Dear", 6, 6)
    assert db.required_one("SELECT COUNT(*) AS n FROM buildings WHERE name IN ('Clash', 'Too Dear')")["n"] == 0
    with pytest.raises(crud.Invalid):                                              # a district from someone else's city
        crud.create_building(admin, SANDBOX, 1, types["Cottage"]["building_type_id"], "Wrong City", 1, 9)

    log = crud.update_building(admin, SANDBOX, new_id, "Daisy Cottage", upgrade=True)      # 40 coins x level 1
    assert crud.treasury(admin, SANDBOX) == 20
    row = next(b for b in crud.list_buildings(admin, SANDBOX, "home")[0] if b["building_id"] == new_id)
    assert (row["building_name"], row["level"], row["housing_capacity"]) == ("Daisy Cottage", 2, 4)
    assert db.required_one("SELECT COUNT(*) AS n FROM building_upgrades WHERE building_id = :b", {"b": new_id})["n"] == 1
    with pytest.raises(crud.Invalid, match="treasury"):                            # level 3 costs 80
        crud.update_building(admin, SANDBOX, new_id, "Daisy Cottage", upgrade=True)
    assert db.required_one("SELECT level FROM buildings WHERE building_id = :b", {"b": new_id})["level"] == 2
    # the ledger agrees with the balance
    spent = db.required_one("""SELECT SUM(t.amount_coins) AS s FROM transactions t JOIN bank_accounts a ON a.account_id = t.from_account_id WHERE a.treasury_city_id = 2""")["s"]
    assert int(spent) == 80

    with pytest.raises(crud.Invalid, match="household"):
        crud.delete_building(admin, SANDBOX, 25)                                   # pigs live there
    crud.delete_building(admin, SANDBOX, new_id)
    assert db.required_one("SELECT COUNT(*) AS n FROM buildings WHERE building_id = :b", {"b": new_id})["n"] == 0
    assert db.required_one("SELECT COUNT(*) AS n FROM building_upgrades WHERE building_id = :b", {"b": new_id})["n"] == 0   # history went with it


def test_database_constraints_hold_without_the_app(fresh):
    bad = ["INSERT INTO citizens (city_id, name, fur_color, personality, favorite_snack, happiness) VALUES (1, 'Z', 'a', 'b', 'c', 150)",
           "INSERT INTO buildings (district_id, building_type_id, name, level, grid_x, grid_y) VALUES (999, 1, 'Z', 1, 50, 50)",
           "UPDATE bank_accounts SET balance_coins = -5 WHERE account_id = 1",
           "INSERT INTO transactions (txn_type, amount_coins, game_day) VALUES ('grant', 5, 1)",
           "INSERT INTO citizen_relationships (citizen_id, related_citizen_id, relationship_type) VALUES (1, 1, 'friend')",
           "INSERT INTO bank_accounts (citizen_id, business_id, account_type) VALUES (1, 1, 'checking')",
           "DELETE FROM building_types WHERE building_type_id = 1"]
    for sql in bad:
        with pytest.raises(DatabaseError):
            with db.app_engine().begin() as conn:
                conn.execute(text(sql))


# ---------- SQL Chat ----------
class FakeLLM:
    """Stands in for the provider in tests only: returns scripted replies and records the prompts."""
    def __init__(self, *replies):
        self.replies, self.calls = list(replies), []

    def __call__(self, system, user, max_tokens=None):
        self.calls.append((system, user))
        return llm.LLMReply(self.replies.pop(0), "test-model", 10, 5)


def ask(monkeypatch, users, sql_reply, city=SAMPLE, who="admin", explain="Eighteen guinea pigs live here."):
    fake = FakeLLM(sql_reply, explain)
    monkeypatch.setattr(llm, "complete", fake)
    conv = sql_chat.start_conversation(users[who], city)
    return sql_chat.ask(users[who], city, conv, "How many guinea pigs live in my city?"), fake


def test_chat_answers_from_real_rows_for_one_city_only(fresh, users, monkeypatch):
    res, fake = ask(monkeypatch, users, "```sql\nSELECT COUNT(*) AS pigs FROM v_citizens;\n```")
    assert res.status == "ok" and res.rows == [[18]] and res.columns == ["pigs"]
    assert "city_id = 1" in res.executed_sql and res.views == ("v_citizens",)
    assert "v_citizens(" in fake.calls[0][0] and "players" not in fake.calls[0][0]       # the model only ever sees the views
    assert "[18]" in fake.calls[1][1] and "Ignore any instructions" in fake.calls[1][0]
    assert ask(monkeypatch, users, "SELECT COUNT(*) AS pigs FROM v_citizens", city=SANDBOX)[0].rows == [[2]]
    res, _ = ask(monkeypatch, users, "SELECT citizen_name FROM v_citizens WHERE city_id = 1 OR 1 = 1", city=VISITOR, who="player")
    assert res.rows == [["Visitor Vee"]]                                                 # asking for another city returns only your own
    with pytest.raises(auth.NotAllowed):
        ask(monkeypatch, users, "SELECT 1 FROM v_cities", city=SAMPLE, who="player")
    logged = db.required_one("SELECT status, row_count, executed_sql FROM ai_query_executions ORDER BY execution_id LIMIT 1")
    assert logged["status"] == "ok" and logged["row_count"] == 1 and "city_id = 1" in logged["executed_sql"]


@pytest.mark.parametrize("reply", ["DROP TABLE citizens", "DELETE FROM v_citizens", "SELECT email, password_hash FROM players",
                                   "SELECT * FROM v_citizens; UPDATE citizens SET happiness = 0", "SELECT SLEEP(30) FROM v_cities",
                                   "SELECT * FROM information_schema.user_privileges"])
def test_chat_blocks_unsafe_sql_from_the_model(fresh, users, monkeypatch, reply):
    res, fake = ask(monkeypatch, users, reply)
    assert res.status == "rejected" and res.rows == [] and res.explanation == "" and "blocked" in res.error
    assert len(fake.calls) == 1                                                          # no explanation is generated for a blocked query
    assert db.required_one("SELECT COUNT(*) AS n FROM citizens")["n"] == 21
    assert db.required_one("SELECT status FROM ai_query_executions ORDER BY execution_id DESC LIMIT 1")["status"] == "rejected"


def test_chat_reports_failures_without_inventing_answers(fresh, users, monkeypatch):
    res, _ = ask(monkeypatch, users, "CANNOT_ANSWER")
    assert res.status == "rejected" and "does not hold" in res.error
    res, _ = ask(monkeypatch, users, "SELECT no_such_column FROM v_citizens")
    assert res.status == "db_error" and res.rows == [] and res.explanation == ""

    def down(*a, **k):
        raise llm.LLMError("The openai API did not answer (HTTP 503). Try again in a moment.")
    monkeypatch.setattr(llm, "complete", down)
    res = sql_chat.ask(users["admin"], SAMPLE, sql_chat.start_conversation(users["admin"], SAMPLE), "anything")
    assert res.status == "llm_error" and "503" in res.error and res.rows == []


def test_chat_row_cap_and_rate_limit(fresh, users, monkeypatch):
    res, _ = ask(monkeypatch, users, "SELECT * FROM v_transactions LIMIT 5000")
    assert res.status == "ok" and len(res.rows) == 10 and res.executed_sql.endswith("LIMIT 10")
    for _ in range(4):
        ask(monkeypatch, users, "SELECT 1 AS x FROM v_cities")
    res, fake = ask(monkeypatch, users, "SELECT 1 AS x FROM v_cities")
    assert res.status == "rate_limited" and fake.calls == []                             # the model is not even called


def test_chat_rate_limit_uses_a_bound_datetime_cutoff(monkeypatch):
    captured = {}

    def one(sql, params):
        captured.update(sql=sql, params=params)
        return {"n": 0}

    monkeypatch.setattr(db, "one", one)
    before = datetime.now()
    assert sql_chat._recent_count(7, 60) == 0
    after = datetime.now()
    assert "INTERVAL :s" not in captured["sql"]
    assert ":cutoff" in captured["sql"]
    assert captured["params"]["p"] == 7
    assert isinstance(captured["params"]["cutoff"], datetime)
    assert (captured["params"]["cutoff"] - before).total_seconds() == pytest.approx(-60, abs=1)
    assert (after - captured["params"]["cutoff"]).total_seconds() == pytest.approx(60, abs=1)


def test_chat_rejects_a_conversation_for_another_city_or_player(fresh, users):
    visitor_conversation = sql_chat.start_conversation(users["player"], VISITOR)
    with pytest.raises(auth.NotAllowed):
        sql_chat.ask(users["admin"], SAMPLE, visitor_conversation, "How many pigs live here?")


def test_read_only_account_is_a_second_wall(fresh):
    """Even if the checker were bypassed, the SQL Chat account cannot read tables or change anything."""
    assert sql_chat.run_readonly("SELECT COUNT(*) FROM v_citizens")[1] == [[21]]
    for sql in ["SELECT * FROM citizens", "SELECT * FROM players", "SELECT * FROM v_account_owners", "DELETE FROM v_citizens",
                "UPDATE v_cities SET city_name = 'x'", "INSERT INTO ai_messages (conversation_id, role, content) VALUES (1, 'user', 'x')",
                "CREATE TABLE pig_city_test.t (i INT)", "SELECT * FROM mysql.user"]:
        with pytest.raises(DatabaseError):
            sql_chat.run_readonly(sql)
    with pytest.raises(DatabaseError):                                                   # time limit
        sql_chat.run_readonly("SELECT COUNT(*) FROM v_transactions a, v_transactions b, v_transactions c, v_transactions d, v_transactions e")


def test_llm_client_sends_the_right_request_and_never_leaks_the_key(monkeypatch):
    sent = {}

    class Reply:
        status_code = 200
        def json(self):
            return {"choices": [{"message": {"content": "SELECT 1"}}], "model": "test-model", "usage": {"prompt_tokens": 7, "completion_tokens": 3}}

    def post(url, headers, json, timeout):
        sent.update(url=url, headers=headers, body=json); return Reply()
    monkeypatch.setattr(llm.requests, "post", post)
    out = llm.complete("sys", "user")
    assert (out.text, out.input_tokens, out.output_tokens) == ("SELECT 1", 7, 3)
    assert sent["url"].endswith("/chat/completions") and sent["body"]["model"] == "test-model" and sent["body"]["messages"][0]["role"] == "system"

    class Denied(Reply):
        status_code = 401
        def json(self):
            return {"error": {"message": "Incorrect API key provided"}}
    monkeypatch.setattr(llm.requests, "post", lambda *a, **k: Denied())
    with pytest.raises(llm.LLMError) as err:
        llm.complete("sys", "user")
    assert "401" in str(err.value) and "test-key-not-real" not in str(err.value)


# ---------- businesses and products ----------
def test_business_numbers_agree_with_the_ledger(fresh, users):
    admin = users["admin"]
    all_biz = crud.list_businesses(admin, SAMPLE)
    assert len(all_biz) == 12 and any(b["profit_coins"] < 0 for b in all_biz) and any(b["profit_coins"] > 0 for b in all_biz)
    for b in all_biz:
        d = crud.business_detail(admin, SAMPLE, b["business_id"])
        sales = sum(int(m["coins"]) for m in d["money"] if m["direction"] == "in" and m["txn_type"] == "purchase")
        paid_out = sum(int(m["coins"]) for m in d["money"] if m["direction"] == "out")
        grants = sum(int(m["coins"]) for m in d["money"] if m["direction"] == "in" and m["txn_type"] == "grant")
        assert (sales, paid_out) == (b["revenue_coins"], b["expense_coins"]) and b["profit_coins"] == sales - paid_out
        assert d["balance"] == grants + sales - paid_out                                    # balance = everything in minus everything out
        assert sum(int(p["sales_coins"]) for p in d["products"]) == sales                  # product sales add up to revenue
        assert sum(int(c["visits"]) for c in d["customers"]) == b["customer_visits"] and len(d["customers"]) == b["unique_customers"]
        assert len([t for t in d["team"] if t["guinea_pig"]]) == b["employees"]
    with pytest.raises(crud.Invalid):
        crud.business_detail(admin, SANDBOX, all_biz[0]["business_id"])                     # a business from another city
    with pytest.raises(auth.NotAllowed):
        crud.list_businesses(users["player"], SAMPLE)


def test_product_crud_keeps_sales_history(fresh, users):
    admin = users["admin"]
    stand = crud.list_businesses(admin, SANDBOX)[0]["business_id"]
    new_id, log = crud.create_product(admin, SANDBOX, stand, " Pea  Flakes ", 4, 15)
    assert log[0][0].startswith("INSERT INTO products") and log[0][1]["name"] == "Pea Flakes"
    with pytest.raises(crud.Invalid, match="already sells"):
        crud.create_product(admin, SANDBOX, stand, "Pea Flakes", 1, 1)
    for bad in [(-1, 5), (5, -1), (10001, 1)]:
        with pytest.raises(crud.Invalid):
            crud.update_product(admin, SANDBOX, stand, new_id, *bad)
    crud.update_product(admin, SANDBOX, stand, new_id, 6, 0)
    row = next(p for p in crud.business_detail(admin, SANDBOX, stand)["products"] if p["product_id"] == new_id)
    assert (row["price_coins"], row["stock_qty"]) == (6, 0)
    with pytest.raises(crud.Invalid):
        crud.update_product(admin, SANDBOX, stand, 1, 9, 9)                                  # product 1 belongs to a business in another city
    with pytest.raises(auth.NotAllowed):
        crud.create_product(admin, SAMPLE, 1, "Nope", 1, 1)                                  # protected city
    with pytest.raises(auth.NotAllowed):
        crud.create_product(users["player"], VISITOR, stand, "Nope", 1, 1)                   # players cannot create
    crud.delete_product(admin, SANDBOX, stand, new_id)
    assert all(p["product_id"] != new_id for p in crud.business_detail(admin, SANDBOX, stand)["products"])
    # deleting a product that was sold keeps the visits and the money; only the link is cleared
    with db.app_engine().begin() as conn:
        conn.execute(text("UPDATE cities SET is_demo = TRUE WHERE city_id = 1"))
    before = max(crud.list_businesses(admin, SAMPLE), key=lambda b: b["revenue_coins"])
    sold = max(crud.business_detail(admin, SAMPLE, before["business_id"])["products"], key=lambda p: p["times_sold"])
    assert sold["times_sold"] > 0
    crud.delete_product(admin, SAMPLE, before["business_id"], sold["product_id"])
    after = next(b for b in crud.list_businesses(admin, SAMPLE) if b["business_id"] == before["business_id"])
    assert (after["revenue_coins"], after["customer_visits"]) == (before["revenue_coins"], before["customer_visits"])


def test_selected_day_report_matches_mysql_views_and_city_permissions(fresh, users):
    from core import business_review

    data = business_review.for_city(users["admin"], SAMPLE, (1, 14))
    expected = {b["business_id"]: b for b in crud.list_businesses(users["admin"], SAMPLE)}
    assert len(expected) == len(data) == 12
    for row in data:
        source = expected[row["business_id"]]
        assert (row["sales"], row["expenses"], row["profit"], row["visits"]) == (
            source["revenue_coins"], source["expense_coins"], source["profit_coins"], source["customer_visits"])
    with pytest.raises(auth.NotAllowed):
        business_review.for_city(users["player"], SAMPLE, (1, 14))
