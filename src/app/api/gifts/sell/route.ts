import { isOperator } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { fetchGiftFloors } from "@/lib/giftFloors";
import { getOwnedGift, giftValueTon, restoreGift, takeGift } from "@/lib/giftInventory";
import { creditBalance, toSessionPlayer } from "@/lib/players";
import { rateLimit } from "@/lib/rate-limit";
import { sellPayout } from "@/lib/sellRate";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`gift-sell:${auth.player.id}`, 40, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const body = (await request.json().catch(() => null)) as { giftId?: string } | null;
  const giftId = typeof body?.giftId === "string" ? body.giftId.trim() : "";
  if (!giftId || giftId.length > 160) {
    return Response.json({ error: "bad_gift" }, { status: 400 });
  }

  const owned = await getOwnedGift(auth.player.id, giftId);
  if (!owned) return Response.json({ error: "gift_not_found" }, { status: 404 });

  const operator = isOperator({ telegramId: auth.player.telegramId, demo: auth.demo });
  if (!owned.sellable && !operator) {
    return Response.json({ error: "not_sellable" }, { status: 403 });
  }

  const floors = await fetchGiftFloors();
  const amount = sellPayout(giftValueTon(owned, floors.bySlug));
  if (!(amount > 0)) return Response.json({ error: "bad_amount" }, { status: 400 });

  const taken = await takeGift(auth.player.id, giftId);
  if (!taken) return Response.json({ error: "gift_not_found" }, { status: 404 });

  try {
    const player = await creditBalance(auth.player.id, "ton", amount, "gift_sell", {
      giftId,
      slug: owned.slug,
      amount,
    });
    return Response.json({ amount, player: toSessionPlayer(player, auth.demo) });
  } catch (error) {
    await restoreGift(giftId).catch(() => undefined);
    const message = error instanceof Error ? error.message : "sell_failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
