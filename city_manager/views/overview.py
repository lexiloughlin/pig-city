import pandas as pd
import plotly.express as px
import streamlit as st

from core import auth, db
from views import ui


def page() -> None:
    user, city = ui.user(), ui.city()
    auth.require(user, "read", city["city_id"])
    p = {"city": city["city_id"]}
    info = db.required_one("SELECT city_name, current_day, treasury_coins FROM v_cities WHERE city_id = :city", p)
    jobs = db.one("SELECT population, employed, unemployed, unemployment_rate_pct FROM v_employment_summary WHERE city_id = :city", p) or {}
    homes = db.required_one("""SELECT COUNT(*) AS buildings, COALESCE(SUM(housing_capacity), 0) AS capacity, COALESCE(SUM(residents), 0) AS housed
                      FROM v_buildings WHERE city_id = :city""", p)
    businesses = db.required_one("SELECT COUNT(*) AS n FROM v_businesses WHERE city_id = :city", p)["n"]

    st.title(f"🐹 {info['city_name']}")
    st.caption(f"Simulation day {info['current_day']} · signed in as {user.display_name} ({user.role})")
    population, capacity = int(jobs.get("population") or 0), int(homes["capacity"])
    a, b, c, d = st.columns(4)
    a.metric("Population", population)
    b.metric("Buildings", homes["buildings"])
    c.metric("Businesses", businesses)
    d.metric("City treasury", f"{info['treasury_coins']} 🪙")
    a, b, c, d = st.columns(4)
    a.metric("Employment rate", f"{100 - float(jobs.get('unemployment_rate_pct') or 0):.1f}%" if population else "n/a")
    b.metric("Unemployed pigs", int(jobs.get("unemployed") or 0))
    c.metric("Housing occupancy", f"{100 * int(homes['housed']) / capacity:.0f}%" if capacity else "n/a")
    d.metric("Available housing", capacity - int(homes["housed"]))

    left, right = st.columns(2)
    with left:
        st.subheader("Population and jobs over time")
        history = db.rows("SELECT game_day, population, employed FROM v_city_daily_stats WHERE city_id = :city ORDER BY game_day", p)
        if history:
            st.plotly_chart(px.line(pd.DataFrame(history), x="game_day", y=["population", "employed"], markers=True,
                                    labels={"game_day": "Day", "value": "Guinea pigs", "variable": ""}), width="stretch")
        else:
            st.info("No daily history has been recorded for this city yet.")
        st.subheader("Resources in stock")
        ui.table(db.rows("SELECT resource_name AS resource, quantity, unit FROM v_resource_stocks WHERE city_id = :city ORDER BY resource_name", p))
    with right:
        st.subheader("Recent money movements")
        ui.table(db.rows("""SELECT game_day AS day, txn_type AS type, amount_coins AS coins, paid_by, paid_to, memo
                            FROM v_transactions WHERE city_id = :city ORDER BY game_day DESC, transaction_id DESC LIMIT 12""", p))
