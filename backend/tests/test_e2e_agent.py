from __future__ import annotations

from pathlib import Path

from app.workflow import run_autonomous_review


def test_e2e_agent_catches_bug_patches_and_verifies_in_sandbox(tmp_path: Path):
    (tmp_path / "stats.py").write_text(
        "def mean(values: list[float]) -> float:\n    return sum(values) / len(values)\n",
        encoding="utf-8",
    )
    (tmp_path / "test_stats.py").write_text(
        "from stats import mean\n\ndef test_empty_mean():\n    assert mean([]) == 0.0\n",
        encoding="utf-8",
    )

    result = run_autonomous_review(
        str(tmp_path),
        "Fix ZeroDivisionError in mean() when values is empty; contact dev@example.com",
    )

    assert result["tests_passed"] is True
    assert result["redacted_count"] == 1
    assert "--- a/stats.py" in result["unified_diff"]
    assert "+++ b/stats.py" in result["unified_diff"]
    assert "if values else 0.0" in result["unified_diff"]
    assert len(result["spans"]) >= 4
