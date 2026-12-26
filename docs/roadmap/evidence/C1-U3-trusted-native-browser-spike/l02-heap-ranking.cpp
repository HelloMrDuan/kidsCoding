#include <iostream>
#include <queue>
#include <vector>
#include <algorithm>
int main(){
 int n,k;if(!(std::cin>>n>>k)||n<0||n>1000||k<0||k>n){std::cout<<"输入错误\n";return 0;}
 std::priority_queue<int,std::vector<int>,std::greater<int>> q;
 for(int i=0;i<n;i++){int x;if(!(std::cin>>x)||x<-10000||x>10000){std::cout<<"输入错误\n";return 0;}q.push(x);if(int(q.size())>k)q.pop();}
 std::vector<int> ans;while(!q.empty()){ans.push_back(q.top());q.pop();}std::reverse(ans.begin(),ans.end());
 std::cout<<"前"<<k<<"名：";for(int x:ans)std::cout<<" "<<x;std::cout<<"\n";
}
