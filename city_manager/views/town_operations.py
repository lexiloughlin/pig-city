"""Town Hall controls for the existing, city-scoped manager database."""
from uuid import uuid4

import streamlit as st

from core import auth, crud, mayor
from views import buildings, businesses, pigs, ui


def _order(key, action, message):
    """Keep one order reference through a retry and rotate it after settlement."""
    reference = f"{key}_operation"
    if reference not in st.session_state:
        st.session_state[reference] = str(uuid4())
    try:
        log = action(st.session_state[reference])
    except (crud.Invalid, auth.NotAllowed) as error:
        st.error(str(error))
        return
    del st.session_state[reference]
    ui.keep_sql(key, log, message)
    st.rerun()


def buy_supplies(user, city, snap) -> None:
    city_id = city["city_id"]
    key = f"town_supply_{city_id}"
    ui.flash(key)
    catalog = {entry["code"]: entry for entry in crud.supply_catalog(user, city_id)}
    if not catalog:
        st.caption("No supplies are available in the town catalog.")
        return
    with st.container(border=True):
        st.subheader("Order town supplies")
        left, right = st.columns([2, 1])
        code = left.selectbox("Market supply", catalog.keys(), format_func=lambda k: catalog[k]["name"], key=f"{key}_product")
        entry = catalog[code]
        bundles = right.number_input("Bundles", min_value=1, max_value=100, value=1, key=f"{key}_quantity")
        amount, received = entry["price"] * bundles, entry["bundle"] * bundles
        stock_after = int(entry["stock"]) + received
        balance = snap["treasury"] - amount
        a, b, c = st.columns(3)
        a.metric("Stock after delivery", f"{stock_after:,} {entry['unit']}", f"+{received:,}", border=True)
        b.metric("Order cost", f"{amount:,} coins", border=True)
        c.metric("Treasury after delivery" if balance >= 0 else "Budget short by", f"{abs(balance):,} coins", border=True)
        movement = next((r["net_per_day"] for r in snap["resources"] if r["resource"] == entry["name"]), None)
        days = mayor.runway_days(stock_after, movement)
        if days is not None:
            st.caption(f"Estimated supply after delivery is {days:.1f} simulation days at the recent rate of use.")
        if not city["is_demo"]:
            st.caption("Switch to a demo city to place an order.")
        if st.button(f"Buy {received:,} {entry['unit']} for {amount:,} coins", type="primary",
                     disabled=not city["is_demo"] or not auth.can(user, "update") or balance < 0, key=f"{key}_buy"):
            _order(key, lambda ref: crud.buy_city_supplies(user, city_id, code, bundles, ref),
                   f"Order received. Added {received:,} {entry['unit']} of {entry['name']}.")


def business_grant(user, city, snap) -> None:
    city_id = city["city_id"]
    key = f"town_grant_{city_id}"
    ui.flash(key)
    box = st.expander("Fund a local business", key=f"{key}_panel", on_change="rerun")
    if not box.open:
        return
    with box:
        names = {r["business_id"]: r["business_name"] for r in crud.list_businesses(user, city_id)}
        if not names:
            st.caption("Register a business to make it eligible for grants.")
            return
        business_id = st.selectbox("Grant recipient", names.keys(), format_func=names.get, key=f"{key}_recipient")
        amount = st.number_input("Grant amount (coins)", min_value=1, max_value=100000, value=10, key=f"{key}_amount")
        balance = snap["treasury"] - amount
        st.caption(f"Treasury after the grant: {balance:,} coins." if balance >= 0 else f"Budget short by {-balance:,} coins.")
        if st.button("Approve business grant", type="primary", key=f"{key}_approve",
                     disabled=not city["is_demo"] or not auth.can(user, "create") or balance < 0):
            _order(key, lambda ref: crud.grant_business_funds(user, city_id, business_id, amount, ref),
                   f"Transferred {amount:,} coins to {names[business_id]}.")


def _sites(rows):
    return {row["building_id"]: f"{row['building_name']} · {row['district_name']}" for row in rows}


def _household(user, city):
    key = f"town_household_{city['city_id']}"
    ui.flash(key)
    with st.container(border=True):
        st.subheader("Register a household")
        sites = _sites(crud.homes_without_households(user, city["city_id"]))
        if not sites:
            st.caption("All completed homes have a household. Build a home to register another.")
            return
        with st.form(key):
            site = st.selectbox("Home", sites.keys(), format_func=sites.get)
            name = st.text_input("Household name", max_chars=80)
            if st.form_submit_button("Register household", type="primary",
                                     disabled=not city["is_demo"] or not auth.can(user, "create")):
                ui.attempt(lambda: crud.register_household(user, city["city_id"], site, name), key,
                           "Household registered. Residents can now be assigned to it.")


def _register_business(user, city):
    key = f"town_business_{city['city_id']}"
    ui.flash(key)
    with st.container(border=True):
        st.subheader("Open a business")
        sites = _sites(crud.business_sites(user, city["city_id"]))
        if not sites:
            st.caption("Build a commercial space or farm to open a new business there.")
            return
        with st.form(key):
            left, right = st.columns(2)
            site = left.selectbox("Business location", sites.keys(), format_func=sites.get)
            name = right.text_input("Business name", max_chars=80)
            industry = left.selectbox("Industry", crud.BUSINESS_INDUSTRIES, format_func=str.title)
            role = right.text_input("First job title", max_chars=60)
            wage = left.number_input("Wage per payday (coins)", min_value=0, max_value=10000, value=5)
            positions = right.number_input("Open positions", min_value=1, max_value=100, value=2)
            if st.form_submit_button("Register business and post jobs", type="primary",
                                     disabled=not city["is_demo"] or not auth.can(user, "create")):
                ui.attempt(lambda: crud.register_business(user, city["city_id"], site, name, industry, role, wage, positions),
                           key, "Business opened. Its first jobs are ready to fill.")


def manage(user, city) -> None:
    st.subheader("Manage the town")
    if not city["is_demo"]:
        st.caption("This city is read-only. Select a demo city to make changes.")
    choice = st.segmented_control("Management area", ("Residents & staffing", "Construction", "Business permits & stock"),
                                  key=f"town_desk_{city['city_id']}", required=True, default="Residents & staffing",
                                  label_visibility="collapsed", width="stretch")
    if choice == "Residents & staffing":
        pigs.manage()
    elif choice == "Construction":
        _household(user, city)
        buildings.manage()
    else:
        _register_business(user, city)
        businesses.manage()
