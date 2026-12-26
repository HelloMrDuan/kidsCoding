#include <iostream>
#include <vector>
#include <functional>
int main(){
 int n=0,m=0;if(!(std::cin>>n>>m)||n<0||n>40||m<0||m>n){std::cout<<"输入错误\n";return 0;}
 std::vector<bool>blocked(n+1);for(int i=0;i<m;i++){int p=0;if(!(std::cin>>p)||p<1||p>n||blocked[p]){std::cout<<"输入错误\n";return 0;}blocked[p]=true;}
 std::vector<long long>memo(n+1,-1);std::function<long long(int)>ways=[&](int pos)->long long{if(pos<0||blocked[pos])return 0;if(pos==0)return 1;if(memo[pos]!=-1)return memo[pos];return memo[pos]=ways(pos-1)+ways(pos-2);};
 std::cout<<"方案数："<<ways(n)<<"\n";
}
