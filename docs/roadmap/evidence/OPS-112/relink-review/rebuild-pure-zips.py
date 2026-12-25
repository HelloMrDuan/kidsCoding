"""Rebuild the exact two private candidate ZIPs from the pinned official source packages.
No wheel necessary. No provider, publication, or product-write operations.
Run after extracting CPython-3.13.2.tgz and pygame_ce-2.5.6.dev2.tar.gz preserving mtimes.
"""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

parser = argparse.ArgumentParser()
parser.add_argument("--cpython-source", type=Path, required=True)
parser.add_argument("--pygame-source", type=Path, required=True)
parser.add_argument("--out", type=Path, required=True)
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=True)
members = json.loads(Path(__file__).with_name("pygame-pure-members.json").read_text())
pygame_zip = args.out / "pygame-pure.zip"
stdlib_zip = args.out / "python313.zip"
with ZipFile(pygame_zip, "w", ZIP_DEFLATED) as out:
    for item in members:
        name = item["path"]
        data = (args.pygame_source / "src_py" / name.removeprefix("pygame/")).read_bytes()
        assert hashlib.sha256(data).hexdigest() == item["sha256"], name
        info = ZipInfo(name, (2026, 12, 25, 19, 21, 26))
        info.compress_type = ZIP_DEFLATED
        info.create_system = 3
        info.external_attr = 25165824
        out.writestr(info, data)
with ZipFile(stdlib_zip, "w", ZIP_DEFLATED) as out:
    root = args.cpython_source / "Lib"
    for file in sorted(root.rglob("*.py")):
        rel = file.relative_to(root)
        if "test" in rel.parts or "__pycache__" in rel.parts:
            continue
        out.write(file, str(rel))
for file, expected in [
    (pygame_zip, "091f2e2b4176d5cf7649f4644c0f69768e7c7ddd330d875bdb2eb2fa62f2704a"),
    (stdlib_zip, "065fd0396232d8e2429ed7a8b75b657a2bc6aa644d822c04bed19a24570c6739"),
]:
    actual = hashlib.sha256(file.read_bytes()).hexdigest()
    print(file.name, actual)
    assert actual == expected
