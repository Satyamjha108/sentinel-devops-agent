from __future__ import annotations

import hashlib
import math
import re
import time
from collections import Counter
from dataclasses import dataclass

_TOKEN_RE = re.compile(r"[a-z0-9_]+")


def _cosine(a: Counter[str], b: Counter[str]) -> float:
    if not a or not b:
        return 0.0
    shared = set(a) & set(b)
    if not shared:
        return 0.0
    dot = sum(a[k] * b[k] for k in shared)
    na = math.sqrt(sum(v * v for v in a.values()))
    nb = math.sqrt(sum(v * v for v in b.values()))
    return dot / (na * nb) if na and nb else 0.0


@dataclass
class CacheEntry:
    key_hash: str
    tokens: Counter[str]
    response: dict
    created_at: float


class SemanticCache:
    """In-memory semantic + exact-hash cache for code review results."""

    def __init__(self, similarity_threshold: float = 0.92, ttl_seconds: float = 1800.0) -> None:
        self.similarity_threshold = similarity_threshold
        self.ttl_seconds = ttl_seconds
        self._entries: dict[str, CacheEntry] = {}
        self.hits = 0
        self.misses = 0

    def get(self, key_text: str) -> dict | None:
        now = time.monotonic()
        h = hashlib.sha256(key_text.encode("utf-8")).hexdigest()
        entry = self._entries.get(h)
        if entry and (now - entry.created_at) <= self.ttl_seconds:
            self.hits += 1
            return entry.response

        q_tokens = Counter(_TOKEN_RE.findall(key_text.lower()))
        for item in self._entries.values():
            if (now - item.created_at) <= self.ttl_seconds and _cosine(q_tokens, item.tokens) >= self.similarity_threshold:
                self.hits += 1
                return item.response

        self.misses += 1
        return None

    def set(self, key_text: str, response: dict) -> None:
        h = hashlib.sha256(key_text.encode("utf-8")).hexdigest()
        tokens = Counter(_TOKEN_RE.findall(key_text.lower()))
        self._entries[h] = CacheEntry(key_hash=h, tokens=tokens, response=response, created_at=time.monotonic())

    @property
    def hit_rate(self) -> float:
        total = self.hits + self.misses
        return round(self.hits / total, 3) if total else 0.0


semantic_cache = SemanticCache()
