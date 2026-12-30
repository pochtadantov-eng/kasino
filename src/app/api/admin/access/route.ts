import { appIsOpen, setAppOpen } from "@/lib/access";
import { isOperator } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";

async function operator() {
  const auth = await requirePlayer();
  if (!auth.ok) return { response: auth.response };
  if (!isOperator({ telegramId: auth.player.telegramId, demo: auth.demo })) {
    return { response: Response.json({ error: "forbidden" }, { status: 403 }) };
  }
  return { response: null };
}

export async function GET() {
  const gate = await operator();
  if (gate.response) return gate.response;
  return Response.json({ open: await appIsOpen() }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  const gate = await operator();
  if (gate.response) return gate.response;
  const body = (await request.json().catch(() => null)) as { open?: unknown } | null;
  if (typeof body?.open !== "boolean") return Response.json({ error: "bad_request" }, { status: 400 });
  await setAppOpen(body.open);
  return Response.json({ open: body.open });
}
