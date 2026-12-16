from fastapi.testclient import TestClient
from app.main import api


def test_health():
    assert TestClient(api).get("/health").json()["status"] == "ok"


import secrets, pytest
from app import jobs, providers
from uuid import uuid4

case = dict(id="1", input="2+2", expected="4")
path = "/api/v1"


@pytest.fixture
def c(monkeypatch):
    monkeypatch.setattr(
        providers, "models", lambda: dict(local=["m"], cloud=["openai"])
    )
    monkeypatch.setattr(
        providers,
        "generate",
        lambda *a: dict(output="4", tokens=1, inputTokens=4, ms=5, cost=0),
    )
    monkeypatch.setattr(providers, "judge", lambda *a: dict(score=5))
    monkeypatch.setattr(providers, "similarity", lambda *a: 1.0)
    monkeypatch.setattr(jobs.execute, "delay", jobs.execute.run)
    with TestClient(api) as client:
        assert client.get(path + "/me").status_code == 401
        creds = dict(login=secrets.token_hex(7), password=secrets.token_hex(10))
        assert client.post("/auth/register", json=creds).status_code == 200
        assert client.post("/auth/register", json=creds).status_code == 409
        client.delete("/session")
        assert (
            client.post(
                "/auth/login", json={**creds, "password": "bad-password"}
            ).status_code
            == 401
        )
        assert client.post("/auth/login", json=creds).is_success
        yield client
        client.delete(path + "/me")


def test_datasets(c):
    assert c.get(path + "/me").json()["login"]
    assert c.get(path + "/models").json()["local"] == ["m"]
    assert c.post(path + "/evaluate", json={**case, "output": "4"}).json()["passed"]
    for i in (1, 2):
        assert (
            c.post(path + "/datasets", json=dict(name="x", cases=[case])).json()[
                "version"
            ]
            == i
        )
    assert len(c.get(path + "/datasets").json()) == 2
    for items in [[case, case], [{**case, "schema": {"$ref": "x"}}]]:
        assert (
            c.post(path + "/datasets", json=dict(name="x", cases=items)).status_code
            == 422
        )


def test_runs(c):
    cfg = dict(name="trial", models=["m"], cases=[case], semantic=True, judge="m")
    for patch in [dict(max_calls=1), dict(models=["openai/demo"]), dict(judge="x")]:
        assert c.post(path + "/experiments", json={**cfg, **patch}).status_code == 422
    rid = c.post(path + "/experiments", json=cfg).json()["id"]
    assert len(c.get(path + "/experiments").json()) == 1
    u = path + "/runs/" + rid
    assert '"done"' in c.get(u + "/events").text
    assert c.post(u + "/review", json=dict(seq=0, decision="accept")).is_success
    assert c.post(u + "/review", json=dict(seq=3, decision="accept")).status_code == 404
    r = c.get(u + "/results").json()
    assert r["rows"][0]["judge"]["score"] == 5 and r["rows"][0]["similarity"] == 1
    assert r["reviews"][0]["decision"] == "accept"
    assert (
        c.get(path + "/compare", params=dict(left=rid, right=rid)).json()["delta"] == 0
    )
    with TestClient(api) as other:
        other.post(
            "/auth/register",
            json=dict(login=secrets.token_hex(7), password=secrets.token_hex(10)),
        )
        assert other.get(u + "/results").status_code == 404
        assert other.post(u + "/cancel").status_code == 409
        other.delete(path + "/me")


def test_revision(c, monkeypatch):
    monkeypatch.setattr(jobs.execute, "delay", lambda *a: None)
    rid = c.post(
        path + "/experiments", json=dict(name="r", models=["m"], cases=[case])
    ).json()["id"]
    u = path + "/runs/" + rid
    assert c.post(u + "/cancel").json()["status"] == "paused"
    jobs.execute.run(rid, 0)
    assert not c.get(u + "/results").json()["rows"]
    assert c.post(u + "/resume").json()["status"] == "running"
    jobs.execute.run(rid, 2)
    assert len(c.get(u + "/results").json()["rows"]) == 1
    assert (
        c.post(u + "/cancel", headers={"sec-fetch-site": "cross-site"}).status_code
        == 403
    )
