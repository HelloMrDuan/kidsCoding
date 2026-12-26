import unittest
import lottery_executor as raffle
import chart_executor as chart

class U3MathBoundary(unittest.TestCase):
    def test_empty_fictional_ticket_sets_are_not_fair(self):
        p=raffle.correct_program()
        for b in p[1:]: b["tickets"]=0
        with self.assertRaises(raffle.LotteryError):
            raffle.run_program(p)
    def test_duplicate_fictional_label_rejected(self):
        p=raffle.correct_program()
        p.append(dict(p[1]))
        with self.assertRaises(raffle.LotteryError):
            raffle.run_program(p)
    def test_absent_chart_bars_cannot_be_equal(self):
        p=chart.correct_program()
        p.append({"type":"finding","kind":"equal","labels":["unknown1","unknown2"]})
        with self.assertRaises(chart.ChartError):
            chart.run_program(p)
