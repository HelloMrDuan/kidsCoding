#include <iostream>
#include <vector>
#include <functional>
#include <algorithm>
int main(){
 int n,cap;if(!(std::cin>>n>>cap)||n<1||n>15||cap<1||cap>1000){std::cout<<"输入错误\n";return 0;}
 std::vector<int>a(n);for(int &x:a)if(!(std::cin>>x)||x<1||x>cap){std::cout<<"输入错误\n";return 0;}
 int groups=1,sum=0;for(int x:a){if(sum+x>cap){++groups;sum=0;}sum+=x;}
 // small-instance exhaustive partition witness, separate from greedy
 std::function<int(int)> brute=[&](int pos){if(pos==n)return 0;int best=n+1,total=0;for(int j=pos;j<n;j++){total+=a[j];if(total>cap)break;best=std::min(best,1+brute(j+1));}return best;};
 int check=brute(0);std::cout<<"最少连续组数："<<groups<<"\n小样例枚举："<<check<<"\n结果一致："<<(groups==check?"是":"否")<<"\n";
}
