import { requirePlayer } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fetchGiftFloors } from "@/lib/giftFloors";
import { creditBalance, toSessionPlayer } from "@/lib/players";
import { rateLimit } from "@/lib/rate-limit";
import { giftTonPrice } from "@/lib/upgradeOdds";

const MAX_SELL_TON = 20_000;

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

  const body = (await request.json().catch(() => null)) as {
    giftId?: string;
    slug?: string;
    multiplier?: number;
  } | null;

  const giftId = typeof body?.giftId === "string" ? body.giftId.trim() : "";
  const slug = typeof body?.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const multiplier = Number(body?.multiplier);

  if (!giftId || giftId.length > 120) {
    return Response.json({ error: "bad_gift" }, { status: 400 });
  }
  if (!slug || !/^[a-z0-9_-]{2,64}$/.test(slug)) {
    return Response.json({ error: "bad_slug" }, { status: 400 });
  }
  if (!Number.isFinite(multiplier) || multiplier <= 0 || multiplier > 500) {
    return Response.json({ error: "bad_multiplier" }, { status: 400 });
  }

  const existing = await sql<{ id: string }>(
    `select id::text as id from ledger
     where player_id = $1 and kind = 'gift_sell' and meta->>'giftId' = $2
     limit 1`,
    [auth.player.id, giftId],
  );
  if (existing[0]) {
    // Idempotent: return current wallet so the client can finish burning the gift.
    return Response.json(
      { error: "already_sold", player: auth.player, amount: 0 },
      { status: 409 },
    );
  }

  const floors = await fetchGiftFloors();
  const amount = giftTonPrice(slug, multiplier, floors.bySlug);
  if (!(amount > 0) || amount > MAX_SELL_TON) {
    return Response.json({ error: "bad_amount" }, { status: 400 });
  }

  try {
    const player = await creditBalance(auth.player.id, "ton", amount, "gift_sell", {
      giftId,
      slug,
      multiplier,
      amount,
    });
    return Response.json({
      amount,
      player: toSessionPlayer(player, auth.demo),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "sell_failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
