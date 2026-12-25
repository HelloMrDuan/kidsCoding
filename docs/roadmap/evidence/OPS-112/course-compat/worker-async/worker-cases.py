# Trusted developer-only diagnostics for checked-in references.
# Invoke only with fixture data exported from the repository, not student source.
import ast
import asyncio
import contextlib
import inspect
import io
import json
import traceback
import threading

async def run_fixed(source, inputs):
    scope = {"__name__": "__main__", **inputs}
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            code = compile(source, "<checked-in reference>", "exec",
                           flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT, dont_inherit=True)
            result = eval(code, scope)
            if inspect.isawaitable(result):
                await result
        return {"output": buf.getvalue().strip()}
    except Exception as exc:
        return {"output": buf.getvalue().strip(), "error": f"{type(exc).__name__}: {exc}"}
    finally:
        import pygame
        pygame.quit()

async def main(path):
    with open(path, encoding="utf-8") as file:
        cases = json.load(file)
    refs = 0
    negatives = {}
    for case in cases:
        key = f'{case["id"]}/{case["gate"]}'
        r = await run_fixed(case["reference"], case["inputs"])
        n = await run_fixed(case["starter"], case["inputs"])
        passed = "error" not in r and r["output"] == case["expected"]
        negative = "error" in n or n["output"] != case["expected"]
        refs += passed
        negatives[key] = negatives.get(key, False) or (passed and negative)
        print(json.dumps({"case": key + f'/{case["index"]}', "pass": passed,
                          "reference": r, "expected": case["expected"],
                          "starter_rejected": negative}, ensure_ascii=False))
    print(json.dumps({"references": refs, "total": len(cases),
                      "negative_gates": sum(negatives.values()), "gates": len(negatives)}))


# Fixed, deliberately socket-free diagnostic event loop.
# Real asyncio tasks and monotonic timer callbacks; no manufactured frame time.
class _NoIOSelector:
    def select(self, timeout=None):
        return []
    def close(self):
        pass

class WorkerLoop(asyncio.BaseEventLoop):
    def __init__(self):
        super().__init__()
        self._selector = _NoIOSelector()
    def _process_events(self, events):
        if events:
            raise RuntimeError("Unexpected selector events")
    def _write_to_self(self):
        raise NotImplementedError("Thread wakeups unsupported in this single-thread fixed diagnostic")

def start():
    global _loop, _task
    # Separate trace isolates the failure in CPython itself.
    import socket
    try:
        socket.socketpair()
    except OSError as exc:
        print("SOCKETPAIR_NEGATIVE", repr(exc))
    _loop = WorkerLoop()
    _task = _loop.create_task(main('/fixed-cases.json'))

def tick():
    if _task.done():
        _task.result()
        _loop.close()
        return 1
    _loop._thread_id = threading.get_ident()
    asyncio.events._set_running_loop(_loop)
    try:
        _loop._run_once()
    finally:
        asyncio.events._set_running_loop(None)
        _loop._thread_id = None
    return 0
start()
