#!/usr/bin/env bash
# Fixed developer diagnostic, builds upstream pygame-ce into stock CPython.
# No product publishing, no new media, no arbitrary student code.
set -euo pipefail
: "${EMSDK_ROOT:?Set local official emsdk 4.0.9}"
: "${CPYTHON_SOURCE:?Set extracted CPython 3.13.2 source (built per static-cpython)}"
: "${SDL_BUILD_DIR:?Set static-sdl build OUT_DIR with dummy-objects}"
: "${PYGAME_SOURCE:?Set extracted official pygame-ce 2.5.6.dev2 source}"
: "${PYGAME_ARCHIVE:?Set original pygame-ce source tar.gz}"
: "${PYGAME_WHEEL:?Set original exact Pyodide wheel (pure py/font only)}"
: "${CYTHON_EXE:?Set Cython 3.1.4 executable in local Python 3.13 venv}"
: "${OUT_DIR:?Set scratch build directory}"
base="$(cd "$(dirname "$0")" && pwd)"
sdk="$(cd "$EMSDK_ROOT" && pwd)"
py="$(cd "$CPYTHON_SOURCE" && pwd)"
sdl="$(cd "$SDL_BUILD_DIR" && pwd)"
pg="$(cd "$PYGAME_SOURCE" && pwd)"
archive="$(realpath "$PYGAME_ARCHIVE")"
wheel="$(realpath "$PYGAME_WHEEL")"
cython="$(realpath "$CYTHON_EXE")"
printf '%s  %s\n' a1303cd212a3e92253712293480f2b7741fd7ac6e29981c5ff1ded1d554d030c "$archive" | sha256sum -c -
printf '%s  %s\n' 1348d8ae83ccedf47836dff3a96666262f8679df81d5d3383f353f2b6d0b172c "$wheel" | sha256sum -c -
"$cython" --version
mkdir -p "$OUT_DIR/generated" "$OUT_DIR/objects"
out="$(cd "$OUT_DIR" && pwd)"
source "$sdk/emsdk_env.sh" >/dev/null
cd "$out"
build="$py/builddir/strict-browser"
ports=(-sUSE_SDL=2 -sUSE_SDL_TTF=2 -sUSE_FREETYPE=1 '--use-port=sdl2_image:formats=bmp,gif,jpg,lbm,pcx,png,pnm,qoi,svg,tga,xcf,xpm,xv' '--use-port=sdl2_mixer:formats=ogg,mp3,mod,mid')
common=(-O1 -I"$py/Include" -I"$build" -I"$pg/src_c" -I"$pg/src_c/include" "${ports[@]}" -DBUILD_STATIC=1 -DPG_MAJOR_VERSION=2 -DPG_MINOR_VERSION=5 -DPG_PATCH_VERSION=6 '-DPG_VERSION_TAG=".dev2"')
for n in audio mixer sdl2 video; do "$cython" -3 --module-name "pygame._sdl2.$n" -I "$pg/src_c/cython" -o "generated/$n.c" "$pg/src_c/cython/pygame/_sdl2/$n.pyx"; done
emcc "${common[@]}" -c "$pg/src_c/base.c" -o objects/base.o
for n in bitmask rotozoom; do emcc "${common[@]}" -c "$pg/src_c/$n.c" -o objects/$n.o; done
emcc "${common[@]}" -c "$pg/src_c/SDL_gfx/SDL_gfxPrimitives.c" -o objects/SDL_gfxPrimitives.o
for n in audio mixer sdl2 video; do emcc "${common[@]}" -c "generated/$n.c" -o "objects/cython-$n.o"; done
python - "$wheel" <<'PY'
from zipfile import ZipFile,ZIP_DEFLATED
import sys
with ZipFile(sys.argv[1]) as z,ZipFile('pygame-pure.zip','w',ZIP_DEFLATED) as out:
 for n in sorted(z.namelist()):
  if n.startswith('pygame/') and (n.endswith('.py') or n in ('pygame/freesansbold.ttf','pygame/pygame_icon.bmp')):out.writestr(n,z.read(n))
PY
emcc "$base/pygame-embedded.c" objects/*.o "$sdl"/dummy-objects/*.o -I"$py/Include" -I"$build" "$build/libpython3.13.a" "$build/Modules/_hacl/libHacl_Hash_SHA2.a" "$build/Modules/_decimal/libmpdec/libmpdec.a" "$build/Modules/expat/libexpat.a" -O1 --no-entry "${ports[@]}" -sUSE_BZIP2=1 -sUSE_SQLITE3=1 -sUSE_ZLIB=1 -sMODULARIZE=1 -sEXPORT_NAME=StaticPygame -sENVIRONMENT=worker -sDYNAMIC_EXECUTION=0 -sFORCE_FILESYSTEM=1 -sWASM_BIGINT -sSTACK_SIZE=5242880 -sINITIAL_MEMORY=100663296 -sALLOW_MEMORY_GROWTH=0 '-sEXPORTED_RUNTIME_METHODS=["FS","HEAPU8","UTF8ToString"]' -o static-pygame.js
sha256sum static-pygame.js static-pygame.wasm pygame-pure.zip
