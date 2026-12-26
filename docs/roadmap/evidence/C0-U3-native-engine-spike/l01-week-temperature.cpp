#include <array>
#include <iomanip>
#include <iostream>
int main(){
    std::array<int,7> temps{};
    for(int& x:temps){if(!(std::cin>>x)||x< -50||x>60){std::cout<<"输入错误\n";return 0;}}
    int sum=0;for(int x:temps)sum+=x;
    std::cout<<"七天总和："<<sum<<"\n平均："<<std::fixed<<std::setprecision(2)<<static_cast<double>(sum)/temps.size()<<"\n";
}
