import json, pytest, math
from pathlib import Path
from app.metrics import *
from app import metrics

cases = [json.loads(x) for x in Path("datasets/suite.jsonl").read_text().splitlines()]


@pytest.mark.parametrize("c", cases, ids=[x["id"] for x in cases])
def test_reference_matches(c):
    x = score({**c, "output": c["expected"]})
    assert x["passed"] and x["exact"] == 1 and x["f1"] == x["rougeL"] == x["bleu"] == 1
    assert x["editDistance"] == 0
    assert not score({**c, "output": "unrelated response"})["passed"]


def test_dataset_ids():
    assert len(cases) == len(set(x["id"] for x in cases)) == 1100


def test_overlap():
    d = score(dict(output="a b a", expected="a a c", keywords=["b"]))
    assert d["f1"] == d["precision"] == d["recall"] == 2 / 3
    assert d["contains"] and d["editDistance"] == 2


def test_alias():
    assert score(dict(output="  YES ", expected="true", accepted_answers=["yes"]))[
        "passed"
    ]
    assert not score(dict(output="no", expected="NO", case_sensitive=True))["passed"]


def test_rank():
    d = retrieval(["b", "a", "a"], ["a", "c"], 3)
    assert d["precisionK"] == 1 / 3 and d["recallK"] == d["mrrK"] == 0.5
    assert d["ndcgK"] == pytest.approx((1 / math.log2(3)) / (1 + 1 / math.log2(3)))
    assert retrieval([], ["a"])["hitK"] == 0
    with pytest.raises(ValueError):
        retrieval([], [])


def test_paired():
    a = dict(id="a", input="q", expected="z", output="z")
    b = {**a, "output": "x"}
    d = paired([a], [b])
    assert d["delta"] == d["low"] == d["high"] == -1 and d["regressions"] == ["a"]
    with pytest.raises(ValueError):
        paired([a, a], [b, b])
    with pytest.raises(ValueError):
        paired([a], [{**b, "id": "b"}])


def test_gate():
    assert gates({"p95": None}, {"p95": {"maximum": 100}}) == ["p95"]
    assert gates({"accuracy": 0.9}, {"accuracy": {"minimum": 0.9}}) == []
    assert percentile([0, 1, 2, 3, 4], 0.95) == 3.8
    assert percentile([], 0.5) is None


def test_agent():
    assert trace(
        [{"ok": True, "tool": "a"}, {"ok": False, "tool": "b"}], [], "done", 1
    ) == dict(
        completed=1, calls=2, steps=0, toolSuccess=0.5, budgetOK=False, providers=2
    )


def test_aggregate():
    a = dict(input="x", expected="a", output="a", ms=20, tokens=4, cost=0)
    d = aggregate([a, {**a, "error": "timeout", "cost": None}])
    assert (
        d["errorRate"] == d["accuracy"] == 0.5 and d["cost"] is None and d["p95"] == 20
    )
    with pytest.raises(ValueError):
        aggregate([])


def test_samples_parity():
    for run in json.loads(Path("frontend/public/bench.json").read_text())["runs"]:
        assert aggregate(run["rows"]) == run["summary"]
        for row in run["rows"]:
            assert score(row) == row["metrics"]
