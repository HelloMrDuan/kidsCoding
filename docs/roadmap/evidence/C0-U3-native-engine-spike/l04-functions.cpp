#include <cmath>
#include <iomanip>
#include <iostream>
double area(double w,double h){return w*h;}
double perimeter(double w,double h){return 2*(w+h);}
bool valid_length(double x){return std::isfinite(x)&&x>=0&&x<=1000;}
int main(){
    double w=0,h=0;
    if(!(std::cin>>w>>h)||!valid_length(w)||!valid_length(h)){std::cout<<"输入错误\n";return 0;}
    std::cout<<std::fixed<<std::setprecision(2)<<"面积："<<area(w,h)<<"\n周长："<<perimeter(w,h)<<"\n";
}
