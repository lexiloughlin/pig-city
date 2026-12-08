import pandas as pd
import plotly.express as px
import streamlit as st

from core import auth, business_review, db
from views import business_review as review_view
from views import ui

DEFINITIONS = """
- **Employment rate**: pigs with a current job ÷ all pigs in the city.
- **Revenue**: coins customers paid a business for purchases. Start-up grants are not revenue. **Expenses**: coins the business paid out (wages and tax). **Profit**: revenue − expenses.
- **Repeat customers**: pigs who visited the same business more than once.
- **Housing occupancy**: residents ÷ housing capacity (base capacity × building level).
- **Days** are simulation days, not calendar dates. Figures come from the rows in the database; nothing is estimated.
"""


def page() -> None:
    user, city_id = ui.user(), ui.city()["city_id"]
    auth.require(user, "read", city_id)
    st.title("📊 City analytics")
    span = db.required_one("SELECT COALESCE(MIN(game_day), 1) AS lo, COALESCE(MAX(game_day), 1) AS hi FROM v_transactions WHERE city_id = :city", {"city": city_id})
    lo, hi = int(span["lo"]), int(span["hi"])
    industries = [r["industry"] for r in db.rows("SELECT DISTINCT industry FROM v_businesses WHERE city_id = :city ORDER BY industry", {"city": city_id})]
    a, b = st.columns(2)
    days = a.slider("Simulation days", lo, hi, (lo, hi)) if hi > lo else (lo, hi)
    chosen = b.multiselect("Industries", industries, default=industries)
    p = {"city": city_id, "d1": days[0], "d2": days[1]}
    with st.expander("How each number is defined"):
        st.markdown(DEFINITIONS)
    if not industries:
        st.info("This city has no businesses or transactions yet, so there is nothing to chart.")
        return

    review, people, business, farm, money = st.tabs(["Mayor’s business review", "Population & jobs", "Businesses", "Farms & resources", "Money"])
    with review:
        review_view.show(business_review.for_city(user, city_id, days), days, chosen, (user.player_id, city_id))
    with people:
        history = pd.DataFrame(db.rows("SELECT game_day, population, employed, unemployed FROM v_city_daily_stats WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 ORDER BY game_day", p))
        left, right = st.columns(2)
        if not history.empty:
            history["employment_rate"] = (100 * history["employed"] / history["population"]).round(1)
            left.plotly_chart(px.area(history, x="game_day", y=["employed", "unemployed"], title="Population by employment",
                                      labels={"game_day": "Day", "value": "Guinea pigs", "variable": ""}), width="stretch")
            right.plotly_chart(px.line(history, x="game_day", y="employment_rate", markers=True, title="Employment rate (%)",
                                       labels={"game_day": "Day", "employment_rate": "%"}), width="stretch")
        else:
            st.info("No daily history is recorded for this city.")
        by_district = pd.DataFrame(db.rows("""SELECT district_name, SUM(housing_capacity) AS capacity, SUM(residents) AS residents
                                              FROM v_buildings WHERE city_id = :city AND housing_capacity > 0 GROUP BY district_name ORDER BY district_name""", p))
        if not by_district.empty:
            st.plotly_chart(px.bar(by_district.astype({"capacity": int, "residents": int}), x="district_name", y=["residents", "capacity"], barmode="group",
                                   title="Housing by district", labels={"district_name": "District", "value": "Guinea pigs", "variable": ""}), width="stretch")

    with business:
        biz = pd.DataFrame(db.rows("""SELECT business_name, industry, employees, open_positions, revenue_coins, expense_coins, profit_coins,
                                             customer_visits, unique_customers, repeat_customers FROM v_businesses WHERE city_id = :city""", p))
        biz = biz[biz["industry"].isin(chosen)]
        if biz.empty:
            st.info("No businesses match the filter.")
        else:
            biz = biz.astype({c: int for c in biz.columns if c not in ("business_name", "industry")}).sort_values("profit_coins", ascending=False)
            st.plotly_chart(px.bar(biz, x="business_name", y=["revenue_coins", "expense_coins"], barmode="group", hover_data=["industry", "profit_coins", "employees"],
                                   title="Revenue and expenses by business (all days)", labels={"business_name": "", "value": "Coins", "variable": ""}), width="stretch")
            left, right = st.columns(2)
            left.plotly_chart(px.bar(biz.groupby("industry", as_index=False)["profit_coins"].sum(), x="industry", y="profit_coins", color="industry",
                                     title="Profit by industry", labels={"profit_coins": "Coins", "industry": ""}), width="stretch")
            visits = pd.DataFrame(db.rows("""SELECT business_name, industry, COUNT(*) AS visits, SUM(spend_coins) AS spend FROM v_customer_visits
                                             WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 GROUP BY business_name, industry""", p))
            visits = visits[visits["industry"].isin(chosen)] if not visits.empty else visits
            if not visits.empty:
                right.plotly_chart(px.scatter(visits.astype({"visits": int, "spend": int}), x="visits", y="spend", size="spend", color="industry", hover_name="business_name",
                                              title="Customer visits vs. coins spent (selected days)", labels={"visits": "Visits", "spend": "Coins spent"}), width="stretch")
            st.dataframe(biz, hide_index=True, width="stretch")

    with farm:
        moves = pd.DataFrame(db.rows("""SELECT game_day, resource_name, movement_type, SUM(quantity) AS quantity FROM v_resource_movements
                                        WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 GROUP BY game_day, resource_name, movement_type ORDER BY game_day""", p))
        if moves.empty:
            st.info("No resource production or consumption is recorded for these days.")
        else:
            moves["quantity"] = moves["quantity"].astype(int)
            st.plotly_chart(px.line(moves, x="game_day", y="quantity", color="resource_name", line_dash="movement_type", markers=True,
                                    title="Production and consumption by day", labels={"game_day": "Day", "quantity": "Units", "resource_name": "Resource", "movement_type": ""}), width="stretch")
            fields = pd.DataFrame(db.rows("""SELECT building_name, resource_name, SUM(quantity) AS produced FROM v_resource_movements
                                             WHERE city_id = :city AND movement_type = 'production' AND game_day BETWEEN :d1 AND :d2 GROUP BY building_name, resource_name""", p))
            st.plotly_chart(px.bar(fields.astype({"produced": int}), x="building_name", y="produced", color="resource_name", title="Output by farm building",
                                   labels={"building_name": "", "produced": "Units", "resource_name": "Resource"}), width="stretch")

    with money:
        flows = pd.DataFrame(db.rows("""SELECT game_day, txn_type, SUM(amount_coins) AS coins FROM v_transactions
                                        WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 GROUP BY game_day, txn_type ORDER BY game_day""", p))
        left, right = st.columns(2)
        if not flows.empty:
            left.plotly_chart(px.bar(flows.astype({"coins": int}), x="game_day", y="coins", color="txn_type", title="Coins moved per day by type",
                                     labels={"game_day": "Day", "coins": "Coins", "txn_type": "Type"}), width="stretch")
        treasury = pd.DataFrame(db.rows("SELECT game_day, treasury_coins FROM v_city_daily_stats WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 ORDER BY game_day", p))
        if not treasury.empty:
            right.plotly_chart(px.line(treasury, x="game_day", y="treasury_coins", markers=True, title="City treasury at end of day",
                                       labels={"game_day": "Day", "treasury_coins": "Coins"}), width="stretch")
        spenders = pd.DataFrame(db.rows("""SELECT citizen_name, SUM(spend_coins) AS spent, COUNT(*) AS visits FROM v_customer_visits
                                           WHERE city_id = :city AND game_day BETWEEN :d1 AND :d2 GROUP BY citizen_name ORDER BY spent DESC LIMIT 10""", p))
        if not spenders.empty:
            st.plotly_chart(px.bar(spenders.astype({"spent": int, "visits": int}), x="citizen_name", y="spent", hover_data=["visits"], title="Top spenders (selected days)",
                                   labels={"citizen_name": "", "spent": "Coins"}), width="stretch")
