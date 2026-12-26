import unittest
import beat_executor as beat
import card_executor as card
import dance_executor as dance

class U1SilentBoundary(unittest.TestCase):
    def test_beat_is_symbolic_only(self):
        self.assertIs(beat.run_program(beat.correct_program())["silent_model"],True)
    def test_unknown_beat_symbol_rejected(self):
        p=beat.correct_program()
        p[1]["beats"]=["unknown","rest"]
        p[3]["beats"]=p[1]["beats"]*2
        with self.assertRaises(beat.BeatError):
            beat.run_program(p)
    def test_card_is_silent_and_not_published(self):
        r=card.run_program(card.correct_program())
        self.assertIs(r["silent_model"],True)
        self.assertIs(r["actual_publication"],False)
