/** Smallest and largest single top-up, per payment method. */
export const DEPOSIT_LIMITS = {
  stars: { min: 1, max: 10_000 },
  ton: { min: 0.05, max: 100 },
  usdt: { min: 0.5, max: 300 },
} as const;
