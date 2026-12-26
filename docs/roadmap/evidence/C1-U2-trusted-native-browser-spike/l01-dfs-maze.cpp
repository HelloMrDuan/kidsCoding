#include <iostream>
#include <vector>
#include <string>
#include <functional>
int main(){
 int n=0,m=0;if(!(std::cin>>n>>m)||n<1||n>20||m<1||m>20){std::cout<<"输入错误\n";return 0;}
 std::vector<std::string>g(n);int sr=-1,sc=-1,gr=-1,gc=-1;
 for(int r=0;r<n;r++){if(!(std::cin>>g[r])||(int)g[r].size()!=m){std::cout<<"输入错误\n";return 0;}for(int c=0;c<m;c++){char x=g[r][c];if(x=='S'&&sr==-1){sr=r;sc=c;}else if(x=='G'&&gr==-1){gr=r;gc=c;}else if(x!='.'&&x!='#'){std::cout<<"输入错误\n";return 0;}}}
 if(sr<0||gr<0){std::cout<<"输入错误\n";return 0;}
 std::vector<std::vector<bool>>visited(n,std::vector<bool>(m));int dr[]={1,-1,0,0},dc[]={0,0,1,-1};
 std::function<bool(int,int)>dfs=[&](int r,int c){if(r<0||c<0||r>=n||c>=m||g[r][c]=='#'||visited[r][c])return false;visited[r][c]=true;if(r==gr&&c==gc)return true;for(int k=0;k<4;k++)if(dfs(r+dr[k],c+dc[k]))return true;return false;};
 std::cout<<(dfs(sr,sc)?"可以到达":"无法到达")<<"\n";
}
