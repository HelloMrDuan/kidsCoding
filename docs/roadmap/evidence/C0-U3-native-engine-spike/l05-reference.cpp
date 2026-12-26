#include <iostream>
int added_value(int n){n+=5;return n;}
void add_reference(int& n){n+=5;}
int main(){
    int n=0;
    if(!(std::cin>>n)||n<-1000||n>1000){std::cout<<"输入错误\n";return 0;}
    const int result=added_value(n);
    std::cout<<"值传递返回："<<result<<"；原变量："<<n<<"\n";
    add_reference(n);
    std::cout<<"引用传递后原变量："<<n<<"\n";
}
