import { sql } from "@/lib/db";
import { getStarsTonRate } from "@/lib/rates";
import { ourUsdtWallet, parseTonTransfers, recentTransactions } from "@/lib/ton";
import { parseUsdtTransfers, usdtToTon } from "@/lib/usdt";

/**
 * Credits every pending deposit of the player whose memo has arrived on chain.
 * Safe to call repeatedly and concurrently: one deposit and one chain
 * transaction are each paid at most once. USDT is credited as TON at the rate
 * of the moment it is credited.
 */
export async function settleTonDeposits(
  playerId: string,
): Promise<{ credited: number; unavailable: boolean; rateUnavailable?: boolean }> {
  const open = await sql<{ asset: string }>(
    `select distinct asset from ton_deposits
     where player_id = $1 and status = 'pending' and created_at > now() - interval '30 days'`,
    [playerId],
  );
  if (!open[0]) return { credited: 0, unavailable: false };

  // Looked up before the transactions: under the rate limit the second request
  // can fail, and this one is remembered for the next try.
  const usdtWallet = open.some((d) => d.asset === "usdt") ? await ourUsdtWallet() : null;

  const transactions = await recentTransactions();
  if (!transactions) return { credited: 0, unavailable: true };

  const found = {
    ton: parseTonTransfers(transactions),
    usdt: usdtWallet ? parseUsdtTransfers(transactions, usdtWallet) : [],
  };

  const pending = await sql<{ id: string; memo: string; asset: "ton" | "usdt" }>(
    `select id, memo, asset from ton_deposits
     where player_id = $1 and status = 'pending' and memo = any($2::text[])`,
    [playerId, [...found.ton, ...found.usdt].map((t) => t.memo)],
  );

  let credited = 0;
  let rateUnavailable = false;
  for (const deposit of pending) {
    // Each asset only settles its own deposits.
    const transfer = found[deposit.asset].find((t) => t.memo === deposit.memo);
    if (!transfer) continue;

    let amount = transfer.amount;
    let usdt: number | null = null;
    const meta: Record<string, unknown> = { txHash: transfer.txHash, from: transfer.from };
    if (deposit.asset === "usdt") {
      const rate = await getStarsTonRate();
      // The built-in fallback price is a guess; never pay out on it.
      if (rate.source === "fallback") {
        rateUnavailable = true;
        continue;
      }
      usdt = transfer.amount;
      amount = usdtToTon(usdt, rate.tonUsd);
      Object.assign(meta, { usdt, tonUsd: rate.tonUsd });
    }
    if (amount <= 0) continue;

    try {
      // One statement, so the deposit can't be marked paid without the balance.
      const rows = await sql(
        `with claimed as (
           update ton_deposits
           set status = 'credited', amount = $4::numeric, tx_hash = $2,
               from_address = $3, asset_amount = $6::numeric, credited_at = now()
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
          amount,
          JSON.stringify(meta),
          usdt,
        ],
      );
      if (rows[0]) credited += amount;
    } catch (error) {
      // 23505: this chain transaction already paid another deposit.
      if ((error as { code?: string }).code !== "23505") throw error;
    }
  }
  return { credited, unavailable: usdtWallet === undefined, rateUnavailable };
}
