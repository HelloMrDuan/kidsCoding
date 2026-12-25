# Trusted developer-only diagnostics for checked-in references.
# Invoke only with fixture data exported from the repository, not student source.
import ast
import asyncio
import contextlib
import inspect
import io
import json
import traceback

def run_fixed(source, inputs):
    scope = {"__name__": "__main__", **inputs}
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            code = compile(source, "<checked-in reference>", "exec",
                           flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT, dont_inherit=True)
            result = eval(code, scope)
            if inspect.isawaitable(result):
                asyncio.run(result)
        return {"output": buf.getvalue().strip()}
    except Exception as exc:
        return {"output": buf.getvalue().strip(), "error": f"{type(exc).__name__}: {exc}"}
    finally:
        import pygame
        pygame.quit()

def main(path):
    with open(path, encoding="utf-8") as file:
        cases = json.load(file)
    refs = 0
    negatives = {}
    for case in cases:
        key = f'{case["id"]}/{case["gate"]}'
        r = run_fixed(case["reference"], case["inputs"])
        n = run_fixed(case["starter"], case["inputs"])
        passed = "error" not in r and r["output"] == case["expected"]
        negative = "error" in n or n["output"] != case["expected"]
        refs += passed
        negatives[key] = negatives.get(key, False) or negative
        print(json.dumps({"case": key + f'/{case["index"]}', "pass": passed,
                          "reference": r, "expected": case["expected"],
                          "starter_rejected": negative}, ensure_ascii=False))
    print(json.dumps({"references": refs, "total": len(cases),
                      "negative_gates": sum(negatives.values()), "gates": len(negatives)}))

if __name__ == "__main__":
    import sys
    main(sys.argv[1])
