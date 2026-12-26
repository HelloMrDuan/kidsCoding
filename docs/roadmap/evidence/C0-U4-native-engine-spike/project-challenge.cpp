#include <algorithm>
#include <array>
#include <iostream>
#include <string>
int main(){
    std::string mode;int n=0;
    if(!(std::cin>>mode>>n)){std::cout<<"输入错误\n";return 0;}
    if(mode=="time"){
        if(n<0||n>1000000){std::cout<<"输入错误\n";return 0;}
        std::cout<<n/1440<<"天 "<<(n%1440)/60<<"小时 "<<n%60<<"分钟\n";
    }else if(mode=="coins"){
        if(n<0||n>200){std::cout<<"输入错误\n";return 0;}
        int count=0;for(int f=0;5*f<=n;++f)for(int t=0;5*f+2*t<=n;++t)++count;
        std::cout<<"组合数："<<count<<"\n";
    }else if(mode=="sort"){
        if(n<1||n>20){std::cout<<"输入错误\n";return 0;}
        std::array<int,20>a{};
        for(int i=0;i<n;++i)if(!(std::cin>>a[i])||a[i]<-1000||a[i]>1000){std::cout<<"输入错误\n";return 0;}
        std::sort(a.begin(),a.begin()+n);
        std::cout<<"排序：";for(int i=0;i<n;++i)std::cout<<(i?" ":"")<<a[i];std::cout<<"\n";
    }else std::cout<<"未知功能\n";
}
