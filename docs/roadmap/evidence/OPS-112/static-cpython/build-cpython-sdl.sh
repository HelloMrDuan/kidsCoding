#!/usr/bin/env bash
# Fixed trusted diagnostic, not a product runtime. Uses official stock source and SDK.
set -euo pipefail
: "${EMSDK_ROOT:?Set local emsdk 4.0.9 directory}"
: "${CPYTHON_SOURCE:?Set extracted official CPython 3.13.2 source directory}"
: "${CPYTHON_ARCHIVE:?Set original verified CPython-3.13.2.tgz}"
: "${SDL_BUILD_DIR:?Set static-sdl build OUT_DIR containing dummy-objects}"
: "${OUT_DIR:?Set scratch output directory}"
base="$(cd "$(dirname "$0")" && pwd)"
sdk="$(cd "$EMSDK_ROOT" && pwd)"
py="$(cd "$CPYTHON_SOURCE" && pwd)"
sdl="$(cd "$SDL_BUILD_DIR" && pwd)"
archive="$(realpath "$CPYTHON_ARCHIVE")"
printf '%s  %s\n' b8d79530e3b7c96a5cb2d40d431ddb512af4a563e863728d8713039aa50203f9 "$archive" | sha256sum -c -
mkdir -p "$OUT_DIR" "$py/builddir/strict-browser"
out="$(cd "$OUT_DIR" && pwd)"
source "$sdk/emsdk_env.sh" >/dev/null
cd "$py/builddir/strict-browser"
build="$PWD"
CONFIG_SITE="$py/Tools/wasm/config.site-wasm32-emscripten" emconfigure "$py/configure" --host=wasm32-unknown-emscripten --build=$("$py/config.guess") --with-emscripten-target=browser --with-build-python="$(command -v python3.13)" --disable-shared --without-ensurepip --without-pymalloc --disable-ipv6 --enable-big-digits=30 >configure.log 2>&1
emmake make -j4 libpython3.13.a >build.log 2>&1
cd "$out"
python - "$py/Lib" "$out/python313.zip" <<'PY'
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
root=Path(sys.argv[1]);out=Path(sys.argv[2])
with ZipFile(out,'w',ZIP_DEFLATED) as z:
    for file in sorted(root.rglob('*.py')):
        rel=file.relative_to(root)
        if 'test' in rel.parts or '__pycache__' in rel.parts: continue
        z.write(file,str(rel))
PY
emcc "$base/embedded.c" "$base/../static-sdl/window.c" "$sdl"/dummy-objects/*.o -I"$py/Include" -I"$build" "$build/libpython3.13.a" "$build/Modules/_hacl/libHacl_Hash_SHA2.a" "$build/Modules/_decimal/libmpdec/libmpdec.a" "$build/Modules/expat/libexpat.a" -O2 --no-entry -sUSE_SDL=2 -sUSE_BZIP2=1 -sUSE_SQLITE3=1 -sUSE_ZLIB=1 -sMODULARIZE=1 -sEXPORT_NAME=PySDLProbe -sENVIRONMENT=worker -sDYNAMIC_EXECUTION=0 -sFORCE_FILESYSTEM=1 -sWASM_BIGINT -sSTACK_SIZE=5242880 -sINITIAL_MEMORY=67108864 -sALLOW_MEMORY_GROWTH=0 '-sEXPORTED_RUNTIME_METHODS=["FS","HEAPU8","UTF8ToString"]' -o cpython-sdl.js
sha256sum cpython-sdl.js cpython-sdl.wasm python313.zip
