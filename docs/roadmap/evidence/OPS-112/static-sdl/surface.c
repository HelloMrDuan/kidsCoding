/* OPS-112: fixed static-linked SDL software surface, not a Python/Pygame runtime. */
#include <SDL2/SDL.h>
#include <stdint.h>
#include <emscripten/emscripten.h>
static SDL_Surface *surface;
EMSCRIPTEN_KEEPALIVE int start_surface(void) {
    if (SDL_Init(0) < 0) return -1;
    surface = SDL_CreateRGBSurfaceWithFormat(0, 32,32,32,SDL_PIXELFORMAT_RGBA32);
    return surface ? 0 : -2;
}
EMSCRIPTEN_KEEPALIVE int paint(int x) {
    if (!surface || x < 2 || x > 29) return -1;
    SDL_Rect ship = {x-2,24,5,4};
    if (SDL_FillRect(surface, NULL, SDL_MapRGBA(surface->format,13,23,47,255)) < 0) return -2;
    if (SDL_FillRect(surface, &ship, SDL_MapRGBA(surface->format,92,211,255,255)) < 0) return -3;
    return 0;
}
EMSCRIPTEN_KEEPALIVE uintptr_t pixels(void) {return (uintptr_t)surface->pixels;}
EMSCRIPTEN_KEEPALIVE int pitch(void) {return surface->pitch;}
EMSCRIPTEN_KEEPALIVE int sdl_version(void) {SDL_version v;SDL_GetVersion(&v);return v.major*10000+v.minor*100+v.patch;}
EMSCRIPTEN_KEEPALIVE int video_driver_count(void) {return SDL_GetNumVideoDrivers();}
EMSCRIPTEN_KEEPALIVE const char* video_driver(int n) {return SDL_GetVideoDriver(n);}
EMSCRIPTEN_KEEPALIVE int init_video(void) {return SDL_InitSubSystem(SDL_INIT_VIDEO);}
EMSCRIPTEN_KEEPALIVE const char* last_error(void) {return SDL_GetError();}
EMSCRIPTEN_KEEPALIVE void close_probe(void) {if(surface){SDL_FreeSurface(surface);surface=NULL;}SDL_Quit();}
