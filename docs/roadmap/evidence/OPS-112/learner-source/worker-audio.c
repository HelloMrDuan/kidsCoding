/* KidsCoding diagnostic backend for SDL 2.32.0. NO input/capture, no threads,
   no browser APIs in this driver. Fixed S16LE stereo output only.
   Uses SDL's genuine mixer callback; the JS Worker supplies audio clock ticks.
   Replaces the existing demand-only dummy bootstrap symbol only in the probe
   link and advertises its actual distinct name. Not an upstream SDL driver. */
#include "SDL_audio.h"
#include "audio/SDL_sysaudio.h"
#include "audio/SDL_audio_c.h"
#include "SDL_atomic.h"
#include "SDL_stdinc.h"
#include "SDL_error.h"
#include <emscripten/emscripten.h>
#include <stdint.h>

static SDL_AudioDevice *opened;
static int open_count,close_count,pump_count;
static unsigned char pcm[2048];
static int output_open(SDL_AudioDevice *device, const char *name){
    (void)name;
    if(opened||device->iscapture||device->spec.freq!=44100||
       device->spec.format!=AUDIO_S16LSB||device->spec.channels!=2||
       device->spec.samples!=512)return SDL_SetError("Unsupported fixed Worker audio format");
    SDL_CalculateAudioSpec(&device->spec);
    if(device->spec.size!=sizeof pcm)return SDL_SetError("Invalid Worker audio size");
    device->hidden=(void*)1;opened=device;++open_count;return 0;
}
static void output_close(SDL_AudioDevice *device){
    if(opened==device){opened=NULL;++close_count;}
    SDL_memset(pcm,0,sizeof pcm);
}
static SDL_bool output_init(SDL_AudioDriverImpl *impl){
    impl->OpenDevice=output_open;impl->CloseDevice=output_close;
    impl->OnlyHasDefaultOutputDevice=SDL_TRUE;impl->HasCaptureSupport=SDL_FALSE;
    impl->ProvidesOwnCallbackThread=SDL_TRUE;
    return SDL_TRUE;
}
/* The standard SDL2 bootstrap table references this demand-only symbol.
   The explicit name is different: don't misrepresent it as upstream dummy. */
AudioBootStrap DUMMYAUDIO_bootstrap={"kc-worker-pcm","KidsCoding fixed Worker PCM diagnostic",output_init,SDL_TRUE};
EMSCRIPTEN_KEEPALIVE int pcm_pump(void){
    SDL_AudioDevice *d=opened;
    if(!d)return 0;
    if(d->stream||d->callbackspec.size!=sizeof pcm||!d->callbackspec.callback||
       d->callbackspec.format!=AUDIO_S16LSB||d->callbackspec.channels!=2||
       d->callbackspec.freq!=44100)return -1;
    SDL_memset(pcm,0,sizeof pcm);
    if(SDL_AtomicGet(&d->enabled)&&!SDL_AtomicGet(&d->paused)&&!SDL_AtomicGet(&d->shutdown)){
        d->callbackspec.callback(d->callbackspec.userdata,pcm,sizeof pcm);++pump_count;
    }
    return sizeof pcm;
}
EMSCRIPTEN_KEEPALIVE uintptr_t pcm_ptr(void){return (uintptr_t)pcm;}
EMSCRIPTEN_KEEPALIVE int pcm_opens(void){return open_count;}
EMSCRIPTEN_KEEPALIVE int pcm_closes(void){return close_count;}
EMSCRIPTEN_KEEPALIVE int pcm_pumps(void){return pump_count;}
