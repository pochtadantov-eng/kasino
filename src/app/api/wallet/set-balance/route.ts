import { requirePlayer } from "@/lib/auth";
import { setBalances, toSessionPlayer } from "@/lib/players";
import { rateLimit } from "@/lib/rate-limit";

function pinOk(pin: unknown): boolean {
  const expected = process.env.ADMIN_PIN?.trim();
  if (!expected) return false;
  return typeof pin === "string" && pin === expected;
}

export async function POST(request: Request) {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;

  const limited = rateLimit(`set-balance:${auth.player.id}`, 12, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    stars?: number;
    ton?: number;
    pin?: string;
  } | null;

  const expectedPin = process.env.ADMIN_PIN?.trim();
  if (expectedPin) {
    if (!pinOk(body?.pin)) {
      return Response.json({ error: "bad_pin" }, { status: 403 });
    }
  } else if (!auth.demo) {
    // Without ADMIN_PIN, only demo sessions can set balances
    return Response.json({ error: "admin_pin_required" }, { status: 403 });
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

  try {
    const player = await setBalances(
      auth.player.id,
      {
        stars: stars != null ? Math.round(stars) : undefined,
        ton: ton != null ? Number(ton.toFixed(6)) : undefined,
      },
      { via: "inventory_exchange" },
    );
    return Response.json({ player: toSessionPlayer(player, auth.demo) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "set_failed";
    return Response.json({ error: message }, { status: 400 });
  }
}
