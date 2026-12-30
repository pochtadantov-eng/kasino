/**
 * Keeps the channel bot ticking: calls the app every minute so it posts new events and tells the
 * operators about deposits. Run it anywhere that stays on (npm run channel:bot), or point any cron
 * pinger at the same address instead.
 *
 * Needs APP_URL and CHANNEL_BOT_SECRET.
 */

const appUrl = (process.env.APP_URL?.trim() ?? "").replace(/\/$/, "");
const secret = process.env.CHANNEL_BOT_SECRET?.trim() ?? "";
const everyMs = Math.max(15, Number(process.env.CHANNEL_TICK_SECONDS) || 60) * 1000;

if (!appUrl || !secret) {
  console.error("APP_URL and CHANNEL_BOT_SECRET are required");
  process.exit(1);
}

async function tick() {
  try {
    const res = await fetch(`${appUrl}/api/channel-bot/tick`, {
      method: "POST",
      headers: { authorization: `Bearer ${secret}` },
    });
    const body = await res.json().catch(() => ({}));
    console.log(new Date().toISOString(), res.status, JSON.stringify(body));
  } catch (error) {
    console.error(new Date().toISOString(), "tick failed:", error instanceof Error ? error.message : error);
  }
}

console.log(`Ticking ${appUrl}/api/channel-bot/tick every ${everyMs / 1000}s`);
await tick();
setInterval(() => void tick(), everyMs);
