"""Exercise Atlas and Nexus using fresh isolated sample accounts."""

from contextlib import contextmanager
import httpx, secrets, json, time
from app.metrics import retrieval, trace
from pathlib import Path


@contextmanager
def client(port):
    c = httpx.Client(base_url=f"http://localhost:{port}", timeout=120)
    c.post(
        "/auth/register",
        json={"login": secrets.token_hex(10), "password": secrets.token_urlsafe()},
    ).raise_for_status()
    try:
        yield c
    finally:
        c.close()


def atlas():
    cases = [
        ("Library opens at 09:30.", "When does the library open?", "09:30"),
        ("Lunch costs 950 tenge.", "Сколько стоит обед?", "950"),
        (
            "The visitor bus runs every 25 minutes.",
            "How often does the visitor bus run?",
            "25",
        ),
        (
            "Тренировка начинается в 17:45.",
            "Во сколько начинается тренировка?",
            "17:45",
        ),
        ("Кітаптарды 14 күнге алуға болады.", "Кітаптар қанша күнге беріледі?", "14"),
    ]
    results = []
    with client(8123) as c:
        ids = []
        try:
            for i, (body, _, _) in enumerate(cases):
                ids.append(
                    c.post(
                        "/documents", files={"file": (f"example{i}.txt", body.encode())}
                    )
                    .raise_for_status()
                    .json()["id"]
                )
            for i, (_, q, expected) in enumerate(cases):
                a = (
                    c.post(
                        "/ask",
                        json={"question": q, "lang": ["en", "ru", "en", "ru", "kk"][i]},
                    )
                    .raise_for_status()
                    .json()
                )
                ranks = [ids.index(x["doc"]) for x in a["sources"]]
                results.append(
                    dict(
                        question=q,
                        answer=a["answer"],
                        expected=expected,
                        matched=expected in a["answer"],
                        ms=a["elapsed_ms"],
                        retrieved=ranks,
                        target=i,
                        **retrieval(ranks, [i], 3),
                    )
                )
        finally:
            for doc in ids:
                c.delete("/documents/" + str(doc))
            for entry in c.get("/history").json():
                c.delete("/history/" + entry["thread"])
            c.delete("/session")
    return results


def nexus():
    with client(8240) as c:
        try:
            path = "/api/v1/research"
            topic = "Solar energy"
            rid = (
                c.post(path, json=dict(topic=topic, lang="en", mode="quick"))
                .raise_for_status()
                .json()["id"]
            )
            for _ in range(125):
                row = c.get(path + "/" + rid).raise_for_status().json()
                if row["status"] != "running":
                    break
                time.sleep(1)
            s = row["state"]
            return dict(
                topic=topic,
                ms=s["elapsed"],
                events=s["steps"],
                tools=s["calls"],
                sources=len(s["sources"]),
                citations=len(s["claims"]),
                tokens=s.get("tokens"),
                **trace(s["calls"], s["steps"], row["status"], 3),
            )
        finally:
            c.delete("/account")


if __name__ == "__main__":
    for name, fn in [("atlas", atlas), ("nexus", nexus)]:
        Path(f"benchmarks/{name}.json").write_text(
            json.dumps(fn(), indent=2, ensure_ascii=False)
        )
