#include <iostream>
#include <vector>
#include <queue>
#include <limits>
int main(){
 int n,m,s;if(!(std::cin>>n>>m>>s)||n<1||n>100||m<0||m>1000||s<1||s>n){std::cout<<"输入错误\n";return 0;}
 std::vector<std::vector<std::pair<int,int>>> g(n+1);
 for(int i=0;i<m;i++){int u,v,w;if(!(std::cin>>u>>v>>w)||u<1||u>n||v<1||v>n||w<0||w>10000){std::cout<<"输入错误\n";return 0;}g[u].push_back({v,w});g[v].push_back({u,w});}
 const int INF=1000000000;std::vector<int> d(n+1,INF);using P=std::pair<int,int>;std::priority_queue<P,std::vector<P>,std::greater<P>> q;d[s]=0;q.push({0,s});
 while(!q.empty()){auto [du,u]=q.top();q.pop();if(du!=d[u])continue;for(auto [v,w]:g[u])if(du+w<d[v]){d[v]=du+w;q.push({d[v],v});}}
 std::cout<<"距离：";for(int i=1;i<=n;i++)std::cout<<" "<<(d[i]==INF?-1:d[i]);std::cout<<"\n";
}
