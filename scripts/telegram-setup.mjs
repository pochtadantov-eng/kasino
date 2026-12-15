/**
 * Configure the Telegram bot: commands, Menu Button → Mini App, webhook.
 *
 * Usage (env must be set in the shell / host, never commit tokens):
 *   TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... APP_URL=https://... \
 *     node scripts/telegram-setup.mjs
 */

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
const appUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");

if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is required");
  process.exit(1);
}
if (!secret) {
  console.error("TELEGRAM_WEBHOOK_SECRET is required");
  process.exit(1);
}
if (!appUrl) {
  console.error("APP_URL is required (public HTTPS Mini App URL)");
  process.exit(1);
}

async function api(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json();
  console.log(method, JSON.stringify(data, null, 2));
  if (!data.ok) process.exitCode = 1;
  return data;
}

await api("setMyCommands", {
  commands: [
    { command: "start", description: "Открыть Kasino" },
    { command: "play", description: "Кнопка мини-приложения" },
    { command: "help", description: "Справка" },
  ],
});

await api("setChatMenuButton", {
  menu_button: {
    type: "web_app",
    text: "Kasino",
    web_app: { url: appUrl },
  },
});

await api("setWebhook", {
  url: `${appUrl}/api/telegram/webhook`,
  secret_token: secret,
  allowed_updates: ["message", "callback_query", "pre_checkout_query"],
  drop_pending_updates: true,
});

await api("getMe");
console.log("\nDone. Open the bot in Telegram and press /start or the Kasino menu button.");
