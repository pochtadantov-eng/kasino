import { sql } from "./db";
import type { Player, SessionPlayer, Wallet } from "./types";

function toNumber(value: string | number): number {
  return typeof value === "number" ? value : Number(value);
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

export async function upsertTelegramPlayer(input: {
  telegramId: number;
  username?: string;
  displayName: string;
}): Promise<Player> {
  const id = `tg_${input.telegramId}`;
  const rows = await sql<Player>(
    `insert into players (id, telegram_id, username, display_name, stars_balance, ton_balance)
     values ($1, $2, $3, $4, 50, 1)
     on conflict (telegram_id) do update set
       username = excluded.username,
       display_name = excluded.display_name,
       updated_at = now()
     returning *`,
    [id, input.telegramId, input.username ?? null, input.displayName],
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
