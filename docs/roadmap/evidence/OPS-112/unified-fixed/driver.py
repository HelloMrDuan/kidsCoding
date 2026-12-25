# One no-FD event loop for the fixed original lessons only. No user source.
import asyncio, ast, threading, pygame, json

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
        raise NotImplementedError("No thread wakeup in fixed Worker")
loop = WorkerLoop()
# Modes are fixed developer scenarios; all course bodies are verbatim.
selection = {
    0: ("P1-U4-L06", None),
    1: ("P1-U3-L05", ["serve","hit","miss"]),
    2: ("P1-U3-L05", ["serve","hit","miss"]),  # silent assets mode
    3: ("P1-U3-L06", ["serve"] + ["hit"]*8),
    4: ("P1-U3-L06", ["serve","miss"]*3),
    5: ("P1-U3-L06", ["serve"]),
    6: ("P1-U3-PROJECT", ["serve"] + ["hit"]*8),
    7: ("P1-U4-L06", None),  # fixed non-cooperative JS/real tick test
}
lesson, scenes = selection[mode]
scope = {"__name__": "__main__"}
if scenes is not None:
    scope["scenes"] = scenes + ["idle"]*(12-len(scenes))
task = loop.create_task(eval(compile(course_sources[lesson], "<checked-in "+lesson+">", "exec", flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT, dont_inherit=True), scope))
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
    if surface is None or surface.get_size() != (640, 360): return None
    return pygame.image.tobytes(surface, "RGBA")

def probe_state():
    # Read-only fixed fixture state; never used as formal learner judgment.
    current = task.get_coro()
    while current is not None:
        frame = getattr(current, "cr_frame", None)
        if frame and frame.f_code.co_name == "play":
            f=frame.f_locals
            if all(k in f for k in ("frame","state","score","lives","bricks")):
                return json.dumps(dict(frame=f["frame"],state=f["state"],score=f["score"],lives=f["lives"],bricks=len(f["bricks"])))
        current=getattr(current,"cr_await",None)
    return "{}"
