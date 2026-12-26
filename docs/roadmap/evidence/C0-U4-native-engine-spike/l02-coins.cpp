#include <iostream>
int main(){
    int target=0;
    if(!(std::cin>>target)||target<0||target>200){std::cout<<"输入错误\n";return 0;}
    int count=0;
    for(int f=0;5*f<=target;++f){
        for(int t=0;5*f+2*t<=target;++t){
            const int one=target-5*f-2*t;
            if(one>=0)++count;
        }
    }
    std::cout<<"组合数："<<count<<"\n";
}
