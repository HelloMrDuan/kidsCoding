#include <array>
#include <iomanip>
#include <iostream>
void summarize(const std::array<int,10>& scores,int n,int& total,int& pass){
    total=0;pass=0;
    for(int i=0;i<n;++i){total+=scores[i];if(scores[i]>=60)++pass;}
}
int main(){
    int n=0;
    if(!(std::cin>>n)||n<1||n>10){std::cout<<"输入错误\n";return 0;}
    std::array<int,10> scores{};
    for(int i=0;i<n;++i)if(!(std::cin>>scores[i])||scores[i]<0||scores[i]>100){std::cout<<"输入错误\n";return 0;}
    int total=0,pass=0;summarize(scores,n,total,pass);
    std::cout<<"虚构记录："<<n<<"；总分："<<total<<"；及格数："<<pass<<"\n平均："<<std::fixed<<std::setprecision(2)<<static_cast<double>(total)/n<<"\n";
}
