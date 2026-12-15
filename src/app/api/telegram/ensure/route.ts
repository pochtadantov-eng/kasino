import { ensureTelegramBotWired } from "@/lib/telegram-ensure";

/** Public bootstrap: uses server-side secrets to register webhook + Mini App menu. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { force?: boolean } | null;
  const result = await ensureTelegramBotWired(Boolean(body?.force));
  return Response.json(result, {
    status: result.ok ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}

export async function GET() {
  const result = await ensureTelegramBotWired(false);
  return Response.json(result, {
    status: result.ok ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}
