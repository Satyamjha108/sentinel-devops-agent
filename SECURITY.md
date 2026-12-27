# Security Policy

## Supported Versions

Only the latest commit on the `main` branch receives security fixes.

## Reporting a Vulnerability

Please report security vulnerabilities privately via GitHub Security Advisories for `Satyamjha108/sentinel-devops-agent`. Include reproduction steps, affected endpoint/module, and expected impact.

## Implemented Controls

- Defensive HTTP response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`)
- Request correlation via `X-Request-ID` propagation/generation
- Sliding-window per-IP rate limiting (`RATE_LIMIT_MAX`, default 120 req/min) returning HTTP `429` with `Retry-After`
- Safe global exception handler returning `{error, request_id}` without leaking stack traces
- Prompt-injection guardrails (`backend/app/guardrails.py`) raising `PromptInjectionError` (HTTP `400`) on blocked payloads

## Operational Guidance

- Validate and allowlist `repo_path` before permitting server-side repository inspection in multi-tenant environments.
- Restrict `CORSMiddleware` `allow_origins` to explicit frontend origins in production.
- Execute autonomous code review/verification in isolated, ephemeral containers with no host secret mounts.
