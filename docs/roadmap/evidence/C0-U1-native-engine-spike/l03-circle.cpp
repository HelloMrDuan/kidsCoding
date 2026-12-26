#include <cmath>
#include <iomanip>
#include <iostream>
int main() {
    constexpr double pi = 3.14159265358979323846;
    double radius = 0;
    if (!(std::cin >> radius) || !std::isfinite(radius) || radius < 0 || radius > 10000) {
        std::cout << "输入错误\n";
        return 0;
    }
    const double area = pi * radius * radius;
    std::cout << "面积：" << std::fixed << std::setprecision(2) << area << "\n";
    return 0;
}
