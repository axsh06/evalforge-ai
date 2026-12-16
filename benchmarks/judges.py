"""Blind spot check. Candidates are interleaved; model names are kept out of judge prompts."""

from app.providers import judge, similarity
from pathlib import Path
import json, random

rows = []
for model in ["direct", "small"]:
    items = json.loads(Path("benchmarks/" + model + ".json").read_text())
    for i in [0, 4, 12, 24, 32, 36]:
        r = items[i]
        rows.append(
            dict(
                input=r["input"],
                id=r["id"],
                model=r["model"],
                expected=r["expected"],
                output=r["output"],
                passed=r["metrics"]["passed"],
            )
        )
random.Random(42).shuffle(rows)
for row in rows:
    row["similarity"] = similarity(row["expected"], row["output"])
for row in rows:
    row["judge"] = judge(
        row,
        "qwen2.5:3b",
        "Focus on the answer. Award 5 if correct; 0 for wholly wrong. Ignore verbosity.",
    )
Path("benchmarks/judged.json").write_text(
    json.dumps(rows, indent=2, ensure_ascii=False)
)
