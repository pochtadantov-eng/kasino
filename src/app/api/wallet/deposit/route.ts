import { requirePlayer } from "@/lib/auth";
import { creditBalance, toSessionPlayer } from "@/lib/players";
import { sql } from "@/lib/db";
import { parseCurrency } from "@/lib/games";
import { DEPOSIT_LIMITS } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { convertStars } from "@/lib/stars";
import { demoBillingAllowed, starsPaymentsEnabled, telegramApi } from "@/lib/telegram";
import { tonDepositsEnabled } from "@/lib/ton";
import { randomUUID } from "node:crypto";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`deposit:${auth.player.id}`, 20, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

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
    const { min, max } = DEPOSIT_LIMITS.stars;
    if (amount < min || amount > max || !Number.isInteger(amount)) {
      return Response.json({ error: "bad_amount" }, { status: 400 });
    }

    if (liveBilling) {
      if (body?.mode !== "stars_invoice") {
        return Response.json({ error: "stars_invoice_required" }, { status: 400 });
      }
      if (!auth.player.telegramId) {
        return Response.json({ error: "telegram_account_required" }, { status: 403 });
      }

      const invoiceId = randomUUID();
      await sql(
        `insert into star_invoices (id, player_id, amount, status, telegram_user_id)
         values ($1, $2, $3, 'pending', $4)`,
        [invoiceId, auth.player.id, amount, auth.player.telegramId],
      );
      const link = await telegramApi<string>("createInvoiceLink", {
        title: "Пополнение Nova Gift",
        description: `${amount} Telegram Stars на баланс`,
        payload: invoiceId,
        currency: "XTR",
        prices: [{ label: "Stars", amount }],
      });
      if (!link.ok) {
        return Response.json({ error: link.description }, { status: 502 });
      }
      return Response.json({ invoiceLink: link.result, invoiceId });
    }

    if (!demoBillingAllowed()) {
      return Response.json({ error: "demo_deposit_disabled" }, { status: 403 });
    }

    const player = await creditBalance(auth.player.id, "stars", amount, "demo_deposit", {
      sample: true,
    });
    return Response.json({
      player: toSessionPlayer((await convertStars(auth.player.id)) ?? player, auth.demo),
      sample: true,
    });
  }

  // TON live deposits go through /api/wallet/ton/* + TON Connect.
  if (tonDepositsEnabled()) {
    return Response.json({ error: "use_ton_connect" }, { status: 400 });
  }

  if (liveBilling || !demoBillingAllowed()) {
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
