import { accessFor } from "@/lib/access";
import { sql } from "@/lib/db";
import { upsertTelegramPlayer, toSessionPlayer } from "@/lib/players";
import { bindNewPlayer } from "@/lib/referrals";
import { writeSession } from "@/lib/session";
import { validateInitData } from "@/lib/telegram";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { initData?: string } | null;
  if (!body?.initData) {
    return Response.json({ error: "initData_required" }, { status: 400 });
  }

  const validated = validateInitData(body.initData);
  if (!validated.ok) {
    // Local/preview fallback when bot token is unset: accept unsigned demo Telegram-like payload.
    if (validated.reason === "bot_token_missing" && process.env.NODE_ENV !== "production") {
      try {
        const params = new URLSearchParams(body.initData);
        const user = JSON.parse(params.get("user") || "{}") as {
          id?: number;
          first_name?: string;
          last_name?: string;
          username?: string;
        };
        if (!user.id) {
          return Response.json({ error: validated.reason }, { status: 401 });
        }
        const displayName = [user.first_name, user.last_name].filter(Boolean).join(" ") || "Игрок";
        const player = await upsertTelegramPlayer({
          telegramId: user.id,
          username: user.username,
          displayName,
        });
        await writeSession({ playerId: player.id, demo: true });
        return Response.json({ player: toSessionPlayer(player, true) });
      } catch {
        return Response.json({ error: validated.reason }, { status: 401 });
      }
    }
    return Response.json({ error: validated.reason }, { status: 401 });
  }

  const known = await sql<{ blocked: boolean }>(`select blocked from players where telegram_id = $1`, [validated.user.id]);
  const verdict = await accessFor(validated.user.id, known[0]?.blocked === true);
  if (verdict !== "ok") {
    return Response.json({ error: verdict }, { status: 403 });
  }

  const displayName =
    [validated.user.first_name, validated.user.last_name].filter(Boolean).join(" ") || "Игрок";
  const player = await upsertTelegramPlayer({
    telegramId: validated.user.id,
    username: validated.user.username,
    displayName,
    photoUrl: validated.user.photo_url,
  });
  if (player.inserted) {
    // an invitation that cannot be recorded must not keep the player out
    await bindNewPlayer(player.id, validated.user.id, validated.startParam).catch((error: unknown) => {
      console.error("referral bind failed", error);
    });
  }
  await writeSession({ playerId: player.id, demo: false });
  return Response.json(
    { player: toSessionPlayer(player, false) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
