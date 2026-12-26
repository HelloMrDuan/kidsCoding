import unittest
import message_judge_executor as judge
import source_label_executor as label
import license_executor as license
import kind_message_executor as kind
import collab_executor as collab
import initiative_executor as initiative

class U3FixtureBoundary(unittest.TestCase):
    def test_all_models_are_explicitly_fictional(self):
        for mod in (judge,label,license,kind,collab,initiative):
            with self.subTest(mod=mod.__name__):
                self.assertIs(mod.run_program(mod.correct_program())["fixture_only"], True)

    def test_missing_card_provenance_flag_rejected(self):
        p=judge.correct_program()
        p[1].pop("copied_without_permission")
        with self.assertRaises(judge.JudgeError):
            judge.run_program(p)

    def test_collab_review_must_be_final(self):
        p=collab.correct_program()
        p.insert(2,p.pop())
        with self.assertRaises(collab.CollabError):
            collab.run_program(p)
