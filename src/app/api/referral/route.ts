import { requirePlayer } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { referralLink } from "@/lib/referralLink";
import { createRefCode, getRefCode, referralStats } from "@/lib/referrals";

async function answer(playerId: string, code: string | null) {
  const [stats, link] = await Promise.all([referralStats(playerId), code ? referralLink(code) : null]);
  return Response.json({ ...stats, link }, { headers: { "cache-control": "private, no-store" } });
}

async function requireMember() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth;
  // a guest account has no Telegram to be paid through
  if (auth.demo || !auth.player.telegramId) {
    return { ok: false as const, response: Response.json({ error: "telegram_required" }, { status: 403 }) };
  }
  return auth;
}

export async function GET() {
  const auth = await requireMember();
  if (!auth.ok) return auth.response;
  return answer(auth.player.id, await getRefCode(auth.player.id));
}

export async function POST() {
  const auth = await requireMember();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`referral:${auth.player.id}`, 10, 60 * 1000);
  if (!limited.ok) return Response.json({ error: "rate_limited" }, { status: 429 });

  const code = await createRefCode(auth.player.id);
  if (!(await referralLink(code))) return Response.json({ error: "bot_unavailable" }, { status: 503 });
  return answer(auth.player.id, code);
}
