import { configureTelegramBot } from "@/lib/bot";
import { botToken, verifyTelegramWebhookSecret } from "@/lib/telegram";

/**
 * One-shot BotFather-side setup: commands, Menu Button (Mini App), webhook.
 * Auth: same secret as the webhook (`x-telegram-bot-api-secret-token`).
 */
export async function POST(request: Request) {
  if (!botToken()) {
    return Response.json(
      { error: "TELEGRAM_BOT_TOKEN is not set" },
      { status: 503 },
    );
  }

  if (
    !verifyTelegramWebhookSecret(request.headers.get("x-telegram-bot-api-secret-token"))
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as { webhookBaseUrl?: string } | null;
  const { ensureTelegramBotWired } = await import("@/lib/telegram-ensure");
  // Force re-register webhook + menu (authenticated via webhook secret above).
  const ensured = await ensureTelegramBotWired(true);
  const results =
    ensured.ok && "results" in ensured && ensured.results
      ? ensured.results
      : await configureTelegramBot(body?.webhookBaseUrl);
  return Response.json({ ok: true, results, ensured });
}

export async function GET(request: Request) {
  if (!botToken()) {
    return Response.json({ configured: false, reason: "missing_bot_token" });
  }
  if (
    !verifyTelegramWebhookSecret(request.headers.get("x-telegram-bot-api-secret-token"))
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const { telegramApi } = await import("@/lib/telegram");
  const me = await telegramApi<{ username?: string; first_name?: string; id: number }>(
    "getMe",
    {},
  );
  const webhook = await telegramApi("getWebhookInfo", {});
  return Response.json({ ok: true, me, webhook });
}
