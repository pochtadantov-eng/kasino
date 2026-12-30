import { randomBytes, randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { REFERRAL_PERCENT, type AdminReferrer, type ReferralStats } from "@/lib/referralShared";

const PARAM = /^ref_([A-Za-z0-9_-]{4,32})$/;

/** The code inside a start parameter such as `ref_Ab12cd34`. */
export function parseRefParam(value: string | null | undefined): string | null {
  return PARAM.exec(value ?? "")?.[1] ?? null;
}

export async function getRefCode(playerId: string): Promise<string | null> {
  const rows = await sql<{ ref_code: string | null }>("select ref_code from players where id = $1", [playerId]);
  return rows[0]?.ref_code ?? null;
}

export async function createRefCode(playerId: string): Promise<string> {
  const rows = await sql<{ ref_code: string }>(
    "update players set ref_code = coalesce(ref_code, $2) where id = $1 returning ref_code",
    [playerId, randomBytes(6).toString("base64url")],
  );
  if (!rows[0]) throw new Error("player_not_found");
  return rows[0].ref_code;
}

/**
 * The bot saw `/start ref_...`. Kept until the account is made; a person who
 * already has one cannot be invited any more.
 */
export async function savePendingRef(telegramId: number, code: string): Promise<void> {
  await sql(
    `insert into app_kv (key, value, updated_at)
     select $1, $2, now() where not exists (select 1 from players where telegram_id = $3)
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [`ref_pending:${telegramId}`, code, telegramId],
  );
}

/** Called once, for an account that was just made. */
export async function bindNewPlayer(
  playerId: string,
  telegramId: number,
  startParam: string | null,
): Promise<void> {
  const pending = await sql<{ value: string }>("delete from app_kv where key = $1 returning value", [
    `ref_pending:${telegramId}`,
  ]);
  const code = parseRefParam(startParam) ?? pending[0]?.value;
  if (!code) return;
  await sql(
    `update players p set referrer_id = r.id
     from players r
     where p.id = $1 and p.referrer_id is null and r.ref_code = $2 and r.id <> p.id`,
    [playerId, code],
  );
}

/**
 * Writes the earning for every deposit that has none yet. Read from the ledger,
 * so no way of paying can be missed; Stars count at the rate they were turned
 * into TON. Safe to run as often as wanted.
 */
export async function syncReferralEarnings(): Promise<void> {
  await sql(
    `insert into referral_earnings (ledger_id, referrer_id, player_id, deposit_ton, amount, created_at)
     select d.id, d.referrer_id, d.player_id, d.ton, trunc(d.ton * $1::numeric / 100, 6), d.created_at
     from (
       select l.id, p.referrer_id, l.player_id, l.created_at,
         case when l.kind = 'ton_payment' then l.amount
         else trunc(l.amount * (
           select (c.meta->>'tonPerStar')::numeric from ledger c
           where c.player_id = l.player_id and c.kind = 'stars_convert'
             and c.created_at >= l.created_at - interval '1 minute'
           order by abs(extract(epoch from c.created_at - l.created_at)) limit 1
         ), 6) end as ton
       from ledger l
       join players p on p.id = l.player_id
       where p.referrer_id is not null
         and l.kind in ('ton_payment', 'stars_payment')
         and not exists (select 1 from referral_earnings e where e.ledger_id = l.id)
     ) d
     where trunc(d.ton * $1::numeric / 100, 6) > 0
     on conflict (ledger_id) do nothing`,
    [REFERRAL_PERCENT],
  );
}

const TOTALS = `
  select r.id, r.username, r.display_name, r.telegram_id,
    (select count(*) from players i where i.referrer_id = r.id) as invited,
    (select coalesce(sum(deposit_ton), 0) from referral_earnings e where e.referrer_id = r.id) as deposits,
    (select coalesce(sum(amount), 0) from referral_earnings e where e.referrer_id = r.id) as earned,
    (select coalesce(sum(amount), 0) from referral_payouts o where o.player_id = r.id) as paid
  from players r`;

type TotalsRow = {
  id: string;
  username: string | null;
  display_name: string;
  telegram_id: string | number | null;
  invited: string | number;
  deposits: string | number;
  earned: string | number;
  paid: string | number;
};

function toStats(row: TotalsRow): ReferralStats {
  const earned = Number(row.earned);
  const paid = Number(row.paid);
  return {
    invited: Number(row.invited),
    deposits: Number(row.deposits),
    earned,
    paid,
    // whole millionths, as stored
    owed: Math.round((earned - paid) * 1e6) / 1e6,
  };
}

export async function referralStats(playerId: string): Promise<ReferralStats> {
  await syncReferralEarnings();
  const rows = await sql<TotalsRow>(`${TOTALS} where r.id = $1`, [playerId]);
  if (!rows[0]) throw new Error("player_not_found");
  return toStats(rows[0]);
}

/** Everyone who has invited somebody, the largest debt first. */
export async function listReferrers(): Promise<AdminReferrer[]> {
  await syncReferralEarnings();
  const rows = await sql<TotalsRow>(
    `${TOTALS} where exists (select 1 from players i where i.referrer_id = r.id) limit 200`,
  );
  return rows
    .map((row) => ({
      ...toStats(row),
      playerId: row.id,
      username: row.username,
      displayName: row.display_name,
      telegramId: Number(row.telegram_id),
    }))
    .sort((a, b) => b.owed - a.owed || b.invited - a.invited);
}

/**
 * Records that the operator sent `amount` TON. False when more than is owed,
 * or when another click got there first.
 */
export async function recordPayout(playerId: string, amount: number): Promise<boolean> {
  const rows = await sql(
    `with t as (
       select
         (select coalesce(sum(amount), 0) from referral_earnings where referrer_id = $2) as earned,
         (select coalesce(sum(amount), 0) from referral_payouts where player_id = $2) as paid
     )
     insert into referral_payouts (id, player_id, amount, paid_before)
     select $1, $2, $3::numeric, t.paid from t where $3::numeric <= t.earned - t.paid
     on conflict (player_id, paid_before) do nothing
     returning id`,
    [randomUUID(), playerId, amount],
  );
  return rows.length > 0;
}
