/** Server-only operator checks (never import from client components). */

import {
  checkLockout,
  clearAuthFailures,
  clientKey,
  rateLimit,
  recordAuthFailure,
} from "@/lib/rate-limit";

function envAdminIds(): Set<string> {
  const raw = process.env.ADMIN_TELEGRAM_IDS?.trim() || process.env.ADMIN_TELEGRAM_ID?.trim() || "";
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export function isAdminTelegramId(telegramId: number | null | undefined): boolean {
  if (telegramId == null || !Number.isFinite(telegramId)) return false;
  return envAdminIds().has(String(Math.trunc(telegramId)));
}

export function adminPinConfigured(): boolean {
  return Boolean(process.env.ADMIN_PIN?.trim());
}

export function isValidAdminPin(pin: string | null | undefined): boolean {
  const expected = process.env.ADMIN_PIN?.trim();
  if (!expected || typeof pin !== "string") return false;
  return pin.trim() === expected;
}

const ADMIN_PIN_LOCK_KEY = "admin-pin-global";
const MAX_GLOBAL_FAILS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const GRANT_TTL_MS = 30 * 60 * 1000;

type GrantStore = Map<string, number>;
const grantCache = globalThis as unknown as { adminGrants?: GrantStore };
grantCache.adminGrants ??= new Map();

export function grantAdminSession(playerId: string, ttlMs = GRANT_TTL_MS) {
  grantCache.adminGrants!.set(playerId, Date.now() + ttlMs);
}

export function revokeAdminSession(playerId: string) {
  grantCache.adminGrants!.delete(playerId);
}

export function hasAdminSession(playerId: string): boolean {
  const exp = grantCache.adminGrants!.get(playerId);
  if (exp == null) return false;
  if (exp <= Date.now()) {
    grantCache.adminGrants!.delete(playerId);
    return false;
  }
  return true;
}

/**
 * Telegram allowlist, or a short-lived grant issued only by /api/admin/verify-pin.
 * Raw ADMIN_PIN is never accepted on balance/player routes.
 */
export function isOperator(opts: {
  playerId: string;
  telegramId: number | null | undefined;
  demo?: boolean;
}): boolean {
  if (isAdminTelegramId(opts.telegramId)) return true;
  if (opts.demo) return false;
  if (opts.telegramId == null || !Number.isFinite(opts.telegramId)) return false;
  return hasAdminSession(opts.playerId);
}

/** Shared PIN verify + global lockout (only used by verify-pin). */
export function verifyAdminPinAttempt(
  request: Request,
  pin: string | null | undefined,
):
  | { ok: true }
  | { ok: false; status: number; error: string; retryAfterSec?: number } {
  const locked = checkLockout(ADMIN_PIN_LOCK_KEY);
  if (!locked.ok) {
    return { ok: false, status: 429, error: "locked", retryAfterSec: locked.retryAfterSec };
  }

  const ipLimited = rateLimit(clientKey(request, "admin-pin-ip"), 8, 60 * 1000);
  if (!ipLimited.ok) {
    return {
      ok: false,
      status: 429,
      error: "rate_limited",
      retryAfterSec: ipLimited.retryAfterSec,
    };
  }

  const globalLimited = rateLimit("admin-pin-attempts-global", 30, 60 * 60 * 1000);
  if (!globalLimited.ok) {
    return {
      ok: false,
      status: 429,
      error: "rate_limited",
      retryAfterSec: globalLimited.retryAfterSec,
    };
  }

  if (!isValidAdminPin(pin)) {
    const fail = recordAuthFailure(ADMIN_PIN_LOCK_KEY, MAX_GLOBAL_FAILS, LOCKOUT_MS);
    return {
      ok: false,
      status: fail.locked ? 429 : 403,
      error: fail.locked ? "locked" : "bad_pin",
      retryAfterSec: fail.locked ? fail.retryAfterSec : undefined,
    };
  }

  clearAuthFailures(ADMIN_PIN_LOCK_KEY);
  return { ok: true };
}
