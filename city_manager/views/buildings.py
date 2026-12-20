import streamlit as st

from core import auth, crud
from views import ui


def page() -> None:
    st.title("🏠 Buildings")
    st.caption("Building and upgrading are paid from the city treasury in the same database transaction.")
    manage()


def manage() -> None:
    user, city_id = ui.user(), ui.city()["city_id"]
    ui.protected_note()
    ui.flash("buildings")
    st.metric("City treasury", f"{crud.treasury(user, city_id)} 🪙")
    read, create, update, delete = st.tabs(["🔍 Inspect", "🏗️ Build", "⬆️ Upgrade or rename", "🚜 Remove"])

    with read:
        category = st.selectbox("Category", ["all", "home", "business", "farm", "civic", "decor"], key="bld_cat")
        found, log = crud.list_buildings(user, city_id, category)
        ui.table(found)
        ui.show_sql(log, "SQL for this list")

    everything, _ = crud.list_buildings(user, city_id)
    names = {b["building_id"]: f"{b['building_name']} (level {b['level']})" for b in everything}

    with create:
        if not auth.can(user, "create"):
            st.info("Only admins can construct buildings.")
        else:
            types = {t["building_type_id"]: t for t in crud.building_types()}
            places = {d["district_id"]: f"{d['district_name']} · {d['island_name']}" for d in crud.districts(user, city_id)}
            with st.form("bld_create", clear_on_submit=True):
                name = st.text_input("Building name", max_chars=80)
                a, b = st.columns(2)
                kind = a.selectbox("Type", list(types), format_func=lambda i: f"{types[i]['name']} · {types[i]['base_cost']} coins")
                district = b.selectbox("District", list(places), format_func=lambda district_id: places[district_id])
                a, b = st.columns(2)
                x = a.number_input("Map column", 0, 99, 10)
                y = b.number_input("Map row", 0, 99, 10)
                if st.form_submit_button("Build", type="primary", disabled=not ui.writable()):
                    if kind is None or district is None:
                        st.error("Choose a type and district.")
                    else:
                        ui.attempt(lambda: crud.create_building(user, city_id, district, kind, name or "", x, y), "buildings", f"{(name or '').strip()} was built.")

    with update:
        if not everything:
            st.info("This city has no buildings yet.")
        else:
            bid = st.selectbox("Building", list(names), format_func=lambda building_id: names[building_id], key="bld_update_id")
            if bid is None:
                return
            selected_building_id: int = bid
            current = next(b for b in everything if b["building_id"] == selected_building_id)
            with st.form("bld_update"):
                new_name = st.text_input("Name", current["building_name"], max_chars=80)
                at_top = current["level"] >= current["max_level"]
                upgrade = st.checkbox(f"Upgrade to level {current['level'] + 1}" if not at_top else "Already at the top level", disabled=at_top)
                if st.form_submit_button("Save changes", type="primary", disabled=not ui.writable()):
                    ui.attempt(lambda: crud.update_building(user, city_id, selected_building_id, new_name or "", upgrade), "buildings", f"{(new_name or '').strip()} was updated.")

    with delete:
        if not auth.can(user, "delete"):
            st.info("Only admins can remove buildings.")
        elif not everything:
            st.info("This city has no buildings.")
        else:
            bid = st.selectbox("Building", list(names), format_func=lambda building_id: names[building_id], key="bld_delete_id")
            if bid is None:
                return
            st.caption("Only demo buildings with no household or business can be removed. The database enforces this.")
            sure = st.checkbox("Yes, remove this building permanently", key=f"bld_sure_{bid}")
            if st.button("Remove building", disabled=not (sure and ui.writable())):
                ui.attempt(lambda: crud.delete_building(user, city_id, bid), "buildings", "The building was removed.")
