import { creditBalance } from "@/lib/players";
import { sql } from "@/lib/db";
import { telegramApi, verifyTelegramWebhookSecret } from "@/lib/telegram";

type TelegramUpdate = {
  message?: {
    chat: { id: number };
    text?: string;
    successful_payment?: {
      currency: string;
      total_amount: number;
      invoice_payload: string;
      telegram_payment_charge_id: string;
    };
  };
  pre_checkout_query?: {
    id: string;
    currency: string;
    total_amount: number;
    invoice_payload: string;
  };
};

export async function POST(request: Request) {
  if (
    !verifyTelegramWebhookSecret(request.headers.get("x-telegram-bot-api-secret-token"))
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
  if (!update) return Response.json({ ok: true });

  if (update.pre_checkout_query) {
    await telegramApi("answerPreCheckoutQuery", {
      pre_checkout_query_id: update.pre_checkout_query.id,
      ok: true,
    });
    return Response.json({ ok: true });
  }

  const payment = update.message?.successful_payment;
  if (payment?.currency === "XTR") {
    const invoiceId = payment.invoice_payload;
    const invoices = await sql<{
      id: string;
      player_id: string;
      amount: number;
      status: string;
    }>("select * from star_invoices where id = $1", [invoiceId]);
    const invoice = invoices[0];
    if (invoice && invoice.status === "pending") {
      await sql(
        `update star_invoices
         set status = 'paid', telegram_payment_charge_id = $2, paid_at = now()
         where id = $1 and status = 'pending'`,
        [invoice.id, payment.telegram_payment_charge_id],
      );
      await creditBalance(invoice.player_id, "stars", Number(invoice.amount), "stars_payment", {
        chargeId: payment.telegram_payment_charge_id,
      });
    }
    return Response.json({ ok: true });
  }

  const text = update.message?.text?.trim() || "";
  const chatId = update.message?.chat.id;
  if (chatId && (text === "/start" || text.startsWith("/start "))) {
    const appUrl = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
    await telegramApi("sendMessage", {
      chat_id: chatId,
      text:
        "Добро пожаловать в *Kasino* — казино на Stars и TON.\n\nОткройте мини-приложение и играйте в слоты, рулетку и кости.",
      parse_mode: "Markdown",
      reply_markup: appUrl
        ? {
            inline_keyboard: [[{ text: "Открыть Kasino", web_app: { url: appUrl } }]],
          }
        : undefined,
    });
  }

  return Response.json({ ok: true });
}
