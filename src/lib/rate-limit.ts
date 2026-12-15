type Bucket = { count: number; resetAt: number };

const cache = globalThis as unknown as { rateBuckets?: Map<string, Bucket> };
cache.rateBuckets ??= new Map();

/** Simple in-memory fixed window limiter (per server instance). */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const buckets = cache.rateBuckets!;
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }
  if (current.count >= limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
  }
  current.count += 1;
  return { ok: true };
}

export function clientKey(request: Request, suffix: string): string {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = fwd || request.headers.get("x-real-ip") || "unknown";
  return `${suffix}:${ip}`;
}

type LockState = { fails: number; lockedUntil: number };

const lockCache = globalThis as unknown as { adminPinLocks?: Map<string, LockState> };
lockCache.adminPinLocks ??= new Map();

/** Global (or keyed) failure lockout — shared across accounts on this instance. */
export function checkLockout(
  key: string,
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const state = lockCache.adminPinLocks!.get(key);
  if (!state) return { ok: true };
  if (state.lockedUntil > now) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((state.lockedUntil - now) / 1000)) };
  }
  return { ok: true };
}

export function recordAuthFailure(
  key: string,
  maxFails: number,
  lockoutMs: number,
): { locked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const locks = lockCache.adminPinLocks!;
  const prev = locks.get(key);
  if (prev && prev.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((prev.lockedUntil - now) / 1000)),
    };
  }
  const fails = (prev && prev.lockedUntil <= now ? 0 : prev?.fails ?? 0) + 1;
  if (fails >= maxFails) {
    locks.set(key, { fails: 0, lockedUntil: now + lockoutMs });
    return { locked: true, retryAfterSec: Math.max(1, Math.ceil(lockoutMs / 1000)) };
  }
  locks.set(key, { fails, lockedUntil: 0 });
  return { locked: false, retryAfterSec: 0 };
}

export function clearAuthFailures(key: string) {
  lockCache.adminPinLocks!.delete(key);
}
