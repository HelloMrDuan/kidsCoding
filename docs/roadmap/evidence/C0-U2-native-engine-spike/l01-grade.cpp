#include <iostream>
int main(){
    int score=0;
    if(!(std::cin>>score)||score<0||score>100){std::cout<<"输入错误\n";return 0;}
    if(score>=90)std::cout<<"A\n";
    else if(score>=80)std::cout<<"B\n";
    else if(score>=70)std::cout<<"C\n";
    else if(score>=60)std::cout<<"D\n";
    else std::cout<<"F\n";
}
