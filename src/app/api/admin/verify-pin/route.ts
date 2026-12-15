import { adminPinConfigured, isValidAdminPin } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import {
  checkLockout,
  clearAuthFailures,
  clientKey,
  rateLimit,
  recordAuthFailure,
} from "@/lib/rate-limit";

const GLOBAL_LOCK_KEY = "admin-pin-global";
const MAX_GLOBAL_FAILS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  if (auth.demo || auth.player.telegramId == null) {
    return Response.json({ error: "forbidden", ok: false }, { status: 403 });
  }

  if (!adminPinConfigured()) {
    return Response.json({ error: "pin_not_configured", ok: false }, { status: 503 });
  }

  const locked = checkLockout(GLOBAL_LOCK_KEY);
  if (!locked.ok) {
    return Response.json(
      { error: "locked", ok: false, retryAfterSec: locked.retryAfterSec },
      { status: 429, headers: { "retry-after": String(locked.retryAfterSec) } },
    );
  }

  const ipLimited = rateLimit(clientKey(request, "admin-pin-ip"), 8, 60 * 1000);
  if (!ipLimited.ok) {
    return Response.json(
      { error: "rate_limited", ok: false, retryAfterSec: ipLimited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(ipLimited.retryAfterSec) } },
    );
  }

  const globalLimited = rateLimit("admin-pin-attempts-global", 30, 60 * 60 * 1000);
  if (!globalLimited.ok) {
    return Response.json(
      { error: "rate_limited", ok: false, retryAfterSec: globalLimited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(globalLimited.retryAfterSec) } },
    );
  }

  const body = (await request.json().catch(() => null)) as { pin?: string } | null;
  const ok = isValidAdminPin(body?.pin);
  if (!ok) {
    const fail = recordAuthFailure(GLOBAL_LOCK_KEY, MAX_GLOBAL_FAILS, LOCKOUT_MS);
    return Response.json(
      {
        error: fail.locked ? "locked" : "bad_pin",
        ok: false,
        retryAfterSec: fail.locked ? fail.retryAfterSec : undefined,
      },
      {
        status: fail.locked ? 429 : 403,
        headers: fail.locked ? { "retry-after": String(fail.retryAfterSec) } : undefined,
      },
    );
  }

  clearAuthFailures(GLOBAL_LOCK_KEY);
  return Response.json({ ok: true }, { headers: { "cache-control": "private, no-store" } });
}
