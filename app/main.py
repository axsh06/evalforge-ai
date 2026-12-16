import os, hashlib, secrets
from fastapi import FastAPI, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from .database import db

api = FastAPI(title="EvalForge API", version="1.0")


@api.get("/health")
def health():
    with db() as c:
        return c.execute(
            "select 'ok' as status,version_num as migration from alembic_version"
        ).fetchone()


class Credentials(BaseModel):
    login: str = Field(pattern=r"^[a-zA-Z0-9_.-]{3,40}$")
    password: str = Field(min_length=10, max_length=128)


def digest_token(request):
    return hashlib.sha256(request.cookies.get("evalforge", "").encode()).hexdigest()


def user(request: Request):
    with db() as c:
        session = c.execute(
            "SELECT owner FROM sessions WHERE digest=%s AND expires>now()",
            (digest_token(request),),
        ).fetchone()
        if not session:
            raise HTTPException(401, "Sign in")
        return session["owner"]


@api.post("/auth/{action}")
def auth(action: str, data: Credentials, response: Response):
    login = data.login.lower()
    with db() as c:
        account = c.execute(
            "SELECT * FROM accounts WHERE login=%s", (login,)
        ).fetchone()
        salt = account["salt"] if account else secrets.token_bytes(16)
        hashed = hashlib.scrypt(
            data.password.encode(), salt=salt, n=32768, r=8, p=1, maxmem=67108864
        )
        if action == "register":
            account = c.execute(
                "INSERT INTO accounts(login,salt,password_hash) VALUES(%s,%s,%s) ON CONFLICT DO NOTHING RETURNING id",
                (login, salt, hashed),
            ).fetchone()
            if not account:
                raise HTTPException(409, "Login already taken")
        elif (
            action != "login"
            or not account
            or not secrets.compare_digest(account["password_hash"], hashed)
        ):
            raise HTTPException(401, "Invalid credentials")
        token = secrets.token_urlsafe(32)
        c.execute("DELETE FROM sessions WHERE expires<=now()")
        c.execute(
            "INSERT INTO sessions(digest,owner) VALUES(%s,%s)",
            (hashlib.sha256(token.encode()).hexdigest(), account["id"]),
        )
        response.set_cookie(
            "evalforge",
            token,
            max_age=604800,
            httponly=True,
            samesite="strict",
            secure=os.getenv("PUBLIC") == "1",
        )
        return {"login": login}


@api.delete("/session")
def logout(request: Request, response: Response):
    with db() as c:
        c.execute("DELETE FROM sessions WHERE digest=%s", (digest_token(request),))
    response.delete_cookie("evalforge")
    return {"ok": True}


import asyncio, json, time
from uuid import UUID, uuid4
from pathlib import Path
from collections import deque
from typing import Literal
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, StreamingResponse
from prometheus_client import make_asgi_app, Counter, Histogram
from psycopg.types.json import Jsonb
from . import metrics, providers
from .jobs import execute

v = "/api/v1"
hit = Counter("evalforge_requests", "HTTP requests", ["status"])
duration = Histogram("evalforge_seconds", "Request handling")
recent = deque()
api.mount("/metrics", make_asgi_app())


@api.middleware("http")
async def guard(request, call_next):
    start = time.monotonic()
    if request.method not in ("GET", "HEAD"):
        if request.headers.get("sec-fetch-site") == "cross-site":
            return JSONResponse({}, 403)
        if int(request.headers.get("content-length", "0")) > 3000000:
            return JSONResponse({}, 413)
        while recent and recent[0] < start - 60:
            recent.popleft()
        if len(recent) >= 160:
            return JSONResponse({}, 429)
        recent.append(start)
    res = await call_next(request)
    hit.labels(str(res.status_code)).inc()
    duration.observe(time.monotonic() - start)
    res.headers["Cache-Control"] = "no-store"
    res.headers["X-Frame-Options"] = "DENY"
    return res


class Case(BaseModel):
    id: str = Field(min_length=1, max_length=96)
    input: str = Field(min_length=1, max_length=6000)
    expected: str = Field(max_length=6000)
    category: str = "Custom"
    lang: str = "en"
    case_sensitive: bool = False
    accepted_answers: list[str] = Field(default_factory=list, max_length=10)
    keywords: list[str] = Field(default_factory=list, max_length=20)
    schema_: dict | None = Field(None, alias="schema")

    def record(self):
        d = self.model_dump(by_alias=True, exclude_none=True)
        if "schema" in d:
            if any(
                k in json.dumps(d["schema"])
                for k in ("$ref", "$dynamicRef", "pattern", "regex")
            ):
                raise HTTPException(422, "Remote references and patterns disabled")
            try:
                metrics.Draft202012Validator.check_schema(d["schema"])
            except Exception:
                raise HTTPException(422, "Invalid schema")
        return d


class Dataset(BaseModel):
    name: str = Field(min_length=1, max_length=96)
    cases: list[Case] = Field(min_length=1, max_length=2000)

    def records(self):
        if len(set(x.id for x in self.cases)) != len(self.cases):
            raise HTTPException(422, "Duplicate IDs")
        return [x.record() for x in self.cases]


class Experiment(Dataset):
    models: list[str] = Field(min_length=1, max_length=5)
    prompt: str = Field(
        default="Return only the short answer. No explanation.", max_length=3000
    )
    temperature: float = Field(default=0, ge=0, le=2)
    limit: int = Field(default=96, ge=1, le=512)
    semantic: bool = False
    judge: str | None = None
    rubric: str = Field(default="Reward correctness and relevance.", max_length=1000)
    rates: dict[str, tuple[float, float]] = {}
    budget: float = Field(default=0, ge=0, le=100)
    max_calls: int = Field(default=100, ge=1, le=4000)


@api.get(v + "/me")
def me(uid: int = Depends(user)):
    with db() as c:
        return c.execute("select login from accounts where id=%s", (uid,)).fetchone()


@api.delete(v + "/me")
def remove(uid: int = Depends(user)):
    with db() as c:
        c.execute("delete from accounts where id=%s", (uid,))
    return {"ok": True}


@api.get(v + "/models")
def models(uid: int = Depends(user)):
    return providers.models()


@api.post(v + "/datasets")
def add(data: Dataset, uid: int = Depends(user)):
    records = data.records()
    with db() as c:
        c.execute("select pg_advisory_xact_lock(%s)", (uid,))
        return c.execute(
            "insert into datasets(id,owner,name,records,version) select %s,%s,%s,%s,coalesce(max(version),0)+1 from datasets where owner=%s and name=%s returning id,version",
            (uuid4(), uid, data.name, Jsonb(records), uid, data.name),
        ).fetchone()


@api.get(v + "/datasets")
def datasets(uid: int = Depends(user)):
    with db() as c:
        return c.execute(
            "select id,name,version,records from datasets where owner=%s order by created desc",
            (uid,),
        ).fetchall()


class Answer(Case):
    output: str = Field(max_length=6000)


@api.post(v + "/evaluate")
def evaluate(case: Answer, uid: int = Depends(user)):
    output = case.output
    return metrics.score({**case.record(), "output": output})


@api.post(v + "/experiments", status_code=202)
def create(q: Experiment, uid: int = Depends(user)):
    cfg = q.model_dump(exclude={"cases"})
    cfg["cases"] = q.records()
    if (
        len(q.models) * len(q.cases) * (1 + int(bool(q.judge)) + int(q.semantic))
        > q.max_calls
    ):
        raise HTTPException(422, "Call budget exceeded")
    allowed = providers.models()
    if q.judge and q.judge not in allowed["local"]:
        raise HTTPException(422, "Unknown judge")
    estimate = 0
    for model in q.models:
        if model in allowed["local"]:
            continue
        if (
            model.split("/")[0] not in allowed["cloud"]
            or model not in q.rates
            or min(q.rates[model]) < 0
            or q.budget <= 0
        ):
            raise HTTPException(422, "Unconfigured model, budget or rates")
        a, b = q.rates[model]
        estimate += sum(
            ((len((x.input + q.prompt).encode()) + 128) * a + q.limit * b) / 1e6
            for x in q.cases
        )
    if estimate > q.budget:
        raise HTTPException(422, "Estimated budget exceeded")
    rid = uuid4()
    with db() as c:
        c.execute(
            "insert into runs(id,owner,config,status) values(%s,%s,%s,'running')",
            (rid, uid, Jsonb(cfg)),
        )
    execute.delay(str(rid), 0)
    return {"id": rid}


@api.get(v + "/experiments")
def history(uid: int = Depends(user)):
    with db() as c:
        return c.execute(
            "select id,status,created,config->>'name' as name,config->'models' as models from runs where owner=%s order by created desc",
            (uid,),
        ).fetchall()


@api.get(v + "/runs/{rid}/results")
def read(rid: UUID, uid: int = Depends(user)):
    with db() as c:
        run = c.execute(
            "select id,status,created,config from runs where owner=%s and id=%s",
            (uid, rid),
        ).fetchone()
        if not run:
            raise HTTPException(404)
        run["rows"] = [
            r["data"]
            for r in c.execute(
                "select data from results where run=%s order by seq", (rid,)
            )
        ]
        run["reviews"] = c.execute(
            "select seq,decision,comment from reviews where run=%s", (rid,)
        ).fetchall()
        return run


@api.get(v + "/runs/{rid}/events")
def stream(rid: UUID, uid: int = Depends(user)):
    read(rid, uid)

    async def events():
        while True:
            r = await asyncio.to_thread(read, rid, uid)
            yield (
                "data: "
                + json.dumps({"status": r["status"], "completed": len(r["rows"])})
                + "\n\n"
            )
            if r["status"] != "running":
                return
            await asyncio.sleep(0.8)

    return StreamingResponse(events(), media_type="text/event-stream")


class Review(BaseModel):
    seq: int
    decision: Literal["accept", "reject", "tie"]
    comment: str = Field(default="", max_length=2000)


@api.post(v + "/runs/{rid}/review")
def review(rid: UUID, r: Review, uid: int = Depends(user)):
    if not any(x["seq"] == r.seq for x in read(rid, uid)["rows"]):
        raise HTTPException(404)
    with db() as c:
        c.execute(
            "insert into reviews values(%s,%s,%s,%s) on conflict(run,seq) do update set decision=excluded.decision,comment=excluded.comment",
            (rid, r.seq, r.decision, r.comment),
        )
    return {"ok": True}


@api.post(v + "/runs/{rid}/{action}")
def change(rid: UUID, action: Literal["cancel", "resume"], uid: int = Depends(user)):
    before, after = (
        ("running", "paused") if action == "cancel" else ("paused", "running")
    )
    with db() as c:
        r = c.execute(
            "update runs set status=%s, revision=revision+1 where owner=%s and id=%s and status=%s returning revision",
            (after, uid, rid, before),
        ).fetchone()
        if not r:
            raise HTTPException(409)
    if after == "running":
        execute.delay(str(rid), r["revision"])
    return {"status": after}


@api.get(v + "/compare")
def compare(left: UUID, right: UUID, uid: int = Depends(user)):
    return metrics.paired(read(left, uid)["rows"], read(right, uid)["rows"])


site = Path(__file__).resolve().parents[1] / "site"
if site.exists():
    api.mount("/evalforge-ai", StaticFiles(directory=site, html=True))
    api.mount("/", StaticFiles(directory=site, html=True))
