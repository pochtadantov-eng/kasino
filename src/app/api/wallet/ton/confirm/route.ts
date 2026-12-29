import { requirePlayer } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getPlayer, toSessionPlayer } from "@/lib/players";
import { rateLimit } from "@/lib/rate-limit";
import { tonDepositsEnabled } from "@/lib/ton";
import { settleTonDeposits } from "@/lib/tonDeposits";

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

  const body = (await request.json().catch(() => null)) as { depositId?: string } | null;
  const depositId = body?.depositId?.trim();
  if (!depositId) return Response.json({ error: "depositId_required" }, { status: 400 });

  const find = () =>
    sql<{ status: string; amount: string; asset: string; asset_amount: string | null }>(
      "select status, amount, asset, asset_amount from ton_deposits where id = $1 and player_id = $2",
      [depositId, auth.player.id],
    );

  let deposit = (await find())[0];
  if (!deposit) return Response.json({ error: "not_found" }, { status: 404 });

  if (deposit.status !== "credited") {
    const { unavailable, rateUnavailable } = await settleTonDeposits(auth.player.id);
    deposit = (await find())[0]!;
    if (deposit.status !== "credited") {
      return Response.json({
        pending: true,
        reason: rateUnavailable
          ? "rate_unavailable"
          : unavailable
            ? "toncenter_unavailable"
            : "tx_not_found",
      });
    }
  }

  const player = await getPlayer(auth.player.id);
  return Response.json({
    credited: true,
    amount: Number(deposit.amount),
    usdt: deposit.asset === "usdt" ? Number(deposit.asset_amount) : null,
    player: toSessionPlayer(player!, auth.demo),
  });
}
