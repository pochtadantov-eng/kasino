import { requirePlayer } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { depositedTon, enterRaffle, rewardsAvailable } from "@/lib/rewards";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  if (!rewardsAvailable(auth.player.telegramId)) {
    return Response.json({ error: "unavailable" }, { status: 403 });
  }
  const limited = rateLimit(`raffle:${auth.player.id}`, 30, 60 * 1000);
  if (!limited.ok) return Response.json({ error: "rate_limited" }, { status: 429 });

  const body = (await request.json().catch(() => null)) as { raffleId?: unknown; tickets?: unknown } | null;
  if (typeof body?.raffleId !== "string" || typeof body.tickets !== "number") {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const result = await enterRaffle(auth.player.id, body.raffleId, body.tickets, await depositedTon(auth.player.id));
  if (!result.ok) {
    const status = result.error === "not_found" ? 404 : result.error === "level" ? 403 : 409;
    return Response.json({ error: result.error }, { status });
  }
  return Response.json(result, { headers: { "cache-control": "private, no-store" } });
}
