/** Per-operator luck overrides (admin only). Stored in app_kv. */

import { sql } from "@/lib/db";
import type { CasePrize, CaseTable } from "@/lib/cases";
import {
  DEFAULT_ADMIN_LUCK,
  type AdminLuck,
  type CaseLuckMode,
} from "@/lib/adminLuckShared";

export type { AdminLuck, CaseLuckMode } from "@/lib/adminLuckShared";
export { DEFAULT_ADMIN_LUCK } from "@/lib/adminLuckShared";

function luckKey(playerId: string) {
  return `admin_luck:${playerId}`;
}

function parseLuck(raw: string | null | undefined): AdminLuck {
  if (!raw) return { ...DEFAULT_ADMIN_LUCK };
  try {
    const data = JSON.parse(raw) as Partial<AdminLuck>;
    const caseMode: CaseLuckMode =
      data.caseMode === "always_win" || data.caseMode === "best_gift" ? data.caseMode : "fair";
    return {
      upgradeForceWin: Boolean(data.upgradeForceWin),
      caseMode,
      gamesForceWin: Boolean(data.gamesForceWin),
    };
  } catch {
    return { ...DEFAULT_ADMIN_LUCK };
  }
}

export async function getAdminLuck(playerId: string): Promise<AdminLuck> {
  const rows = await sql<{ value: string }>("select value from app_kv where key = $1", [
    luckKey(playerId),
  ]);
  return parseLuck(rows[0]?.value);
}

export async function setAdminLuck(playerId: string, luck: AdminLuck): Promise<AdminLuck> {
  const next: AdminLuck = {
    upgradeForceWin: Boolean(luck.upgradeForceWin),
    caseMode:
      luck.caseMode === "always_win" || luck.caseMode === "best_gift" ? luck.caseMode : "fair",
    gamesForceWin: Boolean(luck.gamesForceWin),
  };
  await sql(
    `insert into app_kv (key, value, updated_at) values ($1, $2, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [luckKey(playerId), JSON.stringify(next)],
  );
  return next;
}

/** Pick a forced case prize according to admin luck. */
export function pickForcedCasePrize(table: CaseTable, mode: CaseLuckMode): CasePrize | null {
  if (mode === "fair") return null;
  if (mode === "always_win") {
    const wins = table.prizes.filter((p) => p.profit);
    if (!wins.length) return table.prizes[0] ?? null;
    const gifts = wins.filter((p) => p.kind === "gift");
    const pool = gifts.length ? gifts : wins;
    return pool.reduce((best, p) => (p.value > best.value ? p : best));
  }
  const gifts = table.prizes.filter((p) => p.kind === "gift");
  const pool = gifts.length ? gifts : table.prizes;
  if (!pool.length) return null;
  return pool.reduce((best, p) => (p.value > best.value ? p : best));
}
