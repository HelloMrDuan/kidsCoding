#include <iostream>
#include <string>
int main() {
    std::string nickname;
    if (!std::getline(std::cin, nickname) || nickname.empty() || nickname.size() > 40) {
        std::cout << "输入错误\n";
        return 0;
    }
    std::cout << "Hello, " << nickname << "!\n";
    return 0;
}
