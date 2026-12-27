# Production Readiness

## Stack

- Backend: FastAPI + Uvicorn + Pydantic v2 + LangGraph + OpenTelemetry SDK (`backend/app/main.py`)
- Autonomous PR review workflow with guardrails, semantic cache, and Docker sandbox (`backend/app/workflow.py`, `backend/app/guardrails.py`, `backend/app/semantic_cache.py`, `backend/app/sandbox.py`)
- Frontend: Node.js 22 web app (`frontend/`)
- CI pipeline: `.github/workflows/ci.yml` (`ruff check app tests`, `pytest -v`, `npm run build`)

## Implemented

- Zero-dependency pure ASGI hardening middleware (`backend/app/production_middleware.py`) compatible with SSE streaming (`/api/v1/review/stream`)
- Security headers, `X-Request-ID` propagation, and structured JSON request logging
- Rolling latency window metrics (`p50`, `p95`, `p99`, `request_count`, `error_count`) at `GET /metrics` (separate from existing `/api/v1/telemetry`)
- Sliding-window per-IP rate limiter (`RATE_LIMIT_MAX`, default 120 req/min) returning HTTP `429` + `Retry-After`
- `GZipMiddleware(minimum_size=1024)` for response compression
- Safe global exception handler hiding internal tracebacks
- Regression tests in `backend/tests/test_production_readiness.py`

## Planned for Scale

- Replace in-memory semantic cache and rate limiter with Redis-backed shared storage
- Restrict `repo_path` to explicit workspace allowlists and enforce authentication/RBAC
- Wire OpenTelemetry exporters (OTLP/Prometheus) for end-to-end agent step tracing
- Run sandbox reviews in isolated rootless containers/microVMs with strict resource and network quotas
