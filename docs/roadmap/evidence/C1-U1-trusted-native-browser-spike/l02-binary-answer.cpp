#include <iostream>
#include <vector>
#include <algorithm>
int main(){
  int n=0,k=0;if(!(std::cin>>n>>k)||n<1||n>100||k<1||k>n){std::cout<<"输入错误\n";return 0;}
  std::vector<int>a(n);long long lo=0,hi=0;
  for(int &v:a){if(!(std::cin>>v)||v<0||v>100000){std::cout<<"输入错误\n";return 0;}lo=std::max(lo,(long long)v);hi+=v;}
  auto can=[&](long long cap){int groups=1;long long used=0;for(int v:a){if(used+v>cap){++groups;used=0;}used+=v;}return groups<=k;};
  while(lo<hi){long long mid=lo+(hi-lo)/2;if(can(mid))hi=mid;else lo=mid+1;}
  std::cout<<"最小最大负载："<<lo<<"\n";
}
