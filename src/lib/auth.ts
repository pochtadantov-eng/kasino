import { accessFor } from "./access";
import { getPlayer, toSessionPlayer } from "./players";
import { readSession } from "./session";
import { convertStars } from "./stars";
import type { SessionPlayer } from "./types";

export async function requirePlayer(): Promise<
  { ok: true; player: SessionPlayer; demo: boolean } | { ok: false; response: Response }
> {
  const session = await readSession();
  if (!session) {
    return {
      ok: false,
      response: Response.json({ error: "unauthorized" }, { status: 401 }),
    };
  }
  let row = await getPlayer(session.playerId);
  if (!row) {
    return {
      ok: false,
      response: Response.json({ error: "player_not_found" }, { status: 401 }),
    };
  }
  const verdict = await accessFor(
    row.telegram_id == null ? null : Number(row.telegram_id),
    row.blocked === true,
  );
  if (verdict !== "ok") {
    return { ok: false, response: Response.json({ error: verdict }, { status: 403 }) };
  }
  // Stars held from before (a welcome gift, a payment made without a rate).
  if (Number(row.stars_balance) > 0) {
    row = (await convertStars(row.id).catch(() => null)) ?? row;
  }
  return {
    ok: true,
    demo: session.demo,
    player: toSessionPlayer(row, session.demo),
  };
}
