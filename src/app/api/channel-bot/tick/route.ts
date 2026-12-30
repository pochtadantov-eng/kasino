import { runChannelTick } from "@/lib/channelBot";
import { channelSecret, sameSecret } from "@/lib/channelSecret";

async function handle(request: Request) {
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const given = bearer ?? request.headers.get("x-channel-secret");
  const cron = process.env.CRON_SECRET?.trim() ?? "";
  if (!sameSecret(given, channelSecret()) && !sameSecret(given, cron)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  return Response.json(await runChannelTick(), { headers: { "cache-control": "no-store" } });
}

export const GET = handle;
export const POST = handle;
