import { sql } from "@/lib/db";
import { getStarsTonRate } from "@/lib/rates";
import type { Player } from "@/lib/types";

/** The player's balance is in TON; Stars are turned into TON as soon as they arrive. */

export type StarsRate = { tonPerStar: number; tonUsd: number; at: number };

const RATE_KEY = "stars_rate";
const RATE_TTL_MS = 12 * 60 * 60 * 1000;

/**
 * The Stars → TON rate, refreshed every 12 hours and shared by all instances.
 * While the price service is down the last real rate stays in force; null
 * means there has never been one, so nothing may be converted yet.
 */
export async function getStarsRate(): Promise<StarsRate | null> {
  const rows = await sql<{ value: string }>("select value from app_kv where key = $1", [RATE_KEY]);
  const stored = rows[0] ? (JSON.parse(rows[0].value) as StarsRate) : null;
  if (stored && Date.now() - stored.at < RATE_TTL_MS) return stored;

  const live = await getStarsTonRate();
  if (live.source === "fallback") return stored;
  const next: StarsRate = { tonPerStar: live.tonPerStar, tonUsd: live.tonUsd, at: Date.now() };
  await sql(
    `insert into app_kv (key, value, updated_at) values ($1, $2, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [RATE_KEY, JSON.stringify(next)],
  );
  return next;
}

/**
 * Moves the player's whole Stars balance into TON. Returns the updated player,
 * or null when there was nothing to move or no rate. Safe to call concurrently.
 */
export async function convertStars(playerId: string): Promise<Player | null> {
  const rate = await getStarsRate();
  if (!rate) return null;
  // One statement: the Stars can't disappear without the TON appearing.
  const rows = await sql<Player>(
    `with old as (
       select id, stars_balance from players
       where id = $1 and stars_balance > 0
       for update
     ), moved as (
       update players p
       set ton_balance = p.ton_balance + trunc(old.stars_balance * $2::numeric, 6),
           stars_balance = 0, updated_at = now()
       from old
       where p.id = old.id
       returning p.*, old.stars_balance as stars_converted
     ), logged as (
       insert into ledger (player_id, currency, amount, kind, meta)
       select id, 'ton', trunc(stars_converted * $2::numeric, 6), 'stars_convert',
              jsonb_build_object('stars', stars_converted, 'tonPerStar', $2::numeric, 'tonUsd', $3::numeric)
       from moved
     )
     select * from moved`,
    [playerId, rate.tonPerStar, rate.tonUsd],
  );
  return rows[0] ?? null;
}
