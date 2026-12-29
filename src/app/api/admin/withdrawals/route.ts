import { isOperator } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { closeWithdrawal, listOpenWithdrawals } from "@/lib/withdrawals";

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

  const withdrawals = await listOpenWithdrawals();
  return Response.json({ withdrawals }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  const denied = await requireOperator();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as { id?: string; outcome?: string } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const outcome = body?.outcome;
  if (!id || id.length > 80 || (outcome !== "sent" && outcome !== "returned")) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  if (!(await closeWithdrawal(id, outcome))) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  return Response.json({ ok: true });
}
