"""
Lightweight security utilities for TripEX backend:
- In-memory sliding-window rate limiter per client IP
- Input sanitization to mitigate prompt injection & oversized payloads
- Strict photo reference validation to prevent SSRF/path traversal
- Allowed CORS origins configuration
"""

from collections import defaultdict, deque
import os
import re
import time
from typing import Deque, Dict, List

from fastapi import HTTPException, Request

# Matches Places API (New) photo resource names or legacy photo references
_NEW_PHOTO_REF_RE = re.compile(r"^places/[A-Za-z0-9_-]{5,128}/photos/[A-Za-z0-9_-]{5,256}$")
_LEGACY_PHOTO_REF_RE = re.compile(r"^[A-Za-z0-9_-]{20,512}$")


def sanitize_text(value: str, max_len: int = 120) -> str:
    """Strip control characters, collapse whitespace, and bound length."""
    if not value:
        return ""
    cleaned = re.sub(r"[\x00-\x1f\x7f]+", " ", str(value))
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:max_len]


def is_valid_photo_ref(ref: str) -> bool:
    """Validate Google Places photo reference to prevent SSRF or path traversal."""
    if not ref or ".." in ref or "?" in ref or "#" in ref:
        return False
    return bool(_NEW_PHOTO_REF_RE.match(ref) or _LEGACY_PHOTO_REF_RE.match(ref))


def get_allowed_origins() -> List[str]:
    """Return allowed CORS origins from env or safe defaults."""
    raw = os.environ.get("ALLOWED_ORIGINS", "").strip()
    if raw:
        return [o.strip() for o in raw.split(",") if o.strip()]

    origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:4173",
    ]
    frontend_url = os.environ.get("FRONTEND_URL", "").strip()
    if frontend_url:
        origins.append(frontend_url.rstrip("/"))
    return origins


class SlidingWindowRateLimiter:
    """Simple per-IP sliding-window rate limiter (zero external dependencies)."""

    def __init__(self, max_requests: int, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def _client_ip(self, request: Request) -> str:
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
        return request.client.host if request.client else "unknown"

    def check(self, request: Request) -> None:
        now = time.monotonic()
        ip = self._client_ip(request)
        bucket = self._hits[ip]
        cutoff = now - self.window_seconds

        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

        if len(bucket) >= self.max_requests:
            retry_after = max(1, int(self.window_seconds - (now - bucket[0])))
            raise HTTPException(
                status_code=429,
                detail="Rate limit exceeded. Please wait before trying again.",
                headers={"Retry-After": str(retry_after)},
            )

        bucket.append(now)

        # Keep memory bounded if many distinct IPs appear
        if len(self._hits) > 2000:
            stale = [k for k, v in self._hits.items() if not v or v[-1] <= cutoff]
            for k in stale:
                del self._hits[k]
