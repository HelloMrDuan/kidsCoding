# Inject the actual compiled product validator in the fixed Worker script. No
# user input or source is used to create JS; the learner source stays data.
from pathlib import Path
import sys
template,compiled,dest=map(Path,sys.argv[1:])
code=compiled.read_text()
assert code.count('export function copyPygameInputs')==1
code=code.replace('export function copyPygameInputs','function copyPygameInputs')
s=template.read_text()
marker='/* INJECT_COMPILED_TRUSTED_INPUT_VALIDATOR */'
assert s.count(marker)==1
dest.write_text(s.replace(marker,code))
