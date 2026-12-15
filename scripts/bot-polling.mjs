/**
 * Local long-polling bridge: forwards Telegram updates to the Next.js webhook.
 * Use while developing (npm run dev + npm run bot). Requires TELEGRAM_BOT_TOKEN
 * and TELEGRAM_WEBHOOK_SECRET. Deletes any existing webhook first.
 */

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || "dev-webhook-secret";
const localWebhook =
  process.env.LOCAL_WEBHOOK_URL?.trim() || "http://127.0.0.1:3000/api/telegram/webhook";

if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is required for polling");
  process.exit(1);
}

async function api(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  return res.json();
}

console.log("Deleting webhook for polling…");
await api("deleteWebhook", { drop_pending_updates: false });

let offset = 0;
console.log(`Polling → ${localWebhook}`);

for (;;) {
  const data = await api("getUpdates", {
    offset,
    timeout: 30,
    allowed_updates: ["message", "callback_query", "pre_checkout_query"],
  });
  if (!data.ok) {
    console.error("getUpdates failed", data);
    await new Promise((r) => setTimeout(r, 2000));
    continue;
  }
  for (const update of data.result || []) {
    offset = update.update_id + 1;
    try {
      const res = await fetch(localWebhook, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-telegram-bot-api-secret-token": secret,
        },
        body: JSON.stringify(update),
      });
      const text = await res.text();
      console.log(`update ${update.update_id} → ${res.status} ${text}`);
    } catch (error) {
      console.error(`forward failed for ${update.update_id}`, error);
    }
  }
}
