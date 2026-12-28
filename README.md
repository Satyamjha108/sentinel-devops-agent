<div align="center">

# Sentinel DevOps Agent

**Local-first autonomous code-review, guardrails, and sandboxed verification platform.**

LangGraph multi-agent orchestration (Planner, Coder, Verifier), PII/secret redaction, prompt-injection blocking, semantic caching, OpenTelemetry tracing, and isolated Docker sandbox execution.

<p>
  <a href="https://satyamkumar.me/sentinel-devops-agent/"><img src="https://img.shields.io/badge/Website-satyamkumar.me%2Fsentinel--devops--agent-c29547?style=for-the-badge&labelColor=11110e" alt="Website" /></a>
  <a href="https://github.com/Satyamjha108/sentinel-devops-agent/releases/latest"><img src="https://img.shields.io/github/v/release/Satyamjha108/sentinel-devops-agent?style=for-the-badge&color=7f8f7d&labelColor=11110e&label=Release" alt="Latest Release" /></a>
  <a href="https://github.com/Satyamjha108/sentinel-devops-agent/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Satyamjha108/sentinel-devops-agent/ci.yml?style=for-the-badge&color=7f8f7d&labelColor=11110e&label=CI" alt="CI Status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-eae6dc?style=for-the-badge&labelColor=11110e" alt="MIT License" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Backend-FastAPI%20%2B%20LangGraph-181713?style=flat-square" alt="FastAPI and LangGraph" />
  <img src="https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-181713?style=flat-square" alt="React 19 and Vite" />
  <img src="https://img.shields.io/badge/Sandbox-Docker%20Isolated-181713?style=flat-square" alt="Docker Sandbox" />
  <img src="https://img.shields.io/badge/Android-Capacitor%20APK-181713?style=flat-square" alt="Capacitor Android APK" />
</p>

</div>

---

## Downloads & Live Demo

- **Web App:** [satyamkumar.me/sentinel-devops-agent](https://satyamkumar.me/sentinel-devops-agent/)
- **Android APK:** Download the latest pinned build from [GitHub Releases](https://github.com/Satyamjha108/sentinel-devops-agent/releases/latest) (release tags attach the built debug APK permanently instead of expiring Actions artifacts).

## Architecture

```mermaid
flowchart LR
  UI["React 19 Trace & Telemetry UI"] -->|SSE| API["FastAPI Proxy"]
  API --> GR["Guardrails & Secret Redaction"]
  GR -->|Blocked 400| REJ["Prompt Injection Rejected"]
  GR -->|Sanitized| LG["LangGraph StateGraph"]
  LG --> PL["Planner Agent"] --> CD["Coder Agent (Ollama Q4_K_M)"] --> VF["Verifier Agent (Docker Sandbox)"]
  VF -->|Fail -> Retry| CD
  VF -->|Pass| DIFF["Verified Unified Diff + OTel Spans"]
```

## Quick Start

### Docker Compose
```bash
docker compose up --build
```

### Local Development
```bash
# Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
ruff check app tests && pytest -v
uvicorn app.main:app --reload

# Frontend (separate terminal)
cd frontend
npm install && npm run build && npm run dev
```

## Testing & Verification
- Backend unit, guardrails, production-readiness, and end-to-end tests live in `backend/tests/`.
- Continuous integration runs lint + test checks via `.github/workflows/ci.yml` and builds the web app + Android APK via `.github/workflows/deploy-pages-and-apk.yml`.
- See [PRODUCTION_READINESS.md](./PRODUCTION_READINESS.md) and [SECURITY.md](./SECURITY.md).

## Documentation & Governance
- [CHANGELOG.md](./CHANGELOG.md)
- [CONTRIBUTING.md](./CONTRIBUTING.md)
- [SECURITY.md](./SECURITY.md)
- [LICENSE](./LICENSE) (MIT)
