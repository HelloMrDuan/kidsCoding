#include <array>
#include <iostream>
int main(){
    int n=0;
    if(!(std::cin>>n)||n<1||n>20){std::cout<<"输入错误\n";return 0;}
    std::array<int,20> values{};
    for(int i=0;i<n;++i){if(!(std::cin>>values[i])||values[i]<-10000||values[i]>10000){std::cout<<"输入错误\n";return 0;}}
    int maximum=values[0],index=0;
    for(int i=1;i<n;++i)if(values[i]>maximum){maximum=values[i];index=i;}
    std::cout<<"最大值："<<maximum<<"；首次下标："<<index<<"\n";
}
