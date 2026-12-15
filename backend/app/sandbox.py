from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path


@dataclass
class SandboxResult:
    passed: bool
    exit_code: int
    logs: str
    duration_ms: float
    backend: str


def run_tests_in_sandbox(repo_path: Path, *, timeout_seconds: int = 20) -> SandboxResult:
    """Run pytest inside an isolated Docker container, falling back to an isolated temp subprocess."""
    t0 = time.perf_counter()
    with tempfile.TemporaryDirectory(prefix="sentinel_sandbox_") as tmpdir:
        work_dir = Path(tmpdir) / "repo"
        shutil.copytree(repo_path, work_dir, dirs_exist_ok=True)

        try:
            import docker
            from docker.errors import DockerException

            client = docker.from_env()
            client.ping()
            container_logs = client.containers.run(
                image="python:3.11-slim",
                command=["sh", "-c", "pip install -q pytest && pytest -q"],
                volumes={str(work_dir): {"bind": "/workspace", "mode": "rw"}},
                working_dir="/workspace",
                network_disabled=True,
                mem_limit="512m",
                nano_cpus=1_000_000_000,
                remove=True,
            )
            elapsed = round((time.perf_counter() - t0) * 1000, 2)
            return SandboxResult(
                passed=True,
                exit_code=0,
                logs=container_logs.decode("utf-8", errors="replace"),
                duration_ms=elapsed,
                backend="docker",
            )
        except (ImportError, DockerException, OSError):
            proc = subprocess.run(
                [sys.executable, "-m", "pytest", "-q"],
                cwd=work_dir,
                capture_output=True,
                text=True,
                timeout=timeout_seconds,
                check=False,
            )
            elapsed = round((time.perf_counter() - t0) * 1000, 2)
            output = (proc.stdout or "") + (proc.stderr or "")
            return SandboxResult(
                passed=proc.returncode == 0,
                exit_code=proc.returncode,
                logs=output.strip(),
                duration_ms=elapsed,
                backend="isolated-subprocess-fallback",
            )
