import unittest
import energy_executor as energy
import datalog_executor as datalog
import demo_executor as demo
import defense_executor as defense

class U4VirtualBoundary(unittest.TestCase):
    def test_nonfinite_middle_energy_record_rejected(self):
        p = energy.correct_program()
        p[3]["usage"] = float("nan")
        with self.assertRaises(energy.EnergyError):
            energy.run_program(p)

    def test_log_timestamp_must_be_text(self):
        p = datalog.correct_program()
        p[1]["records"][0][0] = p[2]["records"][0][0] = 123
        with self.assertRaises(datalog.DataLogError):
            datalog.run_program(p)

    def test_whitespace_storyboard_narration_rejected(self):
        p = demo.correct_program()
        p[2]["narration"] = "   "
        with self.assertRaises(demo.DemoError):
            demo.run_program(p)

    def test_whitespace_presentation_answer_rejected(self):
        p = defense.correct_program()
        p[-2]["answer"] = "   "
        with self.assertRaises(defense.DefenseError):
            defense.run_program(p)

    def test_demo_result_explicitly_marks_simulation(self):
        r = demo.run_program(demo.correct_program())
        self.assertIs(r["simulation_only"], True)
