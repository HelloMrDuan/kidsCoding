#include <iostream>
#include <vector>
#include <string>
#include <queue>
#include <algorithm>
int main(){
 int n=0,m=0,budget=0,k=0;if(!(std::cin>>n>>m>>budget>>k)||n<1||n>20||m<1||m>20||budget<0||budget>200||k<0||k>20){std::cout<<"输入错误\n";return 0;}
 std::vector<std::string>g(n);int sr=-1,sc=-1;
 for(int r=0;r<n;r++){if(!(std::cin>>g[r])||(int)g[r].size()!=m){std::cout<<"输入错误\n";return 0;}for(int c=0;c<m;c++){char x=g[r][c];if(x=='S'&&sr<0){sr=r;sc=c;}else if(x!='.'&&x!='#'){std::cout<<"输入错误\n";return 0;}}}
 if(sr<0){std::cout<<"输入错误\n";return 0;}
 std::vector<std::vector<int>>d(n,std::vector<int>(m,-1));std::queue<std::pair<int,int>>q;q.push({sr,sc});d[sr][sc]=0;
 int dr[]={1,-1,0,0},dc[]={0,0,1,-1};while(!q.empty()){auto [r,c]=q.front();q.pop();for(int z=0;z<4;z++){int a=r+dr[z],b=c+dc[z];if(a<0||b<0||a>=n||b>=m||g[a][b]=='#'||d[a][b]>=0)continue;d[a][b]=d[r][c]+1;q.push({a,b});}}
 std::vector<int>dp(budget+1);int reachable=0;for(int i=0;i<k;i++){int r=0,c=0,score=0;if(!(std::cin>>r>>c>>score)||r<0||r>=n||c<0||c>=m||score<0||score>10000){std::cout<<"输入错误\n";return 0;}if(d[r][c]<0)continue;++reachable;int cost=2*d[r][c]+1;for(int b=budget;b>=cost;b--)dp[b]=std::max(dp[b],dp[b-cost]+score);}
 std::cout<<"可到达任务："<<reachable<<"\n最高探索积分："<<dp[budget]<<"\n";
}
