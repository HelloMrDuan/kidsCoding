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
EMSCRIPTEN_KEEPALIVE int course_audio_start(int fixed_mode) {
    if(fixed_mode<0||fixed_mode>3)return -1;
    if(PyRun_SimpleString("pygame.quit()\n")!=0)return -1;
    if(SDL_setenv("SDL_AUDIODRIVER","kc-worker-pcm",1)<0)return -1;
    char mode[64];snprintf(mode,sizeof mode,"fixed_mode=%d\n",fixed_mode);
    if(PyRun_SimpleString(mode)!=0)return -1;
    return PyRun_SimpleString((const char*)fixed_course_python);
}
EMSCRIPTEN_KEEPALIVE int course_audio_tick(void) {
    PyObject *m=PyImport_AddModule("__main__");
    PyObject *fn=m?PyObject_GetAttrString(m,"tick"):NULL;
    if(!fn){PyErr_Print();return -1;}
    PyObject *res=PyObject_CallNoArgs(fn);Py_DECREF(fn);
    if(!res){PyErr_Print();return -1;}
    int v=(int)PyLong_AsLong(res);Py_DECREF(res);return v;
}
