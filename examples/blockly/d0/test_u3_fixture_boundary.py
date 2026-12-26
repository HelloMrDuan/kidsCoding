import unittest
import bridge_executor as bridge
import alarm_executor as alarm
import signal_executor as signal

class U3FixtureBoundary(unittest.TestCase):
    def test_safety_related_models_are_labelled_simulation_only(self):
        for mod in (bridge, alarm, signal):
            with self.subTest(module=mod.__name__):
                self.assertIs(mod.run_program(mod.correct_program())["simulation_only"],True)
