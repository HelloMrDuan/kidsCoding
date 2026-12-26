#include <iostream>
#include <vector>
#include <string>
#include <queue>
int main(){
 int n=0,m=0;if(!(std::cin>>n>>m)||n<1||n>20||m<1||m>20){std::cout<<"输入错误\n";return 0;}
 std::vector<std::string>g(n);int sr=-1,sc=-1,gr=-1,gc=-1;
 for(int r=0;r<n;r++){if(!(std::cin>>g[r])||(int)g[r].size()!=m){std::cout<<"输入错误\n";return 0;}for(int c=0;c<m;c++){char x=g[r][c];if(x=='S'&&sr==-1){sr=r;sc=c;}else if(x=='G'&&gr==-1){gr=r;gc=c;}else if(x!='.'&&x!='#'){std::cout<<"输入错误\n";return 0;}}}
 if(sr<0||gr<0){std::cout<<"输入错误\n";return 0;}
 std::vector<std::vector<int>>dist(n,std::vector<int>(m,-1));std::queue<std::pair<int,int>>q;q.push({sr,sc});dist[sr][sc]=0;int dr[]={1,-1,0,0},dc[]={0,0,1,-1};
 while(!q.empty()){auto [r,c]=q.front();q.pop();for(int k=0;k<4;k++){int a=r+dr[k],b=c+dc[k];if(a<0||b<0||a>=n||b>=m||g[a][b]=='#'||dist[a][b]!=-1)continue;dist[a][b]=dist[r][c]+1;q.push({a,b});}}
 std::cout<<"最短步数："<<dist[gr][gc]<<"\n";
}
