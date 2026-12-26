#include <iostream>
#include <vector>
#include <string>
int main(){
 int n;if(!(std::cin>>n)||n<0||n>100){std::cout<<"输入错误\n";return 0;}
 std::vector<std::pair<std::string,int>> events;for(int i=0;i<n;i++){std::string s;int mins;if(!(std::cin>>s>>mins)||(s!="AC"&&s!="WA"&&s!="TLE")||mins<0||mins>240){std::cout<<"输入错误\n";return 0;}events.push_back({s,mins});}
 int ac=0,wa=0,tle=0,total=0;for(auto [status,mins]:events){total+=mins;if(status=="AC")ac++;else if(status=="WA")wa++;else tle++;}
 std::cout<<"模拟提交："<<n<<"\n通过："<<ac<<" 答案错误："<<wa<<" 超时："<<tle<<"\n累计练习分钟："<<total<<"\n";
}
