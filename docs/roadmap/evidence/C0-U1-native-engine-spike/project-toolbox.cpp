#include <cmath>
#include <iomanip>
#include <iostream>
#include <string>
int main() {
    std::string title;
    long long groups = 0, students = 0;
    double width = 0, height = 0;
    if (!std::getline(std::cin, title) || title.empty() || title.size() > 40 ||
        !(std::cin >> groups >> students >> width >> height) ||
        groups < 1 || groups > 1000 || students < 0 || students > 10000 ||
        !std::isfinite(width) || !std::isfinite(height) ||
        width < 0 || width > 1000 || height < 0 || height > 1000) {
        std::cout << "输入错误\n";
        return 0;
    }
    std::cout << "虚构方案：" << title << "\n";
    std::cout << "每组整数人数：" << students / groups << "；余数：" << students % groups << "\n";
    std::cout << std::fixed << std::setprecision(2)
              << "每组平均：" << static_cast<double>(students) / groups << "\n"
              << "场地面积：" << width * height << "\n";
    std::cout << "恰好分组：" << std::boolalpha << (students % groups == 0) << "\n";
    return 0;
}
