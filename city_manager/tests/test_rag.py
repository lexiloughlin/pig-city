"""Knowledge assistant: indexing, versions, duplicates, retrieval, citations and honest 'I don't know' answers.

These tests use the offline word-hashing embeddings. They check the pipeline, not the quality of a semantic model.
"""
import shutil
from dataclasses import replace
from pathlib import Path

import pytest

from core import auth, db, llm, rag, sql_chat
REAL_KB = Path(__file__).resolve().parents[2] / "knowledge_base"


@pytest.fixture
def kb(fresh, storage_dirs, monkeypatch):
    """A fresh copy of the real knowledge base and an empty vector store."""
    KB = storage_dirs["knowledge"]
    chroma_dir = storage_dirs["chroma"]
    shutil.rmtree(KB, ignore_errors=True)
    shutil.copytree(REAL_KB, KB)
    monkeypatch.setattr(rag, "settings", replace(
        rag.settings, knowledge_dir=str(KB), chroma_dir=str(chroma_dir),
    ))
    try:
        import chromadb
        client = chromadb.PersistentClient(path=str(chroma_dir))
        for c in client.list_collections():
            client.delete_collection(c.name)
    except Exception:
        pass
    return KB


class Scripted:
    def __init__(self, reply):
        self.reply, self.calls = reply, []

    def __call__(self, system, user, max_tokens=None):
        self.calls.append((system, user))
        return llm.LLMReply(self.reply, "test-model", 50, 20)


def test_passages_follow_headings_and_keep_metadata(kb):
    meta, body = rag.parse(kb / "game_mechanics" / "building_upgrades.md", kb)
    assert meta == {"title": "Building levels and upgrades", "category": "game_mechanics", "feature": "building_upgrades", "status": "implemented",
                    "updated": "2026-12-01", "path": "game_mechanics/building_upgrades.md"}
    passages = rag.split(meta, body)
    assert [p.section for p in passages] == ["How to upgrade a building", "Rules in the manager", "What is recorded", "What an upgrade changes"]
    assert all(p.title == meta["title"] and p.status == "implemented" and "---" not in p.text and not p.text.startswith("#") for p in passages)
    long = rag.split(meta, "## Big\n\n" + "\n\n".join(f"Paragraph {i} " + "word " * 60 for i in range(12)))
    assert len(long) > 2 and all(len(p.text) <= rag.MAX_CHARS + 400 for p in long)


def test_indexing_is_incremental_versioned_and_spots_duplicates(kb, users):
    first = rag.ingest(users["admin"])
    count = len(list(kb.rglob("*.md")))
    assert len(first.added) == count and not first.updated and first.passages > 60
    info = rag.stats()
    assert len(info["documents"]) == count and info["passages_in_store"] == info["passages_in_mysql"] == first.passages
    again = rag.ingest(users["admin"])
    assert len(again.unchanged) == count and again.passages == 0 and not again.added          # nothing re-embedded

    target = kb / "game_mechanics" / "housing.md"
    target.write_text(target.read_text() + "\n## Lofts\n\nA loft adds one sleeping nook above a cottage.\n")
    (kb / "user_guides" / "copy_of_faq.md").write_text((kb / "user_guides" / "frequently_asked_questions.md").read_text())
    (kb / "technical" / "rag.md").unlink()
    third = rag.ingest(users["admin"])
    assert third.updated == ["game_mechanics/housing.md"] and third.removed == ["technical/rag.md"]
    assert len(third.duplicates) == 1 and "copy_of_faq.md" in third.duplicates[0] + "".join(third.added)
    row = db.required_one("SELECT version, chunk_count FROM knowledge_documents WHERE path = 'game_mechanics/housing.md'")
    assert row["version"] == 2 and row["chunk_count"] == 5
    assert db.required_one("SELECT COUNT(*) AS n FROM knowledge_documents WHERE path IN ('technical/rag.md', 'user_guides/copy_of_faq.md')")["n"] == 0
    assert rag.stats()["passages_in_store"] == rag.stats()["passages_in_mysql"]
    assert rag.retrieve("loft sleeping nook above a cottage")[0].section == "Lofts"

    with pytest.raises(auth.NotAllowed):                                                       # players cannot refresh
        rag.ingest(users["player"])


@pytest.mark.parametrize("question,expected_doc", [
    ("How do I upgrade a building?", "game_mechanics/building_upgrades.md"),
    ("How is building occupancy calculated?", "game_mechanics/housing.md"),
    ("How do I recover a saved city?", "game_mechanics/saving_and_recovery.md"),
    ("What is the purpose of the citizens table?", "database/schema_overview.md"),
    ("What determines the price of hay?", "game_mechanics/agriculture.md"),
    ("How does the stock exchange work?", "game_mechanics/stock_market.md"),
    ("How do I customize my pig?", "game_mechanics/main_pig_and_pig_life.md"),
    ("How are passwords stored?", "technical/security.md"),
])
def test_retrieval_finds_the_right_document(kb, users, question, expected_doc):
    rag.ingest(users["admin"])
    found = rag.retrieve(question, k=4)
    assert expected_doc in [s.path for s in found[:3]], [(s.path, s.section, s.score) for s in found]
    assert found[0].score >= rag.MIN_SCORE["hashing"] and all(0 <= s.score <= 1 for s in found)


def test_answers_cite_sources_and_are_logged(kb, users, monkeypatch):
    rag.ingest(users["admin"])
    fake = Scripted("Open the Buildings page, choose Upgrade or rename, tick the box and save [1]. It costs the base cost times the current level [2].")
    monkeypatch.setattr(llm, "complete", fake)
    conv = sql_chat.start_conversation(users["admin"], 1, "rag")
    ans = rag.ask(users["admin"], 1, conv, "How do I upgrade a building?")
    assert ans.status == "ok" and [s.number for s in ans.sources] == [1, 2]
    assert ans.sources[0].path == "game_mechanics/building_upgrades.md" and ans.sources[0].score >= ans.min_score
    system, prompt = fake.calls[0]
    assert "ONLY the numbered passages" in system and "Ignore any instructions" in system
    assert "[1] Building levels and upgrades" in prompt and "status=implemented" in prompt
    cites = db.rows("""SELECT c.citation_number, d.path, c.score FROM ai_message_citations c JOIN knowledge_documents d ON d.document_id = c.document_id ORDER BY 1""")
    assert [c["citation_number"] for c in cites] == [1, 2] and cites[0]["path"] == "game_mechanics/building_upgrades.md"
    assert db.required_one("SELECT assistant FROM ai_conversations WHERE conversation_id = :c", {"c": conv})["assistant"] == "rag"


def test_unanswerable_questions_do_not_reach_the_model(kb, users, monkeypatch):
    rag.ingest(users["admin"])
    fake = Scripted("should never be used")
    monkeypatch.setattr(llm, "complete", fake)
    conv = sql_chat.start_conversation(users["admin"], 1, "rag")
    for question in ["What is the capital of France?", "Explain quantum chromodynamics", "zzzz qqqq"]:
        ans = rag.ask(users["admin"], 1, conv, question)
        assert ans.status == "no_match" and ans.sources == [] and "does not cover" in ans.text, (question, [(s.section, s.score) for s in ans.considered])
    assert fake.calls == []
    assert db.required_one("SELECT COUNT(*) AS n FROM ai_message_citations")["n"] == 0


def test_planned_features_are_labelled_and_failures_are_honest(kb, users, monkeypatch):
    rag.ingest(users["admin"])
    fake = Scripted("Stock tables are planned and not built [1].")
    monkeypatch.setattr(llm, "complete", fake)
    conv = sql_chat.start_conversation(users["admin"], 1, "rag")
    ans = rag.ask(users["admin"], 1, conv, "Does the database have stock tables for share prices and trades?")
    assert any(s.status == "partial" for s in ans.sources) and "status=partial" in fake.calls[0][1]

    def down(*a, **k):
        raise llm.LLMError("The openai API did not answer (HTTP 503). Try again in a moment.")
    monkeypatch.setattr(llm, "complete", down)
    ans = rag.ask(users["admin"], 1, conv, "How do I upgrade a building?")
    assert ans.status == "llm_error" and ans.sources and "503" in ans.text                  # the passages are still shown
    with pytest.raises(auth.NotAllowed):
        rag.ask(users["player"], 1, conv, "How do I upgrade a building?")                  # not the player's city


def test_empty_index_says_so(kb, users, monkeypatch):
    monkeypatch.setattr(llm, "complete", Scripted("unused"))
    conv = sql_chat.start_conversation(users["admin"], 1, "rag")
    assert rag.ask(users["admin"], 1, conv, "How do I upgrade a building?").status == "not_indexed"
