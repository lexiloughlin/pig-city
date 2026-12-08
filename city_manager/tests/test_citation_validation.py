"""Run independently with python -m unittest discover -s tests -p test_citation_validation.py."""
import unittest
from unittest.mock import MagicMock, patch

from core import rag


class CitationValidation(unittest.TestCase):
    def test_answer_and_logged_references(self):
        cases = [
            ("Documented [2].", "ok", [2]),
            ("Missing citation.", "invalid_citations", []),
            ("Unknown [9].", "invalid_citations", []),
            ("Mixed [1] and [9].", "invalid_citations", []),
            ("Malformed [1] [source].", "invalid_citations", []),
            (rag.NO_ANSWER, "no_match", []),
        ]
        for reply, status, expected in cases:
            with self.subTest(reply=reply):
                sources = [rag.Source(i, "Housing", "Beds", "housing.md", "implemented", 1, 1.0, "Text") for i in (1, 2)]
                engine = MagicMock()
                connection = engine.begin.return_value.__enter__.return_value
                with (patch.object(rag, "require"), patch.object(rag, "retrieve", return_value=sources),
                      patch.object(rag.db, "app_engine", return_value=engine),
                      patch.object(rag.llm, "complete", return_value=rag.llm.LLMReply(reply, "test"))):
                    answer = rag.ask(MagicMock(), 1, 1, "Question")
                self.assertEqual(answer.status, status)
                self.assertEqual([s.number for s in answer.sources], expected)
                saved = [args[1]["n"] for args, _ in connection.execute.call_args_list if "ai_message_citations" in str(args[0])]
                self.assertEqual(saved, expected)
                if status == "invalid_citations":
                    self.assertNotEqual(answer.text, reply)
