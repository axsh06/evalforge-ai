"""Capture real Ollama responses; run from repository root."""

import json, time, urllib.request, os
from pathlib import Path

host = os.getenv("OLLAMA", "http://localhost:11434")
cases = json.loads(Path("datasets/smoke.json").read_text())
out = Path("benchmarks/results.jsonl")
existing = (
    {
        (x["id"], x["model"], x["prompt"])
        for x in map(json.loads, out.read_text().splitlines())
    }
    if out.exists()
    else set()
)
for model, prompt, system in [
    ("qwen2.5:0.5b", "Direct", "Return only the short answer. No explanation."),
    ("qwen2.5:3b", "Direct", "Return only the short answer. No explanation."),
    (
        "qwen2.5:3b",
        "Strict",
        "Return exactly the requested answer, preserving case and punctuation. Do not include reasoning, Markdown, units or commentary. For calculations output just the number.",
    ),
]:
    for c in cases:
        if (c["id"], model, prompt) in existing:
            continue
        data = dict(
            model=model,
            stream=False,
            messages=[
                dict(role="system", content=system),
                dict(role="user", content=c["input"]),
            ],
            options=dict(temperature=0, num_predict=64, seed=42),
        )
        start = time.perf_counter()
        with urllib.request.urlopen(
            host + "/api/chat", json.dumps(data).encode(), timeout=120
        ) as r:
            v = json.load(r)
        row = {
            **c,
            "model": model,
            "prompt": prompt,
            "system": system,
            "output": v["message"]["content"],
            "ms": round((time.perf_counter() - start) * 1000),
            "tokens": v["eval_count"],
            "inputTokens": v["prompt_eval_count"],
            "cost": 0,
            "tps": round(v["eval_count"] * 1e9 / max(1, v["eval_duration"]), 2),
        }
        with out.open("a") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
