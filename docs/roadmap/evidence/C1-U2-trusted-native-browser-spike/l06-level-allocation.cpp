#include <iostream>
#include <vector>
#include <algorithm>
int main(){
 int n=0,cap=0;if(!(std::cin>>n>>cap)||n<0||n>12||cap<0||cap>200){std::cout<<"输入错误\n";return 0;}
 std::vector<int>dp(cap+1);
 for(int i=0;i<n;i++){int m=0;if(!(std::cin>>m)||m<1||m>8){std::cout<<"输入错误\n";return 0;}std::vector<std::pair<int,int>>options;for(int k=0;k<m;k++){int cost=0,score=0;if(!(std::cin>>cost>>score)||cost<0||cost>200||score<0||score>10000){std::cout<<"输入错误\n";return 0;}options.push_back({cost,score});}auto old=dp;for(int b=0;b<=cap;b++)for(auto [cost,score]:options)if(cost<=b)dp[b]=std::max(dp[b],old[b-cost]+score);}
 std::cout<<"最高关卡得分："<<dp[cap]<<"\n";
}
