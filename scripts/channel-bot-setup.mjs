/**
 * One-time setup of the channel bot: webhook for private messages, its commands, and a check that
 * it can post to the channel.
 *
 * Needs CHANNEL_BOT_TOKEN, CHANNEL_ID, CHANNEL_BOT_SECRET and APP_URL (the public https address).
 */

const token = process.env.CHANNEL_BOT_TOKEN?.trim();
const channel = process.env.CHANNEL_ID?.trim();
const secret = process.env.CHANNEL_BOT_SECRET?.trim();
const appUrl = (process.env.APP_URL?.trim() ?? "").replace(/\/$/, "");

const missing = Object.entries({ CHANNEL_BOT_TOKEN: token, CHANNEL_ID: channel, CHANNEL_BOT_SECRET: secret, APP_URL: appUrl })
  .filter(([, v]) => !v)
  .map(([k]) => k);
if (missing.length) {
  console.error(`Missing: ${missing.join(", ")}`);
  process.exit(1);
}

async function api(method, body = {}) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

const me = await api("getMe");
if (!me.ok) {
  console.error("getMe failed:", me.description);
  process.exit(1);
}
console.log(`Bot: @${me.result.username}`);

const hook = await api("setWebhook", {
  url: `${appUrl}/api/channel-bot/webhook`,
  secret_token: secret,
  allowed_updates: ["message"],
  drop_pending_updates: true,
});
console.log("setWebhook:", hook.ok ? "ok" : hook.description);

await api("setMyCommands", { commands: [{ command: "start", description: "Написать администратору" }] });

const member = await api("getChatMember", { chat_id: channel, user_id: me.result.id });
const can = member.ok && member.result.status === "administrator" && member.result.can_post_messages !== false;
console.log(
  can
    ? `Channel ${channel}: the bot is an administrator and can post`
    : `Channel ${channel}: the bot is NOT an administrator with the right to post (${member.description ?? member.result?.status})`,
);
process.exit(hook.ok && can ? 0 : 1);
