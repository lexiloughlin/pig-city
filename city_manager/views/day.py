"""Town Hall tax controls, day advance, and its sales, jobs and stock report."""
import pandas as pd
import plotly.express as px
import streamlit as st
from sqlalchemy.exc import DBAPIError

from core import auth, crud, town_day


def page(user, city, current_day: int) -> None:
    city_id = city["city_id"]
    try:
        rate = town_day.policy(user, city_id)
        days = town_day.history(user, city_id)
    except DBAPIError as error:
        if getattr(error.orig, "errno", None) == 1146:
            st.info("Install the Town Hall day-simulation database update to use these controls.")
            return
        raise
    edit = bool(city["is_demo"]) and auth.can(user, "update")
    key = f"mayor_day_{city_id}"
    if note := st.session_state.pop(f"{key}_notice", None):
        st.success(note)
    policies, clock = st.columns([1, 1], gap="medium", border=True)
    with policies:
        st.subheader("Visitor sales tax")
        st.caption(f"Current policy: {rate}% · Higher rates collect more per sale and reduce visitor demand.")
        with st.form(f"{key}_tax_{rate}"):
            desired = st.select_slider("Tax rate", options=town_day.TAX_RATES, value=rate, format_func=lambda n: f"{n}%")
            if st.form_submit_button("Save tax policy", disabled=not edit):
                try:
                    town_day.set_tax(user, city_id, desired)
                except (auth.NotAllowed, crud.Invalid) as problem:
                    st.error(str(problem))
                else:
                    st.session_state[f"{key}_notice"] = f"{desired}% visitor sales tax will apply when you advance the day."
                    st.rerun()
    with clock:
        st.subheader("Advance the day")
        st.caption(f"Day {current_day} → Day {current_day + 1} · Settles shop sales, payroll, supplies and tax receipts.")
        if not edit:
            st.caption("Select a demo city to advance time or edit its tax policy.")
        if st.button(f"Advance to day {current_day + 1}", type="primary", key=f"{key}_advance_{current_day}", disabled=not edit):
            try:
                outcome = town_day.advance_day(user, city_id, current_day)
            except (auth.NotAllowed, crud.Invalid) as problem:
                st.error(str(problem))
            else:
                st.session_state[f"{key}_notice"] = f"Day {outcome} completed. Its results are ready below."
                st.rerun()
        with st.expander("How a day is simulated"):
            st.markdown(
                "A staffed or owner-operated business sells available products to simulated visitors. Businesses then pay the assigned shifts they can afford. "
                "Tax is charged to visitors and goes to the treasury. A 20% rate reduces modeled visitor demand by about 20%. "
                "The town keeps its assigned jobs, even when a shop cannot pay every shift. Farms and water towers add stock, "
                "and residents use it according to population. Results are recorded once per day."
            )
    if not days:
        st.info("Advance a demo city to see its first recorded tax, sales, payroll, and supply results.")
        return

    results = {item["game_day"]: item for item in days}
    st.subheader("Day results")
    selected = st.selectbox("Completed day", results.keys(), format_func=lambda n: f"Day {n}",
                            key=f"{key}_results_{days[0]['game_day']}")
    summary = results[selected]
    supplies, shops = town_day.details(user, city_id, selected)
    st.caption(f"Applied tax rate: {summary['visitor_tax_pct']}% · {summary['tax_declines']:,} visitor purchases lost to tax")
    metrics = (
        ("Tax collected", f"{summary['tax_coins']:,} coins", None),
        ("Treasury at close", f"{summary['treasury_after']:,} coins", f"{summary['treasury_after'] - summary['treasury_before']:+,}"),
        ("Visitor sales", f"{summary['sales_coins']:,} coins", f"{summary['units_sold']:,} units"),
        ("Shifts paid", f"{summary['paid_shifts']} / {summary['assigned_jobs']}", None),
    )
    for column, (label, value, delta) in zip(st.columns(4), metrics):
        column.metric(label, value, delta, delta_color="off", border=True)
    st.caption(f"{summary['wages_paid']:,} coins paid in wages · {summary['open_jobs']:,} open positions")
    left, right = st.columns([1, 1.25])
    with left:
        st.markdown("#### Supplies")
        if supplies:
            rows = pd.DataFrame(supplies).rename(columns={"resource": "Resource", "unit": "Unit", "stock_before": "Opening",
                "production": "Made", "consumption": "Used", "unmet": "Shortfall", "stock_after": "Closing"})
            st.dataframe(rows, hide_index=True, width="stretch")
        else:
            st.caption("No supplies are tracked.")
    with right:
        st.markdown("#### Businesses and jobs")
        if shops:
            rows = pd.DataFrame(shops).rename(columns={"business": "Business", "assigned_jobs": "Assigned", "paid_shifts": "Paid",
                "wages_paid": "Wage coins", "sales_coins": "Sales coins", "units_sold": "Units sold", "tax_coins": "Tax coins",
                "tax_declines": "Lost to tax", "supply_declines": "Stock shortfall"})
            st.dataframe(rows, hide_index=True, width="stretch")
        else:
            st.caption("No businesses operated in this city.")
    if len(days) > 1:
        st.markdown("#### Compare completed days")
        frame = pd.DataFrame(reversed(days)).rename(columns={"game_day": "Simulation day", "tax_coins": "Tax receipts",
            "sales_coins": "Visitor sales", "wages_paid": "Wages", "visitor_tax_pct": "Tax rate (%)",
            "treasury_after": "Closing treasury", "paid_shifts": "Paid shifts", "units_sold": "Units sold"})
        fig = px.line(frame, x="Simulation day", y=["Visitor sales", "Tax receipts", "Wages"], markers=True,
                      labels={"value": "Coins", "variable": ""}, color_discrete_sequence=["#167b72", "#af7727", "#3b6290"])
        fig.update_layout(height=285, legend=dict(orientation="h", y=-.2))
        fig.update_xaxes(dtick=1)
        st.plotly_chart(fig, width="stretch", key=f"{key}_comparison")
        st.dataframe(frame[["Simulation day", "Tax rate (%)", "Visitor sales", "Tax receipts", "Closing treasury", "Paid shifts", "Units sold"]],
                     hide_index=True, width="stretch")
