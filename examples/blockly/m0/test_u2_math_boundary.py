import unittest
import fibonacci_executor as fib

class U2MathBoundary(unittest.TestCase):
    def test_zero_months_cannot_pass(self):
        p=fib.correct_program()
        p[1]["count"]=0
        p[2]["values"]=[]
        with self.assertRaises(fib.FibonacciError):
            fib.run_program(p)
    def test_boolean_month_is_invalid(self):
        p=fib.correct_program()
        p[1]["count"]=True
        p[2]["values"]=[1]
        with self.assertRaises(fib.FibonacciError):
            fib.run_program(p)
