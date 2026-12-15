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

/** Wavy climb: rises with a smooth S-curve left↔right. t in 0..1 */
function wavePose(t: number) {
  const clamped = Math.max(0, Math.min(1, t));
  // Horizontal wave while climbing
  const wave = Math.sin(clamped * Math.PI * 2.35) * 0.145;
  const x = 0.1 + clamped * 0.55 + wave;
  const y = clamped;
  // Tangent angle from vertical (asset already points ~45° up-right)
  const dt = 0.02;
  const t2 = Math.min(1, clamped + dt);
  const wave2 = Math.sin(t2 * Math.PI * 2.35) * 0.145;
  const x2 = 0.1 + t2 * 0.55 + wave2;
  const dx = x2 - x;
  const dy = t2 - clamped || 0.001;
  // atan2(dx, dy): 0 = straight up; positive = tilting toward top-right
  const tiltFromVertical = (Math.atan2(dx, dy) * 180) / Math.PI;
  // Photo rocket is drawn at ~45°; offset so it follows the path nose-first
  const tiltDeg = tiltFromVertical - 8;
  return {
    leftPct: x * 100,
    bottomPct: 6 + y * 70,
    tiltDeg,
  };
}

/** SVG trail matching wavePose in a 0..100 viewBox (y down) */
const TRAIL_D = (() => {
  const pts: string[] = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24;
    const p = wavePose(t);
    const x = p.leftPct;
    const y = 100 - p.bottomPct;
    pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return pts.join(" ");
})();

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
      crashAtRef.current = 0.4 + Math.random() * 0.45;
      tierRef.current = "common";
      setPhase("fly");
      setProgress(0);
      setMult(1);
      showGift(pickGift("common"));
      const started = performance.now();

      const tick = (now: number) => {
        if (!alive) return;
        const elapsed = (now - started) / 1000;
        const p = Math.min(1, elapsed / 3.8);
        // Smooth ease along the wave
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const m = 1 + Math.pow(eased, 1.15) * 4.6;
        setProgress(eased);
        setMult(m);

        const nextTier = tierForMult(m);
        if (nextTier !== tierRef.current) {
          tierRef.current = nextTier;
          showGift(pickGift(nextTier));
        }

        if (eased >= crashAtRef.current || elapsed > 4.6) {
          setPhase("boom");
          setBoomKey((k) => k + 1);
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

  const pose = wavePose(progress);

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
          <path
            d={TRAIL_D}
            fill="none"
            stroke="rgba(255,255,255,0.34)"
            strokeWidth="1.6"
            strokeDasharray="3.5 4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <div
          className={`rocket-ship ${phase === "boom" ? "is-boom" : ""} ${phase === "gift" ? "is-gone" : ""}`}
          style={{
            left: `${pose.leftPct}%`,
            bottom: `${pose.bottomPct}%`,
            transform: `translate(-50%, 50%) rotate(${pose.tiltDeg}deg)`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/rocket.png" alt="" className="rocket-art" width={56} height={56} draggable={false} />
        </div>

        {phase !== "fly" ? (
          <div
            key={boomKey}
            className="rocket-boom"
            style={{ left: `${pose.leftPct}%`, bottom: `${pose.bottomPct}%` }}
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
