"""OPS-112 local source-only reconciliation. No merge, commit, push, deploy, or release.
Run with two exact read-only Git clones and a *separate* empty target worktree location.
"""
import argparse
import json
import hashlib
import subprocess
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument("--clean",type=Path,required=True)
parser.add_argument("--restored",type=Path,required=True)
parser.add_argument("--target",type=Path,required=True)
args=parser.parse_args()
clean,rest,target=(p.resolve() for p in [args.clean,args.restored,args.target])
assert clean!=rest and target not in (clean,rest)
assert not target.exists()
def git(repo,*cmd):
    return subprocess.check_output(['git','-C',str(repo),*cmd])
assert git(clean,'rev-parse','HEAD').decode().strip()=='120cc750287af5ce81e29aa4e49ee517bb76ac0d'
assert git(rest,'rev-parse','HEAD').decode().strip()=='42b1749de12312f857029f6640e18727ca65acef'
assert git(clean,'rev-parse','HEAD^{tree}').decode().strip()=='19808e64842c1652b50b12d0965fce64c5f8dcc8'
assert git(rest,'rev-parse','HEAD^{tree}').decode().strip()=='c161c398f274611f3f7cc7cc964b4f1a0fae5c55'
git(clean,'worktree','add','--detach',str(target),'HEAD')
paths=json.loads(Path(__file__).with_name('local-integration-source-paths.json').read_text())
assert len(paths)==62 and len(set(paths))==62
for p in paths:
    assert p.startswith('apps/web/') and '..' not in Path(p).parts
    assert '/audio/coach/' not in p and not p.endswith('.mp3')
    assert not p.endswith('coach-audio-index.json')
    path=target/p;path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(git(rest,'show','HEAD:'+p))
evidence=rest/'docs/roadmap/evidence/OPS-112/full-classroom-local'
git(target,'apply',str(evidence/'classroom.patch'))
for f in ('pygame-local-preview-work.ts','pygame-local-preview-work.test.ts'):
    (target/'apps/web/src/features/python-lab'/f).write_bytes((evidence/f).read_bytes())
# No Pygame runtime assets and no private preview route in this source-review checkout.
assert not (target/'apps/web/public/pygame-classroom-runtime').exists()
for f in ('2a02f595d12b36cc0062763e.mp3','cab890648b787f3dae9548d9.mp3'):
    assert not (target/'apps/web/public/audio/coach/v1'/f).exists()
for f in ('apps/web/src/features/lessons/voice/coach-audio-index.json','apps/web/public/audio/coach/manifest.json'):
    assert (target/f).read_bytes()==(clean/f).read_bytes()
for f in (
    'apps/web/src/app/api/guest/route.test.ts','apps/web/src/app/api/guest/route.ts',
    'apps/web/src/app/api/lesson-draft-owner/route.test.ts','apps/web/src/app/api/lesson-draft-owner/route.ts',
    'apps/web/src/features/lessons/guest-cookie.test.ts','apps/web/src/features/lessons/guest-cookie.ts',
    'apps/web/src/lib/supabase/proxy.ts','apps/web/tests/e2e/ops-091-guest-identity.spec.ts'):
    assert (target/f).read_bytes()==(clean/f).read_bytes()
assert hashlib.sha256((target/'apps/web/public/python-lab/p0-u2-l01/teacher.png').read_bytes()).hexdigest()=='2f7f8abf7202ab1e564c22621e208582acaa2fac55a8380fe9aed3b6363b9b87'
print('62 original source paths copied; 8 OPS-108 files unchanged; teacher PNG exact; main audio index unchanged; no two unapproved MP3 or candidate runtime/route.')
