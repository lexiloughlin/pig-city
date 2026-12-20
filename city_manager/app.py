"""Pig City Manager: a Streamlit app for the Pig City database.

Run:  streamlit run app.py        (from the city_manager folder, after setting up .env; see README.md)
"""
import streamlit as st

from core import auth
from core import profile as player_profile
from views import analytics, buildings, businesses, chat, explorer, knowledge, overview, pigs, profile, ui

st.set_page_config(page_title="Pig City Manager", page_icon="🐹", layout="wide")

LOGIN_CSS = """
<style>
[data-testid="stApp"] {
  background: radial-gradient(circle at 12% 8%, #ffe0ea 0, transparent 38%),
              radial-gradient(circle at 88% 12%, #fff0c4 0, transparent 36%),
              radial-gradient(circle at 50% 105%, #dcefd5 0, transparent 46%), #fdf6ea;
}
[data-testid="stHeader"] { background: transparent; }
[data-testid="stForm"] {
  background: rgba(255, 255, 255, .88); border: 3px solid #fff; border-radius: 28px;
  padding: 1.6rem 1.6rem 1rem; box-shadow: 0 14px 40px rgba(199, 84, 131, .18);
}
[data-testid="stForm"] input { border-radius: 14px; }
[data-testid="stFormSubmitButton"] button { width: 100%; border-radius: 999px; font-weight: 700; padding: .55rem 0; }
.pc-hero { text-align: center; margin: 2.2rem 0 1.1rem; }
.pc-row { font-size: 2.3rem; letter-spacing: .4rem; }
.pc-row span { display: inline-block; animation: pc-bounce 2.4s ease-in-out infinite; }
.pc-row span:nth-child(2) { animation-delay: .2s; } .pc-row span:nth-child(3) { animation-delay: .4s; }
.pc-row span:nth-child(4) { animation-delay: .6s; } .pc-row span:nth-child(5) { animation-delay: .8s; }
.pc-title { font-size: 2.7rem; font-weight: 800; color: #c75483; line-height: 1.1; margin-top: .4rem; }
.pc-sub { color: #7a5a3a; margin-top: .35rem; font-size: 1.05rem; }
@keyframes pc-bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
</style>
"""


def sign_in_page() -> None:
    st.markdown(LOGIN_CSS, unsafe_allow_html=True)
    _, middle, _ = st.columns([1, 1.25, 1])
    with middle:
        st.markdown("""<div class="pc-hero">
            <div class="pc-row"><span>🐹</span><span>🌱</span><span>🏡</span><span>🥕</span><span>🐹</span></div>
            <div class="pc-title">Pig City</div>
            <div class="pc-sub">Welcome back, mayor! Your little town missed you. 💕</div></div>""", unsafe_allow_html=True)
        with st.form("sign_in"):
            email = st.text_input("Email", placeholder="mayor@pigcity.example")
            password = st.text_input("Password", type="password", placeholder="your secret hay stash")
            if st.form_submit_button("Let's go! 🌸", type="primary"):
                try:
                    found = auth.sign_in(email, password)
                except Exception:
                    st.error("The database is not reachable. Check the settings in .env and that MySQL is running.")
                    return
                if found:
                    try:
                        player_profile.record_sign_in(found.player_id)
                    except Exception:
                        pass  # a missing sign-in log must never lock someone out; the profile page will show the real error
                    st.session_state["user"] = found
                    st.session_state["just_signed_in"] = True
                    st.rerun()
                st.error("Hmm, that email and password do not match an account. 🥺")
        with st.expander("Class demo accounts"):
            st.write("`mayor@pigcity.example` (admin) and `visitor@pigcity.example` (player).")
            st.caption("Set a password with `python manage.py set-password <email>`.")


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

PAGE_LIST = {
    "overview": st.Page(overview.page, title="Town Hall (mayor's dashboard)", icon="🏛️", url_path="overview", default=True),
    "profile": st.Page(profile.page, title="My profile", icon="🎀", url_path="profile"),
    "guinea-pigs": st.Page(pigs.page, title="Guinea pigs", icon="🐹", url_path="guinea-pigs"),
    "buildings": st.Page(buildings.page, title="Buildings", icon="🏠", url_path="buildings"),
    "businesses": st.Page(businesses.page, title="Businesses", icon="🏪", url_path="businesses"),
    "analytics": st.Page(analytics.page, title="Analytics", icon="📊", url_path="analytics"),
    "sql-chat": st.Page(chat.page, title="Mayor's assistant", icon="💬", url_path="sql-chat"),
    "knowledge": st.Page(knowledge.page, title="Knowledge assistant (RAG)", icon="📚", url_path="knowledge"),
    "database": st.Page(explorer.page, title="Database explorer", icon="🗂️", url_path="database"),
}
ui.PAGES.update(PAGE_LIST)

if st.session_state.pop("just_signed_in", False):
    st.toast(f"Welcome back, {user.display_name}! {player_profile.AVATARS.get(user.avatar_key, ('🐹',))[0]}")

with st.sidebar:
    st.markdown(player_profile.avatar_html(user.avatar_key, user.avatar_color, 60), unsafe_allow_html=True)
    st.markdown(f"**{user.display_name}**  \n{user.email} · `{user.role}`")
    ui.link("profile", "My profile", "🎀")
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

st.navigation(list(PAGE_LIST.values())).run()
