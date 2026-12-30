/** Who may use the mini app: the operators always, everyone else only while it is open and they are not blocked. */

import { isAdminTelegramId } from "@/lib/admin";
import { sql } from "@/lib/db";

const KEY = "app:access";
/** Instances read the switch from the database at most this often. */
const TTL_MS = 5000;

let cached: { open: boolean; at: number } | null = null;

/** The operator's switch wins; before it was ever used, APP_OPEN=1 decides. */
export async function appIsOpen(): Promise<boolean> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.open;
  const rows = await sql<{ value: string }>(`select value from app_kv where key = $1`, [KEY]);
  const stored = rows[0]?.value;
  const open = stored === "open" ? true : stored === "closed" ? false : process.env.APP_OPEN?.trim() === "1";
  cached = { open, at: Date.now() };
  return open;
}

export async function setAppOpen(open: boolean): Promise<void> {
  await sql(
    `insert into app_kv (key, value, updated_at) values ($1, $2, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [KEY, open ? "open" : "closed"],
  );
  cached = { open, at: Date.now() };
}

export type Access = "ok" | "closed" | "blocked";

export async function accessFor(telegramId: number | null, blocked: boolean): Promise<Access> {
  if (isAdminTelegramId(telegramId)) return "ok";
  if (blocked) return "blocked";
  return (await appIsOpen()) ? "ok" : "closed";
}

export type BlockResult = "ok" | "not_found" | "operator";

/** Operators cannot be blocked, so a slip of the finger cannot lock the owner out. */
export async function setBlocked(playerId: string, blocked: boolean): Promise<BlockResult> {
  const rows = await sql<{ telegram_id: string | null }>(`select telegram_id from players where id = $1`, [playerId]);
  if (!rows[0]) return "not_found";
  if (isAdminTelegramId(rows[0].telegram_id == null ? null : Number(rows[0].telegram_id))) return "operator";
  await sql(`update players set blocked = $2, updated_at = now() where id = $1`, [playerId, blocked]);
  return "ok";
}
