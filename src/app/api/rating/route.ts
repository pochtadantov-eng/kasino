import { requirePlayer } from "@/lib/auth";
import { getRating } from "@/lib/rating";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  return Response.json(await getRating(auth.player.id), {
    headers: { "cache-control": "private, no-store" },
  });
}
