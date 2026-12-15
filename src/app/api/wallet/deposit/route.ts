import { requirePlayer } from "@/lib/auth";
import { creditBalance, toSessionPlayer } from "@/lib/players";
import { sql } from "@/lib/db";
import { parseCurrency } from "@/lib/games";
import { starsPaymentsEnabled, telegramApi } from "@/lib/telegram";
import { randomUUID } from "node:crypto";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    currency?: string;
    amount?: number;
    mode?: "demo" | "stars_invoice" | "ton_demo";
  } | null;

  const currency = parseCurrency(body?.currency);
  if (!currency) return Response.json({ error: "bad_currency" }, { status: 400 });

  const amount = Number(body?.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return Response.json({ error: "bad_amount" }, { status: 400 });
  }

  const liveBilling = starsPaymentsEnabled();

  if (currency === "stars") {
    if (amount < 1 || amount > 1000 || !Number.isInteger(amount)) {
      return Response.json({ error: "bad_amount" }, { status: 400 });
    }

    if (liveBilling) {
      if (body?.mode !== "stars_invoice") {
        return Response.json({ error: "stars_invoice_required" }, { status: 400 });
      }
      const invoiceId = randomUUID();
      await sql(
        `insert into star_invoices (id, player_id, amount, status) values ($1, $2, $3, 'pending')`,
        [invoiceId, auth.player.id, amount],
      );
      const link = await telegramApi<string>("createInvoiceLink", {
        title: "Пополнение Kasino",
        description: `${amount} Telegram Stars на баланс казино`,
        payload: invoiceId,
        currency: "XTR",
        prices: [{ label: "Stars", amount }],
      });
      if (!link.ok) {
        return Response.json({ error: link.description }, { status: 502 });
      }
      return Response.json({ invoiceLink: link.result, invoiceId });
    }

    const player = await creditBalance(auth.player.id, "stars", amount, "demo_deposit", {
      sample: true,
    });
    return Response.json({
      player: toSessionPlayer(player, auth.demo),
      sample: true,
    });
  }

  // TON: demo credits only while live Telegram billing is off.
  // When the bot token is set, do not grant free TON (no settlement yet).
  if (liveBilling) {
    return Response.json({ error: "ton_deposit_unavailable" }, { status: 400 });
  }

  if (amount < 0.01 || amount > 100) {
    return Response.json({ error: "bad_amount" }, { status: 400 });
  }
  const player = await creditBalance(auth.player.id, "ton", amount, "ton_demo_deposit", {
    sample: true,
  });
  return Response.json({
    player: toSessionPlayer(player, auth.demo),
    sample: true,
  });
}
