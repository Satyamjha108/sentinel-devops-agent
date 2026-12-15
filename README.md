# Sentinel DevOps Agent — Local-First Autonomous PR Reviewer & Sandbox

[![🚀 Launch Live Web App](https://img.shields.io/badge/🚀_Launch_Live_Web_App-GitHub_Pages-8B5CF6?style=for-the-badge)](https://satyamjha108.github.io/sentinel-devops-agent/)
[![📱 Download Android APK](https://img.shields.io/badge/📱_Download_Android_APK-GitHub_Actions-10B981?style=for-the-badge)](https://github.com/Satyamjha108/sentinel-devops-agent/actions/workflows/deploy-pages-and-apk.yml)

> **📱 Download Android APK:** Built automatically on every push via Capacitor Android (`frontend/android/`) in [GitHub Actions Artifacts](https://github.com/Satyamjha108/sentinel-devops-agent/actions/workflows/deploy-pages-and-apk.yml) (`sentinel-devops-agent-android-debug-apk`).

**Sentinel DevOps Agent** is a privacy-first autonomous code-review, guardrails, and verification platform combining LangGraph multi-agent orchestration, PII/secret redaction, prompt-injection defense, semantic caching, OpenTelemetry tracing, and isolated Docker sandbox execution.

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
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
ruff check app tests && pytest -v
uvicorn app.main:app --reload
```

```bash
cd frontend
npm install && npm run build && npm run dev
```
