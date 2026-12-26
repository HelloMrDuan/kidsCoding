#include <iostream>
#include <vector>
#include <cstdint>
int main(){
 unsigned long long seed;int cases;if(!(std::cin>>seed>>cases)||seed<1||seed>4294967295ULL||cases<1||cases>100){std::cout<<"输入错误\n";return 0;}
 uint32_t state=static_cast<uint32_t>(seed);auto next=[&](){state^=state<<13;state^=state>>17;state^=state<<5;return state;};
 int matches=0;long long checksum=0;
 for(int k=0;k<cases;k++){
  int n=1+int(next()%10U);std::vector<int>a(n),pre(n+1);
  for(int i=0;i<n;i++){a[i]=int(next()%21U)-10;pre[i+1]=pre[i]+a[i];}
  int l=int(next()%uint32_t(n));int r=l+int(next()%uint32_t(n-l));int brute=0;
  for(int i=l;i<=r;i++)brute+=a[i];
  int fast=pre[r+1]-pre[l];matches+=(fast==brute);checksum+=brute;
 }
 std::cout<<"一致用例："<<matches<<"/"<<cases<<"\n参考校验和："<<checksum<<"\n";
}
