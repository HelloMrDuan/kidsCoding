#include <array>
#include <iostream>
#include <utility>
int main(){
    int n=0;if(!(std::cin>>n)||n<1||n>20){std::cout<<"输入错误\n";return 0;}
    std::array<int,20> a{};
    for(int i=0;i<n;++i){if(!(std::cin>>a[i])||a[i]<-1000||a[i]>1000){std::cout<<"输入错误\n";return 0;}}
    int swaps=0;
    for(int end=n-1;end>0;--end){
        bool changed=false;
        for(int i=0;i<end;++i){if(a[i]>a[i+1]){std::swap(a[i],a[i+1]);++swaps;changed=true;}}
        if(!changed)break;
    }
    std::cout<<"排序：";
    for(int i=0;i<n;++i)std::cout<<(i?" ":"")<<a[i];
    std::cout<<"\n交换次数："<<swaps<<"\n";
}
