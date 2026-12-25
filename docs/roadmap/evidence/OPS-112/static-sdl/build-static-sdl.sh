#!/usr/bin/env bash
# Fixed developer evidence. Requires local official emsdk 4.0.9; does not modify project runtime.
set -euo pipefail
: "${EMSDK_ROOT:?Set EMSDK_ROOT to local official emsdk 4.0.9}"
: "${OUT_DIR:?Set OUT_DIR to a local scratch build directory}"
base="$(cd "$(dirname "$0")" && pwd)"
sdk_dir="$(cd "$EMSDK_ROOT" && pwd)"
mkdir -p "$OUT_DIR/dummy-objects"
# shellcheck disable=SC1091
source "$sdk_dir/emsdk_env.sh" >/dev/null
if ! emcc --version | grep -q '4.0.9'; then echo 'Incorrect emsdk version' >&2; exit 1; fi
cd "$OUT_DIR"
flags=(-O2 -sUSE_SDL=2 -sMODULARIZE=1 -sEXPORT_NAME=SDLProbe -sENVIRONMENT=worker -sDYNAMIC_EXECUTION=0 -sEXIT_RUNTIME=0 -sALLOW_MEMORY_GROWTH=0 -sINITIAL_MEMORY=16777216 '-sEXPORTED_RUNTIME_METHODS=["UTF8ToString","HEAPU8"]')
emcc "$base/surface.c" "${flags[@]}" -o sdl-probe.js
# Enable the upstream built-in SDL dummy video implementation only for the
# affected translation units. Do not patch SDK files or the product sandbox.
source_dir="$sdk_dir/upstream/emscripten/cache/ports/sdl2/SDL-release-2.32.0"
for file in video/SDL_video.c video/dummy/SDL_nullevents.c video/dummy/SDL_nullframebuffer.c video/dummy/SDL_nullvideo.c; do
  emcc -O2 -sUSE_SDL=0 -fwrapv-pointer -DSDL_VIDEO_DRIVER_DUMMY=1 -I"$source_dir/include" -I"$source_dir/src" -c "$source_dir/src/$file" -o "dummy-objects/$(basename "$file" .c).o"
done
emcc "$base/window.c" dummy-objects/*.o "${flags[@]}" -o sdl-window.js
sha256sum sdl-probe.js sdl-probe.wasm sdl-window.js sdl-window.wasm
