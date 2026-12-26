#include <iostream>
#include <vector>
#include <algorithm>
int main(){
 int n=0,cap=0;if(!(std::cin>>n>>cap)||n<0||n>20||cap<0||cap>200){std::cout<<"输入错误\n";return 0;}
 std::vector<int>dp(cap+1);
 for(int i=0;i<n;i++){int w=0,v=0;if(!(std::cin>>w>>v)||w<1||w>200||v<0||v>10000){std::cout<<"输入错误\n";return 0;}for(int c=cap;c>=w;c--)dp[c]=std::max(dp[c],dp[c-w]+v);}
 std::cout<<"最大价值："<<dp[cap]<<"\n";
}
