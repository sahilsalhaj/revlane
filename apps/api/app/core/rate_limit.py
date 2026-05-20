from collections import defaultdict, deque
from time import monotonic
from typing import Deque

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint

from app.core.config import get_settings


class InMemoryRateLimitMiddleware(BaseHTTPMiddleware):
    """Small local-first limiter. Use a Redis-backed limiter for multi-instance production."""

    def __init__(self, app) -> None:
        super().__init__(app)
        self._requests: dict[str, Deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        settings = get_settings()
        client = request.client.host if request.client else "unknown"
        now = monotonic()
        window_start = now - 60
        bucket = self._requests[client]

        while bucket and bucket[0] < window_start:
            bucket.popleft()

        if len(bucket) >= settings.rate_limit_per_minute:
            return Response("Rate limit exceeded", status_code=429)

        bucket.append(now)
        return await call_next(request)
