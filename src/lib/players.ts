import { sql } from "./db";
import type { AdminPlayerRow, Player, SessionPlayer, Wallet } from "./types";

/** Seen within this window counts as online in the admin panel. */
export const ONLINE_WINDOW_MS = 90_000;

function toNumber(value: string | number): number {
  return typeof value === "number" ? value : Number(value);
}

function isOnline(lastSeenAt: string | null | undefined): boolean {
  if (!lastSeenAt) return false;
  const ts = Date.parse(lastSeenAt);
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts <= ONLINE_WINDOW_MS;
}

export function toWallet(player: Player): Wallet {
  return {
    stars: toNumber(player.stars_balance),
    ton: toNumber(player.ton_balance),
  };
}

export function toSessionPlayer(player: Player, demo: boolean): SessionPlayer {
  return {
    id: player.id,
    displayName: player.display_name,
    username: player.username,
    telegramId: player.telegram_id == null ? null : Number(player.telegram_id),
    demo,
    wallet: toWallet(player),
  };
}

export async function getPlayer(id: string): Promise<Player | null> {
  const rows = await sql<Player>("select * from players where id = $1", [id]);
  return rows[0] ?? null;
}

export async function touchLastSeen(playerId: string): Promise<void> {
  await sql(`update players set last_seen_at = now() where id = $1`, [playerId]);
}

export async function listPlayersForAdmin(limit = 200): Promise<AdminPlayerRow[]> {
  const rows = await sql<Player>(
    `select * from players
     order by coalesce(last_seen_at, updated_at) desc nulls last
     limit $1`,
    [Math.min(Math.max(limit, 1), 500)],
  );
  return rows.map((row) => ({
    id: row.id,
    telegramId: row.telegram_id == null ? null : Number(row.telegram_id),
    username: row.username,
    displayName: row.display_name,
    stars: toNumber(row.stars_balance),
    ton: toNumber(row.ton_balance),
    online: isOnline(row.last_seen_at),
    blocked: row.blocked === true,
    lastSeenAt: row.last_seen_at ?? null,
  }));
}

export async function upsertTelegramPlayer(input: {
  telegramId: number;
  username?: string;
  displayName: string;
  photoUrl?: string;
}): Promise<Player & { inserted: boolean }> {
  const id = `tg_${input.telegramId}`;
  const rows = await sql<Player & { inserted: boolean }>(
    `insert into players (id, telegram_id, username, display_name, stars_balance, ton_balance, photo_url)
     values ($1, $2, $3, $4, 50, 1, $5)
     on conflict (telegram_id) do update set
       username = excluded.username,
       display_name = excluded.display_name,
       photo_url = excluded.photo_url,
       updated_at = now()
     returning *, (xmax = 0) as inserted`,
    [
      id,
      input.telegramId,
      input.username ?? null,
      input.displayName,
      input.photoUrl?.startsWith("https://") ? input.photoUrl : null,
    ],
  );
  return rows[0];
}

export async function createDemoPlayer(displayName = "Гость"): Promise<Player> {
  const id = `demo_${crypto.randomUUID().replace(/-/g, "")}`;
  const rows = await sql<Player>(
    `insert into players (id, telegram_id, username, display_name, stars_balance, ton_balance)
     values ($1, null, null, $2, 100, 2)
     returning *`,
    [id, displayName],
  );
  return rows[0];
}

export async function creditBalance(
  playerId: string,
  currency: "stars" | "ton",
  amount: number,
  kind: string,
  meta: Record<string, unknown> = {},
): Promise<Player> {
  if (!(amount > 0)) throw new Error("amount_must_be_positive");
  const column = currency === "stars" ? "stars_balance" : "ton_balance";
  const rows = await sql<Player>(
    `update players
     set ${column} = ${column} + $2, updated_at = now()
     where id = $1
     returning *`,
    [playerId, amount],
  );
  if (!rows[0]) throw new Error("player_not_found");
  await sql(
    `insert into ledger (player_id, currency, amount, kind, meta)
     values ($1, $2, $3, $4, $5::jsonb)`,
    [playerId, currency, amount, kind, JSON.stringify(meta)],
  );
  return rows[0];
}

/** Absolute balance set (admin / exchange panel). */
export async function setBalances(
  playerId: string,
  input: { stars?: number; ton?: number },
  meta: Record<string, unknown> = {},
): Promise<Player> {
  if (input.stars == null && input.ton == null) {
    throw new Error("nothing_to_set");
  }
  if (input.stars != null && (!Number.isFinite(input.stars) || input.stars < 0)) {
    throw new Error("bad_stars");
  }
  if (input.ton != null && (!Number.isFinite(input.ton) || input.ton < 0)) {
    throw new Error("bad_ton");
  }

  const before = await getPlayer(playerId);
  if (!before) throw new Error("player_not_found");

  const stars = input.stars != null ? input.stars : toNumber(before.stars_balance);
  const ton = input.ton != null ? input.ton : toNumber(before.ton_balance);

  const rows = await sql<Player>(
    `update players
     set stars_balance = $2, ton_balance = $3, updated_at = now()
     where id = $1
     returning *`,
    [playerId, stars, ton],
  );
  if (!rows[0]) throw new Error("player_not_found");

  const dStars = stars - toNumber(before.stars_balance);
  const dTon = ton - toNumber(before.ton_balance);
  if (dStars !== 0) {
    await sql(
      `insert into ledger (player_id, currency, amount, kind, meta)
       values ($1, 'stars', $2, 'admin_set', $3::jsonb)`,
      [playerId, dStars, JSON.stringify(meta)],
    );
  }
  if (dTon !== 0) {
    await sql(
      `insert into ledger (player_id, currency, amount, kind, meta)
       values ($1, 'ton', $2, 'admin_set', $3::jsonb)`,
      [playerId, dTon, JSON.stringify(meta)],
    );
  }
  return rows[0];
}

export async function debitBalance(
  playerId: string,
  currency: "stars" | "ton",
  amount: number,
): Promise<Player> {
  if (!(amount > 0)) throw new Error("amount_must_be_positive");
  const column = currency === "stars" ? "stars_balance" : "ton_balance";
  const rows = await sql<Player>(
    `update players
     set ${column} = ${column} - $2, updated_at = now()
     where id = $1 and ${column} >= $2
     returning *`,
    [playerId, amount],
  );
  if (!rows[0]) throw new Error("insufficient_balance");
  return rows[0];
}

export async function settleCaseOpen(input: {
  playerId: string;
  caseId: string;
  price: number;
  opens: {
    /** TON credited to the wallet (0 when the prize is a gift). */
    creditTon: number;
    /** Prize value in TON for stats (gift floor or TON amount). */
    prizeValue: number;
    result: Record<string, unknown>;
  }[];
}): Promise<Player> {
  // all of them are paid for in one step, so a short balance opens none
  let player = await debitBalance(input.playerId, "ton", input.price * input.opens.length);
  for (const open of input.opens) {
    if (open.creditTon > 0) {
      player = await creditBalance(input.playerId, "ton", open.creditTon, "case_prize", {
        caseId: input.caseId,
      });
    }
    await sql(
      `insert into bets (player_id, game, currency, stake, payout, result)
       values ($1, $2, 'ton', $3, $4, $5::jsonb)`,
      [
        input.playerId,
        `case_${input.caseId}`,
        input.price,
        open.prizeValue,
        JSON.stringify(open.result),
      ],
    );
    await sql(
      `insert into ledger (player_id, currency, amount, kind, meta)
       values ($1, 'ton', $2, 'case_open', $3::jsonb)`,
      [
        input.playerId,
        -input.price,
        JSON.stringify({ caseId: input.caseId, prizeValue: open.prizeValue }),
      ],
    );
  }
  return player;
}

export async function settleBet(input: {
  playerId: string;
  game: string;
  currency: "stars" | "ton";
  stake: number;
  payout: number;
  result: Record<string, unknown>;
}): Promise<Player> {
  let player = await debitBalance(input.playerId, input.currency, input.stake);
  if (input.payout > 0) {
    player = await creditBalance(input.playerId, input.currency, input.payout, "payout", {
      game: input.game,
    });
  }
  await sql(
    `insert into bets (player_id, game, currency, stake, payout, result)
     values ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      input.playerId,
      input.game,
      input.currency,
      input.stake,
      input.payout,
      JSON.stringify(input.result),
    ],
  );
  await sql(
    `insert into ledger (player_id, currency, amount, kind, meta)
     values ($1, $2, $3, 'bet', $4::jsonb)`,
    [
      input.playerId,
      input.currency,
      -input.stake,
      JSON.stringify({ game: input.game, payout: input.payout }),
    ],
  );
  return player;
}
