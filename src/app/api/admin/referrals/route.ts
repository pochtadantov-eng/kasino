import { isOperator } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { referralLinksCounted } from "@/lib/referralLink";
import { listReferrers, recordPayout } from "@/lib/referrals";

async function requireOperator() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  if (!isOperator({ telegramId: auth.player.telegramId, demo: auth.demo })) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  return null;
}

export async function GET() {
  const denied = await requireOperator();
  if (denied) return denied;

  const [referrers, linksCounted] = await Promise.all([listReferrers(), referralLinksCounted()]);
  return Response.json({ referrers, linksCounted }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  const denied = await requireOperator();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as { playerId?: string; amount?: number } | null;
  const playerId = typeof body?.playerId === "string" ? body.playerId : "";
  const amount = Number(body?.amount);
  if (!playerId || playerId.length > 80 || !Number.isFinite(amount) || amount <= 0) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  if (!(await recordPayout(playerId, amount))) {
    return Response.json({ error: "amount_changed" }, { status: 409 });
  }
  return Response.json({ ok: true });
}
