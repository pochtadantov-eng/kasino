import { isAdminTelegramId } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { getStarsTonRate } from "@/lib/rates";
import { rateLimit } from "@/lib/rate-limit";

export async function GET() {
  const limited = rateLimit("rates-public", 60, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const rate = await getStarsTonRate();
  const auth = await requirePlayer();
  const isAdmin = auth.ok && isAdminTelegramId(auth.player.telegramId);
  return Response.json({
    rate,
    canSetBalance: isAdmin,
    isAdmin,
  });
}
