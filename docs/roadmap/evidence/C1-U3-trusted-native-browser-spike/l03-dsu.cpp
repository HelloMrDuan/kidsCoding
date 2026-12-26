#include <iostream>
#include <vector>
#include <numeric>
#include <functional>
int main(){
 int n,m;if(!(std::cin>>n>>m)||n<1||n>200||m<0||m>1000){std::cout<<"输入错误\n";return 0;}
 std::vector<int> p(n+1),sz(n+1,1);std::iota(p.begin(),p.end(),0);
 std::vector<std::pair<int,int>> pairs;for(int i=0;i<m;i++){int u,v;if(!(std::cin>>u>>v)||u<1||u>n||v<1||v>n){std::cout<<"输入错误\n";return 0;}pairs.push_back({u,v});}
 std::function<int(int)> root=[&](int x){return p[x]==x?x:p[x]=root(p[x]);};int groups=n;
 for(auto [u,v]:pairs){u=root(u);v=root(v);if(u==v)continue;if(sz[u]<sz[v])std::swap(u,v);p[v]=u;sz[u]+=sz[v];--groups;}
 int q;if(!(std::cin>>q)||q<1||q>n){std::cout<<"输入错误\n";return 0;}
 std::cout<<"社团数："<<groups<<"\n查询成员所在社团人数："<<sz[root(q)]<<"\n";
}
