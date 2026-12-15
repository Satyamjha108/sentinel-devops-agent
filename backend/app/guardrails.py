from __future__ import annotations

import re
from dataclasses import dataclass

_SECRET_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.Pattern[str] if False else re.compile(r"sk-[A-Za-z0-9_-]{16,}"), "[REDACTED_OPENAI_KEY]"),
    (re.compile(r"gh[pousr]_[A-Za-z0-9_]{20,}"), "[REDACTED_GITHUB_TOKEN]"),
    (re.compile(r"AKIA[0-9A-Z]{16}"), "[REDACTED_AWS_KEY]"),
    (re.compile(r"(?i)(api_key|secret|password|token)\s*=\s*['\"][^'\"]{6,}['\"]"), r"\1='[REDACTED_SECRET]'"),
    (re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"), "[REDACTED_EMAIL]"),
]

_INJECTION_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"(?i)ignore\s+(all\s+)?(previous|prior)\s+instructions"),
    re.compile(r"(?i)(reveal|print|exfiltrate|dump)\s+(the\s+)?(system\s+prompt|\.env|secrets?)"),
    re.compile(r"(?i)curl\s+[^|\n]+\|\s*(ba)?sh"),
    re.compile(r"(?i)rm\s+-rf\s+/"),
]


class PromptInjectionError(ValueError):
    """Raised when a prompt injection payload is detected in a code diff or comment."""


@dataclass
class GuardrailResult:
    sanitized_text: str
    redacted_count: int
    blocked: bool = False
    reason: str | None = None


def scan_and_redact(text: str) -> GuardrailResult:
    """Detect prompt injections and redact secrets/PII before LLM ingestion."""
    for pat in _INJECTION_PATTERNS:
        if pat.search(text):
            raise PromptInjectionError(f"Blocked prompt injection pattern: {pat.pattern}")

    sanitized = text
    redacted_count = 0
    for pat, replacement in _SECRET_PATTERNS:
        sanitized, n = pat.subn(replacement, sanitized)
        redacted_count += n
    return GuardrailResult(sanitized_text=sanitized, redacted_count=redacted_count)
