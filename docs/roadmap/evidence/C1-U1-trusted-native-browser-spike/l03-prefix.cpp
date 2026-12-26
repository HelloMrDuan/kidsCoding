#include <iostream>
#include <vector>
int main(){
 int n=0,q=0;if(!(std::cin>>n>>q)||n<1||n>1000||q<0||q>1000){std::cout<<"输入错误\n";return 0;}
 std::vector<long long> prefix(n+1,0);
 for(int i=1;i<=n;i++){long long v=0;if(!(std::cin>>v)||v<-100000||v>100000){std::cout<<"输入错误\n";return 0;}prefix[i]=prefix[i-1]+v;}
 std::vector<long long>answer;for(int i=0;i<q;i++){int l=0,r=0;if(!(std::cin>>l>>r)||l<1||r>n||l>r){std::cout<<"输入错误\n";return 0;}answer.push_back(prefix[r]-prefix[l-1]);}
 for(long long v:answer)std::cout<<v<<"\n";
}
