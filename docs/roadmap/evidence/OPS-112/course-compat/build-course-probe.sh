#!/usr/bin/env bash
# Reuse prior pinned static diagnostic build; embed only repo-owned fixed inputs.
set -euo pipefail
base="$(cd "$(dirname "$0")" && pwd)"
: "${OUT_DIR:?Set local output directory}"
mkdir -p "$OUT_DIR/course-probe-source"
scratch="$(realpath "$OUT_DIR/course-probe-source")"
node "$base/export-fixed-cases.mjs" > "$scratch/cases.json"
cp "$base/../static-pygame/build-static-pygame.sh" "$scratch/"
cp "$base/../static-pygame/pygame-embedded.c" "$scratch/"
python - "$base/run-fixed-cases.py" "$scratch/cases.json" "$scratch/course-python.h" <<'PY'
import pathlib,sys
runner,manifest,header=map(pathlib.Path,sys.argv[1:])
# Byte array of exact trusted checked-in runner + fixture data, no host script input.
source = ("import os\nos.environ['PYGAME_HIDE_SUPPORT_PROMPT']='1'\n"
          "with open('/fixed-cases.json','w',encoding='utf-8') as f: f.write("
          + repr(manifest.read_text()) + ")\n"
          + runner.read_text().replace('main(sys.argv[1])', "main('/fixed-cases.json')"))
data = source.encode('utf-8') + b'\0'
header.write_text('static const unsigned char fixed_course_python[] = {\n' +
    ',\n'.join(','.join(map(str,data[i:i+32])) for i in range(0,len(data),32))+'\n};\n')
PY
cat >> "$scratch/pygame-embedded.c" <<'C'
#include "course-python.h"
EMSCRIPTEN_KEEPALIVE int run_course_cases(void) {
    return PyRun_SimpleString((const char*)fixed_course_python);
}
C
bash "$scratch/build-static-pygame.sh"
