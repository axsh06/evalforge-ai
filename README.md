# EvalForge AI

[Try the browser workspace](https://axsh06.github.io/evalforge-ai/) · [Recorded responses](benchmarks/results.jsonl) · [Test cases](datasets/suite.jsonl)

Compare two Qwen models and two prompt variants, inspect individual failures, import CSV or JSON responses, and export results. The browser edition stores experiments on the device. Playground optionally downloads Qwen2.5 0.5B (~500 MB). Do not use sensitive data on a shared device.

![Evaluation dashboard](preview.png)

## Measured results

48 shared cases, four per category, Ollama, temperature 0, seed 42. Timings include cold starts. Local API fees are zero. Hardware and energy are excluded.

| Model | Prompt | Passes | P50 | P95 |
|---|---|---:|---:|---:|
| Qwen2.5 0.5B | Direct | 22/48 | 46 ms | 166 ms |
| Qwen2.5 3B | Direct | 37/48 | 183 ms | 325 ms |
| Qwen2.5 3B | Strict | 32/48 | 167 ms | 291 ms |

Pass means normalized exact match or validation against the supplied JSON schema. Token overlap is reported separately. The 1,100-case collection includes generated template variants. Only 48 were used per run. The paired prompt change was −10.4 percentage points with a 95% bootstrap interval of approximately −21 to 0. The sample cannot establish general model superiority. The quality gate is an example policy.

[Judge study](benchmarks/judged.json) · [Order effects](benchmarks/order.json) · [Atlas](benchmarks/atlas.json) · [Nexus](benchmarks/nexus.json). The judge saw anonymous outputs and changed its choice on one of four reversed pairs. It also judged its own model family. Treat feedback as provisional. The integrations show recorded checks on five Atlas questions and one Nexus run.

## Full service

Start Docker and Ollama. Run from the repository root.

```sh
ollama pull qwen2.5:0.5b
ollama pull qwen2.5:3b
ollama pull qwen3-embedding:0.6b
docker compose up -d --build
```

Open [EvalForge](http://localhost:8250), register in Settings and start a small run. [API](http://localhost:8250/docs) · [Prometheus](http://localhost:8250/metrics/). FastAPI stores account-scoped datasets and run snapshots in Postgres. Redis and Celery execute jobs, stream progress through SSE and preserve completed cases across pause/resume. Run two experiments to use both worker slots. Local demo credentials and loopback bindings are for development. Optional cloud adapters require server keys, caller-supplied rates per million tokens and a positive budget. Estimates cannot guarantee actual charges. Live cloud billing was not tested.

## Reproduce

Use Python 3.13 or 3.14 with the database running.

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -e .
alembic upgrade head
python -m pytest -q --cov=app
evalforge compare benchmarks/direct.json benchmarks/strict.json
evalforge check benchmarks/direct.json benchmarks/gates.yaml
evalforge run benchmarks/quick.yaml
```

The CLI prompts for local credentials when required. The SDK exposes EvalForge.login, run, wait, evaluate, dataset and close. See [client](evalforge/__init__.py). For a fresh capture move benchmarks/results.jsonl aside first. Run python -m benchmarks.run, then python -m benchmarks.package. Optional scripts benchmarks.integrations, benchmarks.judges and benchmarks.pair_judge use local services. Rebuild the frontend after changing benchmark data. The browser scores exact match and token overlap and supports the built-in ID JSON schema. Server-side scoring supports additional schemas and metrics. GitHub Actions runs regression checks and publishes frontend/out to Pages.
