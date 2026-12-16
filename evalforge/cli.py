import argparse, os, json, getpass
from pathlib import Path
import yaml
from app.metrics import aggregate, paired, gates, score
from . import EvalForge


def load(file):
    s = Path(file).read_text()
    return (
        json.loads(s)
        if s.strip().startswith("[")
        else [json.loads(x) for x in s.splitlines() if x.strip()]
    )


def main():
    p = argparse.ArgumentParser(prog="evalforge")
    p.add_argument(
        "action",
        choices=["score", "check", "compare", "models", "run", "report", "import"],
    )
    p.add_argument("args", nargs="*")
    p.add_argument("--url", default="http://localhost:8250")
    a = p.parse_args()
    args = a.args
    if len(args) != {"models": 0, "compare": 2, "check": 2}.get(a.action, 1):
        p.error("Incorrect argument count")

    def show(x):
        print(json.dumps(x, ensure_ascii=False, indent=2))

    if a.action == "score":
        show([{**x, "metrics": score(x)} for x in load(args[0])])
        return
    if a.action == "compare":
        show(paired(*map(load, args)))
        return
    if a.action == "check":
        rules = yaml.safe_load(Path(args[1]).read_text())["quality_gates"]
        summary = aggregate(load(args[0]))
        failures = gates(summary, rules)
        show(dict(summary=summary, failures=failures))
        return int(bool(failures))
    c = EvalForge(a.url)
    try:
        c.login(
            os.environ.get("EVALFORGE_USER") or input("Username: "),
            os.environ.get("EVALFORGE_PASSWORD") or getpass.getpass(),
        )
        if a.action == "models":
            show(c.models())
        if a.action == "report":
            show(c.results(args[0]))
        if a.action == "import":
            show(c.dataset(Path(args[0]).stem, load(args[0])))
        if a.action == "run":
            config = yaml.safe_load(Path(args[0]).read_text())
            config["cases"] = load(config.pop("dataset"))
            show(c.wait(c.run(**config)))
    finally:
        c.close()


if __name__ == "__main__":
    raise SystemExit(main())
