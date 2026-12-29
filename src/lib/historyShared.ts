export type HistoryFilter = "all" | "in" | "out";

export type Operation = {
  id: string;
  /** Unix time, ms. */
  at: number;
  currency: "stars" | "ton";
  /** Positive is money in, negative is money out. */
  amount: number;
  title: string;
};
