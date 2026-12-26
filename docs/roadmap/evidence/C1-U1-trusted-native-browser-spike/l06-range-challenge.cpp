#include <iostream>
#include <vector>
int main(){
 int n=0,m=0,q=0;if(!(std::cin>>n>>m>>q)||n<1||n>1000||m<0||m>1000||q<0||q>1000){std::cout<<"输入错误\n";return 0;}
 std::vector<long long>d(n+2),p(n+1);long long prev=0;
 for(int i=1;i<=n;i++){long long v=0;if(!(std::cin>>v)||v<-100000||v>100000){std::cout<<"输入错误\n";return 0;}d[i]=v-prev;prev=v;}
 for(int i=0;i<m;i++){int l=0,r=0;long long add=0;if(!(std::cin>>l>>r>>add)||l<1||r>n||l>r||add<-100000||add>100000){std::cout<<"输入错误\n";return 0;}d[l]+=add;d[r+1]-=add;}
 long long v=0;for(int i=1;i<=n;i++){v+=d[i];p[i]=p[i-1]+v;}
 std::vector<long long>ans;for(int i=0;i<q;i++){int l=0,r=0;if(!(std::cin>>l>>r)||l<1||r>n||l>r){std::cout<<"输入错误\n";return 0;}ans.push_back(p[r]-p[l-1]);}
 for(long long a:ans)std::cout<<a<<"\n";
}
