/** Selling a gift back pays its floor value minus a 10% fee. */
export const SELL_PAYOUT_RATE = 0.9;

export function sellPayout(valueTon: number): number {
  return Math.floor(valueTon * SELL_PAYOUT_RATE * 100) / 100;
}
