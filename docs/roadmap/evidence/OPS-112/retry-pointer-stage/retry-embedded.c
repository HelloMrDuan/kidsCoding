/* OPS-112 fixed diagnostic: actual upstream pygame.base linked into stock CPython.
   Does not accept arbitrary source from the host. */
#include <Python.h>
#include <emscripten/emscripten.h>
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <SDL2/SDL.h>
extern PyObject *PyInit_base(void);
static unsigned char rgba[32*32*4];
static int fixed_run(const char *code){
    int status=PyRun_SimpleString(code);
    if(status!=0)return status;
    PyObject *main=PyImport_AddModule("__main__");
    PyObject *frame=PyObject_GetAttrString(main,"frame");
    if(!frame)return -3;
    if(!PyBytes_Check(frame)||PyBytes_GET_SIZE(frame)!=sizeof rgba){Py_DECREF(frame);return -4;}
    memcpy(rgba,PyBytes_AS_STRING(frame),sizeof rgba);Py_DECREF(frame);return 0;
}
EMSCRIPTEN_KEEPALIVE int bootstrap(void){
    if(SDL_setenv("SDL_VIDEODRIVER","dummy",1)<0)return -1;
    if(SDL_setenv("SDL_AUDIODRIVER","dummy",1)<0)return -1;
    if(PyImport_AppendInittab("pygame.base",PyInit_base)<0)return -1;
    PyConfig config;PyConfig_InitIsolatedConfig(&config);config.site_import=0;config.write_bytecode=0;config.module_search_paths_set=1;
    PyStatus status=PyWideStringList_Append(&config.module_search_paths,L"/lib/python313.zip");
    if(!PyStatus_Exception(status))status=PyWideStringList_Append(&config.module_search_paths,L"/site");
    if(!PyStatus_Exception(status))status=Py_InitializeFromConfig(&config);
    PyConfig_Clear(&config);if(PyStatus_Exception(status)){fprintf(stderr,"CPython: %s\n",status.err_msg?status.err_msg:"init failed");return -2;}
    return fixed_run("import zipfile\nwith zipfile.ZipFile('/pygame-pure.zip') as package:\n    package.extractall('/site')\nimport sys,os,importlib\nimportlib.invalidate_caches()\nprint('PACKAGE_PATH',sys.path,os.listdir('/site'))\nimport pygame\nprint('PYGAME_IMPORT', pygame.version.ver)\npygame.display.init()\nprint('DISPLAY_DRIVER',pygame.display.get_driver())\nscreen=pygame.display.set_mode((32,32))\nfont=pygame.font.Font(None,12)\ntext=font.render('KC',True,(225,240,255))\nprint('FONT_SIZE',text.get_size())\npygame.event.post(pygame.event.Event(pygame.USEREVENT,code=112))\nassert any(e.type==pygame.USEREVENT and e.code==112 for e in pygame.event.get())\nprint('EVENT_QUEUE_OK',len(pygame.key.get_pressed()))\nx=8\ndef render():\n    screen.fill((13,23,47))\n    pygame.draw.rect(screen,(92,211,255),(x-2,24,5,4))\n    screen.blit(text,(1,1))\n    pygame.display.flip()\n    return pygame.image.tobytes(screen,'RGBA')\nframe=render()\nprint('PYGAME_FRAME_OK',len(frame))\n");
}
EMSCRIPTEN_KEEPALIVE int step(int direction){
    if(direction < -1 || direction > 1)return -1;
    char fixed[96];snprintf(fixed,sizeof(fixed),"x = max(2, min(29, x + %d * 2))\nframe=render()\n",direction);
    return fixed_run(fixed);
}
EMSCRIPTEN_KEEPALIVE uintptr_t frame_ptr(void){return (uintptr_t)rgba;}
EMSCRIPTEN_KEEPALIVE int frame_pitch(void){return 128;}

/* Fixed non-cooperative diagnostic, only inside the isolated Worker. */
EMSCRIPTEN_KEEPALIVE int spin(void){return PyRun_SimpleString("while True:\n    pass\n");}

#include "course-python.h"
extern int SDL_SendKeyboardKey(Uint8 state, SDL_Scancode scancode);
extern void SDL_SetKeyboardFocus(SDL_Window *window);
#define LIVE_FRAME_BYTES (640*360*4)
static unsigned char live_rgba[LIVE_FRAME_BYTES];
static PyObject *live_function(const char *name){
    PyObject *m = PyImport_AddModule("__main__");
    return m ? PyObject_GetAttrString(m,name) : NULL;
}
EMSCRIPTEN_KEEPALIVE int live_start(void) {
    if(PyRun_SimpleString("pygame.quit()\n")!=0)return -1;
    return PyRun_SimpleString((const char*)fixed_course_python);
}
EMSCRIPTEN_KEEPALIVE int live_tick(void) {
    PyObject *fn=live_function("tick");if(!fn){PyErr_Print();return -1;}
    PyObject *res=PyObject_CallNoArgs(fn);Py_DECREF(fn);
    if(!res){PyErr_Print();return -1;}
    int v=(int)PyLong_AsLong(res);Py_DECREF(res);return v;
}
EMSCRIPTEN_KEEPALIVE int live_capture(void) {
    PyObject *fn=live_function("capture");if(!fn){PyErr_Print();return -1;}
    PyObject *res=PyObject_CallNoArgs(fn);Py_DECREF(fn);
    if(!res){PyErr_Print();return -1;}
    if(res==Py_None){Py_DECREF(res);return 0;}
    if(!PyBytes_Check(res)||PyBytes_GET_SIZE(res)!=LIVE_FRAME_BYTES){Py_DECREF(res);return -1;}
    memcpy(live_rgba,PyBytes_AS_STRING(res),LIVE_FRAME_BYTES);Py_DECREF(res);return LIVE_FRAME_BYTES;
}
EMSCRIPTEN_KEEPALIVE uintptr_t live_frame(void){return (uintptr_t)live_rgba;}
static SDL_Window *live_window(void){
    // Only this fixed diagnostic owns one visible SDL window. Reject absent window.
    for(Uint32 id=1;id<=16;++id){
      SDL_Window *w=SDL_GetWindowFromID(id);if(w){int x,y;SDL_GetWindowSize(w,&x,&y);if(x==640&&y==360)return w;}
    }
    return NULL;
}
EMSCRIPTEN_KEEPALIVE int live_focus(int state){
    if(state!=0&&state!=1)return -1;
    if(!state){SDL_ResetKeyboard();SDL_SetKeyboardFocus(NULL);return 0;}
    SDL_Window *w=live_window();if(!w)return -1;SDL_SetKeyboardFocus(w);return 0;
}
EMSCRIPTEN_KEEPALIVE int live_key(int code,int state){
    if(state!=0&&state!=1)return -1;
    switch(code){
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
EMSCRIPTEN_KEEPALIVE int live_pointer(int x,int y) {
    if(x<0||x>=640||y<0||y>=360)return -1;
    SDL_Window *w=live_window();if(!w||SDL_GetKeyboardFocus()!=w)return -2;
    SDL_SetMouseFocus(w);
    SDL_SendMouseMotion(w,0,0,x,y);
    int down=SDL_SendMouseButton(w,0,SDL_PRESSED,SDL_BUTTON_LEFT);
    int up=SDL_SendMouseButton(w,0,SDL_RELEASED,SDL_BUTTON_LEFT);
    return down==1&&up==1?0:-3;
}
EMSCRIPTEN_KEEPALIVE int retry_start(int scenario) {
    if(scenario<0||scenario>2)return -1;
    if(PyRun_SimpleString("pygame.quit()\n")!=0)return -1;
    char fixed[64];snprintf(fixed,sizeof fixed,"scenario = %d\n",scenario);
    if(PyRun_SimpleString(fixed)!=0)return -1;
    return PyRun_SimpleString((const char*)fixed_course_python);
}
static char state_json[512];
EMSCRIPTEN_KEEPALIVE uintptr_t retry_state(void) {
    PyObject *fn=live_function("probe_state");if(!fn){PyErr_Print();return 0;}
    PyObject *res=PyObject_CallNoArgs(fn);Py_DECREF(fn);
    if(!res){PyErr_Print();return 0;}
    const char *json=PyUnicode_AsUTF8(res);
    if(!json||strlen(json)>=sizeof state_json){Py_DECREF(res);return 0;}
    strcpy(state_json,json);Py_DECREF(res);return (uintptr_t)state_json;
}
