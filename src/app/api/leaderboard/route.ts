import { requirePlayer } from "@/lib/auth";
import { listLeaderboard } from "@/lib/leaderboard";
import { LEADERBOARD_DEFAULT_LIMIT, LEADERBOARD_MAX_LIMIT } from "@/lib/leaderboardShared";

export async function GET(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const asked = Math.trunc(Number(new URL(request.url).searchParams.get("limit")));
  const limit = asked >= 1 ? Math.min(asked, LEADERBOARD_MAX_LIMIT) : LEADERBOARD_DEFAULT_LIMIT;

  return Response.json(
    { entries: await listLeaderboard(limit) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
