"""Launch with streamlit run business_review_demo.py for the fixed, read-only class sample."""
import re
import sqlite3
from pathlib import Path

import streamlit as st

from core.business_review import REPORT_SQL
from views.business_review import show

SEED = Path(__file__).resolve().parents[1] / "academic/mysql/02_seed.sql"
SAMPLE_CITY = 1
TABLES = {"cities", "islands", "districts", "buildings", "businesses", "bank_accounts", "transactions", "customer_visits"}


def load_sample(connection: sqlite3.Connection, text: str) -> None:
    """Read only the repository's generated INSERT blocks needed by the business review."""
    found = set()
    for block in text.split("\n\n"):
        match = re.match(r"INSERT INTO (\w+) \(([^)]+)\) VALUES\n", block)
        if not match or match[1] not in TABLES:
            continue
        table, columns = match.groups()
        if table not in found:
            connection.execute(f"CREATE TABLE {table} ({columns})")
            found.add(table)
        connection.execute(block.strip())
    if found != TABLES:
        raise ValueError("The sample seed is missing a required business review table.")


def page() -> None:
    st.set_page_config(page_title="Pig Hamlet | Mayor’s business review", page_icon="🐹", layout="wide")
    st.title("Pig Hamlet · Mayor’s business review")
    st.caption("ITOM 6265 class sample · read-only")
    seed = SEED.read_text(encoding="utf-8")
    conn = sqlite3.connect(":memory:")
    try:
        conn.row_factory = sqlite3.Row
        load_sample(conn, seed)
        last_day = conn.execute("SELECT current_day FROM cities WHERE city_id = ?", (SAMPLE_CITY,)).fetchone()[0]
        options = [row[0] for row in conn.execute(
            "SELECT DISTINCT biz.industry FROM businesses biz JOIN buildings b ON b.building_id = biz.building_id "
            "JOIN districts d ON d.district_id = b.district_id JOIN islands i ON i.island_id = d.island_id "
            "WHERE i.city_id = ? ORDER BY biz.industry", (SAMPLE_CITY,))]
        a, b = st.columns(2)
        days = a.slider("Simulation days", 1, last_day, (1, last_day)) if last_day > 1 else (1, 1)
        chosen = b.multiselect("Industries", options, default=options)
        rows = [dict(r) for r in conn.execute(REPORT_SQL, {"city": SAMPLE_CITY, "start_day": days[0], "end_day": days[1]})]
    finally:
        conn.close()
    show(rows, days, chosen, ("class sample", SAMPLE_CITY))


if __name__ == "__main__":
    page()
