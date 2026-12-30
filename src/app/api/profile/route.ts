import { requirePlayer } from "@/lib/auth";
import { getProfile } from "@/lib/rewards";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  const p = auth.player;
  const profile = await getProfile(p.id, p.username ? `@${p.username}` : p.displayName, p.telegramId);
  return Response.json({ profile }, { headers: { "cache-control": "private, no-store" } });
}
