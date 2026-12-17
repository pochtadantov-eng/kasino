import { isOperator } from "@/lib/admin";
import { getAdminLuck, setAdminLuck } from "@/lib/adminLuck";
import {
  DEFAULT_ADMIN_LUCK,
  type AdminLuck,
  type CaseLuckMode,
} from "@/lib/adminLuckShared";
import { requirePlayer } from "@/lib/auth";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  if (!isOperator({ telegramId: auth.player.telegramId, demo: auth.demo })) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const luck = await getAdminLuck(auth.player.id);
  return Response.json(
    { luck },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  if (!isOperator({ telegramId: auth.player.telegramId, demo: auth.demo })) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as Partial<AdminLuck> | null;
  if (!body || typeof body !== "object") {
    return Response.json({ error: "bad_body" }, { status: 400 });
  }

  const current = await getAdminLuck(auth.player.id);
  const caseMode: CaseLuckMode =
    body.caseMode === "always_win" || body.caseMode === "best_gift" || body.caseMode === "fair"
      ? body.caseMode
      : current.caseMode;

  const next = await setAdminLuck(auth.player.id, {
    upgradeForceWin:
      typeof body.upgradeForceWin === "boolean" ? body.upgradeForceWin : current.upgradeForceWin,
    caseMode,
    gamesForceWin:
      typeof body.gamesForceWin === "boolean" ? body.gamesForceWin : current.gamesForceWin,
  });

  return Response.json({ luck: next ?? DEFAULT_ADMIN_LUCK });
}
