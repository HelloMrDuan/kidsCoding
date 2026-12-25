/* OPS-112: fixed SDL dummy window-surface test, no host DOM calls. */
#include <SDL2/SDL.h>
#include <stdint.h>
#include <emscripten/emscripten.h>
static SDL_Window *window;
static SDL_Surface *window_surface,*rgba;
EMSCRIPTEN_KEEPALIVE int start_surface(void) {
    if(SDL_setenv("SDL_VIDEODRIVER","dummy",1)<0) return -1;
    if(SDL_Init(SDL_INIT_VIDEO)<0) return -2;
    window=SDL_CreateWindow("fixed diagnostic",0,0,32,32,SDL_WINDOW_HIDDEN);
    if(!window)return -3;
    window_surface=SDL_GetWindowSurface(window);
    if(!window_surface)return -4;
    return 0;
}
EMSCRIPTEN_KEEPALIVE int paint(int x) {
    if(!window_surface||x<2||x>29)return -1;
    SDL_Rect ship={x-2,24,5,4};
    if(SDL_FillRect(window_surface,NULL,SDL_MapRGBA(window_surface->format,13,23,47,255))<0)return -2;
    if(SDL_FillRect(window_surface,&ship,SDL_MapRGBA(window_surface->format,92,211,255,255))<0)return -3;
    if(SDL_UpdateWindowSurface(window)<0)return -4;
    if(rgba)SDL_FreeSurface(rgba);
    rgba=SDL_ConvertSurfaceFormat(window_surface,SDL_PIXELFORMAT_RGBA32,0);
    return rgba?0:-5;
}
EMSCRIPTEN_KEEPALIVE uintptr_t pixels(void){return (uintptr_t)rgba->pixels;}
EMSCRIPTEN_KEEPALIVE int pitch(void){return rgba->pitch;}
EMSCRIPTEN_KEEPALIVE int sdl_version(void){SDL_version v;SDL_GetVersion(&v);return v.major*10000+v.minor*100+v.patch;}
EMSCRIPTEN_KEEPALIVE int video_driver_count(void){return SDL_GetNumVideoDrivers();}
EMSCRIPTEN_KEEPALIVE const char* video_driver(int n){return SDL_GetVideoDriver(n);}
EMSCRIPTEN_KEEPALIVE const char* current_driver(void){return SDL_GetCurrentVideoDriver();}
EMSCRIPTEN_KEEPALIVE int init_video(void){return start_surface();}
EMSCRIPTEN_KEEPALIVE const char* last_error(void){return SDL_GetError();}
EMSCRIPTEN_KEEPALIVE void close_probe(void){if(rgba)SDL_FreeSurface(rgba);if(window)SDL_DestroyWindow(window);SDL_Quit();}
