import { sql } from "@/lib/db";
import { recentTonTransfers } from "@/lib/ton";

/**
 * Credits every pending deposit of the player whose memo has arrived on chain.
 * Safe to call repeatedly and concurrently: one deposit and one chain
 * transaction are each paid at most once.
 */
export async function settleTonDeposits(
  playerId: string,
): Promise<{ credited: number; unavailable: boolean }> {
  const open = await sql(
    `select 1 from ton_deposits
     where player_id = $1 and status = 'pending' and created_at > now() - interval '30 days'
     limit 1`,
    [playerId],
  );
  if (!open[0]) return { credited: 0, unavailable: false };

  const transfers = await recentTonTransfers();
  if (!transfers) return { credited: 0, unavailable: true };

  const pending = await sql<{ id: string; memo: string }>(
    `select id, memo from ton_deposits
     where player_id = $1 and status = 'pending' and memo = any($2::text[])`,
    [playerId, transfers.map((t) => t.memo)],
  );

  let credited = 0;
  for (const deposit of pending) {
    const transfer = transfers.find((t) => t.memo === deposit.memo)!;
    try {
      // One statement, so the deposit can't be marked paid without the balance.
      const rows = await sql(
        `with claimed as (
           update ton_deposits
           set status = 'credited', amount = $4::numeric, tx_hash = $2,
               from_address = $3, credited_at = now()
           where id = $1 and status = 'pending'
           returning player_id
         ), paid as (
           update players
           set ton_balance = ton_balance + $4::numeric, updated_at = now()
           where id = (select player_id from claimed)
           returning id
         )
         insert into ledger (player_id, currency, amount, kind, meta)
         select id, 'ton', $4::numeric, 'ton_payment', $5::jsonb from paid
         returning id`,
        [
          deposit.id,
          transfer.txHash,
          transfer.from,
          transfer.amount,
          JSON.stringify({ txHash: transfer.txHash, from: transfer.from }),
        ],
      );
      if (rows[0]) credited += transfer.amount;
    } catch (error) {
      // 23505: this chain transaction already paid another deposit.
      if ((error as { code?: string }).code !== "23505") throw error;
    }
  }
  return { credited, unavailable: false };
}
