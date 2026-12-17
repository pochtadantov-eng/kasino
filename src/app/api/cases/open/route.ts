import { randomInt } from "node:crypto";
import { isOperator } from "@/lib/admin";
import { getAdminLuck, pickForcedCasePrize } from "@/lib/adminLuck";
import { requirePlayer } from "@/lib/auth";
import { buildCaseTable, getCase, rollPrize } from "@/lib/cases";
import { fetchGiftFloors } from "@/lib/giftFloors";
import { grantGift } from "@/lib/giftInventory";
import { settleCaseOpen, toSessionPlayer } from "@/lib/players";
import { rateLimit } from "@/lib/rate-limit";
import { GIFT_COLLECTIONS, pickExistingGiftNft } from "@/lib/telegramGifts";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`case:${auth.player.id}`, 40, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const body = (await request.json().catch(() => null)) as { caseId?: string } | null;
  const def = body?.caseId ? getCase(body.caseId) : null;
  if (!def) return Response.json({ error: "bad_case" }, { status: 400 });

  const floors = await fetchGiftFloors();
  const table = buildCaseTable(def, floors.bySlug);

  let prize = rollPrize(table, randomInt(0, 1_000_000_000) / 1_000_000_000);
  if (isOperator({ telegramId: auth.player.telegramId, demo: auth.demo })) {
    const luck = await getAdminLuck(auth.player.id);
    const forced = pickForcedCasePrize(table, luck.caseMode);
    if (forced) prize = forced;
  }

  let gift: {
    id?: string;
    slug: string;
    name: string;
    model: string;
    nftId: number;
    imageUrl: string;
    value: number;
  } | null = null;
  if (prize.kind === "gift" && prize.slug) {
    const collection = GIFT_COLLECTIONS.find((c) => c.slug === prize.slug);
    if (collection) {
      const model = collection.models[randomInt(0, collection.models.length)]!;
      const art = await pickExistingGiftNft(collection.slug, collection.maxId);
      gift = {
        slug: collection.slug,
        name: collection.name,
        model,
        nftId: art.nftId,
        imageUrl: art.imageUrl,
        value: prize.value,
      };
    }
  }

  try {
    const player = await settleCaseOpen({
      playerId: auth.player.id,
      caseId: def.id,
      price: def.price,
      creditTon: gift ? 0 : prize.value,
      prizeValue: prize.value,
      result: {
        prizeId: prize.id,
        kind: gift ? "gift" : "ton",
        value: prize.value,
        gift: gift ? { slug: gift.slug, model: gift.model, nftId: gift.nftId } : null,
      },
    });
    if (gift) {
      const owned = await grantGift(auth.player.id, {
        slug: gift.slug,
        name: gift.name,
        model: gift.model,
        nftId: gift.nftId,
        multiplier: Math.max(0.01, Math.round((gift.value / 10) * 10000) / 10000),
        source: "case",
        sellable: true,
      });
      gift.id = owned.id;
    }
    return Response.json({
      caseId: def.id,
      price: def.price,
      prize: {
        id: prize.id,
        kind: gift ? "gift" : "ton",
        value: prize.value,
        profit: prize.value > def.price,
        gift,
      },
      player: toSessionPlayer(player, auth.demo),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "case_failed";
    const status = message === "insufficient_balance" ? 400 : 500;
    return Response.json({ error: message }, { status });
  }
}
