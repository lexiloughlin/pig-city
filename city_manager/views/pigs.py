import streamlit as st

from core import auth, crud
from views import ui


def page() -> None:
    st.title("🐹 Guinea pigs")
    st.caption("Admins can register and remove guinea pigs. Players can search and update. Changes are only allowed in demo cities.")
    manage()


def manage() -> None:
    user, city_id = ui.user(), ui.city()["city_id"]
    ui.protected_note()
    ui.flash("pigs")
    read, create, update, delete = st.tabs(["🔍 Search", "➕ Register", "✏️ Update", "🗑️ Remove"])

    with read:
        a, b = st.columns([2, 1])
        q = a.text_input("Name contains", key="pig_q")
        status = b.selectbox("Employment", ["all", "employed", "unemployed"], key="pig_status")
        found, log = crud.search_citizens(user, city_id, q, status)
        st.caption(f"{len(found)} guinea pig{'s' if len(found) != 1 else ''}")
        ui.table(found)
        ui.show_sql(log, "SQL for this search")

    everyone, _ = crud.search_citizens(user, city_id)
    names = {r["citizen_id"]: r["citizen_name"] for r in everyone}

    with create:
        if not auth.can(user, "create"):
            st.info("Your role can search and update. Only admins can register new guinea pigs.")
        else:
            with st.form("pig_create", clear_on_submit=True):
                name = st.text_input("Name", max_chars=60)
                a, b, c = st.columns(3)
                fur = a.text_input("Fur color", "tan and white", max_chars=40)
                personality = b.selectbox("Personality", ["cheerful", "curious", "gentle", "playful", "sleepy", "shy", "bold", "clever", "artistic"])
                snack = c.text_input("Favorite snack", "bell pepper", max_chars=40)
                if st.form_submit_button("Register guinea pig", type="primary", disabled=not ui.writable()):
                    ui.attempt(lambda: crud.create_citizen(user, city_id, name or "", fur or "", personality, snack or ""), "pigs", f"{(name or '').strip()} moved in.")

    with update:
        if not everyone:
            st.info("No guinea pigs live here yet.")
        else:
            pig_id = st.selectbox("Guinea pig", list(names), format_func=lambda citizen_id: names[citizen_id], key="pig_update_id")
            if pig_id is None:
                return
            selected_citizen_id: int = pig_id
            pig = crud.get_citizen(user, city_id, selected_citizen_id)
            if pig is None:
                st.error("That guinea pig no longer exists.")
                return
            current = next(r for r in everyone if r["citizen_id"] == selected_citizen_id)
            homes = {None: "No home"} | {h["household_id"]: f"{h['household_name']} · {h['building_name']} ({h['available_housing']} free)" for h in crud.housing_options(user, city_id)}
            jobs = crud.job_options(user, city_id)
            job_labels = {None: "No job"} | {j["job_role_id"]: f"{j['title']} at {j['business_name']} · {j['wage_coins']} coins ({j['open_slots']} open)" for j in jobs}
            current_job = next((j["job_role_id"] for j in jobs if j["title"] == current["job_title"] and j["business_name"] == current["employer_name"]), None)
            with st.form("pig_update"):
                a, b = st.columns(2)
                snack = a.text_input("Favorite snack", pig["favorite_snack"], max_chars=40)
                happiness = b.slider("Happiness", 0, 100, int(pig["happiness"]))
                home = st.selectbox("Home", list(homes), index=list(homes).index(pig["household_id"]), format_func=lambda household_id: homes[household_id])
                job = st.selectbox("Job", list(job_labels), index=list(job_labels).index(current_job), format_func=lambda job_role_id: job_labels[job_role_id])
                if st.form_submit_button("Save changes", type="primary", disabled=not ui.writable()):
                    ui.attempt(lambda: crud.update_citizen(user, city_id, selected_citizen_id, snack or "", happiness, home, job), "pigs", f"{names[selected_citizen_id]} was updated.")

    with delete:
        demo = [r for r in everyone if (crud.get_citizen(user, city_id, r["citizen_id"]) or {}).get("is_demo_record")]
        if not auth.can(user, "delete"):
            st.info("Only admins can remove guinea pigs.")
        elif not demo:
            st.info("There are no demo guinea pigs to remove. Only records marked as demo can be deleted.")
        else:
            pig_id = st.selectbox("Demo guinea pig", [r["citizen_id"] for r in demo], format_func=lambda citizen_id: names[citizen_id], key="pig_delete_id")
            if pig_id is None:
                return
            sure = st.checkbox(f"Yes, remove {names[pig_id]} permanently", key=f"pig_sure_{pig_id}")
            if st.button("Remove guinea pig", disabled=not (sure and ui.writable())):
                ui.attempt(lambda: crud.delete_citizen(user, city_id, pig_id), "pigs", f"{names[pig_id]} was removed.")
