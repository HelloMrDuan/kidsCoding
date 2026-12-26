#include <iostream>
#include <vector>
#include <algorithm>
int main(){
 int n=0;if(!(std::cin>>n)||n<0||n>200){std::cout<<"输入错误\n";return 0;}
 std::vector<int>a(n),dp(n,1);for(int &x:a)if(!(std::cin>>x)){std::cout<<"输入错误\n";return 0;}
 int ans=0;for(int i=0;i<n;i++){for(int j=0;j<i;j++)if(a[j]<a[i])dp[i]=std::max(dp[i],dp[j]+1);ans=std::max(ans,dp[i]);}
 std::cout<<"最长严格上升长度："<<ans<<"\n";
}
