#include <algorithm>
#include <array>
#include <iostream>
int main(){
    int n=0;if(!(std::cin>>n)||n<1||n>20){std::cout<<"输入错误\n";return 0;}
    std::array<int,20>a{};
    for(int i=0;i<n;++i)if(!(std::cin>>a[i])||a[i]<-1000||a[i]>1000){std::cout<<"输入错误\n";return 0;}
    std::sort(a.begin(),a.begin()+n);
    int distinct=1;for(int i=1;i<n;++i)if(a[i]!=a[i-1])++distinct;
    std::cout<<"最小："<<a[0]<<"；最大："<<a[n-1]<<"；不同数："<<distinct<<"\n";
}
