#include <iostream>
int main(){
    int age=0,count=0,total=0;
    bool ended=false;
    while(count<100 && std::cin>>age){
        if(age==-1){ended=true;break;}
        if(age<0||age>120){std::cout<<"输入错误\n";return 0;}
        int price=20;
        if(age<=5)price=0;
        else if(age<18||age>=65)price=10;
        std::cout<<"模拟票价："<<price<<"\n";total+=price;++count;
    }
    if(!ended){std::cout<<"输入错误：需要结束标记-1或人数超限\n";return 0;}
    std::cout<<"模拟票数："<<count<<"；总额："<<total<<"\n";
}
