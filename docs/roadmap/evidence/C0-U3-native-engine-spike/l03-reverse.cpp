#include <iostream>
#include <string>
std::string reversed(const std::string& text) {
    std::string result;
    for(std::size_t i=text.size();i>0;--i)result+=text[i-1];
    return result;
}
int main(){
    std::string text;
    if(!std::getline(std::cin,text)||text.size()>40){std::cout<<"输入错误\n";return 0;}
    for(unsigned char c:text)if(c<32||c>126){std::cout<<"本例仅ASCII字符\n";return 0;}
    std::cout<<"反转："<<reversed(text)<<"\n";
}
