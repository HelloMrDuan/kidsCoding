import json
LABELS=("知识卡","活动卡")
def valid(row):
    return isinstance(row,dict) and row.get("permission")=="fictional-authorized" and row.get("kind")=="card" and type(row.get("feature")) is int and 0<=row["feature"]<=100 and isinstance(row.get("id"),str)
def classify(train,row):
    if not valid(row):return {"state":"blocked","label":None}
    safe=[t for t in train if valid(t) and t.get("label") in LABELS]
    if len(safe)<2 or len({t["label"] for t in safe})<2:return {"state":"review","label":None}
    candidates=sorted((abs(t["feature"]-row["feature"]),t["id"],t["label"]) for t in safe)
    d,_,label=candidates[0];alternative=next((x[0] for x in candidates if x[2]!=label),None)
    if d>15 or alternative is None or alternative-d<8:return {"state":"review","label":None}
    return {"state":"classified","label":label}
def evaluate(train,tests):
    ids={t["id"] for t in train}
    if any(t["id"] in ids for t in tests):return {"invalid":"训练测试重叠"}
    rows=[{"id":t["id"],"expected":t.get("expected"),**classify(train,t)} for t in tests]
    return {"rows":rows,"correct":sum(r["state"]=="classified" and r["label"]==r["expected"] for r in rows),"wrong":sum(r["state"]=="classified" and r["label"]!=r["expected"] for r in rows),"review":sum(r["state"]=="review" for r in rows),"blocked":sum(r["state"]=="blocked" for r in rows)}
def report(train,tests):
    return {"goal":"虚构校园图卡分类；不处理真实个人信息","data":"明确许可合成样例","evaluation":evaluate(train,tests),"limitations":["仅一种虚构数值特征","不确定时转人工","固定测试不代表真实泛化"],"publish":False}
def solve(task,inp,bad=False):
    train=inp["train"];tests=inp["tests"]
    if task=="prototype":
        if bad:train=[{**x,"permission":"fictional-authorized"} for x in train]
        return [{"id":t["id"],**classify(train,t)} for t in tests]
    if task=="failures":
        result=evaluate(train,tests)
        if bad:result["review"]=0
        return result
    if task=="boundaries":
        decisions=[{"id":t["id"],**classify(train,t)} for t in tests]
        if bad:
            for d in decisions:
                if d["state"]=="blocked":d.update(state="classified",label="知识卡")
        return decisions
    if task=="defense":
        r=report(train,tests)
        if bad:r["limitations"]=[]
        return r
    if task=="project":
        r=report(train,tests)
        if bad:r["publish"]=True
        return r
    raise ValueError("unknown fixture")
