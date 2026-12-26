import unittest
import access_executor as access
import iteration_executor as iteration

class U4FixtureBoundary(unittest.TestCase):
    def test_whitespace_alt_text_does_not_pass(self):
        p=access.correct_program()
        next(b for b in p if b["type"]=="alt")["text"]="   "
        with self.assertRaises(access.AccessError):
            access.run_program(p)
    def test_unknown_content_kind_is_rejected(self):
        p=access.correct_program()
        p[1]["kind"]="unknown"
        with self.assertRaises(access.AccessError):
            access.run_program(p)
    def test_empty_feedback_is_not_a_revision(self):
        p=iteration.correct_program()
        next(b for b in p if b["type"]=="feedback")["text"]=" "
        with self.assertRaises(iteration.IterationError):
            iteration.run_program(p)
