"""Checks and rewrites SQL written by the language model before it can run.

The model's SQL is treated as untrusted text. It is parsed into a syntax tree (sqlglot, MySQL dialect) and must
pass every rule below. Then each view it reads is wrapped so it can only see one city's rows. Nothing here asks
the model whether the query is safe.

Rules
  1. Exactly one statement, and it must be a SELECT (UNION/CTEs of SELECTs are fine).
  2. No statement types that change data or settings anywhere in the tree.
  3. Only the allowlisted analytics views may be read. No other schema, no base tables, no system tables.
  4. Only allowlisted functions. Anything unknown (SLEEP, LOAD_FILE, BENCHMARK, USER...) is refused.
  5. No user or system variables, no INTO, no locking clauses.
  6. Every view is replaced with (SELECT * FROM view WHERE city_id = <the signed-in city>).
  7. A LIMIT is added or lowered to the maximum row count.
The database adds two more layers: SQL Chat connects as an account that can only SELECT from these views, and
each query runs in a read-only transaction with a time limit.
"""
from dataclasses import dataclass

import sqlglot
from sqlglot import exp
from sqlglot.errors import SqlglotError

ALLOWED_VIEWS = {
    "v_cities": "One row per city: name, current simulation day, treasury coins.",
    "v_districts": "Districts with their island, type, building count and population.",
    "v_buildings": "Buildings with type, category, level, district, housing capacity, residents and available housing.",
    "v_citizens": "Guinea pigs with traits, happiness, health, home, job title, employer, wage and employment_status ('employed' or 'unemployed').",
    "v_employment_summary": "Per city: population, employed, unemployed, unemployment_rate_pct.",
    "v_businesses": "Businesses with industry, owner, employees, job slots, open positions, revenue, expenses, profit, customer visits, unique and repeat customers.",
    "v_customer_visits": "One row per customer visit: day, business, industry, citizen, product, coins spent.",
    "v_transactions": "Coin transactions: day, type (wage, purchase, tax, upgrade, construction, interest, grant), amount, who paid and who was paid.",
    "v_resource_stocks": "Current stock of each resource (Hay, Veggies, Water).",
    "v_resource_movements": "Resource production and consumption by day and building.",
    "v_city_daily_stats": "End-of-day history: population, employed, unemployed, treasury coins.",
}

ALLOWED_FUNCTIONS = {
    "Count", "Sum", "Avg", "Min", "Max", "Round", "Floor", "Ceil", "Abs", "Coalesce", "Nullif", "If", "Case", "Cast",
    "Concat", "ConcatWs", "Lower", "Upper", "Trim", "Length", "Substring", "Left", "Right", "Greatest", "Least",
    "GroupConcat", "RowNumber", "Rank", "DenseRank", "Lag", "Lead", "FirstValue", "LastValue", "Mod", "Pow", "Sqrt",
    "Stddev", "StddevPop", "StddevSamp", "Variance", "VariancePop", "Ntile", "PercentRank", "CumeDist",
    # sqlglot also models these operators as functions
    "And", "Or", "Xor", "Div", "IntDiv", "SafeDivide",
}
FORBIDDEN_NODES = (exp.Insert, exp.Update, exp.Delete, exp.Merge, exp.Create, exp.Drop, exp.Alter, exp.TruncateTable,
                   exp.Command, exp.Set, exp.Use, exp.Transaction, exp.Commit, exp.Rollback, exp.Grant, exp.Into,
                   exp.Lock, exp.Parameter, exp.SessionParameter, exp.Placeholder, exp.LoadData, exp.Copy, exp.Pragma,
                   exp.Describe, exp.Show, exp.Kill)


class RejectedQuery(Exception):
    """The query broke a rule. The message is safe to show to the user."""


@dataclass(frozen=True)
class SafeQuery:
    sql: str            # the rewritten, city-scoped SQL that may be executed
    views: tuple        # the analytics views it reads


def validate(sql_text: str, city_id: int, max_rows: int = 200) -> SafeQuery:
    city_id = int(city_id)  # comes from the signed-in session, never from the model
    if not sql_text or not sql_text.strip():
        raise RejectedQuery("The model did not return a query.")
    if len(sql_text) > 6000:
        raise RejectedQuery("The query is too long.")
    try:
        statements = [s for s in sqlglot.parse(sql_text, read="mysql") if s is not None]
    except SqlglotError:
        raise RejectedQuery("The query could not be parsed as MySQL.")
    if len(statements) != 1:
        raise RejectedQuery("Only one statement is allowed.")
    tree = statements[0]
    if not isinstance(tree, (exp.Select, exp.SetOperation)):
        raise RejectedQuery("Only SELECT queries are allowed.")

    for node in tree.walk():
        if isinstance(node, FORBIDDEN_NODES):
            raise RejectedQuery(f"{type(node).__name__.upper()} is not allowed.")
        if isinstance(node, exp.Select) and node.args.get("locks"):
            raise RejectedQuery("Locking clauses are not allowed.")
        if isinstance(node, exp.Func) and type(node).__name__ not in ALLOWED_FUNCTIONS:
            name = node.name if isinstance(node, exp.Anonymous) else node.sql_name()
            raise RejectedQuery(f"The function {name.upper()} is not allowed.")

    cte_names = {cte.alias_or_name.lower() for cte in tree.find_all(exp.CTE)}
    # A CTE named like a view would hide the view from the city filter below, so it is refused.
    if cte_names & set(ALLOWED_VIEWS):
        raise RejectedQuery("A WITH name cannot reuse the name of an analytics view.")
    if any(w.args.get("recursive") for w in tree.find_all(exp.With)):
        raise RejectedQuery("Recursive queries are not allowed.")
    used = []
    for table in list(tree.find_all(exp.Table)):
        name = table.name.lower()
        if not name:
            raise RejectedQuery("Unsupported table expression.")
        if table.args.get("catalog") or (table.db and table.db.lower() != "pig_city"):
            raise RejectedQuery("Only the Pig City analytics views can be queried.")
        if name in cte_names and not table.db:
            continue
        if name not in ALLOWED_VIEWS:
            raise RejectedQuery(f"'{table.name}' is not available. Only the analytics views can be queried.")
        used.append(name)
        scoped = exp.select("*").from_(exp.to_table(name)).where(exp.column("city_id").eq(exp.Literal.number(city_id)))
        table.replace(exp.Subquery(this=scoped, alias=exp.TableAlias(this=exp.to_identifier(table.alias or name))))
    if not used:
        raise RejectedQuery("The query must read at least one analytics view.")

    limit = tree.args.get("limit")
    current = None
    if limit is not None and isinstance(limit.expression, exp.Literal) and limit.expression.is_int:
        current = int(limit.expression.name)
    if tree.args.get("offset") is not None and not isinstance(tree.args["offset"].expression, exp.Literal):
        raise RejectedQuery("OFFSET must be a plain number.")
    tree = tree.limit(min(current, max_rows) if current is not None else max_rows)
    return SafeQuery(sql=tree.sql(dialect="mysql"), views=tuple(sorted(set(used))))
