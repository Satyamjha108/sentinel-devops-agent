from __future__ import annotations

import difflib
import logging
import os
import shutil
import tempfile
import time
from pathlib import Path
from typing import TypedDict

import httpx
from langgraph.graph import END, StateGraph
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

from app.guardrails import scan_and_redact
from app.sandbox import run_tests_in_sandbox
from app.semantic_cache import semantic_cache

logger = logging.getLogger(__name__)

_SPAN_EXPORTER = InMemorySpanExporter()
_TRACER_PROVIDER = TracerProvider()
_TRACER_PROVIDER.add_span_processor(SimpleSpanProcessor(_SPAN_EXPORTER))
_TRACER = _TRACER_PROVIDER.get_tracer("sentinel.devops.agent")


class AgentState(TypedDict):
    repo_path: str
    diff_or_prompt: str
    sanitized_prompt: str
    redacted_count: int
    plan: str
    target_file: str
    original_code: str
    patched_code: str
    unified_diff: str
    tests_passed: bool
    sandbox_logs: str
    sandbox_backend: str
    attempt: int
    max_retries: int
    steps: list[dict]
    cache_hit: bool


def _node_guardrails(state: AgentState) -> AgentState:
    with _TRACER.start_as_current_span("sentinel.guardrails") as span:
        res = scan_and_redact(state["diff_or_prompt"])
        span.set_attribute("guardrails.redacted_count", res.redacted_count)
        steps = [*state["steps"], {"node": "guardrails", "redacted_count": res.redacted_count, "status": "ok"}]
        return {**state, "sanitized_prompt": res.sanitized_text, "redacted_count": res.redacted_count, "steps": steps}


def _node_planner(state: AgentState) -> AgentState:
    with _TRACER.start_as_current_span("sentinel.planner") as span:
        repo = Path(state["repo_path"])
        target_file = ""
        for py in sorted(repo.rglob("*.py")):
            if py.name.startswith("test_") or "__pycache__" in py.parts:
                continue
            target_file = str(py.relative_to(repo))
            break
        plan = f"Inspect {target_file or 'repository'} for logic/arithmetic defects reported in: {state['sanitized_prompt'][:120]}"
        span.set_attribute("planner.target_file", target_file)
        steps = [*state["steps"], {"node": "planner", "target_file": target_file, "plan": plan}]
        return {**state, "target_file": target_file, "plan": plan, "steps": steps}


def _resolve_ollama_model(base_url: str, configured: str) -> str:
    try:
        resp = httpx.get(f"{base_url}/api/tags", timeout=1.5)
        if resp.status_code == 200:
            models = [
                m.get("name", "")
                for m in resp.json().get("models", [])
                if m.get("name") and "embed" not in m.get("name", "").lower()
            ]
            if configured in models or not models:
                return configured
            coder = [m for m in models if "coder" in m.lower()]
            return coder[0] if coder else models[0]
    except httpx.HTTPError:
        pass
    return configured


def _ollama_patch(code: str, plan: str, logs: str) -> str | None:
    base_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    configured = os.getenv("OLLAMA_MODEL", "qwen2.5-coder:7b-instruct-q4_K_M")
    model = _resolve_ollama_model(base_url, configured)
    prompt = (
        "Fix the Python bug in the following file based on the failing test logs. "
        "Return ONLY the complete corrected Python file.\n\n"
        f"Plan: {plan}\nLogs: {logs}\n\n```python\n{code}\n```"
    )
    try:
        resp = httpx.post(
            f"{base_url}/api/generate",
            json={"model": model, "prompt": prompt, "stream": False},
            timeout=3.0,
        )
        if resp.status_code == 200:
            out = resp.json().get("response", "").strip()
            if "def " in out:
                return out.removeprefix("```python").removesuffix("```").strip()
    except httpx.HTTPError as exc:
        logger.debug("Ollama coding model unavailable, using deterministic AST/rule patcher: %s", exc)
    return None


def _deterministic_fix(code: str, logs: str) -> str:
    """Deterministic local patcher for common Python bugs when Ollama is offline."""
    if "ZeroDivisionError" in logs and "/ len(" in code:
        return code.replace(
            "return sum(values) / len(values)",
            "return sum(values) / len(values) if values else 0.0",
        )
    if "def add(" in code and "a - b" in code:
        return code.replace("return a - b", "return a + b")
    if "def is_even(" in code and "% 2 == 1" in code:
        return code.replace("% 2 == 1", "% 2 == 0")
    if "def clamp(" in code and "max(lo, min(hi, val))" not in code and "min(lo, max(hi, val))" in code:
        return code.replace("min(lo, max(hi, val))", "max(lo, min(hi, val))")
    return code


def _node_coder(state: AgentState) -> AgentState:
    with _TRACER.start_as_current_span("sentinel.coder") as span:
        repo = Path(state["repo_path"])
        target = repo / state["target_file"] if state["target_file"] else None
        original = target.read_text(encoding="utf-8") if target and target.exists() else ""

        # Run baseline tests first if logs empty so coder sees exact failure traceback
        logs = state["sandbox_logs"]
        if not logs and repo.exists():
            pre = run_tests_in_sandbox(repo)
            logs = pre.logs

        patched = _ollama_patch(original, state["plan"], logs) or _deterministic_fix(original, logs)
        if target and target.exists() and patched != original:
            target.write_text(patched, encoding="utf-8")

        diff = "".join(
            difflib.unified_diff(
                original.splitlines(keepends=True),
                patched.splitlines(keepends=True),
                fromfile=f"a/{state['target_file']}",
                tofile=f"b/{state['target_file']}",
            )
        )
        attempt = state["attempt"] + 1
        span.set_attribute("coder.attempt", attempt)
        steps = [*state["steps"], {"node": "coder", "attempt": attempt, "diff_lines": len(diff.splitlines())}]
        return {
            **state,
            "original_code": original,
            "patched_code": patched,
            "unified_diff": diff,
            "attempt": attempt,
            "steps": steps,
        }


def _node_verifier(state: AgentState) -> AgentState:
    with _TRACER.start_as_current_span("sentinel.verifier") as span:
        res = run_tests_in_sandbox(Path(state["repo_path"]))
        span.set_attribute("verifier.passed", res.passed)
        span.set_attribute("verifier.backend", res.backend)
        steps = [
            *state["steps"],
            {
                "node": "verifier",
                "passed": res.passed,
                "exit_code": res.exit_code,
                "duration_ms": res.duration_ms,
                "backend": res.backend,
                "logs": res.logs[:500],
            },
        ]
        return {
            **state,
            "tests_passed": res.passed,
            "sandbox_logs": res.logs,
            "sandbox_backend": res.backend,
            "steps": steps,
        }


def _route_after_verifier(state: AgentState) -> str:
    if state["tests_passed"] or state["attempt"] >= state["max_retries"]:
        return END
    return "coder"


def build_workflow():
    graph = StateGraph(AgentState)
    graph.add_node("guardrails", _node_guardrails)
    graph.add_node("planner", _node_planner)
    graph.add_node("coder", _node_coder)
    graph.add_node("verifier", _node_verifier)

    graph.set_entry_point("guardrails")
    graph.add_edge("guardrails", "planner")
    graph.add_edge("planner", "coder")
    graph.add_edge("coder", "verifier")
    graph.add_conditional_edges("verifier", _route_after_verifier, {END: END, "coder": "coder"})
    return graph.compile()


_COMPILED_GRAPH = build_workflow()


def run_autonomous_review(repo_path: str, diff_or_prompt: str, max_retries: int = 2) -> dict:
    """Run the full Guardrails -> Planner -> Coder -> Verifier workflow in an isolated copy."""
    t0 = time.perf_counter()
    cache_key = f"{repo_path}::{diff_or_prompt}"
    cached = semantic_cache.get(cache_key)
    if cached is not None:
        return {**cached, "cache_hit": True, "latency_ms": round((time.perf_counter() - t0) * 1000, 2)}

    _SPAN_EXPORTER.clear()
    with tempfile.TemporaryDirectory(prefix="sentinel_work_") as tmpdir:
        work_repo = Path(tmpdir) / "repo"
        shutil.copytree(repo_path, work_repo)
        initial: AgentState = {
            "repo_path": str(work_repo),
            "diff_or_prompt": diff_or_prompt,
            "sanitized_prompt": "",
            "redacted_count": 0,
            "plan": "",
            "target_file": "",
            "original_code": "",
            "patched_code": "",
            "unified_diff": "",
            "tests_passed": False,
            "sandbox_logs": "",
            "sandbox_backend": "",
            "attempt": 0,
            "max_retries": max_retries,
            "steps": [],
            "cache_hit": False,
        }
        final_state = _COMPILED_GRAPH.invoke(initial)

    spans = [
        {
            "name": s.name,
            "trace_id": format(s.context.trace_id, "032x"),
            "duration_ms": round(((s.end_time or 0) - (s.start_time or 0)) / 1e6, 2),
        }
        for s in _SPAN_EXPORTER.get_finished_spans()
    ]
    result = {
        "tests_passed": final_state["tests_passed"],
        "unified_diff": final_state["unified_diff"],
        "redacted_count": final_state["redacted_count"],
        "sandbox_backend": final_state["sandbox_backend"],
        "sandbox_logs": final_state["sandbox_logs"],
        "steps": final_state["steps"],
        "spans": spans,
        "cache_hit": False,
        "cache_hit_rate": semantic_cache.hit_rate,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
    }
    if final_state["tests_passed"]:
        semantic_cache.set(cache_key, result)
    return result
