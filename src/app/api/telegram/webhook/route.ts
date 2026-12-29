import { creditBalance } from "@/lib/players";
import { sql } from "@/lib/db";
import { handleBotMessage, type TelegramUpdate } from "@/lib/bot";
import { convertStars } from "@/lib/stars";
import { findVerifiedStarTransaction } from "@/lib/starPayments";
import {
  botToken,
  telegramApi,
  verifyTelegramWebhookSecret,
  webhookSecretConfigured,
} from "@/lib/telegram";

export async function POST(request: Request) {
  // Stars/webhook handling requires both bot token and a configured secret.
  if (!botToken() || !webhookSecretConfigured()) {
    return Response.json({ error: "webhook_not_configured" }, { status: 503 });
  }

  if (
    !verifyTelegramWebhookSecret(request.headers.get("x-telegram-bot-api-secret-token"))
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
  if (!update) return Response.json({ ok: true });

  if (update.pre_checkout_query) {
    const query = update.pre_checkout_query;
    const payerId = query.from?.id;
    const invoices = await sql<{
      id: string;
      amount: number;
      status: string;
      telegram_user_id: string | number | null;
    }>(
      "select id, amount, status, telegram_user_id from star_invoices where id = $1",
      [query.invoice_payload],
    );
    const invoice = invoices[0];
    const amountOk = invoice && Number(invoice.amount) === Number(query.total_amount);
    const payerOk =
      payerId != null &&
      invoice?.telegram_user_id != null &&
      Number(invoice.telegram_user_id) === Number(payerId);
    const ok =
      Boolean(invoice) &&
      invoice.status === "pending" &&
      query.currency === "XTR" &&
      amountOk &&
      payerOk;

    await telegramApi("answerPreCheckoutQuery", {
      pre_checkout_query_id: query.id,
      ok,
      error_message: ok
        ? undefined
        : payerOk
          ? "Счёт недействителен или уже оплачен"
          : "Оплатить может только владелец счёта",
    });
    return Response.json({ ok: true });
  }

  const payment = update.message?.successful_payment;
  if (payment?.currency === "XTR") {
    const chargeId = payment.telegram_payment_charge_id;
    const payerId = update.message?.from?.id;
    if (!chargeId || !payment.invoice_payload || payerId == null) {
      return Response.json({ ok: true });
    }

    // Do not trust payment JSON alone: confirm the Star transaction with Telegram.
    const verified = await findVerifiedStarTransaction({
      invoicePayload: payment.invoice_payload,
      payerTelegramId: payerId,
      amount: payment.total_amount,
      chargeId,
    });
    if (!verified) {
      // Client sync can still claim once getStarTransactions shows the charge.
      return Response.json({ ok: true });
    }

    // Claim only if the paying Telegram user owns this pending invoice.
    const claimed = await sql<{
      id: string;
      player_id: string;
      amount: number;
    }>(
      `update star_invoices
       set status = 'paid', telegram_payment_charge_id = $2, paid_at = now()
       where id = $1
         and status = 'pending'
         and amount = $3
         and telegram_user_id = $4
       returning id, player_id, amount`,
      [payment.invoice_payload, verified.id, payment.total_amount, payerId],
    );
    const invoice = claimed[0];
    if (invoice) {
      await creditBalance(invoice.player_id, "stars", Number(invoice.amount), "stars_payment", {
        chargeId: verified.id,
        payerId,
        via: "webhook",
      });
      await convertStars(invoice.player_id);
    }
    return Response.json({ ok: true });
  }

  await handleBotMessage(update);
  return Response.json({ ok: true });
}
