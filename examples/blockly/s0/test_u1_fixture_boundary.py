import unittest
import url_executor as url
import folder_executor as folder
import plan_executor as plan

class U1FixtureBoundary(unittest.TestCase):
    def test_unknown_suffix_is_not_proof_of_trust(self):
        self.assertEqual(url.expected_verdict("https://unverified-classroom-fixture.edu.cn"), "unreliable")

    def test_url_model_has_no_general_reliability_claim(self):
        r = url.run_program(url.correct_program())
        self.assertIs(r["fixture_only"], True)

    def test_url_must_be_text(self):
        p = url.correct_program()
        p[1]["url"] = 1
        with self.assertRaises(url.UrlError):
            url.run_program(p)

    def test_invalid_virtual_folder_name(self):
        for value in (".", "..", 123):
            with self.subTest(value=value):
                p = folder.correct_program()
                p[4]["name"] = value
                with self.assertRaises(folder.FolderError):
                    folder.run_program(p)

    def test_plan_review_must_be_final(self):
        p = plan.correct_program()
        p.insert(2,p.pop())
        with self.assertRaises(plan.PlanError):
            plan.run_program(p)
