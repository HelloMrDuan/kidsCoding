#include <iostream>
int main(){
    int count=0;
    if(!(std::cin>>count)||count<0||count>30){std::cout<<"输入错误\n";return 0;}
    int free_n=0,half_n=0,full_n=0,total=0;
    for(int i=0;i<count;++i){
        int age=0;
        if(!(std::cin>>age)||age<0||age>120){std::cout<<"输入错误\n";return 0;}
        if(age<=5)++free_n;
        else if(age<18||age>=65){++half_n;total+=10;}
        else {++full_n;total+=20;}
    }
    std::cout<<"虚构批次："<<count<<"人\n免费："<<free_n<<"；半价："<<half_n<<"；全价："<<full_n<<"\n";
    std::cout<<"模拟总额："<<total<<"\n";
}
