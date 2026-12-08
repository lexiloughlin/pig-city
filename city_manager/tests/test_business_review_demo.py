"""Standalone sample and interface tests, also runnable without a MySQL server.

From city_manager: python -m unittest discover -s tests -p test_business_review_demo.py
"""
import json
import sqlite3
import unittest
from dataclasses import replace
from pathlib import Path
from unittest.mock import patch

from streamlit.testing.v1 import AppTest

from business_review_demo import SEED, load_sample
from core import business_review, llm
from core.config import settings

APP = Path(__file__).resolve().parents[1] / "business_review_demo.py"


class BusinessReviewTest(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.row_factory = sqlite3.Row
        self.addCleanup(self.conn.close)
        load_sample(self.conn, SEED.read_text(encoding="utf-8"))

    def rows(self, city=1, first=1, last=14):
        return [dict(r) for r in self.conn.execute(business_review.REPORT_SQL, {
            "city": city, "start_day": first, "end_day": last})]

    def test_full_period_matches_class_seed(self):
        rows = self.rows()
        self.assertEqual((len(rows), sum(r["profit"] < 0 for r in rows)), (12, 5))
        self.assertEqual((sum(r["sales"] for r in rows), sum(r["expenses"] for r in rows)), (528, 540))
        self.assertEqual((rows[0]["business_name"], rows[0]["sales"], rows[0]["expenses"], rows[0]["visits"]),
                         ("Adam & Associates", 0, 52, 2))
        self.assertEqual((rows[-1]["business_name"], rows[-1]["profit"]), ("Fluff Salon", 39))

    def test_city_and_days_and_grants(self):
        self.assertEqual([(r["business_name"], r["sales"], r["expenses"]) for r in self.rows(city=2)],
                         [("Sandbox Snack Stand", 0, 0)])
        self.assertEqual(self.rows(city=3), [])
        self.assertEqual(self.rows(last=7)[0]["business_name"], "Bronson Bank")
        self.assertEqual(self.rows(last=1)[0]["business_name"], "North Hay Field")
        self.assertEqual(len(self.rows(last=1)), 1)
        for field in ("sales", "expenses", "profit", "visits"):
            self.assertEqual(sum(r[field] for r in self.rows()),
                             sum(r[field] for r in self.rows(last=7) + self.rows(first=8)))

    def test_ollama_request_uses_filtered_facts(self):
        local = replace(settings, llm_provider="ollama", llm_model="qwen2.5:3b", ollama_url="http://localhost:11434")
        report = business_review.evidence(self.rows(), (1, 14), ["food"])
        with patch("core.llm.settings", local), patch("core.llm.requests.post") as post:
            post.return_value.status_code = 200
            post.return_value.json.return_value = {"message": {"content": "Test response"}}
            answer = business_review.brief(report)
        self.assertEqual(post.call_args.args[0], "http://localhost:11434/api/chat")
        body = post.call_args.kwargs["json"]
        self.assertEqual(body["model"], "qwen2.5:3b")
        self.assertFalse(body["stream"])
        self.assertEqual(json.loads(body["messages"][1]["content"]), report)
        self.assertEqual((answer.model, answer.text), ("qwen2.5:3b", "Test response"))

    def test_filtered_ui_and_local_model_request(self):
        with patch("views.business_review.settings") as config, \
             patch("core.business_review.llm.complete", return_value=llm.LLMReply("Test briefing", "test-model")) as call:
            config.llm_ready.return_value = (True, "")
            config.llm_provider, config.llm_model = "ollama", "test-model"
            app = AppTest.from_file(str(APP)).run()
            self.assertFalse(app.exception)
            self.assertEqual(app.metric[0].value, "5 of 12")
            app.multiselect[0].set_value(["food"]).run()
            self.assertFalse(app.exception)
            self.assertEqual([m.value for m in app.metric], ["1 of 2", "76 coins", "-25 coins"])
            app.button[0].click().run()
            self.assertFalse(app.exception)
            report = json.loads(call.call_args.args[1])
            self.assertEqual(report["industries"], ["food"])
            self.assertEqual(report["businesses"][0]["name"], "Mochi Bakery")
            self.assertEqual(len(report["businesses"]), 2)
            self.assertEqual([x.value for x in app.text], ["Test briefing"])
            app.slider[0].set_range(1, 7).run()
            self.assertFalse(app.text)
            self.assertEqual(call.call_count, 1)
            call.side_effect = llm.LLMError("Model unavailable")
            app.button[0].click().run()
            self.assertFalse(app.exception)
            self.assertTrue(app.warning)
            self.assertFalse(app.text)
            app.multiselect[0].set_value([]).run()
            self.assertTrue(app.info)
            self.assertFalse(app.button)
