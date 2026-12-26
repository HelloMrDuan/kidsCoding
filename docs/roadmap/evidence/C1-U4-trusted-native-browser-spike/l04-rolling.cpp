#include <iostream>
#include <vector>
#include <string>
int main(){
 int n,m;if(!(std::cin>>n>>m)||n<1||n>20||m<1||m>20){std::cout<<"输入错误\n";return 0;}
 std::vector<std::string>g(n);for(auto &r:g){if(!(std::cin>>r)||int(r.size())!=m){std::cout<<"输入错误\n";return 0;}for(char c:r)if(c!='.'&&c!='#'){std::cout<<"输入错误\n";return 0;}}
 std::vector<long long>dp(m);dp[0]=1;
 for(int i=0;i<n;i++)for(int j=0;j<m;j++){if(g[i][j]=='#')dp[j]=0;else if(j>0)dp[j]+=dp[j-1];}
 std::cout<<"路径数："<<dp[m-1]<<"\n滚动数组槽位："<<m<<"\n";
}
