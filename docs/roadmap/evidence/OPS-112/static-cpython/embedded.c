/* OPS-112 fixed proof: CPython built-in extension + real SDL window.
 * No arbitrary program text accepted; _kc_sdlproof is NOT pygame. */
#include <Python.h>
#include <emscripten/emscripten.h>
#include <stdio.h>
#include <stdint.h>
extern int start_surface(void), paint(int), pitch(void), sdl_version(void);
extern const char *current_driver(void), *last_error(void);
extern uintptr_t pixels(void);
static PyObject *p_open(PyObject *self, PyObject *args) {
    if(start_surface()!=0) { PyErr_SetString(PyExc_RuntimeError,last_error()); return NULL; }
    return PyUnicode_FromString(current_driver());
}
static PyObject *p_draw(PyObject *self,PyObject *args) {
    int x;
    if(!PyArg_ParseTuple(args,"i",&x))return NULL;
    if(paint(x)!=0){PyErr_SetString(PyExc_RuntimeError,last_error());return NULL;}
    Py_RETURN_NONE;
}
static PyObject *p_version(PyObject *self,PyObject *args){return PyLong_FromLong(sdl_version());}
static PyMethodDef methods[]={{"open",p_open,METH_NOARGS,NULL},{"draw",p_draw,METH_VARARGS,NULL},{"version",p_version,METH_NOARGS,NULL},{NULL,NULL,0,NULL}};
static struct PyModuleDef module={PyModuleDef_HEAD_INIT,"_kc_sdlproof",NULL,-1,methods};
PyMODINIT_FUNC PyInit__kc_sdlproof(void){return PyModule_Create(&module);}
EMSCRIPTEN_KEEPALIVE int bootstrap(void){
    if(PyImport_AppendInittab("_kc_sdlproof",PyInit__kc_sdlproof)<0)return -1;
    PyConfig config;PyConfig_InitIsolatedConfig(&config);config.site_import=0;config.write_bytecode=0;config.module_search_paths_set=1;
    PyStatus status=PyWideStringList_Append(&config.module_search_paths,L"/lib/python313.zip");
    if(!PyStatus_Exception(status))status=Py_InitializeFromConfig(&config);
    PyConfig_Clear(&config);if(PyStatus_Exception(status)){fprintf(stderr,"CPython: %s\n",status.err_msg?status.err_msg:"init failed");return -2;}
    return PyRun_SimpleString("import _kc_sdlproof as s\nassert s.version() == 23200\nassert s.open() == 'dummy'\nx = 8\ns.draw(x)\nprint('CPython static built-in SDL import/dummy window OK')\n");
}
EMSCRIPTEN_KEEPALIVE int step(int direction){
    if(direction< -1||direction>1)return -1;
    char fixed[96];snprintf(fixed,sizeof(fixed),"x = max(2, min(29, x + %d * 2))\ns.draw(x)\n",direction);
    return PyRun_SimpleString(fixed);
}
EMSCRIPTEN_KEEPALIVE uintptr_t frame_ptr(void){return pixels();}
EMSCRIPTEN_KEEPALIVE int frame_pitch(void){return pitch();}
