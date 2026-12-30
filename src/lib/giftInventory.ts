/** Server-side gift inventory (source of truth for ownership). */

import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { giftTonPrice } from "@/lib/upgradeOdds";
import { GIFT_COLLECTIONS, giftImageUrl } from "@/lib/telegramGifts";

export type GiftRow = {
  id: string;
  player_id: string;
  slug: string;
  name: string;
  model: string;
  nft_id: number;
  image_url: string;
  multiplier: string | number;
  source: string;
  sellable: boolean;
  created_at: string | Date;
  removed_at: string | Date | null;
};

export type GiftDto = {
  id: string;
  slug: string;
  name: string;
  model: string;
  nftId: number;
  imageUrl: string;
  multiplier: number;
  claimedAt: number;
  sellable: boolean;
};

export function toGiftDto(row: GiftRow): GiftDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    model: row.model,
    nftId: Number(row.nft_id),
    imageUrl: row.image_url,
    multiplier: Number(row.multiplier),
    claimedAt: new Date(row.created_at).getTime(),
    sellable: row.sellable,
  };
}

const STARTERS = [
  { slug: "scaredcat", name: "Scared Cat", model: "Midnight", nftId: 182, multiplier: 2.7 },
  { slug: "homemadecake", name: "Homemade Cake", model: "Cherry Kiss", nftId: 88, multiplier: 1.4 },
  { slug: "lootbag", name: "Loot Bag", model: "Lucky", nftId: 64, multiplier: 1.8 },
  { slug: "nekohelmet", name: "Neko Helmet", model: "Meow", nftId: 128, multiplier: 2.1 },
];

export async function grantGift(
  playerId: string,
  input: {
    slug: string;
    name: string;
    model: string;
    nftId: number;
    multiplier: number;
    source: string;
    sellable: boolean;
    id?: string;
  },
): Promise<GiftDto> {
  const id = input.id ?? `g_${randomUUID()}`;
  const rows = await sql<GiftRow>(
    `insert into player_gifts
       (id, player_id, slug, name, model, nft_id, image_url, multiplier, source, sellable)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     on conflict (id) do update set id = player_gifts.id
     returning *`,
    [
      id,
      playerId,
      input.slug,
      input.name,
      input.model,
      input.nftId,
      giftImageUrl(input.slug, input.nftId, "large"),
      input.multiplier,
      input.source,
      input.sellable,
    ],
  );
  return toGiftDto(rows[0]!);
}

/** Starter set is granted exactly once per player and is bound (not sellable). */
export async function ensureStarterGifts(playerId: string): Promise<void> {
  const marked = await sql<{ key: string }>(
    `insert into app_kv (key, value, updated_at) values ($1, '1', now())
     on conflict (key) do nothing
     returning key`,
    [`gift_starters:${playerId}`],
  );
  if (!marked[0]) return;
  for (const s of STARTERS) {
    await grantGift(playerId, {
      ...s,
      id: `starter:${playerId}:${s.slug}`,
      source: "starter",
      sellable: false,
    });
  }
}

export async function listGifts(playerId: string): Promise<GiftDto[]> {
  const rows = await sql<GiftRow>(
    `select * from player_gifts
     where player_id = $1 and removed_at is null
     order by created_at desc, id
     limit 200`,
    [playerId],
  );
  return rows.map(toGiftDto);
}

export async function getOwnedGift(playerId: string, giftId: string): Promise<GiftRow | null> {
  const rows = await sql<GiftRow>(
    `select * from player_gifts where id = $1 and player_id = $2 and removed_at is null`,
    [giftId, playerId],
  );
  return rows[0] ?? null;
}

/** Atomically remove one owned gift; null when it is already gone. */
export async function takeGift(playerId: string, giftId: string): Promise<GiftRow | null> {
  const rows = await sql<GiftRow>(
    `update player_gifts set removed_at = now()
     where id = $1 and player_id = $2 and removed_at is null
     returning *`,
    [giftId, playerId],
  );
  return rows[0] ?? null;
}

/** Remove all of these owned gifts, or none of them: null when any is already gone. */
export async function takeGifts(playerId: string, giftIds: string[]): Promise<GiftRow[] | null> {
  const rows = await sql<GiftRow>(
    `update player_gifts set removed_at = now()
     where id = any($1::text[]) and player_id = $2 and removed_at is null
     returning *`,
    [giftIds, playerId],
  );
  if (rows.length === giftIds.length) return rows;
  for (const row of rows) await restoreGift(row.id);
  return null;
}

export async function restoreGift(giftId: string): Promise<void> {
  await sql(`update player_gifts set removed_at = null where id = $1`, [giftId]);
}

export function giftValueTon(
  row: Pick<GiftRow, "slug" | "multiplier">,
  floors: Record<string, number>,
): number {
  return giftTonPrice(row.slug, Number(row.multiplier), floors);
}

export function findCollection(slug: string) {
  return GIFT_COLLECTIONS.find((c) => c.slug === slug) ?? null;
}
