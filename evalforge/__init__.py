"""Small authenticated client for the local EvalForge service."""

import time
import httpx


class EvalForge:
    def __init__(self, base_url="http://localhost:8250"):
        self.client = httpx.Client(base_url=base_url, timeout=60)

    def request(self, path, body=None, method=None):
        return (
            self.client.request(
                method or ("POST" if body is not None else "GET"), path, json=body
            )
            .raise_for_status()
            .json()
        )

    def login(self, username, password, register=False):
        return self.request(
            "/auth/" + ("register" if register else "login"),
            dict(login=username, password=password),
        )

    def models(self):
        return self.request("/api/v1/models")

    def dataset(self, name, cases):
        return self.request("/api/v1/datasets", dict(name=name, cases=cases))

    def evaluate(self, case):
        return self.request("/api/v1/evaluate", case)

    def run(self, name, models, cases, **options):
        return self.request(
            "/api/v1/experiments",
            dict(name=name, models=models, cases=cases, **options),
        )["id"]

    def results(self, rid):
        return self.request(f"/api/v1/runs/{rid}/results")

    def wait(self, rid, timeout=300):
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            data = self.results(rid)
            if data["status"] != "running":
                return data
            time.sleep(0.8)
        raise TimeoutError(rid)

    def close(self):
        try:
            self.request("/session", method="DELETE")
        finally:
            self.client.close()
