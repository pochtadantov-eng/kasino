import { createDemoPlayer, toSessionPlayer } from "@/lib/players";
import { writeSession } from "@/lib/session";
import { starsPaymentsEnabled } from "@/lib/telegram";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  // Live Telegram bot mode: only Mini App auth, no anonymous demo accounts.
  if (starsPaymentsEnabled()) {
    return Response.json({ error: "demo_disabled" }, { status: 403 });
  }

  const limited = rateLimit(clientKey(request, "demo"), 10, 60 * 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

  const player = await createDemoPlayer("Гость");
  await writeSession({ playerId: player.id, demo: true });
  return Response.json(
    { player: toSessionPlayer(player, true) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
