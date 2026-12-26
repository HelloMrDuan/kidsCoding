#include <iostream>
#include <vector>
#include <algorithm>
int main(){
 int n,q;if(!(std::cin>>n>>q)||n<0||n>100||q<0||q>100){std::cout<<"输入错误\n";return 0;}
 std::vector<int>a(n),targets(q);for(int &x:a)if(!(std::cin>>x)||x<-10000||x>10000){std::cout<<"输入错误\n";return 0;}for(int &x:targets)if(!(std::cin>>x)||x<-20000||x>20000){std::cout<<"输入错误\n";return 0;}
 std::sort(a.begin(),a.end());int hits=0,checks=0;
 for(int t:targets){int l=0,r=n-1;bool fast=false,slow=false;while(l<r){int s=a[l]+a[r];if(s==t){fast=true;break;}if(s<t)++l;else --r;}for(int i=0;i<n;i++)for(int j=i+1;j<n;j++)if(a[i]+a[j]==t)slow=true;hits+=fast;checks+=(fast==slow);}
 std::cout<<"存在配对："<<hits<<"\n独立核验："<<checks<<"/"<<q<<"\n";
}
