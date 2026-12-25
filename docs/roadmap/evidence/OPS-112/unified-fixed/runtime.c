/* OPS-112 fixed diagnostic: actual upstream pygame.base linked into stock CPython.
   Does not accept arbitrary source from the host. */
#include <Python.h>
#include <emscripten/emscripten.h>
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <SDL2/SDL.h>
extern PyObject *PyInit_base(void);
EMSCRIPTEN_KEEPALIVE int bootstrap(void){
    if(SDL_setenv("SDL_VIDEODRIVER","dummy",1)<0)return -1;
    if(SDL_setenv("SDL_AUDIODRIVER","kc-worker-pcm",1)<0)return -1;
    if(PyImport_AppendInittab("pygame.base",PyInit_base)<0)return -1;
    PyConfig config;PyConfig_InitIsolatedConfig(&config);config.site_import=0;config.write_bytecode=0;config.module_search_paths_set=1;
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
EMSCRIPTEN_KEEPALIVE int runtime_start(int mode) {
    if(mode<0||mode>7)return -1;
    char fixed[64];snprintf(fixed,sizeof fixed,"mode = %d\n",mode);
    if(PyRun_SimpleString(fixed)!=0)return -1;
    return PyRun_SimpleString((const char*)fixed_course_python);
}
EMSCRIPTEN_KEEPALIVE int runtime_tick(void) {
    PyObject *fn=live_function("tick");if(!fn){PyErr_Print();return -1;}
    PyObject *res=PyObject_CallNoArgs(fn);Py_DECREF(fn);
    if(!res){PyErr_Print();return -1;}
    int v=(int)PyLong_AsLong(res);Py_DECREF(res);return v;
}
EMSCRIPTEN_KEEPALIVE int runtime_capture(void) {
    PyObject *fn=live_function("capture");if(!fn){PyErr_Print();return -1;}
    PyObject *res=PyObject_CallNoArgs(fn);Py_DECREF(fn);
    if(!res){PyErr_Print();return -1;}
    if(res==Py_None){Py_DECREF(res);return 0;}
    if(!PyBytes_Check(res)||PyBytes_GET_SIZE(res)!=LIVE_FRAME_BYTES){Py_DECREF(res);return -1;}
    memcpy(live_rgba,PyBytes_AS_STRING(res),LIVE_FRAME_BYTES);Py_DECREF(res);return LIVE_FRAME_BYTES;
}
EMSCRIPTEN_KEEPALIVE uintptr_t runtime_frame(void){return (uintptr_t)live_rgba;}
static SDL_Window *live_window(void){
    // Only this fixed diagnostic owns one visible SDL window. Reject absent window.
    for(Uint32 id=1;id<=16;++id){
      SDL_Window *w=SDL_GetWindowFromID(id);if(w){int x,y;SDL_GetWindowSize(w,&x,&y);if(x==640&&y==360)return w;}
    }
    return NULL;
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
      case SDL_SCANCODE_SPACE:case SDL_SCANCODE_B:case SDL_SCANCODE_E:case SDL_SCANCODE_N:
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
static char state_json[512];
EMSCRIPTEN_KEEPALIVE uintptr_t runtime_state(void) {
    PyObject *fn=live_function("probe_state");if(!fn){PyErr_Print();return 0;}
    PyObject *res=PyObject_CallNoArgs(fn);Py_DECREF(fn);
    if(!res){PyErr_Print();return 0;}
    const char *json=PyUnicode_AsUTF8(res);
    if(!json||strlen(json)>=sizeof state_json){Py_DECREF(res);return 0;}
    strcpy(state_json,json);Py_DECREF(res);return (uintptr_t)state_json;
}
