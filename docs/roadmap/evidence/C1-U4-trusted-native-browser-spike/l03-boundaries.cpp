#include <iostream>
#include <vector>
#include <algorithm>
#include <string>
int main(){
 int lo,hi,n;if(!(std::cin>>lo>>hi>>n)||lo<-10000||hi>10000||lo>hi||n<1||n>100){std::cout<<"输入错误\n";return 0;}
 std::vector<int> values(n);for(int &x:values)if(!(std::cin>>x)||x<-10001||x>10001){std::cout<<"输入错误\n";return 0;}
 int lower=0,inside=0,upper=0;for(int x:values){if(x<lo)lower++;else if(x<=hi)inside++;else upper++;}
 bool coverage=true;for(int b:{lo-1,lo,hi,hi+1})if(std::find(values.begin(),values.end(),b)==values.end())coverage=false;
 std::cout<<"低于："<<lower<<" 区间内："<<inside<<" 高于："<<upper<<"\n边界覆盖："<<(coverage?"完整":"不足")<<"\n";
}
