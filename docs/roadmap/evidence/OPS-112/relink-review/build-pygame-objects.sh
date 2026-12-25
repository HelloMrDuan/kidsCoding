#!/usr/bin/env bash
# Rebuild the eight upstream pygame-ce native objects in a scratch directory.
# Inputs: exact archive extraction, existing configured CPython, SDK, Cython3.1.4.
set -euo pipefail
: "${EMSDK_ROOT:?}" "${CPYTHON_SOURCE:?}" "${PYGAME_SOURCE:?}" "${CYTHON_EXE:?}" "${OUT_DIR:?}"
sdk="$(realpath "$EMSDK_ROOT")"; py="$(realpath "$CPYTHON_SOURCE")"; pg="$(realpath "$PYGAME_SOURCE")"; cython="$(realpath "$CYTHON_EXE")"
mkdir -p "$OUT_DIR/objects" "$OUT_DIR/generated"; out="$(realpath "$OUT_DIR")"
source "$sdk/emsdk_env.sh" >/dev/null; "$cython" --version 2>&1 | grep -q '3.1.4'
cd "$out"; build="$py/builddir/strict-browser"
# Exact original object compile configuration; final link separately selects WAV-only.
ports=(-sUSE_SDL=2 -sUSE_SDL_TTF=2 -sUSE_FREETYPE=1 '--use-port=sdl2_image:formats=bmp,gif,jpg,lbm,pcx,png,pnm,qoi,svg,tga,xcf,xpm,xv' '--use-port=sdl2_mixer:formats=ogg,mp3,mod,mid')
common=(-O1 -I"$py/Include" -I"$build" -I"$pg/src_c" -I"$pg/src_c/include" "${ports[@]}" -DBUILD_STATIC=1 -DPG_MAJOR_VERSION=2 -DPG_MINOR_VERSION=5 -DPG_PATCH_VERSION=6 '-DPG_VERSION_TAG=".dev2"')
for n in audio mixer sdl2 video; do "$cython" -3 --module-name "pygame._sdl2.$n" -I "$pg/src_c/cython" -o "generated/$n.c" "$pg/src_c/cython/pygame/_sdl2/$n.pyx"; done
emcc "${common[@]}" -c "$pg/src_c/base.c" -o objects/base.o
for n in bitmask rotozoom; do emcc "${common[@]}" -c "$pg/src_c/$n.c" -o objects/$n.o; done
emcc "${common[@]}" -c "$pg/src_c/SDL_gfx/SDL_gfxPrimitives.c" -o objects/SDL_gfxPrimitives.o
for n in audio mixer sdl2 video; do emcc "${common[@]}" -c "generated/$n.c" -o "objects/cython-$n.o"; done
sha256sum objects/*.o
