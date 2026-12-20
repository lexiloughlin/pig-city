"""Pig City Manager: a Streamlit app for the Pig City database.

Run:  streamlit run app.py        (from the city_manager folder, after setting up .env; see README.md)
"""
import streamlit as st

from core import auth
from views import analytics, buildings, businesses, chat, explorer, knowledge, overview, pigs

st.set_page_config(page_title="Pig City Manager", page_icon="🐹", layout="wide")


def sign_in_page() -> None:
    st.title("🐹 Pig City Manager")
    if auth.demo_name_only():
        st.write("Class demo: enter your name to look around. No password needed.")
        with st.form("demo_sign_in"):
            name = st.text_input("Your name")
            if st.form_submit_button("Enter", type="primary"):
                try:
                    found = auth.demo_sign_in(name)
                except Exception:
                    st.error("The database is not reachable. Check the settings in .env and that MySQL is running.")
                    return
                if found:
                    st.session_state["user"] = found
                    st.rerun()
                st.error("Please type a name.")
        return
    st.write("Sign in to manage your guinea pig city.")
    with st.form("sign_in"):
        email = st.text_input("Email")
        password = st.text_input("Password", type="password")
        if st.form_submit_button("Sign in", type="primary"):
            try:
                found = auth.sign_in(email, password)
            except Exception:
                st.error("The database is not reachable. Check the settings in .env and that MySQL is running.")
                return
            if found:
                st.session_state["user"] = found
                st.rerun()
            st.error("That email and password do not match an account.")
    st.caption("Accounts get a password with `python manage.py set-password <email>`.")


if "user" not in st.session_state:
    sign_in_page()
    st.stop()

user: auth.User = st.session_state["user"]
try:
    user = auth.refresh(user)
    st.session_state["user"] = user
except auth.NotAllowed:
    st.session_state.clear()
    st.rerun()
cities = auth.cities_for(user)
with st.sidebar:
    st.markdown(f"**{user.display_name}**  \n{user.email} · `{user.role}`")
    if not cities:
        st.error("No cities are linked to this account.")
        st.stop()
    ids = [c["city_id"] for c in cities]
    labels = {c["city_id"]: f"{c['name']} {'(demo)' if c['is_demo'] else '🔒'}" for c in cities}
    chosen = st.selectbox("City", ids, format_func=lambda city_id: labels[city_id], key="city_id")
    st.session_state["city"] = next(c for c in cities if c["city_id"] == chosen)
    st.caption("🔒 protected: read-only. Demo cities accept changes.")
    if st.button("Sign out"):
        st.session_state.clear()
        st.rerun()

st.navigation([
    st.Page(overview.page, title="City overview", icon="🏙️", url_path="overview", default=True),
    st.Page(pigs.page, title="Guinea pigs", icon="🐹", url_path="guinea-pigs"),
    st.Page(buildings.page, title="Buildings", icon="🏠", url_path="buildings"),
    st.Page(businesses.page, title="Businesses", icon="🏪", url_path="businesses"),
    st.Page(analytics.page, title="Analytics", icon="📊", url_path="analytics"),
    st.Page(chat.page, title="Ask your city (SQL Chat)", icon="💬", url_path="sql-chat"),
    st.Page(knowledge.page, title="Knowledge assistant (RAG)", icon="📚", url_path="knowledge"),
    st.Page(explorer.page, title="Database explorer", icon="🗂️", url_path="database"),
]).run()
