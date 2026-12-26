#include <array>
#include <iomanip>
#include <iostream>
struct Summary{int total=0,maximum=0,pass=0;double average=0;};
bool read_scores(std::array<int,10>& scores,int& n){
    if(!(std::cin>>n)||n<1||n>10)return false;
    for(int i=0;i<n;++i)if(!(std::cin>>scores[i])||scores[i]<0||scores[i]>100)return false;
    return true;
}
void summarize(const std::array<int,10>& scores,int n,Summary& result){
    result=Summary{};result.maximum=scores[0];
    for(int i=0;i<n;++i){const int v=scores[i];result.total+=v;if(v>result.maximum)result.maximum=v;if(v>=60)++result.pass;}
    result.average=static_cast<double>(result.total)/n;
}
int main(){
    std::array<int,10> a{},b{};int na=0,nb=0;
    if(!read_scores(a,na)||!read_scores(b,nb)){std::cout<<"输入错误\n";return 0;}
    Summary first,second;summarize(a,na,first);summarize(b,nb,second);
    std::cout<<std::fixed<<std::setprecision(2)
        <<"虚构A组：最高"<<first.maximum<<"，及格"<<first.pass<<"，平均"<<first.average<<"\n"
        <<"虚构B组：最高"<<second.maximum<<"，及格"<<second.pass<<"，平均"<<second.average<<"\n"
        <<"平均差(A-B)：" << first.average-second.average <<"\n";
}
