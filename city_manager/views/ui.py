"""Small helpers shared by the pages."""
import pandas as pd
import streamlit as st

from core import auth, crud

# Filled in by app.py with the navigation pages, so any page can link to any other.
PAGES: dict = {}


def link(key: str, label: str, icon: str | None = None, **kwargs) -> None:
    """A button that opens another page of the app."""
    if key in PAGES:
        st.page_link(PAGES[key], label=label, icon=icon, **kwargs)


def user() -> auth.User:
    return st.session_state["user"]


def city() -> dict:
    return st.session_state["city"]


def writable() -> bool:
    return bool(city()["is_demo"])


def show_sql(log, title: str = "SQL executed") -> None:
    """Shows the statements that ran, with their bound parameters, for the class demo."""
    if not log:
        return
    with st.expander(f"🔎 {title} ({len(log)} statement{'s' if len(log) != 1 else ''})", expanded=True):
        for statement, params in log:
            st.code(statement, language="sql", wrap_lines=True)
            if params:
                st.caption("Parameters: " + ", ".join(f"{k} = {v!r}" for k, v in params.items()))


def keep_sql(key: str, log, message: str) -> None:
    """Remembers the SQL and a success message across the rerun that refreshes the page."""
    st.session_state["flash_" + key] = (message, log)


def flash(key: str) -> None:
    held = st.session_state.pop("flash_" + key, None)
    if held:
        st.success(held[0])
        show_sql(held[1])


def attempt(action, key: str, message: str):
    """Runs a change, shows a friendly message if a rule stops it, and reruns on success."""
    try:
        result = action()
    except (crud.Invalid, auth.NotAllowed) as problem:
        st.error(str(problem))
        return None
    log = result[1] if isinstance(result, tuple) else result
    keep_sql(key, log, message)
    st.rerun()


def table(rows, **kwargs) -> None:
    if rows:
        st.dataframe(pd.DataFrame(rows), hide_index=True, width="stretch", **kwargs)
    else:
        st.info("Nothing to show.")


def protected_note() -> None:
    if not writable():
        st.warning(f"**{city()['name']}** is a protected city, so it is read-only here. Pick a demo city in the sidebar to make changes.")
