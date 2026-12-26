#include <iostream>
#include <vector>
#include <queue>
#include <algorithm>
int main(){
 int n,m,s,t;if(!(std::cin>>n>>m>>s>>t)||n<1||n>100||m<0||m>1000||s<1||s>n||t<1||t>n){std::cout<<"输入错误\n";return 0;}
 std::vector<std::vector<std::pair<int,int>>> g(n+1);
 for(int i=0;i<m;i++){int u,v,w;if(!(std::cin>>u>>v>>w)||u<1||u>n||v<1||v>n||w<1||w>10000){std::cout<<"输入错误\n";return 0;}g[u].push_back({v,w});g[v].push_back({u,w});}
 const int INF=1000000000;std::vector<int> d(n+1,INF);using P=std::pair<int,int>;std::priority_queue<P,std::vector<P>,std::greater<P>> q;d[t]=0;q.push({0,t});
 while(!q.empty()){auto [du,u]=q.top();q.pop();if(du!=d[u])continue;for(auto [v,w]:g[u])if(du+w<d[v]){d[v]=du+w;q.push({d[v],v});}}
 if(d[s]==INF){std::cout<<"无法到达\n";return 0;}
 std::vector<int> path={s};int u=s;
 while(u!=t){int next=n+1;for(auto [v,w]:g[u])if(d[v]+w==d[u])next=std::min(next,v);if(next>n){std::cout<<"输入错误\n";return 0;}path.push_back(next);u=next;}
 std::cout<<"最短费用："<<d[s]<<"\n路线：";for(int x:path)std::cout<<" "<<x;std::cout<<"\n";
}
