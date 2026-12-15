import { adminPinConfigured, grantAdminSession, verifyAdminPinAttempt } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  if (auth.demo || auth.player.telegramId == null) {
    return Response.json({ error: "forbidden", ok: false }, { status: 403 });
  }

  if (!adminPinConfigured()) {
    return Response.json({ error: "pin_not_configured", ok: false }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as { pin?: string } | null;
  const attempt = verifyAdminPinAttempt(request, body?.pin);
  if (!attempt.ok) {
    return Response.json(
      {
        error: attempt.error,
        ok: false,
        retryAfterSec: attempt.retryAfterSec,
      },
      {
        status: attempt.status,
        headers:
          attempt.retryAfterSec != null
            ? { "retry-after": String(attempt.retryAfterSec) }
            : undefined,
      },
    );
  }

  grantAdminSession(auth.player.id);
  return Response.json({ ok: true }, { headers: { "cache-control": "private, no-store" } });
}
