from pathlib import Path
from app.metrics import score, aggregate, paired
import json, itertools

folder = Path("benchmarks")
runs = []
for (model, prompt), items in itertools.groupby(
    map(json.loads, (folder / "results.jsonl").read_text().splitlines()),
    lambda x: (x["model"], x["prompt"]),
):
    rows = list(items)
    runs.append(
        dict(
            name=model.split(":")[-1].upper() + " / " + prompt,
            model=model,
            rows=[{**x, "metrics": score(x)} for x in rows],
            summary=aggregate(rows),
        )
    )
for item in json.loads((folder / "judged.json").read_text()):
    for run in runs[:2]:
        for row in run["rows"]:
            if row["id"] == item["id"] and row["model"] == item["model"]:
                row.update(judge=item["judge"], similarity=item["similarity"])
data = dict(
    order=json.loads((folder / "order.json").read_text()),
    runs=runs,
    atlas=json.loads((folder / "atlas.json").read_text()),
    nexus=json.loads((folder / "nexus.json").read_text()),
    paired=paired(runs[1]["rows"], runs[2]["rows"]),
)
Path("frontend/public/bench.json").write_text(json.dumps(data, ensure_ascii=False))
Path("frontend/public/suite.jsonl").write_bytes(
    Path("datasets/suite.jsonl").read_bytes()
)
print(data["paired"])

for name, run in zip(["small", "direct", "strict"], runs, strict=True):
    (folder / (name + ".json")).write_text(
        json.dumps(run["rows"], ensure_ascii=False, indent=2)
    )
