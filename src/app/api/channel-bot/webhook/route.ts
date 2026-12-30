import { handleChannelBotUpdate } from "@/lib/channelBot";
import { channelSecret, sameSecret } from "@/lib/channelSecret";

export async function POST(request: Request) {
  if (!sameSecret(request.headers.get("x-telegram-bot-api-secret-token"), channelSecret())) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const update = (await request.json().catch(() => null)) as Parameters<typeof handleChannelBotUpdate>[0] | null;
  if (update) {
    // a failed relay must not make Telegram resend the same update for hours
    await handleChannelBotUpdate(update).catch((error: unknown) => console.error("channel bot update failed", error));
  }
  return Response.json({ ok: true });
}
