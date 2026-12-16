import pytest, httpx, json
from app import providers as p


def res(data):
    return httpx.Response(
        200, json=data, request=httpx.Request("GET", "http://localhost/")
    )


def test_ollama(monkeypatch):
    monkeypatch.setattr(
        p.httpx,
        "get",
        lambda *a, **kw: res({"models": [{"name": "demo"}, {"name": "embedding"}]}),
    )
    assert p.models()["local"] == ["demo"]
    from contextlib import contextmanager

    @contextmanager
    def reply(*args, **kwargs):
        yield httpx.Response(
            200,
            text=json.dumps(
                dict(
                    message={"content": "OK"},
                    eval_count=2,
                    prompt_eval_count=6,
                    eval_duration=1000000000,
                )
            ),
            request=httpx.Request("GET", "http://localhost"),
        )

    monkeypatch.setattr(p.httpx, "stream", reply)
    a = p.generate("demo", "q", "prompt")
    assert a["output"] == "OK" and a["tokens"] == 2 and a["tps"] == 2 and a["ttft"] >= 0
    monkeypatch.setattr(
        p.httpx, "post", lambda *a, **kw: res(dict(embeddings=[[1, 0], [0, 1]]))
    )
    assert p.similarity("x", "y") == 0
    monkeypatch.setattr(
        p.httpx,
        "post",
        lambda *a, **kw: res(dict(message=dict(content='{"score":3,"feedback":"ok"}'))),
    )
    assert (
        p.judge(dict(input="q", expected="b", output="c"), "m", "criteria")["score"]
        == 3
    )


@pytest.mark.parametrize("provider", list(p.CLOUD))
def test_format(monkeypatch, provider):
    _, key = p.CLOUD[provider]
    monkeypatch.delenv(key, raising=False)
    with pytest.raises(ValueError):
        p.generate(provider + "/m", "q", "p")
    monkeypatch.setenv(key, "fake")

    def post(url, **kwargs):
        assert url.startswith(p.CLOUD[provider][0])
        if provider == "anthropic":
            assert kwargs["json"]["system"] == "p"
            return res(
                dict(
                    content=[dict(text="answer")],
                    usage=dict(input_tokens=4, output_tokens=2),
                )
            )
        return res(
            dict(
                choices=[dict(message=dict(content="answer"))],
                usage=dict(prompt_tokens=4, completion_tokens=2),
            )
        )

    monkeypatch.setattr(p.httpx, "post", post)
    d = p.generate(provider + "/m", "q", "p")
    assert (d["output"], d["tokens"], d["inputTokens"]) == ("answer", 2, 4)
