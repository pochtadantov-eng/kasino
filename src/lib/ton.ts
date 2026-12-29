import { Address } from "@ton/core";

/**
 * Mainnet wallet that receives deposits, in non-bounceable form so a transfer
 * stays even if the wallet contract is not deployed yet. Empty when the env
 * value is missing, mistyped (checksum) or a testnet address.
 */
export function tonReceiveAddress(): string {
  const raw = process.env.TON_RECEIVE_ADDRESS?.trim() ?? "";
  if (!raw) return "";
  try {
    if (Address.isFriendly(raw) && Address.parseFriendly(raw).isTestOnly) return "";
    return Address.parse(raw).toString({ bounceable: false, urlSafe: true });
  } catch {
    return "";
  }
}

export function tonDepositsEnabled(): boolean {
  return tonReceiveAddress() !== "";
}

/** Amount in TON → nanotons string for TON Connect. */
export function toNano(amount: number): string {
  return String(BigInt(Math.round(amount * 1e9)));
}

/** Nanotons → TON, rounded down to the 6 decimals the balance stores. */
export function fromNano(nanotons: string | number | bigint): number {
  return Number(BigInt(nanotons) / BigInt(1000)) / 1e6;
}

type ToncenterTx = {
  transaction_id?: { hash?: string };
  in_msg?: { source?: string; value?: string; message?: string };
  out_msgs?: unknown[];
};

export type TonTransfer = { txHash: string; from: string; amount: number; memo: string };

/**
 * Incoming transfers that stayed on the receive wallet. A transaction with
 * outgoing messages is skipped: that is what a bounced (returned) transfer
 * looks like.
 */
export function parseTonTransfers(transactions: ToncenterTx[]): TonTransfer[] {
  const transfers: TonTransfer[] = [];
  for (const tx of transactions) {
    const txHash = tx.transaction_id?.hash;
    const msg = tx.in_msg;
    if (!txHash || !msg?.source || !msg.value) continue;
    if (!Array.isArray(tx.out_msgs) || tx.out_msgs.length > 0) continue;
    const memo = msg.message?.trim() ?? "";
    const amount = fromNano(msg.value);
    if (memo && amount > 0) transfers.push({ txHash, from: msg.source, amount, memo });
  }
  return transfers;
}

/** Toncenter allows about one request per second without a key. */
let recent: { at: number; address: string; transfers: TonTransfer[] } | null = null;

/** Latest transfers to the receive wallet, or null when Toncenter can't answer. */
export async function recentTonTransfers(): Promise<TonTransfer[] | null> {
  const address = tonReceiveAddress();
  if (!address) return null;
  if (recent && recent.address === address && Date.now() - recent.at < 2000) return recent.transfers;

  const url = new URL("https://toncenter.com/api/v2/getTransactions");
  url.searchParams.set("address", address);
  url.searchParams.set("limit", "100");
  const apiKey = process.env.TONCENTER_API_KEY?.trim();

  try {
    const res = await fetch(url.toString(), {
      headers: { accept: "application/json", ...(apiKey ? { "x-api-key": apiKey } : {}) },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; result?: ToncenterTx[] };
    if (!data.ok || !Array.isArray(data.result)) return null;
    recent = { at: Date.now(), address, transfers: parseTonTransfers(data.result) };
    return recent.transfers;
  } catch {
    return null;
  }
}
