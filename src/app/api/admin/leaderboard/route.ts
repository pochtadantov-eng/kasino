import { randomUUID } from "node:crypto";
import { isOperator } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { upsertLeaderboard } from "@/lib/leaderboard";

/** Below what numeric(18, 6) can hold. */
const MAX_TOTAL_WON = 1e11;

function isHttpsUrl(value: string) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  if (!isOperator({ telegramId: auth.player.telegramId, demo: auth.demo })) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
    nickname?: unknown;
    avatarUrl?: unknown;
    totalWon?: unknown;
  } | null;

  const id = body?.id == null ? `lb_${randomUUID()}` : typeof body.id === "string" ? body.id.trim() : "";
  const nickname = typeof body?.nickname === "string" ? body.nickname.trim() : "";
  const avatarUrl =
    body?.avatarUrl == null || body.avatarUrl === ""
      ? null
      : typeof body.avatarUrl === "string" && body.avatarUrl.length <= 500 && isHttpsUrl(body.avatarUrl)
        ? body.avatarUrl
        : undefined;
  const totalWon = typeof body?.totalWon === "number" ? body.totalWon : NaN;

  if (
    !id ||
    id.length > 80 ||
    !nickname ||
    nickname.length > 40 ||
    avatarUrl === undefined ||
    !(totalWon >= 0 && totalWon <= MAX_TOTAL_WON)
  ) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  return Response.json({ entry: await upsertLeaderboard({ id, nickname, avatarUrl, totalWon }) });
}
