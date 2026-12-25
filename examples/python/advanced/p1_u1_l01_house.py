"""P1-U1-L01: draw a colorful house with turtle (offline reference only).

Coordinates are deliberately explicit so learners can predict and change
them. No Tk display is opened when this module is imported.
"""
from dataclasses import dataclass
from typing import Protocol

Point = tuple[float, float]


class Pen(Protocol):
    def penup(self) -> None: ...
    def pendown(self) -> None: ...
    def goto(self, x: float, y: float) -> None: ...
    def fillcolor(self, color: str) -> None: ...
    def begin_fill(self) -> None: ...
    def end_fill(self) -> None: ...


@dataclass(frozen=True)
class House:
    left: int = -100
    bottom: int = -80
    width: int = 200
    height: int = 120
    roof_height: int = 80

    def __post_init__(self) -> None:
        if min(self.width, self.height, self.roof_height) <= 0:
            raise ValueError("墙体宽、高和屋顶高度都必须大于 0。")

    def walls(self) -> tuple[Point, ...]:
        l, b = self.left, self.bottom
        r, t = l + self.width, b + self.height
        return ((l, b), (r, b), (r, t), (l, t), (l, b))

    def roof(self) -> tuple[Point, ...]:
        _, _, right_top, left_top, _ = self.walls()
        apex = (self.left + self.width / 2, left_top[1] + self.roof_height)
        return (left_top, apex, right_top, left_top)


def draw_polygon(pen: Pen, vertices: tuple[Point, ...], color: str) -> None:
    """Move without drawing first, then connect and fill the closed shape."""
    pen.penup()
    pen.goto(*vertices[0])
    pen.pendown()
    pen.fillcolor(color)
    pen.begin_fill()
    for point in vertices[1:]:
        pen.goto(*point)
    pen.end_fill()
    pen.penup()


def draw_house(pen: Pen, house: House = House(), *, wall_color: str = "gold",
               roof_color: str = "tomato") -> None:
    draw_polygon(pen, house.walls(), wall_color)
    draw_polygon(pen, house.roof(), roof_color)


def main() -> None:
    import turtle

    screen = turtle.Screen()
    screen.title("KidsCoding | P1-U1-L01")
    pen = turtle.Turtle()
    pen.speed(3)
    draw_house(pen)
    pen.hideturtle()
    screen.mainloop()


if __name__ == "__main__":
    main()
