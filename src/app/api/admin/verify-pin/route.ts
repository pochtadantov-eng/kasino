import { adminPinConfigured, isValidAdminPin } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  if (!adminPinConfigured()) {
    return Response.json({ error: "pin_not_configured", ok: false }, { status: 503 });
  }

  const limited = rateLimit(`admin-pin:${auth.player.id}`, 12, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", ok: false, retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const body = (await request.json().catch(() => null)) as { pin?: string } | null;
  const ok = isValidAdminPin(body?.pin);
  if (!ok) {
    return Response.json({ error: "bad_pin", ok: false }, { status: 403 });
  }

  return Response.json({ ok: true }, { headers: { "cache-control": "private, no-store" } });
}
