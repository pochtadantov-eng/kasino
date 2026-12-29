import { isAdminTelegramId } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { getStarsTonRate } from "@/lib/rates";
import { rateLimit } from "@/lib/rate-limit";
import { getStarsRate } from "@/lib/stars";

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
  const stars = await getStarsRate();
  return Response.json({
    rate,
    stars,
    canSetBalance: isAdmin,
    isAdmin,
  });
}
