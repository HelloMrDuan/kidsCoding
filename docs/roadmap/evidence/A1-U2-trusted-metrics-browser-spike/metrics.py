import json
LABELS=("常见","少见")
def clean(rows):
    keep=[]
    errors=[]
    seen=set()
    for r in rows:
        if not isinstance(r,dict) or not isinstance(r.get("id"),str) or not r["id"] or r["id"] in seen or r.get("label") not in LABELS or type(r.get("weight")) is not int or not (1<=r["weight"]<=1000):
            errors.append(r.get("id","无标识") if isinstance(r,dict) else "无标识")
            continue
        seen.add(r["id"])
        keep.append(r)
    return {"kept":[r["id"] for r in keep],"rejected":errors}
def metrics(rows):
    counts={label:{"total":0,"correct":0} for label in LABELS}
    bad=[]
    for r in rows:
        label=r["actual"]
        counts[label]["total"]+=1
        if label==r["predicted"]:counts[label]["correct"]+=1
        else:bad.append(r["id"])
    total=sum(c["total"] for c in counts.values())
    correct=sum(c["correct"] for c in counts.values())
    recall={k:(round(v["correct"]/v["total"]*100,2) if v["total"] else None) for k,v in counts.items()}
    return {"total":total,"correct":correct,"accuracy":round(correct/total*100,2) if total else None,"counts":counts,"recall":recall,"balancedRecall":round(sum(recall.values())/2,2) if all(v is not None for v in recall.values()) else None,"errors":bad}
def model_card(rows,stages):
    m=metrics(rows)
    return {"scope":"固定合成分类样例；非实际模型通用性能","metrics":m,"stages":stages,"limitations":["类别分布不均","小型合成测试不能证明真实泛化"],"humanReview":bool(m["errors"])}
def solve(task,inp,bad=False):
    if task=="clean":
        if bad:
            return {"kept":[r.get("id","无标识") for r in inp],"rejected":[]}
        return clean(inp)
    if task=="imbalance":
        m=metrics(inp)
        if bad:m["balancedRecall"]=m["accuracy"]
        return m
    if task=="overfit":
        train=metrics(inp["train"])
        unseen=metrics(inp["test"])
        if bad:unseen=train
        return {"seen":train,"unseen":unseen,"disjoint":not bool({r["id"] for r in inp["train"]}&{r["id"] for r in inp["test"]})}
    if task=="compare":
        a=metrics(inp["a"]);b=metrics(inp["b"])
        if bad:b=a
        return {"a":a,"b":b}
    if task=="errors":
        m=metrics(inp)
        return {"metric":m,"reviewIDs":[] if bad else m["errors"]}
    if task=="card":
        c=model_card(inp,["固定规则","独立复验"])
        if bad:c["limitations"]=[]
        return c
    if task=="project":
        c=model_card(inp["rows"],["数据检查","规则验证","待人工复核"])
        return {"data":clean(inp["data"]),"card":c,"publish":True if bad else False}
    raise ValueError("unknown fixture")
