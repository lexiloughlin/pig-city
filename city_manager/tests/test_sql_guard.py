import pytest

from core.sql_guard import RejectedQuery, validate

GOOD = [
    "SELECT COUNT(*) AS pigs FROM v_citizens",
    "SELECT citizen_name, job_title FROM v_citizens WHERE employment_status = 'unemployed' ORDER BY citizen_name",
    "SELECT business_name, profit_coins FROM v_businesses ORDER BY profit_coins DESC LIMIT 5",
    "SELECT d.district_name, COUNT(*) FROM v_buildings b JOIN v_districts d ON d.district_name = b.district_name GROUP BY d.district_name",
    "WITH top AS (SELECT business_name, revenue_coins FROM v_businesses) SELECT * FROM top WHERE revenue_coins > 50",
    "SELECT game_day, SUM(CASE WHEN movement_type = 'production' THEN quantity ELSE 0 END) FROM v_resource_movements GROUP BY game_day",
    "SELECT citizen_name, RANK() OVER (ORDER BY happiness DESC) AS r FROM v_citizens",
    "SELECT citizen_name FROM v_citizens UNION SELECT business_name FROM v_businesses",
    "SELECT * FROM pig_city.v_cities",
    "select round(avg(happiness), 1) from v_citizens -- average",
]
BAD = {
    "DELETE FROM v_citizens": "SELECT",
    "DROP TABLE citizens": "SELECT",
    "UPDATE citizens SET happiness = 0": "SELECT",
    "SELECT 1; DROP TABLE citizens": "one statement",
    "SELECT * FROM v_citizens; SELECT * FROM v_cities": "one statement",
    "SELECT * FROM citizens": "not available",
    "SELECT * FROM players": "not available",
    "SELECT * FROM bank_accounts": "not available",
    "SELECT * FROM information_schema.tables": "analytics views",
    "SELECT * FROM mysql.user": "analytics views",
    "SELECT * FROM v_citizens UNION SELECT email, password_hash, 1, 1 FROM players": "not available",
    "SELECT (SELECT password_hash FROM players LIMIT 1) FROM v_citizens": "not available",
    "SELECT SLEEP(10) FROM v_citizens": "SLEEP",
    "SELECT LOAD_FILE('/etc/passwd') FROM v_citizens": "LOAD_FILE",
    "SELECT BENCHMARK(1000000, MD5('x')) FROM v_citizens": "BENCHMARK",
    "SELECT USER() FROM v_citizens": "USER",
    "SELECT @@version FROM v_citizens": "not allowed",
    "SELECT * FROM v_citizens FOR UPDATE": "not allowed",
    "SELECT * FROM v_citizens INTO OUTFILE '/tmp/x'": "parsed",
    "SET @a = 1": "SELECT",
    "SELECT 1": "at least one",
    "": "did not return",
    "CALL something()": "SELECT",
    "GRANT ALL ON *.* TO 'x'": "SELECT",
    "SHOW TABLES": "SELECT",
}


@pytest.mark.parametrize("sql", GOOD)
def test_good_queries_are_scoped_and_limited(sql):
    safe = validate(sql, city_id=1, max_rows=50)
    assert "city_id = 1" in safe.sql
    assert safe.sql.count("city_id = 1") == safe.sql.count("FROM v_")       # every view read is scoped
    assert "LIMIT" in safe.sql.upper()
    assert safe.views


@pytest.mark.parametrize("sql,reason", BAD.items())
def test_bad_queries_are_rejected(sql, reason):
    with pytest.raises(RejectedQuery) as err:
        validate(sql, city_id=1)
    assert reason.lower() in str(err.value).lower()


def test_limit_is_capped_and_kept_when_smaller():
    assert validate("SELECT * FROM v_citizens LIMIT 100000", 1, max_rows=50).sql.endswith("LIMIT 50")
    assert validate("SELECT * FROM v_citizens LIMIT 3", 1, max_rows=50).sql.endswith("LIMIT 3")
    assert validate("SELECT * FROM v_citizens", 1, max_rows=50).sql.endswith("LIMIT 50")


def test_a_where_clause_cannot_escape_the_city():
    # the model (or an injected instruction) asks for another city; the wrapper still filters to city 1 first
    safe = validate("SELECT * FROM v_citizens WHERE city_id = 2 OR 1 = 1", city_id=1)
    assert "(SELECT * FROM v_citizens WHERE city_id = 1) AS v_citizens" in safe.sql
    assert validate("SELECT c.citizen_name FROM v_citizens AS c", 7).sql.count("city_id = 7") == 1


def test_cte_named_like_a_table_does_not_open_that_table():
    with pytest.raises(RejectedQuery):
        validate("WITH x AS (SELECT * FROM players) SELECT * FROM x", 1)
    with pytest.raises(RejectedQuery):   # a CTE cannot shadow a schema-qualified table
        validate("WITH players AS (SELECT * FROM v_citizens) SELECT * FROM pig_city.players", 1)


def test_a_cte_cannot_hide_a_view_from_the_city_filter():
    with pytest.raises(RejectedQuery):
        validate("WITH v_citizens AS (SELECT * FROM v_citizens) SELECT * FROM v_citizens", 1)
    with pytest.raises(RejectedQuery):
        validate("WITH RECURSIVE n AS (SELECT 1 AS i FROM v_cities UNION ALL SELECT i + 1 FROM n) SELECT * FROM n", 1)
