"use client";

import { useEffect, useState } from "react";
import { LiveWinsRail } from "@/components/LiveWinsRail";

type GameId = "slots" | "roulette" | "dice";

const UPGRADE_GIFT = "https://nft.fragment.com/gift/nekohelmet-128.large.jpg";
const CASE_GIFT = "https://nft.fragment.com/gift/homemadecake-88.large.jpg";
const RING_GIFT = "https://nft.fragment.com/gift/heartlocket-64.large.jpg";

export function EpicHome({
  onOpenGame,
  onOpenUpgrade,
  onOpenCases,
  demo,
  inTelegram,
}: {
  onOpenGame: (id: GameId) => void;
  onOpenUpgrade: () => void;
  onOpenCases: () => void;
  demo: boolean;
  inTelegram: boolean;
}) {
  const [upgradePct, setUpgradePct] = useState(24);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setUpgradePct((p) => (p >= 92 ? 18 : p + 1));
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  const ring = 2 * Math.PI * 44;
  const dash = (upgradePct / 100) * ring;

  return (
    <div className="epic-home fade-up">
      <LiveWinsRail inTelegram={inTelegram} demo={demo} />

      <div className="epic-grid">
        <button
          type="button"
          className="epic-card epic-card-upgrade"
          onClick={onOpenUpgrade}
        >
          <span className="epic-hit">
            <span aria-hidden>🔥</span> ХИТ
          </span>
          <div className="epic-card-copy">
            <div className="epic-card-title">Улучшение</div>
            <div className="epic-card-sub">Выбери подарок мечты</div>
          </div>
          <div className="epic-upgrade-ring" aria-hidden>
            <svg viewBox="0 0 100 100" className="epic-ring-svg">
              <circle cx="50" cy="50" r="44" className="epic-ring-track" />
              <circle
                cx="50"
                cy="50"
                r="44"
                className="epic-ring-value"
                style={{
                  strokeDasharray: `${dash} ${ring}`,
                }}
              />
            </svg>
            <div className="epic-ring-core">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={UPGRADE_GIFT} alt="" className="epic-ring-gift" width={72} height={72} />
              <span className="epic-ring-pct">{upgradePct}%</span>
            </div>
          </div>
        </button>

        <button
          type="button"
          className="epic-card epic-card-race"
          onClick={() => onOpenGame("roulette")}
        >
          <div className="epic-mini epic-mini-race" aria-hidden>
            <div className="epic-lane">
              <span>🐸</span>
              <i style={{ width: "72%" }} />
            </div>
            <div className="epic-lane">
              <span>🐱</span>
              <i style={{ width: "48%" }} />
            </div>
            <div className="epic-lane">
              <span>🐵</span>
              <i style={{ width: "61%" }} />
            </div>
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title-row">
              <span className="epic-card-title">Race</span>
              <span className="epic-new">NEW</span>
            </div>
            <div className="epic-card-sub">Первый побеждает</div>
          </div>
        </button>

        <button
          type="button"
          className="epic-card epic-card-mines"
          onClick={() => onOpenGame("dice")}
        >
          <div className="epic-mini epic-mini-mines" aria-hidden>
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className={i === 4 ? "is-gem" : ""}>
                {i === 4 ? (
                  <>
                    <b>💎</b>
                    <em>x1.4</em>
                  </>
                ) : null}
              </span>
            ))}
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Mines</div>
            <div className="epic-card-sub">Обходи мины</div>
          </div>
        </button>

        <button
          type="button"
          className="epic-card epic-card-spins"
          onClick={() => onOpenGame("slots")}
        >
          <div className="epic-mini epic-mini-spins" aria-hidden>
            {["🐵", "❤️", "🚀", "🍭", "🎁", "⭐", "🐸", "💎"].map((icon, i) => (
              <span
                key={i}
                className={i === 0 || i === 2 || i === 5 ? "is-lit" : ""}
                style={{
                  ["--a" as string]: `${(i / 8) * 360}deg`,
                }}
              >
                {icon}
              </span>
            ))}
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Spins</div>
            <div className="epic-card-sub">Собирай подарки</div>
          </div>
        </button>

        <button
          type="button"
          className="epic-card epic-card-plinko"
          onClick={() => onOpenGame("roulette")}
        >
          <div className="epic-mini epic-mini-plinko" aria-hidden>
            <div className="epic-plinko-pegs">
              {Array.from({ length: 5 }, (_, row) => (
                <div key={row} className="epic-plinko-row">
                  {Array.from({ length: row + 1 }, (_, col) => (
                    <i key={col} />
                  ))}
                </div>
              ))}
            </div>
            <span className="epic-plinko-ball">●</span>
            <div className="epic-plinko-slots">
              {Array.from({ length: 5 }, (_, i) => (
                <b key={i} />
              ))}
            </div>
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Plinko</div>
            <div className="epic-card-sub">Выигрывай до 1000х</div>
          </div>
        </button>

        <button
          type="button"
          className="epic-card epic-card-gift epic-card-bday"
          onClick={onOpenCases}
        >
          <div className="epic-mini-art" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={CASE_GIFT} alt="" width={88} height={88} />
            <span>B-DAY</span>
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Cases</div>
            <div className="epic-card-sub">Открой подарок</div>
          </div>
        </button>

        <button
          type="button"
          className="epic-card epic-card-gift epic-card-ring"
          onClick={() => onOpenGame("dice")}
        >
          <div className="epic-mini-art" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={RING_GIFT} alt="" width={88} height={88} />
          </div>
          <div className="epic-card-footer">
            <div className="epic-card-title">Gifts</div>
            <div className="epic-card-sub">Редкие призы</div>
          </div>
        </button>
      </div>
    </div>
  );
}
