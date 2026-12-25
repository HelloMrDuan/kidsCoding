#!/usr/bin/env bash
# Private reproducibility proof. No deploy/publication and no replacement of source files.
set -euo pipefail
: "${EMSDK_ROOT:?}" "${CPYTHON_ARCHIVE:?}" "${OUT_DIR:?}"
sdk="$(realpath "$EMSDK_ROOT")"; archive="$(realpath "$CPYTHON_ARCHIVE")"
mkdir -p "$OUT_DIR"; w="$(realpath "$OUT_DIR")"
test ! -e "$w/Python-3.13.2"
printf '%s  %s\n' b8d79530e3b7c96a5cb2d40d431ddb512af4a563e863728d8713039aa50203f9 "$archive" | sha256sum -c -
tar -xzf "$archive" -C "$w"
py="$w/Python-3.13.2"; mkdir -p "$py/builddir/strict-browser"
source "$sdk/emsdk_env.sh" >/dev/null
emcc --version | grep -q '4.0.9'; python3.13 --version | grep -q '3.13.5'
cd "$py/builddir/strict-browser"
export SOURCE_DATE_EPOCH="$(date -u -d '2026-12-25 19:19:42 UTC' +%s)"
CONFIG_SITE="$py/Tools/wasm/config.site-wasm32-emscripten" emconfigure "$py/configure" --host=wasm32-unknown-emscripten --build=$("$py/config.guess") --with-emscripten-target=browser --with-build-python="$(command -v python3.13)" --disable-shared --without-ensurepip --without-pymalloc --disable-ipv6 --enable-big-digits=30 > "$w/configure.log" 2>&1
# Keep all actual source/include search on fresh extraction. Only the getpath
# literal VPATH records the originally compiled source metadata.
python - <<'PY'
from pathlib import Path
p=Path('Makefile');s=p.read_text()
old='-DVPATH=\'"$(VPATH)"\''
new='-DVPATH=\'"/tmp/kc-runtime-recovery/Python-3.13.2"\''
assert s.count(old)==1
p.write_text(s.replace(old,new))
PY
emmake make -j2 libpython3.13.a EXTRA_CFLAGS="-ffile-prefix-map=$py=/tmp/kc-runtime-recovery/Python-3.13.2" > "$w/build.log" 2>&1
cat <<'SUMS' | sha256sum -c -
94ef1dd5ef914199c06dd296b120bf4498389dd4c8eba3878464f4bb48856944  libpython3.13.a
59335af0cb07e128dc306df1e3c77940aff75a26ee83dea9cbb4725383c84def  Modules/_hacl/libHacl_Hash_SHA2.a
3b46b47efd0eff431f2b1d0a29309a1f8f209235ec59c244c238f825394f39c7  Modules/_decimal/libmpdec/libmpdec.a
e3a373cda8d79cb82379def72008be0b39c1d89303875f6344e2c612061eb631  Modules/expat/libexpat.a
SUMS
