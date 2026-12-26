#include <array>
#include <iostream>
#include <string>
int main(){
    std::string text;if(!std::getline(std::cin,text)||text.size()>50){std::cout<<"输入错误\n";return 0;}
    std::array<int,128> count{};
    for(unsigned char ch:text){
        if(ch==' ')continue;
        if(!((ch>='A'&&ch<='Z')||(ch>='a'&&ch<='z')||(ch>='0'&&ch<='9'))){std::cout<<"输入错误：仅ASCII字母数字与空格\n";return 0;}
        ++count[ch];
    }
    int distinct=0;
    for(int i=0;i<128;++i)if(count[i]){std::cout<<static_cast<char>(i)<<":"<<count[i]<<"\n";++distinct;}
    std::cout<<"不同字符："<<distinct<<"\n";
}
