"""Простий ліміт запитів: не більше `limit` за `window` секунд з однієї адреси."""
import time

from django.core.cache import cache


def allow(key, limit, window):
    now = time.time()
    hits = [t for t in cache.get(key, []) if now - t < window]
    if len(hits) >= limit:
        cache.set(key, hits, window)
        return False
    hits.append(now)
    cache.set(key, hits, window)
    return True
