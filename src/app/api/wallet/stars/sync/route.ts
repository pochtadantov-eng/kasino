import { requirePlayer } from "@/lib/auth";
import { creditBalance, toSessionPlayer } from "@/lib/players";
import { sql } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { telegramApi } from "@/lib/telegram";

type StarTransaction = {
  id: string;
  amount: number;
  date: number;
  source?: {
    type?: string;
    user?: { id?: number };
    invoice_payload?: string;
  };
};

/**
 * After Mini App openInvoice reports "paid", claim the pending invoice
 * via Bot API getStarTransactions so the balance updates immediately
 * (webhook remains a backup).
 */
export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`stars-sync:${auth.player.id}`, 30, 60 * 1000);
  if (!limited.ok) {
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { invoiceId?: string } | null;
  const invoiceId = body?.invoiceId?.trim();
  if (!invoiceId) return Response.json({ error: "invoiceId_required" }, { status: 400 });
  if (!auth.player.telegramId) {
    return Response.json({ error: "telegram_account_required" }, { status: 403 });
  }

  const invoices = await sql<{
    id: string;
    player_id: string;
    amount: number;
    status: string;
    telegram_user_id: string | number | null;
  }>("select * from star_invoices where id = $1", [invoiceId]);
  const invoice = invoices[0];
  if (!invoice) return Response.json({ error: "invoice_not_found" }, { status: 404 });
  if (invoice.player_id !== auth.player.id) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  if (invoice.status === "paid") {
    const player = await sql("select * from players where id = $1", [auth.player.id]);
    return Response.json({
      alreadyPaid: true,
      player: toSessionPlayer(player[0] as never, auth.demo),
    });
  }
  if (invoice.status !== "pending") {
    return Response.json({ error: "bad_invoice_status" }, { status: 400 });
  }

  const txRes = await telegramApi<{ transactions?: StarTransaction[] }>("getStarTransactions", {
    offset: 0,
    limit: 100,
  });
  if (!txRes.ok) {
    return Response.json({ error: txRes.description, pending: true }, { status: 502 });
  }

  const match = (txRes.result.transactions || []).find((tx) => {
    const src = tx.source;
    if (!src || src.type !== "user") return false;
    if (src.invoice_payload !== invoiceId) return false;
    if (Number(src.user?.id) !== Number(auth.player.telegramId)) return false;
    return Number(tx.amount) === Number(invoice.amount);
  });

  if (!match) {
    return Response.json({ pending: true, matched: false });
  }

  const claimed = await sql<{ id: string; player_id: string; amount: number }>(
    `update star_invoices
     set status = 'paid',
         telegram_payment_charge_id = coalesce(telegram_payment_charge_id, $2),
         paid_at = now()
     where id = $1 and status = 'pending' and telegram_user_id = $3
     returning id, player_id, amount`,
    [invoiceId, match.id, auth.player.telegramId],
  );
  const row = claimed[0];
  if (!row) {
    const player = await sql("select * from players where id = $1", [auth.player.id]);
    return Response.json({
      alreadyPaid: true,
      player: toSessionPlayer(player[0] as never, auth.demo),
    });
  }

  const player = await creditBalance(row.player_id, "stars", Number(row.amount), "stars_payment", {
    chargeId: match.id,
    via: "sync",
  });
  return Response.json({
    paid: true,
    player: toSessionPlayer(player, auth.demo),
  });
}
