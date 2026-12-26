#include <iostream>
int main(){
    long long n=0;
    if(!(std::cin>>n)||n<0||n>10000){std::cout<<"输入错误\n";return 0;}
    if(n==0){std::cout<<"整数和：0\n";return 0;}
    std::cout<<"整数和："<<n*(n+1)/2<<"\n";
}
