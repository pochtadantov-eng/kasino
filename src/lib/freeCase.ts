import { FREE_CASE_HOURS } from "@/lib/cases";
import { sql } from "@/lib/db";

const COOLDOWN_MS = FREE_CASE_HOURS * 3600 * 1000;

function key(playerId: string) {
  return `free_case:${playerId}`;
}

/** Milliseconds until this player may open the free case again; 0 when ready. */
export async function freeCaseWaitMs(playerId: string): Promise<number> {
  const rows = await sql<{ updated_at: string | Date }>(
    `select updated_at from app_kv where key = $1`,
    [key(playerId)],
  );
  if (!rows[0]) return 0;
  return Math.max(0, new Date(rows[0].updated_at).getTime() + COOLDOWN_MS - Date.now());
}

/** Takes today's opening. One statement, so two requests at once cannot both win it. */
export async function claimFreeCase(playerId: string): Promise<boolean> {
  const rows = await sql<{ key: string }>(
    `insert into app_kv (key, value, updated_at) values ($1, '1', now())
     on conflict (key) do update set updated_at = now()
       where app_kv.updated_at <= now() - make_interval(hours => $2)
     returning key`,
    [key(playerId), FREE_CASE_HOURS],
  );
  return rows.length > 0;
}

/** Gives the opening back when the prize could not be delivered. */
export async function releaseFreeCase(playerId: string): Promise<void> {
  await sql(`delete from app_kv where key = $1`, [key(playerId)]);
}
