"""Builds the ERD files and schema documents from the LIVE MySQL database, so they always match what is submitted.

Outputs
  academic/erd/pig_city.dbml               DBML for dbdiagram.io
  academic/erd/pig_city_erd.pdf            visual ERD (needs Graphviz `dot`)
  knowledge_base/database/data_dictionary.md
  knowledge_base/database/relationships.md

Run from the repository root after loading the SQL files:
  DB_USER=root DB_PASSWORD=... python academic/tools/build_docs.py
"""
import os
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "city_manager"))
from core import db  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TABLE_ABOUT = {
    "players": "People who play Pig City and sign in to the manager.",
    "player_sign_ins": "One row each time a player signs in. Powers the profile page activity.",
    "cities": "A player's guinea pig city.",
    "islands": "Land areas inside a city, such as Home Town or Job City.",
    "districts": "Neighborhoods on an island.",
    "building_types": "Catalog of things that can be built, with cost and base capacity.",
    "buildings": "A building placed in a district.",
    "building_upgrades": "History of level upgrades for each building.",
    "households": "A group of guinea pigs living together in one home building.",
    "citizens": "Guinea pigs living in a city.",
    "citizen_relationships": "Friendship and family links between two guinea pigs.",
    "businesses": "A business operating in a building.",
    "job_roles": "Jobs a business offers, with wage and number of slots.",
    "employments": "Which guinea pig holds or held which job, and when.",
    "products": "Things a business sells.",
    "customer_visits": "Each visit a guinea pig makes to a business.",
    "bank_accounts": "Coin accounts for guinea pigs, businesses and city treasuries.",
    "transactions": "Ledger of every movement of coins.",
    "resources": "Catalog of resources: hay, veggies and water.",
    "city_resource_stocks": "How much of each resource a city has now.",
    "resource_movements": "Resource production and consumption by building and day.",
    "city_daily_stats": "End-of-day snapshot of population, jobs and treasury.",
    "city_mayor_policies": "The visitor sales tax rate the mayor has set for a city. One row per city.",
    "city_mayor_days": "The recorded outcome of each simulation day the mayor advanced from Town Hall.",
    "city_mayor_day_supplies": "Stock, production and use of each resource on a played day.",
    "city_mayor_day_businesses": "Sales, staffing and tax results for each business on a played day.",
    "ai_conversations": "A chat session between a player and an AI assistant.",
    "ai_messages": "Questions and answers within a conversation.",
    "ai_query_executions": "Each SQL query SQL Chat generated, and what happened to it.",
    "ai_message_citations": "Knowledge passages an assistant answer cited.",
    "knowledge_documents": "Knowledge-base files indexed for the Knowledge assistant.",
}
# (child table, child column) -> (parent-side verb, words for the sentence)
VERBS = {
    ("cities", "player_id"): "OWNS", ("islands", "city_id"): "CONTAINS", ("districts", "island_id"): "IS DIVIDED INTO",
    ("buildings", "district_id"): "CONTAINS", ("buildings", "building_type_id"): "CLASSIFIES", ("building_upgrades", "building_id"): "RECEIVES",
    ("households", "building_id"): "HOUSES", ("citizens", "city_id"): "IS HOME TO", ("citizens", "household_id"): "INCLUDES",
    ("citizen_relationships", "citizen_id"): "HAS", ("citizen_relationships", "related_citizen_id"): "IS THE OTHER PIG IN",
    ("businesses", "building_id"): "HOSTS", ("businesses", "owner_citizen_id"): "OWNS", ("job_roles", "business_id"): "OFFERS",
    ("employments", "citizen_id"): "HOLDS", ("employments", "job_role_id"): "IS FILLED THROUGH", ("products", "business_id"): "SELLS",
    ("bank_accounts", "citizen_id"): "HOLDS", ("bank_accounts", "business_id"): "HOLDS", ("bank_accounts", "treasury_city_id"): "KEEPS ITS TREASURY IN",
    ("transactions", "from_account_id"): "PAYS OUT", ("transactions", "to_account_id"): "RECEIVES",
    ("customer_visits", "business_id"): "RECEIVES", ("customer_visits", "citizen_id"): "MAKES", ("customer_visits", "product_id"): "IS BOUGHT IN",
    ("customer_visits", "transaction_id"): "PAYS FOR", ("city_resource_stocks", "city_id"): "STOCKS", ("city_resource_stocks", "resource_id"): "IS STOCKED AS",
    ("resource_movements", "building_id"): "PRODUCES OR USES", ("resource_movements", "resource_id"): "IS MOVED IN", ("city_daily_stats", "city_id"): "IS SUMMARIZED BY",
    ("ai_conversations", "player_id"): "STARTS", ("ai_conversations", "city_id"): "IS DISCUSSED IN", ("ai_messages", "conversation_id"): "CONTAINS",
    ("ai_query_executions", "message_id"): "LEADS TO", ("ai_message_citations", "message_id"): "CITES", ("ai_message_citations", "document_id"): "IS CITED BY",
    ("player_sign_ins", "player_id"): "RECORDS", ("city_mayor_policies", "city_id"): "SETS", ("city_mayor_policies", "updated_by"): "LAST CHANGED",
    ("city_mayor_days", "city_id,game_day"): "IS EXTENDED BY", ("city_mayor_days", "advanced_by"): "ADVANCES",
    ("city_mayor_day_supplies", "city_id,game_day"): "RECORDS", ("city_mayor_day_supplies", "resource_id"): "IS MEASURED IN",
    ("city_mayor_day_businesses", "city_id,game_day"): "RECORDS", ("city_mayor_day_businesses", "business_id"): "IS REPORTED IN",
}
SINGULAR = {"cities": "city", "citizens": "guinea pig", "businesses": "business", "building_types": "building type", "bank_accounts": "bank account",
            "city_daily_stats": "daily summary", "city_resource_stocks": "resource stock", "citizen_relationships": "relationship", "ai_messages": "AI message",
            "ai_conversations": "AI conversation", "ai_query_executions": "query execution", "ai_message_citations": "citation", "knowledge_documents": "knowledge document",
            "customer_visits": "customer visit", "job_roles": "job role", "resource_movements": "resource movement", "building_upgrades": "upgrade", "player_sign_ins": "sign-in",
            "city_mayor_policies": "mayor policy", "city_mayor_days": "played day", "city_mayor_day_supplies": "day supply result",
            "city_mayor_day_businesses": "day business result"}
GROUPS = [("Players and places", ["players", "player_sign_ins", "cities", "islands", "districts"], "#fde7ee"),
          ("Buildings", ["building_types", "buildings", "building_upgrades"], "#f6e9d8"),
          ("Guinea pigs", ["households", "citizens", "citizen_relationships"], "#e3f0dd"),
          ("Businesses and work", ["businesses", "job_roles", "employments", "products", "customer_visits"], "#e2ecf8"),
          ("Money", ["bank_accounts", "transactions"], "#fff3c9"),
          ("Resources and history", ["resources", "city_resource_stocks", "resource_movements", "city_daily_stats"], "#e9e2f5"),
          ("Town Hall", ["city_mayor_policies", "city_mayor_days", "city_mayor_day_supplies", "city_mayor_day_businesses"], "#dff1ee"),
          ("AI features", ["ai_conversations", "ai_messages", "ai_query_executions", "ai_message_citations", "knowledge_documents"], "#eeeeee")]


def one(name: str) -> str:
    return SINGULAR.get(name, name[:-1] if name.endswith("s") else name).replace("_", " ")


def plural(noun: str) -> str:
    """'zero or more <noun>s' with the common English endings handled."""
    if noun.endswith("y") and noun[-2] not in "aeiou":
        return f"zero or more {noun[:-1]}ies"
    return f"zero or more {noun}{'es' if noun.endswith(('s', 'x', 'ch', 'sh')) else 's'}"


def a(noun: str) -> str:
    return f"{'an' if noun[0].lower() in 'aeiou' else 'a'} {noun}"


def load():
    cols = db.rows("""SELECT table_name t, column_name c, column_type ty, is_nullable n, column_key k, column_default d, extra x, column_comment note
                      FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name NOT LIKE 'v\\_%' ORDER BY table_name, ordinal_position""")
    fks = db.rows("""SELECT k.table_name t, GROUP_CONCAT(k.column_name ORDER BY k.ordinal_position) c, k.referenced_table_name pt,
                            GROUP_CONCAT(k.referenced_column_name ORDER BY k.ordinal_position) pc, r.delete_rule del
                     FROM information_schema.key_column_usage k JOIN information_schema.referential_constraints r
                       ON r.constraint_schema = k.table_schema AND r.constraint_name = k.constraint_name AND r.table_name = k.table_name
                     WHERE k.table_schema = DATABASE() AND k.referenced_table_name IS NOT NULL
                     GROUP BY k.table_name, k.constraint_name, k.referenced_table_name, r.delete_rule ORDER BY k.table_name, MIN(k.ordinal_position), c""")
    for f in fks:  # cols / pcols are lists; c / pc stay comma-joined for lookups
        f["cols"], f["pcols"] = f["c"].split(","), f["pc"].split(",")
    uniq = db.rows("""SELECT table_name t, index_name i, GROUP_CONCAT(column_name ORDER BY seq_in_index) cols, MAX(non_unique) nu
                      FROM information_schema.statistics WHERE table_schema = DATABASE() GROUP BY table_name, index_name""")
    checks = db.rows("""SELECT t.table_name t, c.check_clause rule FROM information_schema.check_constraints c JOIN information_schema.table_constraints t
                        ON t.constraint_schema = c.constraint_schema AND t.constraint_name = c.constraint_name WHERE t.table_schema = DATABASE()""")
    tables = {}
    for c in cols:
        tables.setdefault(c["t"], []).append(c)
    return tables, fks, uniq, checks


MAYOR_COLUMNS = {
    "visitor_tax_pct": "Visitor sales tax rate in percent.", "updated_by": "Player who last changed the rate.", "updated_at": "When the rate was last changed.",
    "advanced_by": "Player who advanced the day.", "played_at": "When the day was advanced.", "tax_coins": "Visitor sales tax collected.",
    "treasury_before": "Treasury balance when the day started.", "treasury_after": "Treasury balance when the day closed.",
    "assigned_jobs": "Guinea pigs assigned to jobs that day.", "open_jobs": "Job slots with nobody assigned.",
    "paid_shifts": "Assigned shifts the business could afford to pay.", "wages_paid": "Coins paid in wages.", "sales_coins": "Coins of visitor sales, before tax.",
    "units_sold": "Product units sold to visitors.", "tax_declines": "Visitor purchases lost because of the tax rate.",
    "supply_declines": "Visitor purchases lost because products were out of stock.", "stock_before": "Stock when the day started.",
    "production": "Amount produced by farms and water towers.", "consumption": "Amount residents used.",
    "unmet": "Amount residents needed but the city did not have.", "stock_after": "Stock when the day closed.", "game_day": "Simulation day that was played.",
    "city_id": "The city the day belongs to.", "resource_id": "The resource measured.", "business_id": "The business reported on.",
}


def describe(table, col, fk, pk_cols):
    if col["note"]:
        return col["note"]
    name = col["c"]
    if table.startswith("city_mayor_") and name in MAYOR_COLUMNS:
        return "The city this policy belongs to." if (table, name) == ("city_mayor_policies", "city_id") else MAYOR_COLUMNS[name]
    if table == "player_sign_ins" and name == "signed_in_at":
        return "When the sign-in happened."
    if fk:
        return f"The {one(fk['pt'])} this row belongs to." if name != "related_citizen_id" else "The other guinea pig in the relationship."
    if name in pk_cols and name.endswith("_id"):
        return f"Unique identifier of the {one(table)}."
    fixed = {"name": "Name.", "title": "Title.", "email": "Sign-in email address.", "display_name": "Name shown in the app.", "role": "admin or player.",
             "created_at": "When the row was created.", "game_day": "Simulation day the row refers to.", "level": "Current level, starting at 1.",
             "grid_x": "Map column inside the district.", "grid_y": "Map row inside the district.", "built_day": "Simulation day it was built.",
             "happiness": "0 to 100.", "health": "0 to 100.", "is_founder": "Whether the pig founded the city.", "arrived_day": "Simulation day the pig arrived.",
             "amount_coins": "Coins moved. Always positive.", "txn_type": "Kind of movement.", "memo": "Short note.", "quantity": "Amount, in the resource's unit.",
             "balance_coins": "Current balance. Never negative.", "account_type": "checking, savings, business or treasury.", "industry": "Line of business.",
             "category": "Grouping used for filters.", "base_cost": "Coins to build at level 1.", "max_level": "Highest level this type can reach.",
             "from_level": "Level before the upgrade.", "to_level": "Level after the upgrade.", "cost_coins": "Coins paid.", "price_coins": "Price in coins.",
             "stock_qty": "Units in stock.", "population": "Guinea pigs living in the city that day.", "employed": "Guinea pigs with a job that day.",
             "treasury_coins": "Treasury balance at the end of the day.", "content": "Text of the message.", "model": "Model that wrote the answer.",
             "input_tokens": "Tokens sent to the model.", "output_tokens": "Tokens the model returned.", "status": "Outcome.", "row_count": "Rows returned.",
             "duration_ms": "Time taken in milliseconds.", "generated_sql": "SQL as the model wrote it.", "rejection_reason": "Why the query was blocked, if it was.",
             "started_at": "When the conversation began.", "assistant": "Which assistant: sql_chat, rag or unified.", "theme": "Style of the island.",
             "district_type": "Kind of district.", "fur_color": "Coat color.", "personality": "Personality.", "favorite_snack": "Favorite snack.",
             "relationship_type": "parent_of, best_friend, friend or partner.", "since_day": "Simulation day the relationship began.", "opened_day": "Simulation day it opened.",
             "start_day": "Simulation day the job began.", "movement_type": "production or consumption.", "code": "Short stable code.", "unit": "Unit of measure.",
             "citation_number": "Position of the citation in the answer.", "section": "Section of the document that was cited.", "feature": "Feature the document describes.",
             "chunk_count": "Passages stored in the vector database.", "indexed_at": "When it was last indexed.", "citizen_id": "The guinea pig.", "city_id": "The city."}
    return fixed.get(name, name.replace("_", " ").capitalize() + ".")


def main() -> None:
    tables, fks, uniq, checks = load()
    fk_of = {}
    for f in fks:  # column -> the foreign key it takes part in, with that column's own parent column
        for col_, parent_ in zip(f["cols"], f["pcols"]):
            fk_of.setdefault((f["t"], col_), dict(f, pc=parent_))
    unique_sets = {}
    for u in uniq:
        if not u["nu"]:
            unique_sets.setdefault(u["t"], []).append(set(u["cols"].split(",")))

    def ref(table, cols_):  # `table.col` or `table.(a, b)`
        return f"{table}.{cols_[0]}" if len(cols_) == 1 else f"{table}.({', '.join(cols_)})"
    pk = {t: [c["c"] for c in cs if c["k"] == "PRI"] for t, cs in tables.items()}
    single_unique = {(u["t"], u["cols"]) for u in uniq if not u["nu"] and "," not in u["cols"]}
    order = [t for _, names, _ in GROUPS for t in names]
    assert sorted(order) == sorted(tables), sorted(set(tables) ^ set(order))

    def cardinality(f):  # parent side to child side
        child_unique = any(u <= set(f["cols"]) for u in unique_sets.get(f["t"], []))
        return "1:1" if child_unique else "1:N"

    # ---- data dictionary ----
    out = ["---\ntitle: Data dictionary\ncategory: database\nfeature: data_dictionary\nstatus: implemented\nupdated: 2026-12-08\n---\n",
           "# Data dictionary\n\nEvery table in the MySQL `pig_city` database. Generated from the live database by `academic/tools/build_docs.py`.\n"]
    for t in order:
        out.append(f"## Table: {t}\n\nDescription: {TABLE_ABOUT[t]}\n\nAttributes:\n")
        for c in tables[t]:
            f = fk_of.get((t, c["c"]))
            rules = [c["ty"].upper()]
            if c["c"] in pk[t]: rules.append("PRIMARY KEY")
            if "auto_increment" in c["x"]: rules.append("AUTO_INCREMENT")
            if f: rules.append(f"FOREIGN KEY → {f['pt']}.{f['pc']}")
            if c["n"] == "NO" and c["c"] not in pk[t]: rules.append("NOT NULL")
            if (t, c["c"]) in single_unique and c["c"] not in pk[t]: rules.append("UNIQUE")
            if c["d"] is not None and "auto_increment" not in c["x"]: rules.append(f"DEFAULT {c['d']}")
            out.append(f"- {c['c']} ({', '.join(rules)}): {describe(t, c, f, pk[t])}")
        multi = [u for u in uniq if u["t"] == t and not u["nu"] and "," in u["cols"] and u["i"] != "PRIMARY"]
        for u in multi: out.append(f"- Unique together: ({u['cols'].replace(',', ', ')})")
        for ck in [c for c in checks if c["t"] == t]: out.append(f"- Check: {re.sub(r'[`]', '', ck['rule'])}")
        out.append("")
    (ROOT / "knowledge_base/database/data_dictionary.md").write_text("\n".join(out), encoding="utf-8")

    # ---- relationships in words ----
    rel = ["---\ntitle: Relationship definitions\ncategory: database\nfeature: relationships\nstatus: implemented\nupdated: 2026-12-08\n---\n",
           "# Relationship definitions\n\nEvery foreign key in the database, written in words. Generated from the live database.\n", "## One-to-many and one-to-one relationships\n"]
    for f in sorted(fks, key=lambda f: (order.index(f["pt"]), order.index(f["t"]))):
        card, verb = cardinality(f), VERBS[(f["t"], f["c"])]
        optional = any(c["n"] == "YES" for c in tables[f["t"]] if c["c"] in f["cols"])
        many = f"zero or one {one(f['t'])}" if card == "1:1" else plural(one(f["t"]))
        back = f"Each {one(f['t'])} {'may belong' if optional else 'belongs'} to {'at most' if optional else 'exactly'} one {one(f['pt'])}"
        parent = a(one(f["pt"]))
        rel.append(f"- {parent[0].upper() + parent[1:]} {verb} {many} ({card}). {back} (`{ref(f['t'], f['cols'])}` → `{ref(f['pt'], f['pcols'])}`, on delete {f['del'].lower()}).")
    rel += ["", "## Many-to-many relationships\n",
            "- Guinea pigs RELATE TO other guinea pigs (M:N) through `citizen_relationships`: one pig can have many friends and family links, and be on the other side of many.",
            "- Guinea pigs WORK IN job roles (M:N over time) through `employments`: a pig can hold several jobs over its life and a role is held by many pigs, but a pig has at most one current job.",
            "- Guinea pigs VISIT businesses (M:N) through `customer_visits`: a pig visits many businesses and a business is visited by many pigs.",
            "- Cities STOCK resources (M:N) through `city_resource_stocks`: each city has an amount of each resource.",
            "- AI answers CITE knowledge documents (M:N) through `ai_message_citations`.",
            "- Played days TRACK resources (M:N) through `city_mayor_day_supplies`: each played day has one stock line per resource.",
            "- Played days COVER businesses (M:N) through `city_mayor_day_businesses`: each played day has one result line per business that operated.", ""]
    (ROOT / "knowledge_base/database/relationships.md").write_text("\n".join(rel), encoding="utf-8")

    # ---- DBML ----
    d = ["// Pig City academic database (MySQL 8). Generated from the live database by academic/tools/build_docs.py.",
         "// Paste into https://dbdiagram.io to view.", "Project pig_city {\n  database_type: 'MySQL'\n  Note: 'ITOM 6265 project: guinea pig city simulation'\n}\n"]
    for t in order:
        d.append(f"Table {t} {{")
        for c in tables[t]:
            s = []
            if c["c"] in pk[t] and len(pk[t]) == 1: s.append("pk")
            if "auto_increment" in c["x"]: s.append("increment")
            if c["n"] == "NO" and not (c["c"] in pk[t] and len(pk[t]) == 1): s.append("not null")
            if (t, c["c"]) in single_unique and c["c"] not in pk[t]: s.append("unique")
            if c["d"] is not None: s.append("default: " + (c["d"] if re.fullmatch(r"-?\d+", c["d"]) else f"`{c['d']}`" if "CURRENT" in c["d"] else f"'{c['d']}'"))
            ty = c["ty"] if re.fullmatch(r"[a-z]+(\(\d+(,\d+)?\))?( unsigned)?", c["ty"]) else '"' + c["ty"] + '"'
            d.append(f"  {c['c']} {ty.replace(' unsigned', '')}" + (f" [{', '.join(s)}]" if s else ""))
        idx = [u for u in uniq if u["t"] == t and (u["i"] == "PRIMARY" and len(pk[t]) > 1 or u["i"] != "PRIMARY" and not ((t, u["cols"]) in single_unique))]
        if idx:
            d.append("  indexes {")
            for u in idx:
                cols_ = "(" + ", ".join(u["cols"].split(",")) + ")"
                d.append(f"    {cols_} [{'pk' if u['i'] == 'PRIMARY' else ('unique, ' if not u['nu'] else '') + 'name: ' + repr(u['i'])}]")
            d.append("  }")
        d.append(f"  Note: '{TABLE_ABOUT[t]}'\n}}\n")
    for f in fks:
        d.append(f"Ref \"{VERBS[(f['t'], f['c'])].lower()}\": {ref(f['pt'], f['pcols'])} {'-' if cardinality(f) == '1:1' else '<'} {ref(f['t'], f['cols'])} [delete: {f['del'].lower()}]")
    (ROOT / "academic/erd/pig_city.dbml").write_text("\n".join(d) + "\n", encoding="utf-8")

    # ---- visual ERD (Graphviz) ----
    g = ['digraph erd {', 'graph [rankdir=LR, splines=true, nodesep=0.35, ranksep=1.3, fontname="Helvetica", labelloc=t, fontsize=30, pad=0.4,',
         f' label=<<b>Pig City database: entity-relationship diagram</b><br/><font point-size="16">MySQL 8 · {len(tables)} tables · PK = primary key, FK = foreign key · 1 and N on each line show cardinality · line labels are relationship names</font>>];',
         'node [shape=plain, fontname="Helvetica", fontsize=11];', 'edge [fontname="Helvetica", fontsize=10, color="#6b5a4a", arrowsize=0.8];']
    for title, names, color in GROUPS:
        g.append(f'subgraph "cluster_{title}" {{ label="{title}"; fontsize=18; style="rounded,filled"; fillcolor="{color}55"; color="#b9a58c";')
        for t in names:
            rows_ = []
            for c in tables[t]:
                tags = ("PK " if c["c"] in pk[t] else "") + ("FK" if (t, c["c"]) in fk_of else "")
                label = f"<b>{c['c']}</b>" if c["c"] in pk[t] else c["c"]
                rows_.append(f'<tr><td align="left" port="{c["c"]}">{label}</td><td align="left"><font color="#7a6a5a">{c["ty"].split(" ")[0][:22].replace("<","&lt;")}</font></td><td align="left"><font color="#b0486f">{tags.strip() or " "}</font></td></tr>')
            g.append(f'"{t}" [label=<<table border="1" cellborder="0" cellspacing="0" cellpadding="3" bgcolor="white"><tr><td colspan="3" bgcolor="{color}"><b>{t}</b></td></tr>{"".join(rows_)}</table>>];')
        g.append("}")
    for f in fks:
        card = cardinality(f)
        g.append(f'"{f["pt"]}" -> "{f["t"]}" [label="{VERBS[(f["t"], f["c"])].lower()}", taillabel="1", headlabel="{"1" if card == "1:1" else "N"}", arrowhead={"tee" if card == "1:1" else "crow"}, arrowtail=tee, dir=both, labeldistance=1.6];')
    g.append("}")
    dot = ROOT / "academic/erd/pig_city_erd.dot"
    dot.write_text("\n".join(g), encoding="utf-8")
    subprocess.run(["dot", "-Tpdf", str(dot), "-o", str(ROOT / "academic/erd/pig_city_erd.pdf")], check=True)
    subprocess.run(["dot", "-Tpng", "-Gdpi=60", str(dot), "-o", "/tmp/erd_preview.png"], check=False)
    print(f"{len(tables)} tables, {len(fks)} foreign keys, {sum(len(v) for v in tables.values())} columns")


if __name__ == "__main__":
    main()
