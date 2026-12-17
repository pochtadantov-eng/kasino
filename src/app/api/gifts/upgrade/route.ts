import { randomInt } from "node:crypto";
import { isOperator } from "@/lib/admin";
import { getAdminLuck } from "@/lib/adminLuck";
import { requirePlayer } from "@/lib/auth";
import { fetchGiftFloors } from "@/lib/giftFloors";
import {
  findCollection,
  getOwnedGift,
  giftValueTon,
  grantGift,
  restoreGift,
  takeGift,
} from "@/lib/giftInventory";
import { rateLimit } from "@/lib/rate-limit";
import {
  clampChance,
  greenSector,
  giftTonPrice,
  inGreenZone,
  UPGRADE_HOUSE,
  upgradeTargetAllowed,
} from "@/lib/upgradeOdds";

const TIER_FALLBACK_MULT = { common: 1.6, mid: 4.2, rare: 12 } as const;

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`gift-upgrade:${auth.player.id}`, 40, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    sourceId?: string;
    targetSlug?: string;
    targetModel?: string;
    targetNftId?: number;
  } | null;

  const sourceId = typeof body?.sourceId === "string" ? body.sourceId.trim() : "";
  const collection = findCollection(String(body?.targetSlug ?? "").toLowerCase());
  if (!sourceId || !collection) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const source = await getOwnedGift(auth.player.id, sourceId);
  if (!source) return Response.json({ error: "gift_not_found" }, { status: 404 });

  const floors = await fetchGiftFloors();
  const sourceTon = giftValueTon(source, floors.bySlug);
  const targetMult = TIER_FALLBACK_MULT[collection.tier];
  const targetTon = giftTonPrice(collection.slug, targetMult, floors.bySlug);
  if (!upgradeTargetAllowed(sourceTon, targetTon)) {
    return Response.json({ error: "bad_target" }, { status: 400 });
  }

  const chance = clampChance((sourceTon / targetTon) * UPGRADE_HOUSE * 100);
  const forceWin =
    isOperator({ telegramId: auth.player.telegramId, demo: auth.demo }) &&
    (await getAdminLuck(auth.player.id)).upgradeForceWin;

  const taken = await takeGift(auth.player.id, sourceId);
  if (!taken) return Response.json({ error: "gift_not_found" }, { status: 404 });

  const { start, end } = greenSector(chance);
  const land = forceWin
    ? start + ((end - start) * randomInt(12, 88)) / 100
    : randomInt(0, 360_000) / 1000;
  const win = forceWin || inGreenZone(land, chance);

  let prize = null;
  if (win) {
    const model = collection.models.includes(String(body?.targetModel))
      ? String(body?.targetModel)
      : collection.models[randomInt(0, collection.models.length)]!;
    const rawNft = Number(body?.targetNftId);
    const nftId =
      Number.isInteger(rawNft) && rawNft >= 1 && rawNft <= collection.maxId
        ? rawNft
        : 1 + randomInt(0, Math.min(collection.maxId, 400));
    try {
      prize = await grantGift(auth.player.id, {
        slug: collection.slug,
        name: collection.name,
        model,
        nftId,
        multiplier: Math.max(0.01, Number((targetTon / 10).toFixed(4))),
        source: "upgrade",
        sellable: source.sellable,
      });
    } catch (error) {
      await restoreGift(sourceId).catch(() => undefined);
      const message = error instanceof Error ? error.message : "upgrade_failed";
      return Response.json({ error: message }, { status: 500 });
    }
  }

  return Response.json({
    win,
    land,
    chance,
    sourceTon,
    targetTon,
    prize,
  });
}
