/** Shared by the server and the screens: how long a gift withdrawal may take. */

export const SUPPORT_USERNAME = "bragro";
/** 1 day 13 hours … 2 days 18 hours. */
export const WITHDRAW_MIN_MINUTES = 37 * 60;
export const WITHDRAW_MAX_MINUTES = 66 * 60;

/** The four bars of a request, in order. */
export const WITHDRAW_STEPS = [
  "Заявка подана",
  "Заявка рассматривается",
  "Заявка подтверждена",
  "Вывод завершён",
] as const;

/** From here on the gift may already be on its way, so the player cannot cancel. */
export const WITHDRAW_LOCKED_STAGE = 3;

export type Withdrawal = {
  id: string;
  slug: string;
  name: string;
  nftId: number;
  imageUrl: string;
  waitMinutes: number;
  /** Zero or less once the promised time has passed. */
  minutesLeft: number;
  status: "pending" | "sent" | "returned" | "cancelled";
  /** Meaningful while pending: 1 filed, 2 under review, 3 confirmed. */
  stage: number;
};

export type AdminWithdrawal = Withdrawal & {
  username: string | null;
  displayName: string;
  telegramId: number | null;
};

export function formatWait(minutes: number) {
  const total = Math.max(0, Math.ceil(minutes));
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  return [d ? `${d} д` : "", h ? `${h} ч` : "", m || (!d && !h) ? `${m} мин` : ""].filter(Boolean).join(" ");
}
