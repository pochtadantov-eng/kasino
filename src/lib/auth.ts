import { getPlayer, toSessionPlayer } from "./players";
import { readSession } from "./session";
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
  const row = await getPlayer(session.playerId);
  if (!row) {
    return {
      ok: false,
      response: Response.json({ error: "player_not_found" }, { status: 401 }),
    };
  }
  return {
    ok: true,
    demo: session.demo,
    player: toSessionPlayer(row, session.demo),
  };
}
