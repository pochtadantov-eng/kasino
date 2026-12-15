import { creditBalance } from "@/lib/players";
import { sql } from "@/lib/db";
import { handleBotMessage, type TelegramUpdate } from "@/lib/bot";
import { ensureTelegramBotWired } from "@/lib/telegram-ensure";
import {
  botToken,
  telegramApi,
  verifyTelegramWebhookSecret,
  webhookSecretConfigured,
} from "@/lib/telegram";

export async function POST(request: Request) {
  if (botToken() !== "" && !webhookSecretConfigured()) {
    return Response.json({ error: "webhook_secret_required" }, { status: 503 });
  }

  if (
    !verifyTelegramWebhookSecret(request.headers.get("x-telegram-bot-api-secret-token"))
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  // Keep menu button / webhook registration fresh after secret changes.
  void ensureTelegramBotWired(false);

  const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
  if (!update) return Response.json({ ok: true });

  if (update.pre_checkout_query) {
    const query = update.pre_checkout_query;
    const invoices = await sql<{
      id: string;
      amount: number;
      status: string;
    }>("select id, amount, status from star_invoices where id = $1", [query.invoice_payload]);
    const invoice = invoices[0];
    const amountOk = invoice && Number(invoice.amount) === Number(query.total_amount);
    const ok =
      Boolean(invoice) &&
      invoice.status === "pending" &&
      query.currency === "XTR" &&
      amountOk;

    await telegramApi("answerPreCheckoutQuery", {
      pre_checkout_query_id: query.id,
      ok,
      error_message: ok ? undefined : "Счёт недействителен или уже оплачен",
    });
    return Response.json({ ok: true });
  }

  const payment = update.message?.successful_payment;
  if (payment?.currency === "XTR") {
    const chargeId = payment.telegram_payment_charge_id;
    if (!chargeId || !payment.invoice_payload) {
      return Response.json({ ok: true });
    }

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
       returning id, player_id, amount`,
      [payment.invoice_payload, chargeId, payment.total_amount],
    );
    const invoice = claimed[0];
    if (invoice) {
      await creditBalance(invoice.player_id, "stars", Number(invoice.amount), "stars_payment", {
        chargeId,
      });
    }
    return Response.json({ ok: true });
  }

  await handleBotMessage(update);
  return Response.json({ ok: true });
}
