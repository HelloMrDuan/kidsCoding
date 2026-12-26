#include <iostream>
#include <vector>
#include <algorithm>
int main() {
  int n=0,x=0;
  if (!(std::cin>>n>>x)||n<0||n>1000) {std::cout<<"输入错误\n";return 0;}
  std::vector<int>a(n);
  for(int &v:a)if(!(std::cin>>v)){std::cout<<"输入错误\n";return 0;}
  if(!std::is_sorted(a.begin(),a.end())){std::cout<<"输入错误\n";return 0;}
  int linear=0,idx=-1;
  for(int i=0;i<n;i++){++linear;if(a[i]==x){idx=i;break;}}
  int lo=0,hi=n,binary=0;
  while(lo<hi){int mid=lo+(hi-lo)/2;++binary;if(a[mid]<x)lo=mid+1;else hi=mid;}
  int bidx=lo<n&&a[lo]==x?lo:-1;
  std::cout<<"位置："<<idx<<"\n顺序比较："<<linear<<"\n二分区间比较："<<binary<<"\n";
  if(idx!=bidx)std::cout<<"内部不一致\n";
}
