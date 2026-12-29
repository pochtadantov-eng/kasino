import { Address, beginCell, Cell, type Slice } from "@ton/core";

/** Tether's jetton master on TON mainnet. Anyone can mint a token named USDT; only this one counts. */
export const USDT_MASTER = "EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs";
const USDT_UNITS = 1_000_000;
// TEP-74 operation codes
const OP_TRANSFER = 0x0f8a7ea5;
const OP_NOTIFICATION = 0x7362d09c;
/** TON attached to a USDT transfer to pay its fees; what's left returns to the sender. */
export const USDT_GAS_NANO = "50000000";

export function usdtToUnits(amount: number): bigint {
  return BigInt(Math.round(amount * USDT_UNITS));
}

/** USDT → the TON it buys, rounded down to the 6 decimals the balance stores. */
export function usdtToTon(usdt: number, tonUsd: number): number {
  return Math.floor((usdt / tonUsd) * 1e6) / 1e6;
}

function commentCell(memo: string): Cell {
  return beginCell().storeUint(0, 32).storeStringTail(memo).endCell();
}

export function commentPayload(memo: string): string {
  return commentCell(memo).toBoc().toString("base64");
}

/** Message body for the sender's USDT wallet: move `amount` USDT to `to`, tagged with the memo. */
export function usdtTransferPayload(input: {
  amount: number;
  to: string;
  responseTo: string;
  memo: string;
}): string {
  return beginCell()
    .storeUint(OP_TRANSFER, 32)
    .storeUint(0, 64)
    .storeCoins(usdtToUnits(input.amount))
    .storeAddress(Address.parse(input.to))
    .storeAddress(Address.parse(input.responseTo))
    .storeBit(false)
    // 1 nanoton forwarded, so the receiving wallet is notified and gets the comment.
    .storeCoins(BigInt(1))
    .storeBit(true)
    .storeRef(commentCell(input.memo))
    .endCell()
    .toBoc()
    .toString("base64");
}

type NotificationTx = {
  transaction_id?: { hash?: string };
  in_msg?: { source?: string; msg_data?: { body?: string } };
  out_msgs?: unknown[];
};

export type UsdtTransfer = { txHash: string; from: string; amount: number; memo: string };

function readComment(payload: Slice): string {
  if (payload.remainingBits < 32 || payload.loadUint(32) !== 0) return "";
  return payload.loadStringTail().trim();
}

/**
 * USDT that arrived, read from the notifications our own USDT wallet sends to
 * the receive wallet. The sender of the notification is what proves the token:
 * a look-alike token notifies from a different address.
 */
export function parseUsdtTransfers(
  transactions: NotificationTx[],
  ourUsdtWallet: string,
): UsdtTransfer[] {
  const wallet = Address.parse(ourUsdtWallet);
  const transfers: UsdtTransfer[] = [];
  for (const tx of transactions) {
    const txHash = tx.transaction_id?.hash;
    const source = tx.in_msg?.source;
    const body = tx.in_msg?.msg_data?.body;
    if (!txHash || !source || !body) continue;
    if (!Array.isArray(tx.out_msgs) || tx.out_msgs.length > 0) continue;
    try {
      if (!Address.parse(source).equals(wallet)) continue;
      const slice = Cell.fromBase64(body).beginParse();
      if (slice.loadUint(32) !== OP_NOTIFICATION) continue;
      slice.loadUintBig(64);
      const amount = Number(slice.loadCoins()) / USDT_UNITS;
      const from = slice.loadAddress().toString();
      const memo = readComment(slice.loadBit() ? slice.loadRef().beginParse() : slice);
      if (memo && amount > 0) transfers.push({ txHash, from, amount, memo });
    } catch {
      // Not a well-formed notification.
    }
  }
  return transfers;
}
