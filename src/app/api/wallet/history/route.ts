import { requirePlayer } from "@/lib/auth";
import { HISTORY_LIMIT, listOperations } from "@/lib/history";

export async function GET(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const type = new URL(request.url).searchParams.get("type");
  const operations = await listOperations(auth.player.id, type === "in" || type === "out" ? type : "all");
  return Response.json(
    { operations, limit: HISTORY_LIMIT },
    { headers: { "cache-control": "private, no-store" } },
  );
}
