import { adminPinFromRequest, isOperator } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { listPlayersForAdmin, ONLINE_WINDOW_MS } from "@/lib/players";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  if (
    !isOperator({
      telegramId: auth.player.telegramId,
      pin: adminPinFromRequest(request),
      demo: auth.demo,
    })
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const limited = rateLimit(`admin-players:${auth.player.id}`, 30, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const players = await listPlayersForAdmin();
  return Response.json(
    {
      players,
      onlineWindowSec: Math.round(ONLINE_WINDOW_MS / 1000),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
