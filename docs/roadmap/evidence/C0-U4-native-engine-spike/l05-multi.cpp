#include <algorithm>
#include <array>
#include <iostream>
int main(){
    int t=0;if(!(std::cin>>t)||t<1||t>10){std::cout<<"输入错误\n";return 0;}
    for(int k=1;k<=t;++k){
        std::array<int,3> a{};
        if(!(std::cin>>a[0]>>a[1]>>a[2])){std::cout<<"第"<<k<<"组输入错误\n";return 0;}
        for(int x:a)if(x< -1000||x>1000){std::cout<<"第"<<k<<"组输入错误\n";return 0;}
        std::sort(a.begin(),a.end());
        std::cout<<"第"<<k<<"组：" <<a[0]<<" "<<a[1]<<" "<<a[2]<<"\n";
    }
}
