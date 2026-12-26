#include <iomanip>
#include <iostream>
int main() {
    long long a = 0, b = 0;
    if (!(std::cin >> a >> b) || a < -10000 || a > 10000 || b < -10000 || b > 10000 || b == 0) {
        std::cout << "输入错误\n";
        return 0;
    }
    std::cout << "整数商：" << a / b << "\n";
    std::cout << "浮点商：" << std::fixed << std::setprecision(2)
              << static_cast<double>(a) / static_cast<double>(b) << "\n";
    return 0;
}
