# Fixed, no FD/network I/O developer probe; no host-provided Python source.
import asyncio
import ast
import threading
import pygame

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
        raise NotImplementedError("No thread wakeup in fixed Worker probe")

loop = WorkerLoop()
scope = {"__name__": "__main__"}
task = loop.create_task(eval(compile(course_source, "<checked-in P1-U4-L06>", "exec", flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT, dont_inherit=True), scope))
def tick():
    if task.done():
        task.result()
        loop.close()
        return 1
    loop._thread_id = threading.get_ident()
    asyncio.events._set_running_loop(loop)
    try:
        loop._run_once()
    finally:
        asyncio.events._set_running_loop(None)
        loop._thread_id = None
    return 0

def capture():
    surface = pygame.display.get_surface()
    if surface is None or surface.get_size() != (640, 360): return None
    return pygame.image.tobytes(surface, "RGBA")
