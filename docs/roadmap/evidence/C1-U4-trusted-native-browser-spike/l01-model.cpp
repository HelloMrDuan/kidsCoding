#include <iostream>
#include <vector>
#include <algorithm>
int main(){
 int n;if(!(std::cin>>n)||n<0||n>100){std::cout<<"输入错误\n";return 0;}
 std::vector<std::pair<int,int>> meetings;
 for(int i=0;i<n;i++){int s,e;if(!(std::cin>>s>>e)||s<0||e<=s||e>1440){std::cout<<"输入错误\n";return 0;}meetings.push_back({e,s});}
 std::sort(meetings.begin(),meetings.end());int last=0,ans=0;for(auto [e,s]:meetings)if(s>=last){ans++;last=e;}
 std::cout<<"最多活动数："<<ans<<"\n";
}
