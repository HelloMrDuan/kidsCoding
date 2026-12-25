#!/usr/bin/env bash
# Local evidence only. The output is not authorized for redistribution.
set -euo pipefail
: "${EMSDK_ROOT:?Set separately installed official SDK 4.0.9 with verified ports and system library cache}"
: "${OUT_DIR:?Set a separate local output folder}"
root="$(cd "$(dirname "$0")" && pwd)"
sdk="$(cd "$EMSDK_ROOT" && pwd)"
mkdir -p "$OUT_DIR"; out="$(realpath "$OUT_DIR")"
cd "$root"; sha256sum -c checksums.sha256
# Source from SDK only; app/library input below is relocatable objects and archives.
source "$sdk/emsdk_env.sh" >/dev/null
emcc --version | grep -q '4.0.9'
cd "$out"
lib="$root/port-archives"
ports=(-sUSE_SDL=2 -sUSE_SDL_TTF=2 -sUSE_FREETYPE=1 '--use-port=sdl2_image:formats=bmp,gif,jpg,lbm,pcx,png,pnm,qoi,svg,tga,xcf,xpm,xv' -sUSE_SDL_MIXER=2 '-sSDL2_MIXER_FORMATS=[]')
# Pin original order explicitly: the automatic port topological order otherwise varies.
ordered=("$lib"/libSDL2_ttf.a "$lib"/libSDL2_mixer.a "$lib"/libbz2.a "$lib"/libsqlite3.a "$lib"/libSDL2_image-bmp-gif-jpg-lbm-pcx-png-pnm-qoi-svg-tga-xcf-xpm-xv.a "$lib"/libjpeg.a "$lib"/libpng.a "$lib"/libharfbuzz.a "$lib"/libfreetype.a "$lib"/libz.a "$lib"/libSDL2.a)
emcc "$root/application/runtime.o" "$root/application/worker-audio.o" "$root"/pygame-objects/*.o "$root"/sdl-dummy-objects/*.o "$root/python-archives/libpython3.13.a" "$root/python-archives/libHacl_Hash_SHA2.a" "$root/python-archives/libmpdec.a" "$root/python-archives/libexpat.a" "${ordered[@]}" -O1 --no-entry -Wl,-Map=runtime-link.map -Wl,--wrap=SDL_DUMMY_UpdateWindowFramebuffer -Wl,--wrap=socket -Wl,--wrap=socketpair -Wl,--wrap=connect "${ports[@]}" -sUSE_BZIP2=1 -sUSE_SQLITE3=1 -sUSE_ZLIB=1 -sMODULARIZE=1 -sEXPORT_NAME=StaticPygame -sENVIRONMENT=worker -sDYNAMIC_EXECUTION=0 -sFORCE_FILESYSTEM=1 -sWASM_BIGINT -sSTACK_SIZE=5242880 -sINITIAL_MEMORY=100663296 -sALLOW_MEMORY_GROWTH=0 '-sEXPORTED_RUNTIME_METHODS=["FS","HEAPU8","UTF8ToString"]' -o static-pygame.js
sha256sum static-pygame.js static-pygame.wasm
