import { adminPinFromRequest, isOperator } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { getPlayer, setBalances, toSessionPlayer } from "@/lib/players";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    playerId?: string;
    telegramId?: number;
    stars?: number;
    ton?: number;
    pin?: string;
  } | null;

  if (
    !isOperator({
      telegramId: auth.player.telegramId,
      pin: adminPinFromRequest(request, body?.pin),
      demo: auth.demo,
    })
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const limited = rateLimit(`set-balance:${auth.player.id}`, 30, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const stars =
    body?.stars != null && Number.isFinite(Number(body.stars)) ? Number(body.stars) : undefined;
  const ton =
    body?.ton != null && Number.isFinite(Number(body.ton)) ? Number(body.ton) : undefined;

  if (stars == null && ton == null) {
    return Response.json({ error: "nothing_to_set" }, { status: 400 });
  }
  if (stars != null && (stars < 0 || stars > 1_000_000)) {
    return Response.json({ error: "bad_stars" }, { status: 400 });
  }
  if (ton != null && (ton < 0 || ton > 1_000_000)) {
    return Response.json({ error: "bad_ton" }, { status: 400 });
  }

  let targetId = auth.player.id;
  if (typeof body?.playerId === "string" && body.playerId.trim()) {
    targetId = body.playerId.trim();
  } else if (body?.telegramId != null && Number.isFinite(Number(body.telegramId))) {
    targetId = `tg_${Math.trunc(Number(body.telegramId))}`;
  }

  const target = await getPlayer(targetId);
  if (!target) {
    return Response.json({ error: "player_not_found" }, { status: 404 });
  }

  try {
    const player = await setBalances(
      target.id,
      {
        stars: stars != null ? Math.round(stars) : undefined,
        ton: ton != null ? Number(ton.toFixed(6)) : undefined,
      },
      {
        via: "admin_panel",
        adminTelegramId: auth.player.telegramId,
        targetPlayerId: target.id,
      },
    );
    const session = toSessionPlayer(player, target.id === auth.player.id ? auth.demo : false);
    return Response.json({
      player: session,
      self: target.id === auth.player.id,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "set_failed";
    return Response.json({ error: message }, { status: 400 });
  }
}
