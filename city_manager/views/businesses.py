import pandas as pd
import plotly.express as px
import streamlit as st

from core import auth, crud
from views import ui


def page() -> None:
    st.title("🏪 Businesses")
    st.caption("Who owns each business, who works there, what it sells, who shops there and whether it makes money.")
    manage()


def manage() -> None:
    user, city_id = ui.user(), ui.city()["city_id"]
    all_biz = crud.list_businesses(user, city_id)
    if not all_biz:
        st.info("This city has no businesses yet.")
        return
    ui.flash("biz")
    table = pd.DataFrame(all_biz).drop(columns=["business_id"])
    losing = int((table["profit_coins"].astype(int) < 0).sum())
    a, b, c, d = st.columns(4)
    a.metric("Businesses", len(all_biz)); b.metric("Losing money", losing)
    c.metric("Open positions", int(table["open_positions"].astype(int).sum())); d.metric("Total profit", f"{int(table['profit_coins'].astype(int).sum())} 🪙")
    with st.expander("All businesses", expanded=False):
        st.dataframe(table, hide_index=True, width="stretch")
        st.caption("Revenue = sales paid in. Expenses = wages and tax paid out. Profit = revenue − expenses. Start-up grants are not revenue.")

    names = {b["business_id"]: b["business_name"] for b in all_biz}
    biz_id = st.selectbox("Business", list(names), format_func=lambda business_id: names[business_id], key="biz_id")
    if biz_id is None:
        return
    biz = next(b for b in all_biz if b["business_id"] == biz_id)
    detail = crud.business_detail(user, city_id, biz_id)
    st.subheader(f"{biz['business_name']}")
    st.caption(f"{biz['industry'].title()} · owned by {biz['owner_name'] or 'no one'} · in {biz['building_name']}, {biz['district_name']} · opened day {biz['opened_day']}")
    a, b, c, d, e = st.columns(5)
    a.metric("Revenue", f"{biz['revenue_coins']} 🪙"); b.metric("Expenses", f"{biz['expense_coins']} 🪙")
    c.metric("Profit", f"{biz['profit_coins']} 🪙"); d.metric("Account balance", f"{detail['balance']} 🪙"); e.metric("Staff", f"{biz['employees']} of {biz['job_slots']}")

    team, products, customers, money = st.tabs(["👥 Team", "🛒 Products", "🐹 Customers", "💰 Money"])
    with team:
        ui.table([{"job": r["title"], "wage (coins)": r["wage_coins"], "slots": r["slots"], "guinea pig": r["guinea_pig"] or "open position", "since day": r["start_day"]} for r in detail["team"]])
        st.caption("To hire or move a guinea pig, use the Guinea pigs page and change its job.")
        if detail["past_team"]:
            st.caption("Former staff")
            ui.table(detail["past_team"])
    with products:
        ui.table([{k: v for k, v in p.items() if k != "product_id"} for p in detail["products"]])
        ui.protected_note()
        change, add, remove = st.columns(3)
        with change:
            st.markdown("**Change price or stock**")
            if detail["products"]:
                labels = {p["product_id"]: p["name"] for p in detail["products"]}
                pid = st.selectbox("Product", list(labels), format_func=lambda product_id: labels[product_id], key=f"prod_edit_{biz_id}")
                if pid is None:
                    return
                selected_product_id: int = pid
                cur = next(p for p in detail["products"] if p["product_id"] == selected_product_id)
                with st.form(f"prod_update_{pid}"):
                    price = st.number_input("Price (coins)", 0, 10000, int(cur["price_coins"]))
                    stock = st.number_input("Stock", 0, 100000, int(cur["stock_qty"]))
                    if st.form_submit_button("Save", disabled=not ui.writable()):
                        ui.attempt(lambda: crud.update_product(user, city_id, biz_id, selected_product_id, price, stock), "biz", f"{labels[selected_product_id]} was updated.")
            else:
                st.caption("Nothing to change yet.")
        with add:
            st.markdown("**Add a product**")
            if auth.can(user, "create"):
                with st.form(f"prod_add_{biz_id}", clear_on_submit=True):
                    name = st.text_input("Name", max_chars=80)
                    price = st.number_input("Price (coins)", 0, 10000, 3)
                    stock = st.number_input("Stock", 0, 100000, 10)
                    if st.form_submit_button("Add", disabled=not ui.writable()):
                        ui.attempt(lambda: crud.create_product(user, city_id, biz_id, name or "", price, stock), "biz", f"{(name or '').strip()} was added.")
            else:
                st.caption("Only admins can add products.")
        with remove:
            st.markdown("**Remove a product**")
            if not auth.can(user, "delete"):
                st.caption("Only admins can remove products.")
            elif detail["products"]:
                labels = {p["product_id"]: p["name"] for p in detail["products"]}
                pid = st.selectbox("Product", list(labels), format_func=lambda product_id: labels[product_id], key=f"prod_del_{biz_id}")
                if pid is None:
                    return
                sure = st.checkbox("Yes, remove it", key=f"prod_sure_{pid}")
                if st.button("Remove", disabled=not (sure and ui.writable()), key=f"prod_remove_{biz_id}"):
                    ui.attempt(lambda: crud.delete_product(user, city_id, biz_id, pid), "biz", f"{labels[pid]} was removed. Past sales are kept.")
    with customers:
        st.caption(f"{biz['customer_visits']} visits by {biz['unique_customers']} guinea pigs. {biz['repeat_customers']} came back more than once.")
        if detail["customers"]:
            frame = pd.DataFrame(detail["customers"]).astype({"visits": int, "spent_coins": int})
            st.plotly_chart(px.bar(frame.head(12), x="guinea_pig", y="spent_coins", hover_data=["visits", "last_visit_day"], title="Top customers by coins spent",
                                   labels={"guinea_pig": "", "spent_coins": "Coins"}), width="stretch")
            st.dataframe(frame, hide_index=True, width="stretch")
        else:
            st.info("No customer visits are recorded for this business.")
    with money:
        if detail["money"]:
            frame = pd.DataFrame(detail["money"]).astype({"coins": int})
            frame["flow"] = frame["direction"].map({"in": "Money in: ", "out": "Money out: "}) + frame["txn_type"]
            frame["signed"] = frame["coins"].where(frame["direction"] == "in", -frame["coins"])
            st.plotly_chart(px.bar(frame, x="game_day", y="signed", color="flow", title="Coins in and out by day",
                                   labels={"game_day": "Day", "signed": "Coins", "flow": ""}), width="stretch")
            st.caption("Bars above zero are coins received. Bars below zero are coins paid out.")
        else:
            st.info("No money has moved through this business yet.")
