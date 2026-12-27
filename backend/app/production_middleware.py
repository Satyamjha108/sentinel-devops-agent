"""Zero-dependency production hardening middleware for FastAPI services.

Provides:
- Security headers (nosniff, DENY, strict-origin-when-cross-origin, Permissions-Policy)
- Request ID generation and propagation (``X-Request-ID``)
- Structured JSON request logging via stdlib ``logging``
- Rolling latency window metrics (``p50``, ``p95``, ``p99``, counts) at ``GET /metrics``
- Sliding-window per-IP rate limiting (``RATE_LIMIT_MAX``, default 120 req/min)
- GZip response compression (``minimum_size=1024``) when not already configured
- Safe global exception handler hiding internal stack traces
"""

from __future__ import annotations

import json
import logging
import math
import os
import threading
import time
import uuid
from collections import defaultdict, deque
from datetime import UTC, datetime

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.datastructures import Headers, MutableHeaders
from starlette.middleware.gzip import GZipMiddleware
from starlette.types import ASGIApp, Message, Receive, Scope, Send

SECURITY_HEADERS: tuple[tuple[str, str], ...] = (
    ("x-content-type-options", "nosniff"),
    ("x-frame-options", "DENY"),
    ("referrer-policy", "strict-origin-when-cross-origin"),
    ("permissions-policy", "camera=(), microphone=(), geolocation=()"),
)

_WINDOW_SECONDS = 60.0
_METRICS_WINDOW_SIZE = 1000
_DEFAULT_RATE_LIMIT_MAX = 120

logger = logging.getLogger("production_middleware")


def _rate_limit_max() -> int:
    raw = os.getenv("RATE_LIMIT_MAX", str(_DEFAULT_RATE_LIMIT_MAX))
    try:
        return max(1, int(raw))
    except ValueError:
        return _DEFAULT_RATE_LIMIT_MAX


def _percentile(sorted_values: list[float], pct: float) -> float:
    if not sorted_values:
        return 0.0
    if len(sorted_values) == 1:
        return round(sorted_values[0], 3)
    idx = (pct / 100.0) * (len(sorted_values) - 1)
    lo = math.floor(idx)
    hi = math.ceil(idx)
    if lo == hi:
        return round(sorted_values[lo], 3)
    frac = idx - lo
    value = sorted_values[lo] + (sorted_values[hi] - sorted_values[lo]) * frac
    return round(value, 3)


class MetricsTracker:
    """Thread-safe rolling latency and error counter."""

    def __init__(self, maxlen: int = _METRICS_WINDOW_SIZE) -> None:
        self._lock = threading.Lock()
        self._latencies_ms: deque[float] = deque(maxlen=maxlen)
        self._request_count = 0
        self._error_count = 0

    def record(self, duration_ms: float, status_code: int) -> None:
        with self._lock:
            self._request_count += 1
            if status_code >= 500:
                self._error_count += 1
            self._latencies_ms.append(duration_ms)

    def snapshot(self) -> dict[str, object]:
        with self._lock:
            values = sorted(self._latencies_ms)
            return {
                "request_count": self._request_count,
                "error_count": self._error_count,
                "window_size": len(values),
                "latency_ms": {
                    "p50": _percentile(values, 50.0),
                    "p95": _percentile(values, 95.0),
                    "p99": _percentile(values, 99.0),
                },
            }

    def reset(self) -> None:
        with self._lock:
            self._latencies_ms.clear()
            self._request_count = 0
            self._error_count = 0


class SlidingWindowRateLimiter:
    """In-memory per-IP sliding-window rate limiter."""

    def __init__(self, window_seconds: float = _WINDOW_SECONDS) -> None:
        self._lock = threading.Lock()
        self._window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def check(self, client_ip: str, limit: int) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - self._window_seconds
        with self._lock:
            bucket = self._buckets[client_ip]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, math.ceil(self._window_seconds - (now - bucket[0])))
                return False, retry_after
            bucket.append(now)
            return True, 0

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


class ProductionHardeningMiddleware:
    """Pure ASGI middleware adding security headers, tracing, logging, metrics, and rate limits."""

    def __init__(
        self,
        app: ASGIApp,
        metrics: MetricsTracker,
        rate_limiter: SlidingWindowRateLimiter,
        service_name: str,
    ) -> None:
        self.app = app
        self.metrics = metrics
        self.rate_limiter = rate_limiter
        self.service_name = service_name

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = Headers(scope=scope)
        request_id = headers.get("x-request-id") or uuid.uuid4().hex
        state = scope.setdefault("state", {})
        state["request_id"] = request_id

        forwarded = headers.get("x-forwarded-for")
        if forwarded:
            client_ip = forwarded.split(",")[0].strip()
        else:
            client = scope.get("client")
            client_ip = client[0] if client else "unknown"

        method = scope.get("method", "GET")
        path = scope.get("path", "/")
        start = time.perf_counter()

        allowed, retry_after = self.rate_limiter.check(client_ip, _rate_limit_max())
        if not allowed:
            duration_ms = round((time.perf_counter() - start) * 1000.0, 3)
            self.metrics.record(duration_ms, 429)
            self._log(method, path, 429, duration_ms, request_id)
            response = JSONResponse(
                status_code=429,
                content={
                    "error": "rate_limit_exceeded",
                    "retry_after_seconds": retry_after,
                    "request_id": request_id,
                },
                headers={
                    "Retry-After": str(retry_after),
                    "X-Request-ID": request_id,
                    **dict(SECURITY_HEADERS),
                },
            )
            await response(scope, receive, send)
            return

        status_code = 500

        async def send_wrapper(message: Message) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = int(message["status"])
                resp_headers = MutableHeaders(scope=message)
                resp_headers["x-request-id"] = request_id
                for header_name, header_value in SECURITY_HEADERS:
                    resp_headers.setdefault(header_name, header_value)
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        except Exception:
            duration_ms = round((time.perf_counter() - start) * 1000.0, 3)
            self.metrics.record(duration_ms, 500)
            self._log(method, path, 500, duration_ms, request_id)
            raise
        else:
            duration_ms = round((time.perf_counter() - start) * 1000.0, 3)
            self.metrics.record(duration_ms, status_code)
            self._log(method, path, status_code, duration_ms, request_id)

    def _log(
        self,
        method: str,
        path: str,
        status: int,
        duration_ms: float,
        request_id: str,
    ) -> None:
        entry = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": "ERROR" if status >= 500 else "INFO",
            "service": self.service_name,
            "method": method,
            "path": path,
            "status": status,
            "duration_ms": duration_ms,
            "request_id": request_id,
        }
        logger.info(json.dumps(entry))


def install_production_middleware(
    app: FastAPI,
    *,
    service_name: str | None = None,
    metrics_path: str = "/metrics",
) -> None:
    """Install production hardening middleware, compression, metrics, and exception handler."""
    resolved_service = service_name or app.title
    metrics = MetricsTracker()
    rate_limiter = SlidingWindowRateLimiter()

    app.state.metrics_tracker = metrics
    app.state.rate_limiter = rate_limiter

    has_gzip = any(m.cls is GZipMiddleware for m in app.user_middleware)
    if not has_gzip:
        app.add_middleware(GZipMiddleware, minimum_size=1024)

    app.add_middleware(
        ProductionHardeningMiddleware,
        metrics=metrics,
        rate_limiter=rate_limiter,
        service_name=resolved_service,
    )

    @app.exception_handler(Exception)
    async def _unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        request_id = getattr(request.state, "request_id", uuid.uuid4().hex)
        logger.error(
            json.dumps(
                {
                    "timestamp": datetime.now(UTC).isoformat(),
                    "level": "ERROR",
                    "service": resolved_service,
                    "error": type(exc).__name__,
                    "path": request.url.path,
                    "request_id": request_id,
                }
            )
        )
        return JSONResponse(
            status_code=500,
            content={"error": "internal_server_error", "request_id": request_id},
            headers={"X-Request-ID": request_id},
        )

    existing_paths = {getattr(route, "path", None) for route in app.routes}
    target_path = metrics_path if metrics_path not in existing_paths else "/api/metrics"

    @app.get(target_path, tags=["observability"])
    def service_metrics() -> dict[str, object]:
        return {
            "service": resolved_service,
            **metrics.snapshot(),
        }
