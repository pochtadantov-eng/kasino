export function tonReceiveAddress(): string {
  return process.env.TON_RECEIVE_ADDRESS?.trim() ?? "";
}

export function tonDepositsEnabled(): boolean {
  return tonReceiveAddress() !== "";
}

/** Amount in TON → nanotons string for TON Connect. */
export function toNano(amount: number): string {
  return String(BigInt(Math.round(amount * 1e9)));
}

export function fromNano(nanotons: string | number | bigint): number {
  return Number(BigInt(nanotons)) / 1e9;
}

type ToncenterTx = {
  transaction_id?: { hash?: string };
  in_msg?: {
    source?: string;
    destination?: string;
    value?: string;
    message?: string;
    msg_data?: { text?: string; body?: string };
  };
};

/**
 * Verify an incoming payment to our receive address via Toncenter.
 * Memo must match exactly (kasino:{id}); optional txHash must match when given.
 */
export async function findIncomingTonPayment(input: {
  memo: string;
  minAmountTon: number;
  txHash?: string;
}): Promise<{ ok: true; txHash: string; from: string; amount: number } | { ok: false; reason: string }> {
  const address = tonReceiveAddress();
  if (!address) return { ok: false, reason: "receive_address_missing" };

  const url = new URL("https://toncenter.com/api/v2/getTransactions");
  url.searchParams.set("address", address);
  url.searchParams.set("limit", "40");

  const res = await fetch(url.toString(), {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return { ok: false, reason: "toncenter_unavailable" };
  const data = (await res.json()) as {
    ok?: boolean;
    result?: ToncenterTx[];
  };
  if (!data.ok || !Array.isArray(data.result)) {
    return { ok: false, reason: "toncenter_bad_response" };
  }

  const want = input.memo.trim();
  const wantHash = input.txHash?.trim() || "";

  for (const tx of data.result) {
    const hash = tx.transaction_id?.hash;
    if (!hash) continue;
    if (wantHash && hash !== wantHash) continue;

    const msg = tx.in_msg;
    if (!msg) continue;

    const text = (msg.message || msg.msg_data?.text || "").trim();
    if (text !== want) continue;

    const amount = fromNano(msg.value || "0");
    if (amount + 1e-9 < input.minAmountTon) continue;

    return {
      ok: true,
      txHash: hash,
      from: msg.source || "",
      amount,
    };
  }
  return { ok: false, reason: "tx_not_found" };
}
