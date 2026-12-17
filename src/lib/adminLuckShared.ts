/** Client-safe admin luck types (no DB imports). */

export type CaseLuckMode = "fair" | "always_win" | "best_gift";

export type AdminLuck = {
  /** Upgrade spinner always lands in the win sector. */
  upgradeForceWin: boolean;
  /** Case opens: fair | always a profit prize | most expensive gift. */
  caseMode: CaseLuckMode;
  /** Classic games (slots / roulette / dice) always pay out. */
  gamesForceWin: boolean;
};

export const DEFAULT_ADMIN_LUCK: AdminLuck = {
  upgradeForceWin: false,
  caseMode: "fair",
  gamesForceWin: false,
};
