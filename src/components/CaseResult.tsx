"use client";

import { createPortal } from "react-dom";
import { NftCut } from "@/components/NftCut";
import { TonCoin } from "@/components/TonCoin";
import { TonIcon } from "@/components/TonIcon";
import { caseRarity } from "@/lib/cases";
import type { ClaimedGift } from "@/lib/claimedGifts";
import { formatTon } from "@/lib/upgradeOdds";

export type OpenPrize = {
  id: string;
  kind: "ton" | "gift";
  value: number;
  profit: boolean;
  gift: {
    id?: string;
    slug: string;
    name: string;
    model: string;
    nftId: number;
    imageUrl: string;
    value: number;
  } | null;
};

export type WonPrize = { prize: OpenPrize; claimed: ClaimedGift | null };

function Picture({ prize, className }: { prize: OpenPrize; className: string }) {
  return prize.gift ? (
    <NftCut slug={prize.gift.slug} nftId={prize.gift.nftId} animated className={className} />
  ) : (
    <TonCoin className={`${className} is-coin`} />
  );
}

/** "+3.5" or "−13.2" against what was paid. */
function Delta({ value }: { value: number }) {
  return (
    <b className={value >= 0 ? "is-up" : "is-down"}>
      {value >= 0 ? "+" : "−"}
      {formatTon(Math.abs(value))}
    </b>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M12 3l8 9h-5v9H9v-9H4z" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M8 7a4 4 0 0 1 8 0h2.5a1.5 1.5 0 0 1 1.5 1.400l.8 11A2 2 0 0 1 18.800 21.500H5.200a2 2 0 0 1-2-2.100l.8-11A1.500 1.500 0 0 1 5.500 7H8zm2 0h4a2 2 0 0 0-4 0z" />
    </svg>
  );
}

/** What fell out of the opened cases, over the whole screen. */
export function CaseResult({
  won,
  price,
  onClose,
  onInventory,
  onUpgrade,
}: {
  won: WonPrize[];
  /** Of one case; 0 for the free one. */
  price: number;
  onClose: () => void;
  onInventory: () => void;
  onUpgrade: (gift: ClaimedGift) => void;
}) {
  const total = won.reduce((sum, w) => sum + w.prize.value, 0);
  const paid = price * won.length;
  const win = !price || total > paid;
  const single = won.length === 1 ? won[0]! : null;
  const gifts = won.some((w) => w.claimed);
  const tier = caseRarity(Math.max(...won.map((w) => w.prize.value)), price);

  return createPortal(
    <div
      className={`cr ${win ? "is-win" : "is-lose"} is-${tier}${single ? "" : " is-many"}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cr-verdict"
    >
      <button type="button" className="cr-x" aria-label="Закрыть" onClick={onClose}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>

      <div className="cr-body">
        <h3 id="cr-verdict" className="cr-verdict">
          {!price ? "Ваш приз" : win ? "Вы в плюсе" : "Не повезло"}
        </h3>

        {single ? (
          <>
            <div className="cr-stage">
              {win ? (
                <>
                  <span className="case-rays" />
                  <span className="cr-sparks" aria-hidden>
                    {Array.from({ length: 18 }, (_, i) => (
                      <i
                        key={i}
                        style={{ "--a": `${i * 20}deg`, "--d": `${120 + (i % 3) * 34}px` } as React.CSSProperties}
                      />
                    ))}
                  </span>
                </>
              ) : null}
              <span className="cr-floor" />
              <span className="cr-float">
                <Picture prize={single.prize} className="cr-item" />
              </span>
            </div>
            <p className="cr-name">{single.prize.gift ? single.prize.gift.name : `${formatTon(single.prize.value)} TON`}</p>
            <p className="cr-chips">
              {single.prize.gift ? (
                <>
                  <span>{single.prize.gift.model}</span>
                  <span>#{single.prize.gift.nftId}</span>
                </>
              ) : (
                <span>TON на баланс</span>
              )}
            </p>
            <div className="cr-stats">
              <div>
                <small>{single.prize.gift ? "Стоимость" : "На баланс"}</small>
                <b>
                  <TonIcon size={18} /> {formatTon(single.prize.value)}
                </b>
              </div>
              {price ? (
                <div>
                  <small>К цене кейса</small>
                  <Delta value={single.prize.value - price} />
                </div>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <div className="cr-stats">
              <div>
                <small>Выпало на</small>
                <b>
                  <TonIcon size={18} /> {formatTon(total)}
                </b>
              </div>
              <div>
                <small>К цене {won.length} кейсов</small>
                <Delta value={total - paid} />
              </div>
            </div>
            <ul className="cr-grid">
              {won.map(({ prize, claimed }, i) => (
                <li
                  key={claimed?.id ?? i}
                  className={`cr-card is-${caseRarity(prize.value, price)}`}
                  style={{ animationDelay: `${i * 90}ms` }}
                >
                  <Picture prize={prize} className="cr-card-item" />
                  <span className="cr-card-name">{prize.gift ? prize.gift.name : "TON на баланс"}</span>
                  <b>
                    <TonIcon size={13} /> {formatTon(prize.value)}
                  </b>
                  {claimed ? (
                    <button type="button" onClick={() => onUpgrade(claimed)}>
                      <ArrowIcon /> Улучшить
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="cr-actions">
        {gifts ? (
          <div className="cr-row">
            {single?.claimed ? (
              <button type="button" className="cr-btn is-upgrade" onClick={() => onUpgrade(single.claimed!)}>
                <ArrowIcon /> Улучшить
              </button>
            ) : null}
            <button type="button" className="cr-btn is-inv" onClick={onInventory}>
              <BagIcon /> В инвентарь
            </button>
          </div>
        ) : null}
        <button type="button" className="cr-btn is-again" onClick={onClose}>
          {price ? "Ещё раз" : "Понятно"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
