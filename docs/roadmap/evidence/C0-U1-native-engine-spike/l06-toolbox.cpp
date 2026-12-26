#include <cmath>
#include <iomanip>
#include <iostream>
#include <string>
int main() {
    std::string mode;
    double a = 0, b = 0;
    if (!(std::cin >> mode >> a >> b) || !std::isfinite(a) || !std::isfinite(b)
        || a < 0 || a > 10000 || b < 0 || b > 10000) {
        std::cout << "输入错误\n";
        return 0;
    }
    std::cout << std::fixed << std::setprecision(2);
    if (mode == "area") {
        std::cout << "矩形面积：" << a * b << "\n";
    } else if (mode == "average") {
        std::cout << "平均：" << (a + b) / 2.0 << "\n";
    } else if (mode == "compare") {
        std::cout << "相等：" << std::boolalpha << (a == b) << "\n";
    } else {
        std::cout << "未知功能\n";
    }
    return 0;
}
