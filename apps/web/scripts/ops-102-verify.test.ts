import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

// OPS-102 close-out: negative tests for the strengthened --verify.
// The real records must pass; a swapped recording (report sha256 no longer
// matching the file), a wrong runtime-index mapping, a manifest byte drift
// and a dropped index entry must each be caught. Mutations happen on
// in-memory copies only; no audio is regenerated or touched.
const SCRIPT = resolve(process.cwd(), 'scripts/ops-102-generate-audio.py')

const PY = `
import copy, importlib.util, json, sys
spec = importlib.util.spec_from_file_location("ops102", sys.argv[1])
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
frozen = mod.load_json(mod.FROZEN)
manifest = mod.load_json(mod.MANIFEST_PATH)
index = mod.load_json(mod.INDEX_PATH)
report = mod.load_json(mod.REPORT_PATH)
out = {}
out["clean"] = mod.verify_consistency(frozen, manifest, index, report)

# 1. replaced recording: report sha256 no longer matches the actual file
r = copy.deepcopy(report); r["clips"][0]["sha256"] = "0" * 64
out["replaced"] = mod.verify_consistency(frozen, manifest, index, r)

# 2. wrong runtime-index mapping: two entries swap files
i = copy.deepcopy(index)
a = next(e for e in i["entries"] if e["audioKey"] == frozen["entries"][0]["audioKey"])
b = next(e for e in i["entries"] if e["audioKey"] == frozen["entries"][1]["audioKey"])
a["file"], b["file"] = b["file"], a["file"]
out["indexSwap"] = mod.verify_consistency(frozen, manifest, i, report)

# 3. manifest byte drift vs report/file
m = copy.deepcopy(manifest)
next(e for e in m["entries"] if e.get("family") == "ops-102")["bytes"] += 1
out["bytesDrift"] = mod.verify_consistency(frozen, m, index, report)

# 4. dropped runtime-index entry
i2 = copy.deepcopy(index)
i2["entries"] = [e for e in i2["entries"]
                 if e["audioKey"] != frozen["entries"][0]["audioKey"]]
out["indexDropped"] = mod.verify_consistency(frozen, manifest, i2, report)

# 5. frozen text drift vs manifest/index
f = copy.deepcopy(frozen); f["entries"][0]["text"] += "改"
out["frozenDrift"] = mod.verify_consistency(f, manifest, index, report)
print(json.dumps(out, ensure_ascii=False))
`

describe('OPS-102 verify_consistency negative tests', () => {
  it('passes clean records and catches replaced/mis-mapped/drifted ones', () => {
    const stdout = execFileSync('python3', ['-c', PY, SCRIPT], {
      encoding: 'utf-8',
      timeout: 120_000,
    })
    const out = JSON.parse(stdout) as Record<string, string[]>
    expect(out.clean).toEqual([])
    expect(out.replaced.some((p) => p.includes('sha256'))).toBe(true)
    expect(out.indexSwap.some((p) => p.includes('index mapping'))).toBe(true)
    expect(out.bytesDrift.some((p) => p.includes('bytes'))).toBe(true)
    expect(out.indexDropped.length).toBeGreaterThan(0)
    expect(out.frozenDrift.some((p) => p.includes('manifest text'))).toBe(true)
  }, 130_000)
})
