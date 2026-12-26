#include <iostream>
int main(){
    long long n=0;
    if(!(std::cin>>n)||n<0||n>1000000){std::cout<<"输入错误\n";return 0;}
    const long long days=n/1440,remaining=n%1440;
    std::cout<<days<<"天 "<<remaining/60<<"小时 "<<remaining%60<<"分钟\n";
}
