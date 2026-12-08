import streamlit as st

from core import db
from views import ui


def page() -> None:
    st.title("🗂️ Database explorer")
    st.caption("Structure of the Pig City database, read live from MySQL's information_schema.")
    tables = db.rows("""SELECT t.table_name AS name, t.table_type AS kind, t.table_comment AS note FROM information_schema.tables t
                        WHERE t.table_schema = DATABASE() ORDER BY t.table_type, t.table_name""")
    base = [t["name"] for t in tables if t["kind"] == "BASE TABLE"]
    views = [t["name"] for t in tables if t["kind"] == "VIEW"]
    fks = db.rows("""SELECT k.table_name AS child_table, k.column_name AS child_column, k.referenced_table_name AS parent_table,
                            k.referenced_column_name AS parent_column, r.delete_rule AS on_delete
                     FROM information_schema.key_column_usage k
                     JOIN information_schema.referential_constraints r ON r.constraint_schema = k.table_schema AND r.constraint_name = k.constraint_name
                     WHERE k.table_schema = DATABASE() AND k.referenced_table_name IS NOT NULL ORDER BY k.table_name, k.column_name""")
    a, b, c = st.columns(3)
    a.metric("Tables", len(base)); b.metric("Views", len(views)); c.metric("Foreign keys", len(fks))

    one, rels, quality = st.tabs(["Tables and columns", "Relationships", "Record counts and data quality"])
    with one:
        name = st.selectbox("Table or view", base + views)
        columns = db.rows("""SELECT column_name AS `column`, column_type AS type, is_nullable AS nullable, column_key AS `key`,
                                    column_default AS `default`, extra, column_comment AS note
                             FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = :t ORDER BY ordinal_position""", {"t": name})
        note = next((t["note"] for t in tables if t["name"] == name), "")
        if note and note != "VIEW":
            st.caption(note)
        ui.table(columns)
        st.caption("Key: PRI = primary key, UNI = unique, MUL = indexed (often a foreign key).")
        checks = db.rows("""SELECT c.constraint_name AS name, c.check_clause AS rule FROM information_schema.check_constraints c
                            JOIN information_schema.table_constraints t ON t.constraint_schema = c.constraint_schema AND t.constraint_name = c.constraint_name
                            WHERE t.table_schema = DATABASE() AND t.table_name = :t""", {"t": name})
        if checks:
            st.subheader("CHECK constraints"); ui.table(checks)
        indexes = db.rows("""SELECT index_name AS `index`, GROUP_CONCAT(column_name ORDER BY seq_in_index) AS columns, MAX(non_unique) = 0 AS is_unique
                             FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = :t GROUP BY index_name""", {"t": name})
        if indexes:
            st.subheader("Indexes"); ui.table(indexes)
    with rels:
        st.caption("Each row reads: child_table.child_column refers to parent_table.parent_column.")
        ui.table(fks)
    with quality:
        counts = []
        for t in base:                                   # names come from information_schema, not from user input
            counts.append({"table": t, "rows": db.required_one(f"SELECT COUNT(*) AS n FROM `{t}`")["n"]})
        ui.table(counts)
        checks = {
            "Guinea pigs without a home": "SELECT COUNT(*) AS n FROM citizens WHERE household_id IS NULL",
            "Guinea pigs without a current job": "SELECT COUNT(*) AS n FROM citizens z WHERE NOT EXISTS (SELECT 1 FROM employments e WHERE e.citizen_id = z.citizen_id AND e.end_day IS NULL)",
            "Homes over capacity": "SELECT COUNT(*) AS n FROM v_buildings WHERE housing_capacity > 0 AND available_housing < 0",
            "Job roles with more workers than slots": "SELECT COUNT(*) AS n FROM job_roles jr WHERE jr.slots < (SELECT COUNT(*) FROM employments e WHERE e.job_role_id = jr.job_role_id AND e.end_day IS NULL)",
            "Businesses with no owner": "SELECT COUNT(*) AS n FROM businesses WHERE owner_citizen_id IS NULL",
            "Accounts whose balance differs from their ledger": """SELECT COUNT(*) AS n FROM bank_accounts a WHERE a.balance_coins <>
                (SELECT COALESCE(SUM(amount_coins), 0) FROM transactions WHERE to_account_id = a.account_id) - (SELECT COALESCE(SUM(amount_coins), 0) FROM transactions WHERE from_account_id = a.account_id)""",
        }
        st.subheader("Data quality checks (all cities)")
        ui.table([{"check": label, "rows found": db.required_one(sql)["n"]} for label, sql in checks.items()])
