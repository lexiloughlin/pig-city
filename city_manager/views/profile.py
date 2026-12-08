"""My profile: avatar, level, city stats, activity and badges."""
import streamlit as st

from core import profile
from views import ui


def _fmt(value) -> str:
    return str(value)[:16] if value else "-"


def page() -> None:
    u = ui.user()
    ui.flash("profile")
    stats, recent, log = profile.overview(u.player_id)
    lvl, into = profile.level(stats["points"])

    with st.container(border=True):
        left, right = st.columns([1, 5], vertical_alignment="center")
        left.markdown(profile.avatar_html(u.avatar_key, u.avatar_color, 104), unsafe_allow_html=True)
        right.markdown(f"## {u.display_name}")
        right.caption(f"{u.email} · {u.role} · member since {_fmt(stats['member_since'])[:10]}")
        right.markdown(f"**Level {lvl} · {profile.title_for(lvl)}** 🌟")
        right.progress(into / 10, text=f"{into} / 10 points to level {lvl + 1}")

    st.subheader("🏙️ My cities")
    a, b, c, d = st.columns(4)
    a.metric("Cities", stats["cities"])
    b.metric("Guinea pigs", stats["pigs"])
    c.metric("Buildings", stats["buildings"])
    d.metric("Businesses", stats["businesses"])
    st.metric("Treasury (all my cities)", f"{int(stats['treasury']):,} coins")

    st.subheader("📈 My activity")
    a, b, c, d = st.columns(4)
    a.metric("Sign-ins", stats["sign_ins"])
    previous = recent[1]["signed_in_at"] if len(recent) > 1 else None
    b.metric("Last visit", _fmt(previous) if previous else "First visit! 🎉")
    c.metric("Mayor's assistant questions", stats["sql_questions"])
    d.metric("Knowledge questions", stats["rag_questions"])

    st.subheader("🏅 Badges")
    cols = st.columns(4)
    for i, (emoji, name, how, key, target) in enumerate(profile.BADGES):
        have = int(stats[key])
        earned = have >= target
        with cols[i % 4].container(border=True):
            st.markdown(f"<div style='font-size:34px;text-align:center;{'' if earned else 'filter:grayscale(1);opacity:.35;'}'>{emoji}</div>", unsafe_allow_html=True)
            st.markdown(f"**{name}** {'✅' if earned else '🔒'}")
            st.caption(how if earned else f"{how} ({min(have, target):,} / {target:,})")

    st.subheader("🎀 Customize my avatar")
    with st.container(border=True):
        pick = st.radio("Avatar", list(profile.AVATARS), index=list(profile.AVATARS).index(u.avatar_key) if u.avatar_key in profile.AVATARS else 0,
                        format_func=lambda k: f"{profile.AVATARS[k][0]} {profile.AVATARS[k][1]}", horizontal=True)
        color = st.color_picker("Background color", u.avatar_color)
        name = st.text_input("Display name", u.display_name, max_chars=80)
        preview, action = st.columns([1, 4], vertical_alignment="center")
        preview.markdown(profile.avatar_html(pick, color, 72), unsafe_allow_html=True)
        if action.button("Save my profile", type="primary"):
            def save():
                updated, sql_log = profile.update_profile(u, name, pick, color)
                st.session_state["user"] = updated
                return None, sql_log
            ui.attempt(save, "profile", "Profile saved! 🎀")

    with st.expander("🕒 Recent sign-ins"):
        ui.table([{"Signed in at": _fmt(r["signed_in_at"])} for r in recent])
    ui.show_sql(log, "SQL behind this page")
