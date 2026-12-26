import unittest
import plant_executor as plant
import energy_executor as energy

class U2FixtureBoundary(unittest.TestCase):
    def test_day_count_is_integer_not_boolean(self):
        p=plant.correct_program()
        old=p[1]["days"]
        p[1]["days"]=True
        p[-1]["value"]+=1-old
        with self.assertRaises(plant.PlantError):
            plant.run_program(p)
    def test_duplicate_energy_category_rejected(self):
        p=energy.correct_program()
        p.insert(2,dict(p[1]))
        with self.assertRaises(energy.EnergyError):
            energy.run_program(p)
