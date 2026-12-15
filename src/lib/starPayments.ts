import { telegramApi } from "./telegram";

export type StarTransaction = {
  id: string;
  amount: number;
  date: number;
  source?: {
    type?: string;
    user?: { id?: number };
    invoice_payload?: string;
  };
};

/** Confirm a Stars payment exists on Telegram before crediting a balance. */
export async function findVerifiedStarTransaction(input: {
  invoicePayload: string;
  payerTelegramId: number;
  amount: number;
  chargeId?: string | null;
}): Promise<StarTransaction | null> {
  const txRes = await telegramApi<{ transactions?: StarTransaction[] }>("getStarTransactions", {
    offset: 0,
    limit: 100,
  });
  if (!txRes.ok) return null;

  const candidates = (txRes.result.transactions || []).filter((tx) => {
    const src = tx.source;
    if (!src || src.type !== "user") return false;
    if (src.invoice_payload !== input.invoicePayload) return false;
    if (Number(src.user?.id) !== Number(input.payerTelegramId)) return false;
    return Number(tx.amount) === Number(input.amount);
  });

  if (!candidates.length) return null;
  if (input.chargeId) {
    const byCharge = candidates.find((tx) => tx.id === input.chargeId);
    if (byCharge) return byCharge;
  }
  return candidates[0] ?? null;
}
