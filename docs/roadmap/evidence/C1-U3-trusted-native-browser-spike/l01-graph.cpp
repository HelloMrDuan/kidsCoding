#include <iostream>
#include <vector>
#include <set>
int main(){
 int n,m;if(!(std::cin>>n>>m)||n<1||n>100||m<0||m>500){std::cout<<"输入错误\n";return 0;}
 std::vector<std::set<int>> g(n+1);
 for(int i=0;i<m;i++){int u,v;if(!(std::cin>>u>>v)||u<1||u>n||v<1||v>n||u==v){std::cout<<"输入错误\n";return 0;}g[u].insert(v);g[v].insert(u);}
 for(int u=1;u<=n;u++){std::cout<<u<<":";for(int v:g[u])std::cout<<" "<<v;std::cout<<"\n";}
}
