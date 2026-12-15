"use client";

import { useEffect, useRef, useState } from "react";
import {
  GIFT_COLLECTIONS,
  giftImageUrl,
  giftThumbUrl,
  type GiftCollection,
  type GiftTier,
} from "@/lib/telegramGifts";

type Phase = "fly" | "boom" | "gift";

type OfferGift = {
  slug: string;
  name: string;
  model: string;
  nftId: number;
  imageUrl: string;
  thumbUrl: string;
  tier: GiftTier;
};

function pickGift(tier: GiftTier): OfferGift {
  const pool = GIFT_COLLECTIONS.filter((c) => c.tier === tier);
  const collection = (pool.length ? pool : GIFT_COLLECTIONS)[
    Math.floor(Math.random() * (pool.length ? pool.length : GIFT_COLLECTIONS.length))
  ] as GiftCollection;
  const model = collection.models[Math.floor(Math.random() * collection.models.length)]!;
  const nftId = 1 + Math.floor(Math.random() * collection.maxId);
  return {
    slug: collection.slug,
    name: collection.name,
    model,
    nftId,
    imageUrl: giftImageUrl(collection.slug, nftId),
    thumbUrl: giftThumbUrl(collection.slug),
    tier,
  };
}

function tierForMult(m: number): GiftTier {
  if (m >= 3.2) return "rare";
  if (m >= 1.85) return "mid";
  return "common";
}

function formatMult(n: number) {
  return `x${n.toFixed(2)}`;
}

export function RocketPlate({ onOpenGame }: { onOpenGame: () => void }) {
  const [phase, setPhase] = useState<Phase>("fly");
  const [progress, setProgress] = useState(0);
  const [mult, setMult] = useState(1);
  const [gift, setGift] = useState<OfferGift>(() => pickGift("common"));
  const [giftSrc, setGiftSrc] = useState(() => giftImageUrl("homemadecake", 1));
  const [boomKey, setBoomKey] = useState(0);

  const rafRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const crashAtRef = useRef(0.5);
  const tierRef = useRef<GiftTier>("common");
  const giftRef = useRef<OfferGift | null>(null);

  useEffect(() => {
    let alive = true;

    function clearTimers() {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      cancelAnimationFrame(rafRef.current);
    }

    function showGift(offer: OfferGift) {
      giftRef.current = offer;
      setGift(offer);
      setGiftSrc(offer.imageUrl);
      const pre = new Image();
      pre.onload = () => {
        if (alive && giftRef.current?.imageUrl === offer.imageUrl) setGiftSrc(offer.imageUrl);
      };
      pre.onerror = () => {
        if (alive) setGiftSrc(offer.thumbUrl);
      };
      pre.src = offer.imageUrl;
    }

    function startFlight() {
      if (!alive) return;
      clearTimers();
      crashAtRef.current = 0.38 + Math.random() * 0.48;
      tierRef.current = "common";
      setPhase("fly");
      setProgress(0);
      setMult(1);
      showGift(pickGift("common"));
      const started = performance.now();

      const tick = (now: number) => {
        if (!alive) return;
        const elapsed = (now - started) / 1000;
        const p = Math.min(1, elapsed / 3.6);
        // Smooth ease-in-out rise
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const m = 1 + Math.pow(eased, 1.15) * 4.6;
        setProgress(eased);
        setMult(m);

        const nextTier = tierForMult(m);
        if (nextTier !== tierRef.current) {
          tierRef.current = nextTier;
          showGift(pickGift(nextTier));
        }

        if (eased >= crashAtRef.current || elapsed > 4.4) {
          setPhase("boom");
          setBoomKey((k) => k + 1);
          // Final gift for crash mult
          showGift(pickGift(tierForMult(m)));

          timersRef.current.push(
            window.setTimeout(() => {
              if (!alive) return;
              setPhase("gift");
            }, 420),
          );
          timersRef.current.push(
            window.setTimeout(() => {
              if (!alive) return;
              startFlight();
            }, 4200),
          );
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    }

    startFlight();
    return () => {
      alive = false;
      clearTimers();
    };
  }, []);

  // Diagonal: upright at bottom-left → tilted rising to top-right
  const leftPct = 6 + progress * 68;
  const bottomPct = 8 + progress * 62;
  const tiltDeg = progress * 48;

  return (
    <div
      className={`preview-card rocket-plate${phase !== "fly" ? " has-gift" : ""}`}
      style={{
        background: "linear-gradient(135deg, #5ec8f7 0%, #1e88e5 48%, #0b3d91 100%)",
      }}
      role="button"
      tabIndex={0}
      onClick={onOpenGame}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenGame();
        }
      }}
    >
      <span className="badge badge-hot rocket-copy">ХИТ</span>
      <div className="preview-title rocket-copy">РАКЕТКА</div>
      <div className="preview-sub rocket-copy">
        {phase === "fly" ? "Crash · приз растёт с иксом" : phase === "boom" ? "Взрыв!" : "Приз за этот заезд"}
      </div>

      <div className="rocket-stage" aria-hidden>
        <svg className="rocket-trail" viewBox="0 0 100 100" preserveAspectRatio="none">
          {/* Matches left/bottom % path: (6,92) → (74,30) */}
          <path
            d="M6 92 C 28 78, 50 54, 74 30"
            fill="none"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="1.5"
            strokeDasharray="3.5 4.5"
            strokeLinecap="round"
          />
        </svg>

        <div
          className={`rocket-ship ${phase === "boom" ? "is-boom" : ""} ${phase === "gift" ? "is-gone" : ""}`}
          style={{
            left: `${leftPct}%`,
            bottom: `${bottomPct}%`,
            transform: `translate(-50%, 50%) rotate(${tiltDeg}deg)`,
          }}
        >
          <RocketSvg />
          {phase === "fly" ? <span className="rocket-flame" /> : null}
        </div>

        {phase !== "fly" ? (
          <div
            key={boomKey}
            className="rocket-boom"
            style={{ left: `${leftPct}%`, bottom: `${bottomPct}%` }}
          >
            {Array.from({ length: 9 }).map((_, i) => (
              <span key={i} className="rocket-spark" style={{ ["--i" as string]: String(i) }} />
            ))}
          </div>
        ) : null}
      </div>

      <div className="rocket-prize" aria-live="polite">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={giftSrc}
          alt=""
          className="rocket-prize-img"
          width={52}
          height={52}
          onError={() => {
            if (gift.thumbUrl && giftSrc !== gift.thumbUrl) setGiftSrc(gift.thumbUrl);
          }}
        />
        <span className={`rocket-prize-mult ${phase === "fly" ? "is-live" : ""}`}>{formatMult(mult)}</span>
        <span className="rocket-prize-name">
          {gift.model} #{gift.nftId}
        </span>
      </div>
    </div>
  );
}

function RocketSvg() {
  return (
    <svg className="rocket-svg" viewBox="0 0 32 48" width="24" height="36" aria-hidden>
      <path
        d="M16 2c4 8 7 16 7 26 0 4-1.5 7-3.5 9h-7C10.5 35 9 32 9 28 9 18 12 10 16 2z"
        fill="#fff"
      />
      <path d="M16 6c2.2 5 4 11 4 18h-8c0-7 1.8-13 4-18z" fill="#90caf9" />
      <circle cx="16" cy="18" r="3.2" fill="#1565c0" />
      <path d="M9 28l-5 8 6-3 1-5zm14 0l5 8-6-3-1-5z" fill="#ff7043" />
      <path d="M12 37h8l-1.5 6h-5L12 37z" fill="#eceff1" />
    </svg>
  );
}
