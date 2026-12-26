#include <iostream>
#include <vector>
#include <algorithm>
int main(){
 int n=0;long long target=0;if(!(std::cin>>n>>target)||n<0||n>1000){std::cout<<"输入错误\n";return 0;}
 std::vector<long long>a(n);for(long long&v:a)if(!(std::cin>>v)||v<-100000||v>100000){std::cout<<"输入错误\n";return 0;}
 if(!std::is_sorted(a.begin(),a.end())){std::cout<<"输入错误\n";return 0;}
 int l=0,r=n-1;bool found=false;while(l<r){long long s=a[l]+a[r];if(s==target){found=true;break;}if(s<target)++l;else --r;}
 std::cout<<(found?"存在配对":"没有配对")<<"\n";
}
