import unittest
import traffic_executor as traffic
import linefollower_executor as line

class U3VirtualBoundary(unittest.TestCase):
    def test_traffic_duplicate_component_cannot_pass(self):
        p = traffic.correct_program()
        p.insert(3, dict(p[2]))
        with self.assertRaises(traffic.TrafficError):
            traffic.run_program(p)

    def test_line_sensor_digital_sample_is_integer(self):
        p = line.correct_program()
        p[6]["left"] = 1.0
        with self.assertRaises(line.LineFollowerError):
            line.run_program(p)
