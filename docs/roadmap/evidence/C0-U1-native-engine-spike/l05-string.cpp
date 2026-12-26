#include <iostream>
#include <string>
int main() {
    std::string nickname, code;
    if (!std::getline(std::cin, nickname) || !std::getline(std::cin, code) ||
        nickname.empty() || nickname.size() > 40 || code.size() != 1 ||
        code[0] < 'A' || code[0] > 'Z') {
        std::cout << "输入错误\n";
        return 0;
    }
    for (unsigned char ch : nickname) {
        if (ch < 32 || ch > 126) {
            std::cout << "输入错误：本例仅ASCII昵称\n";
            return 0;
        }
    }
    const char team = code[0];
    std::cout << "小组：" << team << "\n";
    std::cout << "昵称：" << nickname << "\n";
    std::cout << "字符数：" << nickname.size() << "\n";
    return 0;
}
