"""Production hardening middleware tests."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(autouse=True)
def _reset_middleware_state() -> None:
    app.state.rate_limiter.reset()
    app.state.metrics_tracker.reset()


def test_security_headers_and_request_id() -> None:
    client = TestClient(app)
    res = client.get("/health", headers={"X-Request-ID": "req-test-123"})
    assert res.status_code == 200
    assert res.headers["x-request-id"] == "req-test-123"
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["x-frame-options"] == "DENY"
    assert res.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "camera=()" in res.headers["permissions-policy"]


def test_request_id_generated_when_missing() -> None:
    client = TestClient(app)
    res = client.get("/health")
    assert res.status_code == 200
    assert res.headers.get("x-request-id")


def test_metrics_endpoint_reports_percentiles() -> None:
    client = TestClient(app)
    assert client.get("/health").status_code == 200
    res = client.get("/metrics")
    assert res.status_code == 200
    body = res.json()
    assert body["request_count"] >= 1
    assert "p50" in body["latency_ms"]
    assert "p95" in body["latency_ms"]
    assert "p99" in body["latency_ms"]


def test_rate_limiter_returns_429(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RATE_LIMIT_MAX", "2")
    client = TestClient(app)
    assert client.get("/health").status_code == 200
    assert client.get("/health").status_code == 200
    blocked = client.get("/health")
    assert blocked.status_code == 429
    assert int(blocked.headers["retry-after"]) >= 1
    assert blocked.json()["error"] == "rate_limit_exceeded"
