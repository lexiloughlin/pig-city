import pandas as pd
import streamlit as st

from core import auth, rag, sql_chat
from core.config import settings
from views import ui

BADGE = {"implemented": "✅ working feature", "partial": "🟡 partly built", "planned": "🕓 planned, not built"}


def _show(ans: rag.Answer) -> None:
    if ans.status == "ok":
        st.markdown(ans.text)
    elif ans.status == "no_match":
        st.info(ans.text)
    else:
        st.warning(ans.text)
    if ans.sources:
        st.caption("Cited passages" if ans.status == "ok" else "Retrieved passages")
        for s in ans.sources:
            with st.expander(f"[{s.number}] {s.title} › {s.section} · match {s.score:.2f} · {BADGE.get(s.status, s.status)}"):
                st.caption(f"knowledge_base/{s.path} · document version {s.version}")
                st.markdown(s.text)
    with st.expander("Technical details: what was retrieved and how the answer was made"):
        st.markdown(f"1. The question was turned into a vector with the **{settings.embeddings}** embedding backend.\n"
                    f"2. ChromaDB returned the {len(ans.considered)} closest passages in {ans.retrieve_ms} ms.\n"
                    f"3. Passages scoring below **{ans.min_score:.2f}** were dropped; {len([s for s in ans.considered if s.score >= ans.min_score])} passed.\n"
                    + (f"4. The model **{ans.model}** responded in {ans.generate_ms} ms." if ans.model else "4. The model was not called."))
        if ans.considered:
            st.dataframe(pd.DataFrame([{"document": s.title, "section": s.section, "score": s.score, "used": s.score >= ans.min_score, "status": s.status} for s in ans.considered]),
                         hide_index=True, width="stretch")


def page() -> None:
    user, city = ui.user(), ui.city()
    st.title("📚 Knowledge assistant")
    st.caption("Ask how Pig City and this app work. Answers come only from the Pig City knowledge base and name their sources. For questions about your city's numbers, use Ask your city.")
    info = rag.stats()
    with st.sidebar:
        st.divider()
        st.caption("Knowledge base")
        st.write(f"{len(info['documents'])} documents · {info['passages_in_store']} passages")
        st.caption(f"Embeddings: {info['embeddings']}")
        if auth.can(user, "refresh_knowledge"):
            if st.button("🔄 Refresh knowledge base"):
                try:
                    with st.spinner("Indexing changed documents…"):
                        report = rag.ingest(user)
                    st.session_state["kb_report"] = report
                except (RuntimeError, auth.NotAllowed) as problem:
                    st.error(str(problem))
                else:
                    st.rerun()
        else:
            st.caption("Only admins can refresh the index.")
    report = st.session_state.pop("kb_report", None)
    if report:
        st.success(f"Index refreshed in {report.seconds}s: {len(report.added)} added, {len(report.updated)} updated, {len(report.unchanged)} unchanged, "
                   f"{len(report.removed)} removed, {len(report.duplicates)} duplicates skipped, {report.passages} passages embedded.")
        for d in report.duplicates:
            st.caption("Duplicate skipped: " + d)

    ask_tab, kb_tab = st.tabs(["Ask", "Knowledge base"])
    with kb_tab:
        if info["passages_in_store"] != info["passages_in_mysql"]:
            st.warning(f"The index is out of date: MySQL lists {info['passages_in_mysql']} passages but the vector store holds {info['passages_in_store']}. An admin should refresh it.")
        a, b, c = st.columns(3)
        a.metric("Documents", len(info["documents"])); b.metric("Passages", info["passages_in_store"]); c.metric("Minimum match score", f"{info['min_score']:.2f}")
        ui.table(info["documents"])
    with ask_tab:
        if not info["documents"]:
            st.warning("The knowledge base has not been indexed yet." + (" Press Refresh knowledge base in the sidebar." if auth.can(user, "refresh_knowledge") else " Ask an admin to refresh it."))
            return
        ok, why = settings.llm_ready()
        if not ok:
            st.warning("The assistant can find passages, but needs a language model to write answers. " + why)
        key = f"rag_{user.player_id}"
        chat = st.session_state.setdefault(key, {"conversation": None, "history": []})
        picked = None
        with st.expander("Suggested questions", expanded=not chat["history"]):
            cols = st.columns(2)
            for i, q in enumerate(rag.SUGGESTED):
                if cols[i % 2].button(q, key=f"rag_suggest_{i}", width="stretch"):
                    picked = q
        for ans in chat["history"]:
            st.chat_message("user").write(ans.question)
            with st.chat_message("assistant"):
                _show(ans)
        question = st.chat_input("Ask how something works") or picked
        if question:
            if chat["conversation"] is None:
                chat["conversation"] = sql_chat.start_conversation(user, city["city_id"], "rag")
            st.chat_message("user").write(question)
            with st.chat_message("assistant"), st.spinner("Searching the knowledge base…"):
                ans = rag.ask(user, city["city_id"], chat["conversation"], question)
                _show(ans)
            chat["history"].append(ans)
        if chat["history"] and st.button("Clear this conversation"):
            st.session_state.pop(key)
            st.rerun()
