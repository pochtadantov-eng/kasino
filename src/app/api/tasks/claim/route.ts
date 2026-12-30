import { requirePlayer } from "@/lib/auth";
import { claimTask, depositedTon, rewardsAvailable } from "@/lib/rewards";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  if (!rewardsAvailable(auth.player.telegramId)) {
    return Response.json({ error: "unavailable" }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { taskId?: unknown } | null;
  if (typeof body?.taskId !== "string") return Response.json({ error: "bad_request" }, { status: 400 });
  const result = await claimTask(auth.player.id, body.taskId, await depositedTon(auth.player.id));
  if (!result.ok) return Response.json({ error: result.error }, { status: result.error === "unknown" ? 404 : 409 });
  return Response.json(result, { headers: { "cache-control": "private, no-store" } });
}
