"""Regression tests for the inherited, wholly virtual R0 U1 executors."""
import unittest
import board_executor as board
import safety_executor as safety
import sign_executor as sign
import buzzer_executor as buzzer

class SimulationOrderTests(unittest.TestCase):
    def test_read_before_virtual_power_is_invalid(self):
        p = board.correct_program()
        p[-1], p[-2] = p[-2], p[-1]
        with self.assertRaises(board.BoardError):
            board.run_program(p)

    def test_sensor_must_be_integer_not_boolean(self):
        for invalid in (True, 1.5, None, "512"):
            with self.subTest(invalid=invalid):
                p = board.correct_program()
                p[-1]["value"] = invalid
                with self.assertRaises(board.BoardError):
                    board.run_program(p)

    def test_safety_record_requires_prior_complete_checks(self):
        p = safety.correct_program()
        p.insert(1, p.pop())
        with self.assertRaises(safety.SafetyError):
            safety.run_program(p)

    def test_after_safety_record_no_additional_checks(self):
        p = safety.correct_program()
        p.append({"type":"check","item":"workspace_tidy","result":True})
        with self.assertRaises(safety.SafetyError):
            safety.run_program(p)

    def test_sign_requires_complete_model_before_press(self):
        p = sign.correct_program()
        press = p.pop(-2)
        p.insert(9, press)
        with self.assertRaises(sign.SignError):
            sign.run_program(p)

    def test_no_new_component_after_press(self):
        p = sign.correct_program()
        p.insert(-1, {"type":"led","pin":12,"color":"green"})
        with self.assertRaises(sign.SignError):
            sign.run_program(p)

    def test_nonfinite_virtual_duration_is_invalid(self):
        for v in (float("inf"), float("nan"), float("-inf")):
            with self.subTest(v=v):
                p = buzzer.correct_program()
                p[3]["beats"] = v
                with self.assertRaises(buzzer.BuzzerError):
                    buzzer.run_program(p)

if __name__ == "__main__":
    unittest.main()
