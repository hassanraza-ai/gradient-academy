"""Tests for the dataset validator and the single-file build."""

from __future__ import annotations

import copy
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import build  # noqa: E402


class BuildTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = build.load_data()

    def validate(self, data=None):
        return build.validate(data if data is not None else copy.deepcopy(self.data))

    # ---------------------------------------------------------------- dataset

    def test_real_dataset_has_no_errors(self):
        errors, warnings = self.validate()
        self.assertEqual(errors, [])
        self.assertTrue(
            all("ladder-only" in warning for warning in warnings),
            f"unexpected warnings: {warnings}",
        )

    def test_real_dataset_counts(self):
        meta = self.data["meta"]
        self.assertEqual(meta["quest_total"], 80)
        self.assertEqual(meta["boss_total"], 12)
        self.assertEqual(meta["concept_total"], 88)
        self.assertEqual(meta["xp_total"], 6030)

    def test_every_act_has_a_boss_and_projects(self):
        act_ids = {act["id"] for act in self.data["acts"]}
        for act in self.data["acts"]:
            self.assertIn(act["boss"], {b["id"] for b in self.data["bosses"]})
            projects = [p for p in self.data["projects"] if p["act"] == act["id"]]
            self.assertTrue(projects, f"act {act['id']} has no projects")
        self.assertEqual(len(act_ids), 12)

    # -------------------------------------------------------------- rejections

    def test_wrong_meta_count_is_an_error(self):
        data = copy.deepcopy(self.data)
        data["meta"]["quest_total"] += 1
        errors, _ = build.validate(data)
        self.assertTrue(any("meta.quest_total" in error for error in errors), errors)

    def test_unknown_concept_is_an_error(self):
        data = copy.deepcopy(self.data)
        data["projects"][0]["concepts"].append("ghost-concept")
        errors, _ = build.validate(data)
        self.assertTrue(any("ghost-concept" in error for error in errors), errors)

    def test_unknown_boss_reference_is_an_error(self):
        data = copy.deepcopy(self.data)
        data["acts"][0]["boss"] = "B99"
        errors, _ = build.validate(data)
        self.assertTrue(any("B99" in error for error in errors), errors)

    def test_boss_act_mismatch_is_an_error(self):
        data = copy.deepcopy(self.data)
        data["bosses"][0]["act"] = 99
        errors, _ = build.validate(data)
        self.assertTrue(any("unknown act" in error for error in errors), errors)

    def test_duplicate_ids_are_an_error(self):
        data = copy.deepcopy(self.data)
        data["projects"].append(copy.deepcopy(data["projects"][0]))
        errors, _ = build.validate(data)
        self.assertTrue(any("duplicate project id" in error for error in errors), errors)

    def test_ranks_must_increase(self):
        data = copy.deepcopy(self.data)
        data["ranks"][-1]["xp"] = data["ranks"][-2]["xp"]
        errors, _ = build.validate(data)
        self.assertTrue(any("strictly increasing" in error for error in errors), errors)

    def test_badge_condition_is_checked(self):
        data = copy.deepcopy(self.data)
        data["badges"].append({"id": "bad", "name": "Bad", "condition": {"type": "vibes", "value": 1}})
        errors, _ = build.validate(data)
        self.assertTrue(any("unknown condition type" in error for error in errors), errors)

    def test_badge_quest_reference_is_checked(self):
        data = copy.deepcopy(self.data)
        data["badges"].append(
            {"id": "bad", "name": "Bad", "condition": {"type": "quest-ids", "value": ["NOPE"]}}
        )
        errors, _ = build.validate(data)
        self.assertTrue(any("NOPE" in error for error in errors), errors)

    def test_profile_defaults_cover_every_group(self):
        data = copy.deepcopy(self.data)
        groups = {c["group"] for c in data["concepts"]}
        victim = sorted(groups)[0]
        del data["profiles"][0]["defaults"][victim]
        errors, _ = build.validate(data)
        self.assertTrue(any(victim in error for error in errors), errors)

    def test_override_level_must_be_in_range(self):
        data = copy.deepcopy(self.data)
        cid = next(iter(data["profiles"][0]["overrides"]))
        data["profiles"][0]["overrides"][cid] = 9
        errors, _ = build.validate(data)
        self.assertTrue(any("must be an integer 0-4" in error for error in errors), errors)

    # ------------------------------------------------------------------ build

    def test_js_literal_escapes_closing_script_tag(self):
        payload = {"x": "</script><script>alert(1)</script>"}
        literal = build.js_literal(payload)
        self.assertNotIn("</script>", literal)
        self.assertIn("<\\/script>", literal)

    def test_build_is_deterministic(self):
        first = build.build_html(self.data)
        second = build.build_html(self.data)
        self.assertEqual(first, second)

    def test_build_contains_the_dataset_and_no_external_scripts(self):
        html = build.build_html(self.data)
        self.assertIn("window.CURRICULUM_DATA=", html)
        self.assertIn("Gradient Academy", html)
        self.assertIn("<style>", html)
        self.assertNotIn("<script src=", html)
        self.assertNotIn('href="http', html)

    def test_index_html_is_current(self):
        out = ROOT / "index.html"
        self.assertTrue(out.exists(), "run python3 scripts/build.py first")
        self.assertEqual(
            out.read_text(encoding="utf-8"),
            build.build_html(self.data),
            "index.html is stale; run python3 scripts/build.py",
        )


if __name__ == "__main__":
    unittest.main()
