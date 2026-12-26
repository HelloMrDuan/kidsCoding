#include <iostream>
#include <vector>
int main(){
 int n=0,q=0;if(!(std::cin>>n>>q)||n<1||n>1000||q<0||q>1000){std::cout<<"输入错误\n";return 0;}
 std::vector<long long>d(n+2);long long prev=0;
 for(int i=1;i<=n;i++){long long v=0;if(!(std::cin>>v)||v<-100000||v>100000){std::cout<<"输入错误\n";return 0;}d[i]=v-prev;prev=v;}
 for(int i=0;i<q;i++){int l=0,r=0;long long delta=0;if(!(std::cin>>l>>r>>delta)||l<1||r>n||l>r||delta<-100000||delta>100000){std::cout<<"输入错误\n";return 0;}d[l]+=delta;d[r+1]-=delta;}
 long long value=0;for(int i=1;i<=n;i++){value+=d[i];if(i>1)std::cout<<" ";std::cout<<value;}std::cout<<"\n";
}
