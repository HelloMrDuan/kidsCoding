#include <iostream>
#include <vector>
int main(){
 int n=0,m=0;long long budget=0;
 if(!(std::cin>>n>>m>>budget)||n<1||n>365||m<0||m>1000||budget<0||budget>1000000000){std::cout<<"输入错误\n";return 0;}
 std::vector<long long>d(n+2);for(int i=0;i<m;i++){int l=0,r=0;long long amount=0;if(!(std::cin>>l>>r>>amount)||l<1||r>n||l>r||amount<0||amount>100000){std::cout<<"输入错误\n";return 0;}d[l]+=amount;d[r+1]-=amount;}
 long long used=0,total=0;int peakDay=1,over=0;long long peak=-1;
 for(int day=1;day<=n;day++){used+=d[day];total+=used;if(used>peak){peak=used;peakDay=day;}if(used>budget)++over;}
 std::cout<<"总资源："<<total<<"\n峰值日："<<peakDay<<"；峰值："<<peak<<"\n超预算天数："<<over<<"\n";
}
