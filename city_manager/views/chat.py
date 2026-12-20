import pandas as pd
import plotly.express as px
import streamlit as st

from core import sql_chat, sql_guard
from core.config import settings
from views import ui

STATUS = {"ok": "✅ Query ran", "rejected": "⛔ Blocked", "db_error": "⚠️ Database error", "llm_error": "⚠️ Model unavailable", "rate_limited": "⏳ Slow down"}


def _chart(columns, rows):
    """Draws a chart when the result is one label column plus numbers, or a day column plus numbers."""
    if len(rows) < 2 or len(columns) < 2:
        return
    frame = pd.DataFrame(rows, columns=columns)
    numeric = [c for c in columns if pd.api.types.is_numeric_dtype(frame[c])]
    labels = [c for c in columns if c not in numeric]
    if "game_day" in numeric and len(numeric) > 1:
        st.plotly_chart(px.line(frame.sort_values("game_day"), x="game_day", y=[c for c in numeric if c != "game_day"], color=labels[0] if labels else None, markers=True), width="stretch")
    elif labels and numeric and len(frame) <= 40:
        st.plotly_chart(px.bar(frame, x=labels[0], y=numeric[0]), width="stretch")


def _show(res: sql_chat.ChatResult) -> None:
    if res.status == "ok":
        st.markdown(res.explanation or "_No explanation was generated._")
        st.caption(f"{STATUS['ok']} · {len(res.rows)} row{'s' if len(res.rows) != 1 else ''}{' (more were cut off at the row limit)' if res.truncated else ''} · {res.duration_ms} ms · views: {', '.join(res.views)}")
        if res.rows:
            st.dataframe(pd.DataFrame(res.rows, columns=res.columns), hide_index=True, width="stretch")
            _chart(res.columns, res.rows)
    else:
        st.error(f"{STATUS.get(res.status, res.status)}: {res.error}")
        st.caption(f"{res.duration_ms} ms · no results are shown because the query did not run.")
    if res.generated_sql:
        with st.expander("SQL: what the model wrote and what actually ran"):
            st.caption("Written by the model")
            st.code(res.generated_sql, language="sql", wrap_lines=True)
            if res.executed_sql:
                st.caption("Executed after the safety check (limited to your city, row limit added)")
                st.code(res.executed_sql, language="sql", wrap_lines=True)


def _gate() -> bool:
    for ok, why in (settings.llm_ready(), settings.chat_db_ready()):
        if not ok:
            st.warning("The mayor's assistant is not set up yet. " + why)
            return False
    return True


def render(user, city, briefing: str = "", questions: list[str] | None = None, prefix: str = "") -> None:
    """The conversation itself. Used by the assistant page and by the mayor's dashboard, which share one history per player and city."""
    state_key = f"chat_{user.player_id}_{city['city_id']}"
    chat = st.session_state.setdefault(state_key, {"conversation": None, "history": []})
    pending_key = f"pending_question_{state_key}"
    picked = st.session_state.pop(pending_key, None)
    with st.expander("Suggested questions", expanded=not chat["history"]):
        cols = st.columns(2)
        for i, q in enumerate(questions or sql_chat.SUGGESTED):
            if cols[i % 2].button(q, key=f"{prefix}suggest_{i}", width="stretch"):
                picked = q
    for res in chat["history"]:
        st.chat_message("user").write(res.question)
        with st.chat_message("assistant"):
            _show(res)
    question = st.chat_input("Ask your assistant about the city", key=f"{prefix}chat_input") or picked
    if question:
        if chat["conversation"] is None:
            chat["conversation"] = sql_chat.start_conversation(user, city["city_id"])
        st.chat_message("user").write(question)
        with st.chat_message("assistant"), st.spinner("Writing and checking a query…"):
            res = sql_chat.ask(user, city["city_id"], chat["conversation"], question, briefing=briefing)
            _show(res)
        chat["history"].append(res)
    if chat["history"] and st.button("Clear this conversation", key=f"{prefix}clear"):
        st.session_state.pop(state_key)
        st.rerun()


def page() -> None:
    from core import mayor
    from views import overview
    user, city = ui.user(), ui.city()
    st.title("💬 Mayor's assistant")
    st.caption(f"Ask about **{city['name']}** in plain English. The assistant writes a SQL query, the app checks it, and the answer comes from the real rows. It also knows the city's open issues from the Town Hall dashboard.")
    if not _gate():
        st.stop()
    data = overview.load(city["city_id"])
    snap = overview.snapshot(data)
    score, found = mayor.scores(snap), mayor.alerts(snap)
    with st.expander("What the assistant knows right now"):
        st.text(mayor.briefing(snap, score, found))
    with st.expander("How this is kept safe"):
        st.markdown("""
- The model never touches the database. It only writes text.
- The app parses that text and allows a single `SELECT` on a fixed list of analytics views, with approved functions only.
- Every view is rewritten to your city's rows before it runs, whatever the query asked for.
- It runs as a database account that can only read those views, in a read-only transaction, with a time limit and a row limit.
- The assistant cannot create, change or delete anything. Changes are made on the Guinea pigs, Buildings and Businesses pages.
- Blocked queries are shown as blocked. No answer is invented.""")
        st.caption("Views available: " + ", ".join(sql_guard.ALLOWED_VIEWS))
    render(user, city, mayor.briefing(snap, score, found), mayor.suggested_questions(found, 8))
