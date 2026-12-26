#include <iostream>
int main() {
    long long value = 0, low = 0, high = 0;
    if (!(std::cin >> value >> low >> high) || low > high ||
        value < -10000 || value > 10000 || low < -10000 || high > 10000) {
        std::cout << "输入错误\n";
        return 0;
    }
    std::cout << std::boolalpha;
    std::cout << "等于下界：" << (value == low) << "\n";
    std::cout << "大于上界：" << (value > high) << "\n";
    std::cout << "在区间内：" << (value >= low && value <= high) << "\n";
    return 0;
}
