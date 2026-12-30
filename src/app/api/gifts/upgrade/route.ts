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
  takeGifts,
} from "@/lib/giftInventory";
import { sql } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import {
  clampChance,
  greenSector,
  giftTonPrice,
  inGreenZone,
  UPGRADE_HOUSE,
  UPGRADE_MAX_SOURCES,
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
    sourceIds?: unknown;
    /** A page opened before several could be staked still sends one. */
    sourceId?: string;
    targetSlug?: string;
    targetModel?: string;
    targetNftId?: number;
  } | null;

  const asked: unknown[] = Array.isArray(body?.sourceIds) ? body.sourceIds : [body?.sourceId];
  // the same gift twice would count twice towards the chance
  const sourceIds = [...new Set(asked.map((id) => (typeof id === "string" ? id.trim() : "")))];
  const collection = findCollection(String(body?.targetSlug ?? "").toLowerCase());
  if (!collection || sourceIds.includes("") || !sourceIds.length || sourceIds.length > UPGRADE_MAX_SOURCES) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const sources = await Promise.all(sourceIds.map((id) => getOwnedGift(auth.player.id, id)));
  const owned = sources.filter((g) => g !== null);
  if (owned.length !== sourceIds.length) return Response.json({ error: "gift_not_found" }, { status: 404 });

  const floors = await fetchGiftFloors();
  const sourceTon = owned.reduce((sum, gift) => sum + giftValueTon(gift, floors.bySlug), 0);
  const targetMult = TIER_FALLBACK_MULT[collection.tier];
  const targetTon = giftTonPrice(collection.slug, targetMult, floors.bySlug);
  if (!upgradeTargetAllowed(sourceTon, targetTon)) {
    return Response.json({ error: "bad_target" }, { status: 400 });
  }

  const chance = clampChance((sourceTon / targetTon) * UPGRADE_HOUSE * 100);
  const forceWin =
    isOperator({ telegramId: auth.player.telegramId, demo: auth.demo }) &&
    (await getAdminLuck(auth.player.id)).upgradeForceWin;

  const taken = await takeGifts(auth.player.id, sourceIds);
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
        // one bound starter gift in the stake binds the prize, or it could be laundered
        sellable: owned.every((gift) => gift.sellable),
      });
    } catch (error) {
      for (const id of sourceIds) await restoreGift(id).catch(() => undefined);
      const message = error instanceof Error ? error.message : "upgrade_failed";
      return Response.json({ error: message }, { status: 500 });
    }
  }

  await sql(
    `insert into upgrade_log (player_id, source_ton, target_ton, chance, win) values ($1, $2, $3, $4, $5)`,
    [auth.player.id, sourceTon, targetTon, chance, win],
  ).catch((error: unknown) => console.error("upgrade log failed", error));

  return Response.json({
    win,
    land,
    chance,
    sourceTon,
    targetTon,
    prize,
  });
}
