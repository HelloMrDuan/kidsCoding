// Task-ID: P1-U3-L03. Fixed developer-authored curriculum fixtures only.
// This is a native SDL logic regression, NOT a student-code runner or browser E2E.
// Run with Python 3.12 + pygame-ce==2.4.1 installed in an isolated development env.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import ts from 'typescript'

const lessonFile = new URL('../src/features/python-lab/p1-u3-lessons.ts', import.meta.url)
const { outputText } = ts.transpileModule(readFileSync(lessonFile, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { p1U3Lessons } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const lesson = p1U3Lessons.find(({ id }) => id === 'P1-U3-L03')
if (!lesson) throw new Error('Missing P1-U3-L03 curriculum fixture')

const runner = `
import ast, asyncio, contextlib, io, json, sys, pygame
lesson = json.load(sys.stdin)
assert pygame.version.ver == '2.4.1', 'Use the pinned pygame-ce 2.4.1 development wheel'
print('pygame-ce', pygame.version.ver, 'SDL', pygame.get_sdl_version())

def run(source, inputs):
    # Only source from this checked-in lesson, never arbitrary student submissions.
    output = io.StringIO()
    with contextlib.redirect_stdout(output):
        code = compile(source, '<fixed-curriculum-fixture>', 'exec', flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)
        asyncio.run(eval(code, dict(inputs)))
    return output.getvalue().rstrip('\\n')

source = lesson['demo']['source']
count = 0
for gate in lesson['gates']:
    for case in gate['cases']:
        assert run(source, case['inputs']) == case['output'], case
        count += 1
    negatives = sum(run(gate['starter'], c['inputs']) != c['output'] for c in gate['cases'])
    assert negatives > 0, gate['title']
    print('NEGATIVE', gate['title'], negatives)

focus = [c for c in lesson['gates'][0]['cases'] if 'focus-lost' in c['inputs']['keys']]
assert len(focus) == 2
mutated = source.replace('held.clear()', 'pass # missing focus reset')
assert mutated != source
for case in focus:
    actual = run(mutated, case['inputs'])
    assert actual != case['output'], case
    print('NEGATIVE missing focus reset:', actual)
    assert run(source, case['inputs']) == case['output'], case
    print('RECOVERY:', case['output'])
print('PASS:', count, 'fixed fixtures; 2 negative starters; 2 focus mutations and 2 recoveries')
`
const result = spawnSync(process.env.PYTHON || 'python3', ['-c', runner], {
  input: JSON.stringify(lesson), encoding: 'utf8', timeout: 30000,
  env: { ...process.env, SDL_VIDEODRIVER: 'dummy', SDL_AUDIODRIVER: 'dummy', PYGAME_HIDE_SUPPORT_PROMPT: '1' },
})
process.stdout.write(result.stdout || '')
process.stderr.write(result.stderr || '')
if (result.error) throw result.error
if (result.status !== 0) process.exit(result.status ?? 1)
