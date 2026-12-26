#include <iostream>
#include <vector>
#include <functional>
int main(){
 int n;if(!(std::cin>>n)||n<1||n>100){std::cout<<"输入错误\n";return 0;}std::vector<int> l(n+1),r(n+1),ind(n+1);
 for(int i=1;i<=n;i++){if(!(std::cin>>l[i]>>r[i])||l[i]<0||l[i]>n||r[i]<0||r[i]>n){std::cout<<"输入错误\n";return 0;}for(int c:{l[i],r[i]})if(c&&++ind[c]>1){std::cout<<"输入错误\n";return 0;}}
 int root=0;for(int i=1;i<=n;i++)if(!ind[i]){if(root){std::cout<<"输入错误\n";return 0;}root=i;}
 std::vector<int> pre,in,post;std::vector<bool> seen(n+1);bool ok=true;
 std::function<void(int)> dfs=[&](int u){if(!u)return;if(seen[u]){ok=false;return;}seen[u]=true;pre.push_back(u);dfs(l[u]);in.push_back(u);dfs(r[u]);post.push_back(u);};
 if(root){dfs(root);}
 if(!ok||int(pre.size())!=n){std::cout<<"输入错误\n";return 0;}
 auto print=[](const char* s,const std::vector<int>& a){std::cout<<s;for(int x:a)std::cout<<" "<<x;std::cout<<"\n";};
 print("前序：",pre);print("中序：",in);print("后序：",post);
}
