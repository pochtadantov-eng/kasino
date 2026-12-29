import { Address } from "@ton/core";
import { USDT_MASTER } from "@/lib/usdt";

/** The wallet that receives all deposits: TON, and USDT on the TON network. */
const TON_RECEIVE_WALLET = "UQBQ6J1h-LIGWM8ZMV7hTVWToenPwEd1nDi2fQIz1dH5_nR4";

/**
 * The receive wallet in non-bounceable form, so a transfer stays even if the
 * wallet contract is not deployed yet. Empty if the constant is mistyped
 * (checksum) or is a testnet address.
 */
export function tonReceiveAddress(): string {
  try {
    if (Address.parseFriendly(TON_RECEIVE_WALLET).isTestOnly) return "";
    return Address.parse(TON_RECEIVE_WALLET).toString({ bounceable: false, urlSafe: true });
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

async function toncenter<T>(path: string, params: Record<string, string>): Promise<T | null> {
  const url = new URL(`https://toncenter.com/api/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const apiKey = process.env.TONCENTER_API_KEY?.trim();
  try {
    const res = await fetch(url.toString(), {
      headers: { accept: "application/json", ...(apiKey ? { "x-api-key": apiKey } : {}) },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Toncenter allows about one request per second without a key. */
let recent: { at: number; transactions: ToncenterTx[] } | null = null;

/** Latest transactions of the receive wallet, or null when Toncenter can't answer. */
export async function recentTransactions(): Promise<ToncenterTx[] | null> {
  const address = tonReceiveAddress();
  if (!address) return null;
  if (recent && Date.now() - recent.at < 2000) return recent.transactions;

  const data = await toncenter<{ ok?: boolean; result?: ToncenterTx[] }>("v2/getTransactions", {
    address,
    limit: "100",
  });
  if (!data?.ok || !Array.isArray(data.result)) return null;
  recent = { at: Date.now(), transactions: data.result };
  return recent.transactions;
}

export type UsdtWallet = { address: string; units: bigint };

/**
 * The owner's USDT wallet: null if they never held USDT, undefined when
 * Toncenter can't answer.
 */
export async function usdtWalletOf(owner: string): Promise<UsdtWallet | null | undefined> {
  const data = await toncenter<{ jetton_wallets?: { address?: string; balance?: string }[] }>(
    "v3/jetton/wallets",
    { owner_address: owner, jetton_address: USDT_MASTER, limit: "1" },
  );
  if (!Array.isArray(data?.jetton_wallets)) return undefined;
  const wallet = data.jetton_wallets[0];
  if (!wallet?.address) return null;
  return {
    address: Address.parse(wallet.address).toString({ bounceable: true, urlSafe: true }),
    units: BigInt(wallet.balance ?? "0"),
  };
}

let ourUsdt: { at: number; address: string | null } | null = null;

/** Our own USDT wallet. Its address never changes, so it is looked up once. */
export async function ourUsdtWallet(): Promise<string | null | undefined> {
  // "None yet" is remembered briefly too, so polling doesn't use up the rate limit.
  if (ourUsdt && (ourUsdt.address || Date.now() - ourUsdt.at < 10_000)) return ourUsdt.address;
  const wallet = await usdtWalletOf(tonReceiveAddress());
  if (wallet === undefined) return undefined;
  ourUsdt = { at: Date.now(), address: wallet?.address ?? null };
  return ourUsdt.address;
}
