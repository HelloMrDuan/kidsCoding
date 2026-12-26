#include <iostream>
int main(){
    int n=0;
    if(!(std::cin>>n)||n<0||n>100000){std::cout<<"输入错误\n";return 0;}
    bool prime=n>=2;
    for(int i=2;prime&&i*i<=n;++i){
        if(n%i==0)prime=false;
    }
    std::cout<<(prime?"质数":"不是质数")<<"\n";
}
