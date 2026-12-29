/** Server-side withdrawal requests: a requested gift leaves the inventory until sent or returned. */

import { randomInt, randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import {
  WITHDRAW_MAX_MINUTES,
  WITHDRAW_MIN_MINUTES,
  type AdminWithdrawal,
  type Withdrawal,
} from "@/lib/withdrawTime";

type Row = {
  id: string;
  wait_minutes: number;
  status: Withdrawal["status"];
  created_at: string | Date;
  slug: string;
  name: string;
  nft_id: number;
  image_url: string;
  username: string | null;
  display_name: string;
  telegram_id: string | number | null;
};

const SELECT = `select w.id, w.wait_minutes, w.status, w.created_at, g.slug, g.name, g.nft_id, g.image_url,
         p.username, p.display_name, p.telegram_id
  from gift_withdrawals w
  join player_gifts g on g.id = w.gift_id
  join players p on p.id = w.player_id`;

function toAdminDto(row: Row): AdminWithdrawal {
  const due = new Date(row.created_at).getTime() + Number(row.wait_minutes) * 60_000;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    nftId: Number(row.nft_id),
    imageUrl: row.image_url,
    waitMinutes: Number(row.wait_minutes),
    status: row.status,
    minutesLeft: Math.ceil((due - Date.now()) / 60_000),
    username: row.username,
    displayName: row.display_name,
    telegramId: row.telegram_id == null ? null : Number(row.telegram_id),
  };
}

/** Takes the gift and files the request in one statement; null when it is already gone. */
export async function requestWithdrawal(
  playerId: string,
  giftId: string,
): Promise<AdminWithdrawal | null> {
  const id = `w_${randomUUID()}`;
  const created = await sql<{ id: string }>(
    `with taken as (
       update player_gifts set removed_at = now()
       where id = $1 and player_id = $2 and removed_at is null
       returning id, player_id
     )
     insert into gift_withdrawals (id, player_id, gift_id, wait_minutes)
     select $3, player_id, id, $4 from taken
     returning id`,
    [giftId, playerId, id, randomInt(WITHDRAW_MIN_MINUTES, WITHDRAW_MAX_MINUTES + 1)],
  );
  if (!created[0]) return null;
  const rows = await sql<Row>(`${SELECT} where w.id = $1`, [id]);
  return toAdminDto(rows[0]!);
}

/** Every request of one player, closed ones included. */
export async function listPlayerWithdrawals(playerId: string): Promise<Withdrawal[]> {
  const rows = await sql<Row>(`${SELECT} where w.player_id = $1 order by w.created_at desc limit 100`, [
    playerId,
  ]);
  return rows.map(toAdminDto).map(toPlayerDto);
}

/** Oldest first: that is the order they should be sent in. */
export async function listOpenWithdrawals(): Promise<AdminWithdrawal[]> {
  const rows = await sql<Row>(`${SELECT} where w.status = 'pending' order by w.created_at limit 200`);
  return rows.map(toAdminDto);
}

/** A player sees the request itself, not the account fields the operator needs. */
export function toPlayerDto(w: AdminWithdrawal): Withdrawal {
  const { id, slug, name, nftId, imageUrl, waitMinutes, minutesLeft, status } = w;
  return { id, slug, name, nftId, imageUrl, waitMinutes, minutesLeft, status };
}

/** "sent" closes the request; "returned" also puts the gift back into the inventory. */
export async function closeWithdrawal(id: string, outcome: "sent" | "returned"): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `with closed as (
       update gift_withdrawals set status = $2, closed_at = now()
       where id = $1 and status = 'pending'
       returning id, gift_id
     ), back as (
       update player_gifts set removed_at = null
       where $3::boolean and id in (select gift_id from closed)
     )
     select id from closed`,
    [id, outcome, outcome === "returned"],
  );
  return Boolean(rows[0]);
}
