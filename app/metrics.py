"""Task-aware reference scoring, retrieval and paired measurements."""

import math, json, re, random, statistics
from collections import Counter
from jsonschema import Draft202012Validator


def norm(x, sensitive=False):
    text = " ".join(str(x).split())
    return text if sensitive else text.casefold()


def tokens(s):
    return re.findall(r"\w+|[^\w\s]", s)[:512]


def harmonic(p, r):
    return 2 * p * r / (p + r) if p + r else 0.0


def distance(a, b, substitution=1):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        row = [i]
        for j, y in enumerate(b, 1):
            row.append(
                min(
                    prev[j] + 1,
                    row[-1] + 1,
                    prev[j - 1] + (0 if x == y else substitution),
                )
            )
        prev = row
    return prev[-1]


def bleu(a, b):
    if not a or not b:
        return 0.0
    logs = []
    for n in range(1, min(4, len(a)) + 1):

        def grams(seq):
            return Counter(tuple(seq[i : i + n]) for i in range(len(seq) - n + 1))

        hits = sum((grams(a) & grams(b)).values())
        logs.append(math.log((hits + 1) / (len(a) - n + 2)))
    return math.exp(min(0, 1 - len(b) / len(a)) + statistics.mean(logs))


def retrieval(ids, relevant, k=5):
    if k <= 0 or not relevant:
        raise ValueError("Provide k > 0 and at least one relevant id")
    gold = set(relevant)
    ranks = [i for i, x in enumerate(ids[:k], 1) if x in gold and x not in ids[: i - 1]]
    dcg = sum(1 / math.log2(i + 1) for i in ranks)
    ideal = sum(1 / math.log2(i + 1) for i in range(1, min(k, len(gold)) + 1))
    return dict(
        recallK=len(ranks) / len(gold),
        precisionK=len(ranks) / k,
        hitK=int(bool(ranks)),
        mrrK=1 / ranks[0] if ranks else 0,
        ndcgK=dcg / ideal,
    )


def trace(calls, steps, status, limits):
    return dict(
        completed=int(status == "done"),
        calls=len(calls),
        steps=len(steps),
        toolSuccess=sum(bool(x["ok"]) for x in calls) / len(calls) if calls else None,
        budgetOK=len(calls) <= limits,
        providers=len(set(x["tool"] for x in calls)),
    )


def reject_constant(value):
    raise ValueError(value)


def score(case):
    sensitive = case.get("case_sensitive", False)
    answer = norm(case["output"], sensitive)
    refs = [
        norm(x, sensitive)
        for x in [case["expected"], *case.get("accepted_answers", [])]
    ]
    a = tokens(answer)
    best = {}
    for ref in refs:
        b = tokens(ref)
        overlap = sum((Counter(a) & Counter(b)).values())
        p = overlap / len(a) if a else 0
        r = overlap / len(b) if b else 0
        f = harmonic(p, r)
        if f > best.get("f1", -1):
            d = distance(a, b, 2)
            best = dict(
                precision=p,
                recall=r,
                f1=f,
                rougeL=1 - d / max(1, len(a) + len(b)),
                bleu=bleu(a, b),
                editDistance=distance(answer[:512], ref[:512]),
            )
    exact = bool(answer) and answer in refs
    best.update(
        exact=int(exact),
        passed=exact,
        words=len(answer.split()),
        characters=len(answer),
    )
    if "schema" in case:
        try:
            obj = json.loads(case["output"], parse_constant=reject_constant)
            best.update(
                validJSON=True,
                schemaMatch=Draft202012Validator(case["schema"]).is_valid(obj),
            )
        except (ValueError, TypeError):
            best.update(validJSON=False, schemaMatch=False)
        best["passed"] = best["schemaMatch"]
    if case.get("keywords"):
        best["contains"] = all(norm(x, sensitive) in answer for x in case["keywords"])
    if "retrieved" in case:
        best.update(retrieval(case["retrieved"], case["relevant"], case.get("k", 5)))
    if case.get("error"):
        best["passed"] = False
    return best


def percentile(seq, p):
    vals = sorted(seq)
    if not vals:
        return None
    x = p * (len(vals) - 1)
    i = int(x)
    return vals[i] + (x - i) * (vals[math.ceil(x)] - vals[i])


def aggregate(rows):
    if not rows:
        raise ValueError("No results")
    valid = [x for x in rows if not x.get("error")]
    ms = [x["ms"] for x in valid if x.get("ms") is not None]
    costs = [x.get("cost") for x in rows]
    return dict(
        count=len(rows),
        accuracy=statistics.mean(score(x)["passed"] for x in rows),
        errorRate=1 - len(valid) / len(rows),
        p50=percentile(ms, 0.5),
        p95=percentile(ms, 0.95),
        p99=percentile(ms, 0.99),
        cost=None if None in costs else sum(costs),
        tokens=sum(x.get("tokens", 0) + x.get("inputTokens", 0) for x in rows),
    )


def paired(left, right):
    def mapping(rows):
        values = {
            (x["id"], x["input"], x["expected"]): score(x)["passed"] for x in rows
        }
        if len(values) != len(rows):
            raise ValueError("Duplicate cases")
        return values

    a, b = mapping(left), mapping(right)
    if not a or a.keys() != b.keys():
        raise ValueError("Cases must match")
    delta = [int(b[k]) - int(a[k]) for k in a]
    rng = random.Random(42)
    boot = [statistics.mean(rng.choices(delta, k=len(delta))) for _ in range(1000)]
    return dict(
        delta=statistics.mean(delta),
        low=percentile(boot, 0.025),
        high=percentile(boot, 0.975),
        regressions=[k[0] for k in a if a[k] and not b[k]],
    )


def gates(summary, rules):
    return [
        k
        for k, r in rules.items()
        if summary.get(k) is None
        or not r.get("minimum", -math.inf) <= summary[k] <= r.get("maximum", math.inf)
    ]
