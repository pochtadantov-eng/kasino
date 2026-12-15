import { requirePlayer } from "@/lib/auth";
import { sql } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { tonDepositsEnabled, tonReceiveAddress, toNano } from "@/lib/ton";
import { randomUUID } from "node:crypto";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  if (!tonDepositsEnabled()) {
    return Response.json({ error: "ton_receive_not_configured" }, { status: 503 });
  }

  const limited = rateLimit(`ton-intent:${auth.player.id}`, 15, 60 * 1000);
  if (!limited.ok) {
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { amount?: number } | null;
  const amount = Number(body?.amount);
  if (!Number.isFinite(amount) || amount < 0.05 || amount > 100) {
    return Response.json({ error: "bad_amount" }, { status: 400 });
  }

  const id = randomUUID().replace(/-/g, "").slice(0, 16);
  const memo = `kasino:${id}`;
  await sql(
    `insert into ton_deposits (id, player_id, amount, memo, status)
     values ($1, $2, $3, $4, 'pending')`,
    [id, auth.player.id, amount, memo],
  );

  return Response.json({
    depositId: id,
    memo,
    amount,
    nano: toNano(amount),
    address: tonReceiveAddress(),
  });
}
