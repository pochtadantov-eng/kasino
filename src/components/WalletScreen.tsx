"use client";

import { CryptoDepositPanel } from "@/components/CryptoDepositPanel";
import { StarsDepositPanel } from "@/components/StarsDepositPanel";
import { StarIcon, TonIcon } from "@/components/TonIcon";
import type { SessionPlayer } from "@/lib/types";

type Currency = "stars" | "ton";

export function WalletScreen({
  starsLive,
  currency,
  setCurrency,
  onDeposit,
  onTonCredited,
  onStatus,
  status,
}: {
  starsLive: boolean;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  onDeposit: (n: number) => void;
  onTonCredited: (player: SessionPlayer) => void;
  onStatus: (msg: string) => void;
  status: string;
}) {
  return (
    <section className="fade-up px-4 pb-6">
      <h2 className="mb-3 text-xl font-bold">Пополнить</h2>
      <div className="pay-tabs mb-4">
        <button
          type="button"
          className={`pay-tab ${currency === "ton" ? "active" : ""}`}
          onClick={() => setCurrency("ton")}
        >
          <TonIcon size={14} />
          Крипта
        </button>
        <button
          type="button"
          className={`pay-tab ${currency === "stars" ? "active" : ""}`}
          onClick={() => setCurrency("stars")}
        >
          <StarIcon size={14} />
          Stars
        </button>
      </div>

      {currency === "stars" ? (
        <StarsDepositPanel live={starsLive} onDeposit={onDeposit} />
      ) : (
        <CryptoDepositPanel onCredited={onTonCredited} onStatus={onStatus} />
      )}

      {status ? (
        <p className="mt-3 text-center text-sm text-[var(--gold)]" role="status">
          {status}
        </p>
      ) : null}
    </section>
  );
}
