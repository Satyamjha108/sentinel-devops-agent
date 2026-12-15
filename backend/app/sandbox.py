from __future__ import annotations

import os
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


def _get_docker_client():
    import docker

    try:
        client = docker.from_env()
        client.ping()
        return client
    except Exception:
        colima_sock = Path.home() / ".colima" / "default" / "docker.sock"
        if colima_sock.exists() and not os.getenv("DOCKER_HOST"):
            client = docker.DockerClient(base_url=f"unix://{colima_sock}")
            client.ping()
            return client
        raise


def run_tests_in_sandbox(repo_path: Path, *, timeout_seconds: int = 20) -> SandboxResult:
    """Run pytest inside an isolated Docker container, falling back to an isolated temp subprocess."""
    t0 = time.perf_counter()
    with tempfile.TemporaryDirectory(prefix="sentinel_sandbox_") as tmpdir:
        work_dir = Path(tmpdir) / "repo"
        shutil.copytree(repo_path, work_dir, dirs_exist_ok=True)

        try:
            from docker.errors import ContainerError, DockerException, ImageNotFound

            client = _get_docker_client()
            image = os.getenv("SENTINEL_SANDBOX_IMAGE", "sentinel-sandbox:py311")
            try:
                client.images.get(image)
            except ImageNotFound:
                raise DockerException(f"Sandbox image {image} not pre-built locally")

            container_logs = client.containers.run(
                image=image,
                command=["python", "-m", "pytest", "-q"],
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
        except ContainerError as err:
            elapsed = round((time.perf_counter() - t0) * 1000, 2)
            logs = (err.stderr or b"").decode("utf-8", errors="replace")
            return SandboxResult(
                passed=False,
                exit_code=err.exit_status,
                logs=logs.strip(),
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
