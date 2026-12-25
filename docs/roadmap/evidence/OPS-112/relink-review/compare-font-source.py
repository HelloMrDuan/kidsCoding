"""Compare actual historical SFD source with the exact default TTF. Local only.
Requires fontTools. Args: pinned SFD, known TTF. No conversion or publication.
"""
import hashlib
import json
import re
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen

sfd, ttf = map(Path, sys.argv[1:])
s = sfd.read_text(errors="replace")
f = TTFont(ttf)
gs = f.getGlyphSet()
cmap = f.getBestCmap()
source, encoded = {}, {}

class SourceGlyph:
    def __init__(self, body):
        self.body = body
    def draw(self, pen):
        contours = re.search(r"^Fore\n(.*?)^EndSplineSet", self.body, re.M | re.S)
        if contours:
            started = False
            for line in contours[1].splitlines():
                a = line.strip().split()
                if not a:
                    continue
                cmd = next(x for x in a if x in ("m", "l", "c"))
                v = list(map(float, a[:a.index(cmd)]))
                if cmd == "m":
                    if started:
                        pen.closePath()
                    pen.moveTo(tuple(v))
                    started = True
                elif cmd == "l":
                    pen.lineTo(tuple(v))
                elif cmd == "c":
                    pen.curveTo(tuple(v[:2]), tuple(v[2:4]), tuple(v[4:6]))
            if started:
                pen.closePath()
        for ref in re.finditer(r"^Ref: (\d+) \S+ ([^\n]+)", self.body, re.M):
            pen.addComponent(ref[1], tuple(map(float, ref[2].split()[:6])))

for m in re.finditer(r"^StartChar: (.+?)\n(.*?)^EndChar", s, re.M | re.S):
    n, body = m.groups()
    enc = re.search(r"^Encoding: (-?\d+) (-?\d+)", body, re.M)
    width = re.search(r"^Width: (-?\d+)", body, re.M)
    if not enc:
        continue
    source[enc[1]] = SourceGlyph(body)
    if int(enc[2]) >= 0 and width:
        encoded[int(enc[2])] = (enc[1], n, int(width[1]))

mismatches, names, geometry = [], [], []
for cp in sorted(set(cmap) & set(encoded)):
    idx, name, w = encoded[cp]
    if w != f["hmtx"].metrics[cmap[cp]][0]:
        mismatches.append([hex(cp), w, f["hmtx"].metrics[cmap[cp]][0]])
    if name != cmap[cp]:
        names.append([hex(cp), name, cmap[cp]])
    sp, target = BoundsPen(source), BoundsPen(gs)
    source[idx].draw(sp)
    gs[cmap[cp]].draw(target)
    a, b = sp.bounds, target.bounds
    maximum = 0 if a is None and b is None else None if a is None or b is None else max(abs(x-y) for x,y in zip(a,b))
    geometry.append((hex(cp), maximum))
result = {
    "sourceSha256": hashlib.sha256(sfd.read_bytes()).hexdigest(),
    "ttfSha256": hashlib.sha256(ttf.read_bytes()).hexdigest(),
    "sourceEncodedCharacters": len(encoded),
    "ttfEncodedCharacters": len(cmap),
    "missingInSource": [hex(x) for x in sorted(set(cmap)-set(encoded))],
    "extraInSource": [hex(x) for x in sorted(set(encoded)-set(cmap))],
    "widthMismatches": mismatches,
    "glyphNameMismatches": names,
    "unitsPerEm": f["head"].unitsPerEm,
    "geometry": {
        "encodedOutlineBoundsCompared": len(geometry),
        "emptyMismatch": [cp for cp, delta in geometry if delta is None],
        "within2FontUnits": sum(delta is not None and delta <= 2 for _, delta in geometry),
        "maximumDeltaFontUnits": max(delta or 0 for _, delta in geometry)
    }
}
print(json.dumps(result, indent=2))
