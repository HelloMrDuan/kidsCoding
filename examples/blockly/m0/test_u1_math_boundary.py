import unittest
import square_executor as square
import polygon_executor as polygon
import fractal_executor as fractal

class U1MathBoundary(unittest.TestCase):
    def test_rectangle_is_not_square(self):
        p=square.correct_program()
        p[4]["steps"]=p[8]["steps"]=60
        with self.assertRaises(square.SquareError):
            square.run_program(p)
    def test_degenerate_polygon_is_invalid(self):
        p=polygon.correct_program()
        p[1]["side"]=0
        with self.assertRaises(polygon.PolygonError):
            polygon.run_program(p)
    def test_tree_depth_is_positive_integer(self):
        p=fractal.correct_program()
        p[1]["depth"]=True
        with self.assertRaises(fractal.FractalError):
            fractal.run_program(p)
