#include <iostream>
#include <vector>
#include <tuple>
#include <algorithm>
#include <numeric>
#include <functional>
int main(){
 int n,m;if(!(std::cin>>n>>m)||n<1||n>100||m<0||m>1000){std::cout<<"输入错误\n";return 0;}
 std::vector<std::tuple<int,int,int>> edges;
 for(int i=0;i<m;i++){int u,v,w;if(!(std::cin>>u>>v>>w)||u<1||u>n||v<1||v>n||w<0||w>10000){std::cout<<"输入错误\n";return 0;}edges.push_back({w,u,v});}
 std::sort(edges.begin(),edges.end());std::vector<int> p(n+1);std::iota(p.begin(),p.end(),0);std::function<int(int)> root=[&](int x){return p[x]==x?x:p[x]=root(p[x]);};
 int groups=n,cost=0;for(auto [w,u,v]:edges){u=root(u);v=root(v);if(u==v)continue;p[u]=v;cost+=w;--groups;}
 std::cout<<"连通分区："<<groups<<"\n最小森林费用："<<cost<<"\n";
}
