from __future__ import annotations

import json
import tempfile
from collections.abc import AsyncIterator
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.guardrails import PromptInjectionError
from app.production_middleware import install_production_middleware
from app.semantic_cache import semantic_cache
from app.workflow import run_autonomous_review

app = FastAPI(title="Sentinel DevOps Agent", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
install_production_middleware(app, service_name="sentinel-devops-agent")


class ReviewRequest(BaseModel):
    diff_or_prompt: str = Field(..., min_length=3)
    repo_path: str | None = None
    sample_bug: bool = True
    max_retries: int = Field(default=2, ge=1, le=5)


def _create_sample_buggy_repo(base_dir: Path) -> Path:
    (base_dir / "calculator.py").write_text(
        "def add(a: int, b: int) -> int:\n    return a - b\n",
        encoding="utf-8",
    )
    (base_dir / "test_calculator.py").write_text(
        "from calculator import add\n\ndef test_add():\n    assert add(2, 3) == 5\n",
        encoding="utf-8",
    )
    return base_dir


@app.get("/health")
async def health() -> dict:
    return {"status": "ok", "service": "sentinel-devops-agent"}


@app.get("/api/v1/telemetry")
async def telemetry() -> dict:
    return {
        "cache_hits": semantic_cache.hits,
        "cache_misses": semantic_cache.misses,
        "cache_hit_rate": semantic_cache.hit_rate,
    }


@app.post("/api/v1/review")
async def review(payload: ReviewRequest) -> dict:
    try:
        if payload.repo_path:
            return run_autonomous_review(payload.repo_path, payload.diff_or_prompt, max_retries=payload.max_retries)
        with tempfile.TemporaryDirectory(prefix="sentinel_sample_") as tmpdir:
            repo = _create_sample_buggy_repo(Path(tmpdir))
            return run_autonomous_review(str(repo), payload.diff_or_prompt, max_retries=payload.max_retries)
    except PromptInjectionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/review/stream")
async def review_stream(payload: ReviewRequest) -> StreamingResponse:
    try:
        if payload.repo_path:
            result = run_autonomous_review(payload.repo_path, payload.diff_or_prompt, max_retries=payload.max_retries)
        else:
            with tempfile.TemporaryDirectory(prefix="sentinel_sample_") as tmpdir:
                repo = _create_sample_buggy_repo(Path(tmpdir))
                result = run_autonomous_review(str(repo), payload.diff_or_prompt, max_retries=payload.max_retries)
    except PromptInjectionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    async def event_gen() -> AsyncIterator[str]:
        for step in result["steps"]:
            yield f"data: {json.dumps({'type': 'step', 'payload': step})}\n\n"
        yield f"data: {json.dumps({'type': 'result', 'payload': result})}\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream")
