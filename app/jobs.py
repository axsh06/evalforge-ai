import os
from celery import Celery
from psycopg.types.json import Jsonb
from .database import db
from . import metrics, providers

queue = Celery("evalforge", broker=os.getenv("REDIS_URL", "redis://localhost:6379"))
queue.conf.update(worker_prefetch_multiplier=1, task_ignore_result=True)


@queue.task
def execute(rid, rev):
    with db() as c:
        row = c.execute(
            "SELECT config FROM runs WHERE id=%s AND revision=%s AND status='running'",
            (rid, rev),
        ).fetchone()
        if not row:
            return
        cfg = row["config"]
        done = {
            x["seq"] for x in c.execute("SELECT seq FROM results WHERE run=%s", (rid,))
        }
    cases = cfg["cases"]
    count = 0
    for model in cfg["models"]:
        for case in cases:
            seq = count
            count += 1
            if seq in done:
                continue
            with db() as c:
                if not c.execute(
                    "select id from runs where id=%s and revision=%s and status='running'",
                    (rid, rev),
                ).fetchone():
                    return
            result = {
                **case,
                "model": model,
                "prompt": cfg["prompt"],
                "seq": seq,
                "output": "",
            }
            try:
                result.update(
                    providers.generate(
                        model,
                        case["input"],
                        cfg["prompt"],
                        cfg["temperature"],
                        cfg["limit"],
                    )
                )
                if result["cost"] is None:
                    rates = cfg["rates"][model]
                    result["cost"] = (
                        rates[0] * result["inputTokens"] + rates[1] * result["tokens"]
                    ) / 1e6
            except Exception as exc:
                result["error"] = type(exc).__name__
            if not result.get("error"):
                try:
                    if cfg["semantic"]:
                        result["similarity"] = providers.similarity(
                            case["expected"], result["output"]
                        )
                    if cfg["judge"]:
                        result["judge"] = providers.judge(
                            result, cfg["judge"], cfg["rubric"]
                        )
                except Exception as exc:
                    result["evaluationError"] = type(exc).__name__
            result["metrics"] = metrics.score(result)
            with db() as c:
                c.execute(
                    "insert into results(run,seq,data) select id,%s,%s from runs where id=%s and revision=%s for update on conflict do nothing",
                    (seq, Jsonb(result), rid, rev),
                )
    with db() as c:
        c.execute(
            "UPDATE runs SET status='done' WHERE id=%s AND revision=%s", (rid, rev)
        )
