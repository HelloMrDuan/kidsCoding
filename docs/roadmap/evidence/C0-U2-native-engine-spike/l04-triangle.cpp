#include <iostream>
int main(){
    int n=0;
    if(!(std::cin>>n)||n<1||n>20){std::cout<<"输入错误\n";return 0;}
    for(int i=1;i<=n;++i){
        for(int j=0;j<i;++j)std::cout<<"#";
        std::cout<<"\n";
    }
}
