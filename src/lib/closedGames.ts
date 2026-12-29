/** Games switched off for now: no way in from the app, and the server takes no bets. */
export const CLOSED: Record<"rocket" | "slots" | "roulette" | "dice", boolean> = {
  rocket: true,
  slots: true,
  roulette: true,
  dice: true,
};
