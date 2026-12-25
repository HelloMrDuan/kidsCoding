/* OPS-112 isolated learner-source candidate, not registered in production.
   Learner bytes are data in this run's private WASM filesystem. */
#include <Python.h>
#include <emscripten/emscripten.h>
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <SDL2/SDL.h>
#include <sys/socket.h>
#include <errno.h>
extern PyObject *PyInit_base(void);
EMSCRIPTEN_KEEPALIVE int bootstrap(void){
    if(SDL_setenv("SDL_VIDEODRIVER","dummy",1)<0)return -1;
    if(SDL_setenv("SDL_AUDIODRIVER","kc-worker-pcm",1)<0)return -1;
    if(PyImport_AppendInittab("pygame.base",PyInit_base)<0)return -1;
    PyConfig config;PyConfig_InitIsolatedConfig(&config);config.site_import=0;config.write_bytecode=0;config.buffered_stdio=0;config.module_search_paths_set=1;
    PyStatus status=PyWideStringList_Append(&config.module_search_paths,L"/lib/python313.zip");
    if(!PyStatus_Exception(status))status=PyWideStringList_Append(&config.module_search_paths,L"/site");
    if(!PyStatus_Exception(status))status=Py_InitializeFromConfig(&config);
    PyConfig_Clear(&config);if(PyStatus_Exception(status)){fprintf(stderr,"CPython: %s\n",status.err_msg?status.err_msg:"init failed");return -2;}
    return PyRun_SimpleString("import zipfile\nwith zipfile.ZipFile('/pygame-pure.zip') as package:\n    package.extractall('/site')\nimport importlib\nimportlib.invalidate_caches()\nimport pygame\n");
}
#include "course-python.h"
extern int SDL_SendKeyboardKey(Uint8 state, SDL_Scancode scancode);
extern void SDL_SetKeyboardFocus(SDL_Window *window);
#define LIVE_FRAME_BYTES (640*360*4)
static unsigned char live_rgba[LIVE_FRAME_BYTES];
static PyObject *live_function(const char *name){
    PyObject *m = PyImport_AddModule("__main__");
    return m ? PyObject_GetAttrString(m,name) : NULL;
}
EMSCRIPTEN_KEEPALIVE int runtime_start(void) {
    return PyRun_SimpleString((const char*)fixed_course_python);
}
EMSCRIPTEN_KEEPALIVE int runtime_tick(void) {
    PyObject *fn=live_function("tick");if(!fn){PyErr_Print();return -1;}
    PyObject *res=PyObject_CallNoArgs(fn);Py_DECREF(fn);
    if(!res){PyErr_Print();return -1;}
    int v=(int)PyLong_AsLong(res);Py_DECREF(res);return v;
}
/* Capture the SDL dummy backend's actual presentation buffer, before the
 * learner can quit/destroy its window. At most one fixed RGBA snapshot.
 * The backend is called for software-window updates (including partial rects),
 * not ordinary draws. No host-side execution or extra worker credit. */
static uint32_t present_generation, copied_generation, presented_window_id;
static int present_valid, present_error;
struct SDL_VideoDevice;
extern int __real_SDL_DUMMY_UpdateWindowFramebuffer(struct SDL_VideoDevice *,SDL_Window *,const SDL_Rect *,int);
int __wrap_SDL_DUMMY_UpdateWindowFramebuffer(struct SDL_VideoDevice *device,SDL_Window *window,const SDL_Rect *rects,int count){
    int result=__real_SDL_DUMMY_UpdateWindowFramebuffer(device,window,rects,count);
    if(result!=0)return result;
    SDL_Surface *surface=(SDL_Surface *)SDL_GetWindowData(window,"_SDL_DummySurface");
    uint32_t window_id=SDL_GetWindowID(window);
    if(!surface||surface->w!=640||surface->h!=360){if(window_id==presented_window_id)present_valid=0;return result;}
    if(!rects||count<=0)return result; // no presentation rectangles
    if(presented_window_id!=window_id){
        // A single classroom canvas cannot honestly represent two live windows.
        if(presented_window_id&&SDL_GetWindowFromID(presented_window_id)){present_error=1;return result;}
        presented_window_id=window_id;present_valid=0;
    }
    if(!present_valid){
        memset(live_rgba,0,LIVE_FRAME_BYTES);
        for(size_t i=3;i<LIVE_FRAME_BYTES;i+=4)live_rgba[i]=255;
    }
    int changed=0, bpp=surface->format->BytesPerPixel;
    for(int i=0;i<count;i++){
        // int64 arithmetic clips all SDL rectangles before pointer math.
        int64_t x0=rects[i].x,y0=rects[i].y;
        int64_t x1=x0+(int64_t)rects[i].w,y1=y0+(int64_t)rects[i].h;
        if(x0<0)x0=0;if(y0<0)y0=0;if(x1>640)x1=640;if(y1>360)y1=360;
        if(x1<=x0||y1<=y0)continue;
        const unsigned char *pixels=(const unsigned char *)surface->pixels+y0*surface->pitch+x0*bpp;
        unsigned char *dst=live_rgba+(y0*640+x0)*4;
        if(SDL_ConvertPixels((int)(x1-x0),(int)(y1-y0),surface->format->format,pixels,surface->pitch,
           SDL_PIXELFORMAT_RGBA32,dst,640*4)!=0){present_error=1;return result;}
        changed=1;
    }
    if(changed){present_valid=1;present_generation++;}
    return result;
}
EMSCRIPTEN_KEEPALIVE int runtime_capture(void) {
    if(present_error)return -1;
    if(!present_valid||present_generation==copied_generation)return 0;
    copied_generation=present_generation;return LIVE_FRAME_BYTES;
}
EMSCRIPTEN_KEEPALIVE uintptr_t runtime_frame(void){return (uintptr_t)live_rgba;}
static SDL_Window *live_window(void){
    if(!presented_window_id||present_error||!present_valid)return NULL;
    SDL_Window *w=SDL_GetWindowFromID(presented_window_id);
    int x=0,y=0;if(w)SDL_GetWindowSize(w,&x,&y);
    return x==640&&y==360?w:NULL;
}
EMSCRIPTEN_KEEPALIVE int runtime_focus(int state){
    if(state!=0&&state!=1)return -1;
    if(!state){SDL_ResetKeyboard();SDL_SetKeyboardFocus(NULL);return 0;}
    SDL_Window *w=live_window();if(!w)return -1;SDL_SetKeyboardFocus(w);return 0;
}
EMSCRIPTEN_KEEPALIVE int runtime_key(int code,int state){
    if(state!=0&&state!=1)return -1;
    switch(code){
      case SDL_SCANCODE_0:case SDL_SCANCODE_1:case SDL_SCANCODE_2:case SDL_SCANCODE_3:case SDL_SCANCODE_4:case SDL_SCANCODE_5:
      case SDL_SCANCODE_SPACE:case SDL_SCANCODE_B:case SDL_SCANCODE_D:case SDL_SCANCODE_E:case SDL_SCANCODE_N:
      case SDL_SCANCODE_LEFT:case SDL_SCANCODE_RIGHT:case SDL_SCANCODE_RETURN:
      case SDL_SCANCODE_P:case SDL_SCANCODE_R:case SDL_SCANCODE_S:
      case SDL_SCANCODE_L:case SDL_SCANCODE_C:case SDL_SCANCODE_ESCAPE:break;
      default:return -1;
    }
    if(!SDL_GetKeyboardFocus())return -2;
    SDL_SendKeyboardKey(state?SDL_PRESSED:SDL_RELEASED,(SDL_Scancode)code);
    const Uint8 *keys=SDL_GetKeyboardState(NULL);
    return keys[code]?1:0;
}
extern void SDL_SetMouseFocus(SDL_Window *window);
extern int SDL_SendMouseMotion(SDL_Window *window, Uint32 mouseID, int relative, int x, int y);
extern int SDL_SendMouseButton(SDL_Window *window, Uint32 mouseID, Uint8 state, Uint8 button);
EMSCRIPTEN_KEEPALIVE int runtime_pointer(int x,int y) {
    if(x<0||x>=640||y<0||y>=360)return -1;
    SDL_Window *w=live_window();if(!w||SDL_GetKeyboardFocus()!=w)return -2;
    SDL_SetMouseFocus(w);
    SDL_SendMouseMotion(w,0,0,x,y);
    int down=SDL_SendMouseButton(w,0,SDL_PRESSED,SDL_BUTTON_LEFT);
    int up=SDL_SendMouseButton(w,0,SDL_RELEASED,SDL_BUTTON_LEFT);
    return down==1&&up==1?0:-3;
}

/* This Worker needs no transport sockets. Link-time denies the underlying
 * POSIX socket creation/connection rather than reporting a phantom asynchronous
 * connect. Opaque iframe connect-src none remains the primary boundary. */
int __wrap_socket(int domain,int type,int protocol){(void)domain;(void)type;(void)protocol;errno=EACCES;return -1;}
int __wrap_socketpair(int domain,int type,int protocol,int sv[2]){(void)domain;(void)type;(void)protocol;(void)sv;errno=EACCES;return -1;}
int __wrap_connect(int fd,const struct sockaddr *sa,socklen_t len){(void)fd;(void)sa;(void)len;errno=EACCES;return -1;}
