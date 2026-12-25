# Trusted engine driver, source bytes passed as data in private WASM FS.
import asyncio, ast, threading, pygame, inspect, json

class NoIOSelector:
    def select(self, timeout=None): return []
    def close(self): pass

class WorkerLoop(asyncio.BaseEventLoop):
    def __init__(self):
        super().__init__()
        self._selector = NoIOSelector()
    def _process_events(self, events):
        if events: raise RuntimeError("Unexpected selector events")
    def _write_to_self(self):
        raise NotImplementedError("No thread wakeup in isolated runner")

loop = WorkerLoop()
with open('/learner.py','rb') as source_file:
    source_bytes = source_file.read(20001)
if len(source_bytes)>20000: raise ValueError("Source length limit")
source_text = source_bytes.decode('utf-8', errors='strict')
if len(source_text.encode('utf-16-le'))//2>5000: raise ValueError("Source length limit")
# Defensive independent validation, same exact existing UnitField constraints.
def units(text): return len(text.encode('utf-16-le'))//2
with open('/learner-inputs.json','rb') as input_file:
    raw = input_file.read(8193)
if len(raw)>8192: raise ValueError("Input byte limit")
inputs = json.loads(raw)
if type(inputs) is not dict or len(inputs)>8: raise ValueError("Input shape")
for key,value in inputs.items():
    if key in ('frames','start_x','speed','step_ms'):
        if type(value) is not int or abs(value)>10000: raise ValueError("Input number")
    elif key in ('command','scenario'):
        if type(value) is not str or units(value)>160: raise ValueError("Input text")
    elif key in ('keys','scenes'):
        if type(value) is not list or len(value)>12 or any(type(x) is not str or not 1<=units(x)<=32 for x in value): raise ValueError("Input list")
    else: raise ValueError("Unknown input field")
scope = {'__name__':'__main__'}
scope.update(inputs)
compiled = compile(source_text, '<learner>', 'exec', flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT, dont_inherit=True)
async def run_source():
    result = eval(compiled, scope)
    if inspect.isawaitable(result):
        await result
task = loop.create_task(run_source())

def tick():
    if task.done():
        task.result()
        loop.close()
        return 1
    loop._thread_id = threading.get_ident()
    asyncio.events._set_running_loop(loop)
    try: loop._run_once()
    finally:
        asyncio.events._set_running_loop(None)
        loop._thread_id = None
    return 0

def capture():
    surface = pygame.display.get_surface()
    if surface is None or surface.get_size() != (640,360): return None
    return pygame.image.tobytes(surface,'RGBA')
