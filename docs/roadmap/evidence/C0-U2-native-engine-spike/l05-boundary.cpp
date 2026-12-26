#include <iostream>
int main(){
    int n=0;
    if(!(std::cin>>n)||n<0||n>1000){std::cout<<"输入错误\n";return 0;}
    int i=1,count=0,sum=0;
    while(i<=n){sum+=i;++count;++i;}
    std::cout<<"循环次数："<<count<<"\n总和："<<sum<<"\n";
}
