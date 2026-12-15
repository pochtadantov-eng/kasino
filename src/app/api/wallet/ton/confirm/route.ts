import { requirePlayer } from "@/lib/auth";
import { creditBalance, toSessionPlayer } from "@/lib/players";
import { sql } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { findIncomingTonPayment, tonDepositsEnabled } from "@/lib/ton";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  if (!tonDepositsEnabled()) {
    return Response.json({ error: "ton_receive_not_configured" }, { status: 503 });
  }

  const limited = rateLimit(`ton-confirm:${auth.player.id}`, 30, 60 * 1000);
  if (!limited.ok) {
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as {
    depositId?: string;
    txHash?: string;
  } | null;
  const depositId = body?.depositId?.trim();
  if (!depositId) return Response.json({ error: "depositId_required" }, { status: 400 });

  const rows = await sql<{
    id: string;
    player_id: string;
    amount: string;
    memo: string;
    status: string;
    tx_hash: string | null;
  }>("select * from ton_deposits where id = $1", [depositId]);
  const deposit = rows[0];
  if (!deposit) return Response.json({ error: "not_found" }, { status: 404 });
  if (deposit.player_id !== auth.player.id) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  if (deposit.status === "credited") {
    const player = await sql("select * from players where id = $1", [auth.player.id]);
    return Response.json({
      alreadyCredited: true,
      player: toSessionPlayer(player[0] as never, auth.demo),
    });
  }

  const found = await findIncomingTonPayment({
    memo: deposit.memo,
    minAmountTon: Number(deposit.amount),
    txHash: body?.txHash,
  });
  if (!found.ok) {
    return Response.json({ pending: true, reason: found.reason });
  }

  // Reject if this chain tx already credited another deposit
  const reused = await sql<{ id: string }>(
    `select id from ton_deposits
     where tx_hash = $1 and id <> $2 and status = 'credited'
     limit 1`,
    [found.txHash, depositId],
  );
  if (reused[0]) {
    return Response.json({ error: "tx_already_used" }, { status: 409 });
  }

  let claimed: { id: string; amount: string }[];
  try {
    claimed = await sql<{ id: string; amount: string }>(
      `update ton_deposits
       set status = 'credited',
           tx_hash = $2,
           from_address = $3,
           credited_at = now()
       where id = $1 and status = 'pending'
         and not exists (
           select 1 from ton_deposits d2
           where d2.tx_hash = $2 and d2.id <> $1
         )
       returning id, amount`,
      [depositId, found.txHash, found.from],
    );
  } catch {
    return Response.json({ error: "tx_already_used" }, { status: 409 });
  }

  if (!claimed[0]) {
    const player = await sql("select * from players where id = $1", [auth.player.id]);
    return Response.json({
      alreadyCredited: true,
      player: toSessionPlayer(player[0] as never, auth.demo),
    });
  }

  const player = await creditBalance(
    auth.player.id,
    "ton",
    Number(claimed[0].amount),
    "ton_payment",
    { txHash: found.txHash, from: found.from },
  );
  return Response.json({
    credited: true,
    player: toSessionPlayer(player, auth.demo),
  });
}
