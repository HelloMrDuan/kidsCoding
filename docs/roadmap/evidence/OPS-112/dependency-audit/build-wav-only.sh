#!/usr/bin/env bash
set -euo pipefail
base="$(cd "$(dirname "$0")" && pwd)"
: "${EMSDK_ROOT:?}" "${CPYTHON_SOURCE:?}" "${SDL_BUILD_DIR:?}" "${COURSE_STATIC_DIR:?}" "${OUT_DIR:?}"
mkdir -p "$OUT_DIR"
out="$(realpath "$OUT_DIR")"; py="$(realpath "$CPYTHON_SOURCE")"; sdk="$(realpath "$EMSDK_ROOT")"; sdl="$(realpath "$SDL_BUILD_DIR")"; course="$(realpath "$COURSE_STATIC_DIR")"
sdlsrc="$sdk/upstream/emscripten/cache/ports/sdl2/SDL-release-2.32.0"
cp "$base/runtime.c" "$base/worker-audio.c" "$course/pygame-pure.zip" "$out/"
python - "$base/driver.py" "$out/course-python.h" <<'PY'
import pathlib,sys
driver,header=map(pathlib.Path,sys.argv[1:])
data=driver.read_bytes()+b'\0'
header.write_text('static const unsigned char fixed_course_python[] = {\n'+',\n'.join(','.join(map(str,data[i:i+32])) for i in range(0,len(data),32))+'\n};\n')
PY
cd "$out"; source "$sdk/emsdk_env.sh" >/dev/null
p="$py/builddir/strict-browser"
ports=(-sUSE_SDL=2 -sUSE_SDL_TTF=2 -sUSE_FREETYPE=1 '--use-port=sdl2_image:formats=bmp,gif,jpg,lbm,pcx,png,pnm,qoi,svg,tga,xcf,xpm,xv' -sUSE_SDL_MIXER=2 '-sSDL2_MIXER_FORMATS=[]')
emcc -O1 -I"$sdlsrc/include" -I"$sdlsrc/src" -c worker-audio.c -o worker-audio.o
emcc runtime.c worker-audio.o "$course"/objects/*.o "$sdl"/dummy-objects/*.o -I"$py/Include" -I"$p" "$p/libpython3.13.a" "$p/Modules/_hacl/libHacl_Hash_SHA2.a" "$p/Modules/_decimal/libmpdec/libmpdec.a" "$p/Modules/expat/libexpat.a" -O1 --no-entry -Wl,-Map=runtime-link.map -Wl,--wrap=SDL_DUMMY_UpdateWindowFramebuffer -Wl,--wrap=socket -Wl,--wrap=socketpair -Wl,--wrap=connect "${ports[@]}" -sUSE_BZIP2=1 -sUSE_SQLITE3=1 -sUSE_ZLIB=1 -sMODULARIZE=1 -sEXPORT_NAME=StaticPygame -sENVIRONMENT=worker -sDYNAMIC_EXECUTION=0 -sFORCE_FILESYSTEM=1 -sWASM_BIGINT -sSTACK_SIZE=5242880 -sINITIAL_MEMORY=100663296 -sALLOW_MEMORY_GROWTH=0 '-sEXPORTED_RUNTIME_METHODS=["FS","HEAPU8","UTF8ToString"]' -o static-pygame.js
sha256sum static-pygame.js static-pygame.wasm pygame-pure.zip
