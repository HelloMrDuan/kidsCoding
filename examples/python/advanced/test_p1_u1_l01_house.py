"""Offline coordinate and pen-state tests, not browser/Tk acceptance."""
import unittest

from p1_u1_l01_house import House, draw_house


class RecordingPen:
    """Record only operations and edges actually drawn with the pen down."""

    def __init__(self):
        self.position = (0, 0)
        self.down = True
        self.edges = []
        self.fills = []
        self.color = None
        self.active = None

    def penup(self):
        self.down = False

    def pendown(self):
        self.down = True

    def goto(self, x, y):
        point = (x, y)
        if self.down:
            self.edges.append((self.position, point))
            if self.active is not None:
                self.active.append(point)
        self.position = point

    def fillcolor(self, color):
        self.color = color

    def begin_fill(self):
        self.active = [self.position]

    def end_fill(self):
        self.fills.append((self.color, tuple(self.active)))
        self.active = None


def has_connected_house(pen, house):
    walls, roof = house.walls(), house.roof()
    expected_edges = list(zip(walls, walls[1:])) + list(zip(roof, roof[1:]))
    return pen.edges == expected_edges and [p for _, p in pen.fills] == [walls, roof]


class HouseTests(unittest.TestCase):
    def test_closed_rectangle_connected_filled_roof(self):
        house = House()
        pen = RecordingPen()
        draw_house(pen, house)
        self.assertEqual(len(pen.edges), 7)
        self.assertTrue(has_connected_house(pen, house))
        self.assertEqual([c for c, _ in pen.fills], ["gold", "tomato"])
        self.assertFalse(pen.down)

    def test_change_coordinates_and_colors(self):
        house = House(left=-50, bottom=10, width=120, height=70, roof_height=45)
        pen = RecordingPen()
        draw_house(pen, house, wall_color="blue", roof_color="purple")
        self.assertEqual(house.roof()[1], (10, 125))
        self.assertTrue(has_connected_house(pen, house))
        self.assertEqual([c for c, _ in pen.fills], ["blue", "purple"])

    def test_pen_lift_failure_and_retry(self):
        class LiftedPen(RecordingPen):
            def pendown(self):
                pass

        broken = LiftedPen()
        draw_house(broken)
        self.assertFalse(has_connected_house(broken, House()))
        repaired = RecordingPen()
        draw_house(repaired)
        self.assertTrue(has_connected_house(repaired, House()))

    def test_detached_roof_failure_and_retry(self):
        class DetachedRoof(House):
            def roof(self):
                return tuple((x, y + 20) for x, y in super().roof())

        broken = RecordingPen()
        draw_house(broken, DetachedRoof())
        self.assertFalse(has_connected_house(broken, House()))
        repaired = RecordingPen()
        draw_house(repaired)
        self.assertTrue(has_connected_house(repaired, House()))

    def test_odd_width_centers_the_roof(self):
        house = House(left=0, width=1)
        pen = RecordingPen()
        draw_house(pen, house)
        self.assertEqual(house.roof()[1][0], 0.5)
        self.assertTrue(has_connected_house(pen, house))

    def test_reject_non_positive_dimensions(self):
        for dimensions in ({"width": 0}, {"height": -1}, {"roof_height": 0}):
            with self.subTest(dimensions=dimensions), self.assertRaises(ValueError):
                House(**dimensions)


if __name__ == "__main__":
    unittest.main()
