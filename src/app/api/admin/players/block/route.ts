import { setBlocked } from "@/lib/access";
import { isOperator } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  if (!isOperator({ telegramId: auth.player.telegramId, demo: auth.demo })) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { playerId?: unknown; blocked?: unknown } | null;
  if (typeof body?.playerId !== "string" || typeof body.blocked !== "boolean") {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const result = await setBlocked(body.playerId, body.blocked);
  if (result !== "ok") {
    return Response.json({ error: result }, { status: result === "not_found" ? 404 : 409 });
  }
  return Response.json({ ok: true, blocked: body.blocked });
}
