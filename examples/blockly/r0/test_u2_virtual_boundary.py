import unittest
import climate_executor as climate
import debounce_executor as debounce
import calibrate_executor as calibrate
import station_executor as station

class U2VirtualBoundary(unittest.TestCase):
    def test_nonfinite_climate_reading_rejected(self):
        p = climate.correct_program()
        p[3]["temp"] = float("nan")
        p[-1]["lines"][0] = "温度nan℃ 湿度60%"
        with self.assertRaises(climate.ClimateError):
            climate.run_program(p)

    def test_digital_sample_is_integer(self):
        p = debounce.correct_program()
        p[3]["state"] = 0.0
        with self.assertRaises(debounce.DebounceError):
            debounce.run_program(p)

    def test_comparison_text_rejected_with_domain_error(self):
        for mod, field in ((calibrate, "error_a"), (station, "error_temp")):
            with self.subTest(mod=mod.__name__):
                p = mod.correct_program()
                next(b for b in p if b["type"] == "compare")[field] = "invalid"
                error = calibrate.CalibrateError if mod is calibrate else station.StationError
                with self.assertRaises(error):
                    mod.run_program(p)
