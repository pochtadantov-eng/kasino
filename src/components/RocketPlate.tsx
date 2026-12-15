"use client";

import { useEffect, useRef, useState } from "react";
import { GIFT_COLLECTIONS, giftImageUrl, giftThumbUrl } from "@/lib/telegramGifts";
import { saveClaimedGift, type ClaimedGift } from "@/lib/claimedGifts";

type Phase = "fly" | "boom" | "gift";

type OfferGift = {
  slug: string;
  name: string;
  model: string;
  nftId: number;
  imageUrl: string;
  thumbUrl: string;
};

function pickGift(): OfferGift {
  const common = GIFT_COLLECTIONS.filter((c) => c.tier === "common");
  const pool = common.length ? common : GIFT_COLLECTIONS;
  const collection = pool[Math.floor(Math.random() * pool.length)]!;
  const model = collection.models[Math.floor(Math.random() * collection.models.length)]!;
  const nftId = 1 + Math.floor(Math.random() * collection.maxId);
  return {
    slug: collection.slug,
    name: collection.name,
    model,
    nftId,
    imageUrl: giftImageUrl(collection.slug, nftId),
    thumbUrl: giftThumbUrl(collection.slug),
  };
}

function formatMult(n: number) {
  return `x${n.toFixed(2)}`;
}

export function RocketPlate({
  onOpenGame,
  onClaimed,
}: {
  onOpenGame: () => void;
  onClaimed?: (gift: ClaimedGift) => void;
}) {
  const [phase, setPhase] = useState<Phase>("fly");
  const [progress, setProgress] = useState(0);
  const [mult, setMult] = useState(1);
  const [gift, setGift] = useState<OfferGift | null>(null);
  const [giftSrc, setGiftSrc] = useState("");
  const [claimed, setClaimed] = useState(false);
  const [boomKey, setBoomKey] = useState(0);

  const rafRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const crashAtRef = useRef(0.5);
  const multRef = useRef(1);

  useEffect(() => {
    let alive = true;

    function clearTimers() {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      cancelAnimationFrame(rafRef.current);
    }

    function startFlight() {
      if (!alive) return;
      clearTimers();
      crashAtRef.current = 0.34 + Math.random() * 0.54;
      setPhase("fly");
      setProgress(0);
      setMult(1);
      multRef.current = 1;
      setClaimed(false);
      setGift(null);
      setGiftSrc("");
      const started = performance.now();

      const tick = (now: number) => {
        if (!alive) return;
        const elapsed = (now - started) / 1000;
        const p = Math.min(1, elapsed / 3.2);
        const eased = p * p * (3 - 2 * p);
        const m = 1 + Math.pow(eased, 1.3) * 5.2;
        setProgress(eased);
        setMult(m);
        multRef.current = m;

        if (eased >= crashAtRef.current || elapsed > 4) {
          setPhase("boom");
          setBoomKey((k) => k + 1);
          const offer = pickGift();
          setGift(offer);
          setGiftSrc(offer.thumbUrl || offer.imageUrl);
          // Prefetch NFT art so the claim panel isn't a black square
          const pre = new Image();
          pre.onload = () => {
            if (alive) setGiftSrc(offer.imageUrl);
          };
          pre.src = offer.imageUrl;

          timersRef.current.push(
            window.setTimeout(() => {
              if (!alive) return;
              setPhase("gift");
            }, 480),
          );
          timersRef.current.push(
            window.setTimeout(() => {
              if (!alive) return;
              startFlight();
            }, 5600),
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

  function claim(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    if (!gift || claimed) return;
    const entry: ClaimedGift = {
      id: `cg-${Date.now()}-${gift.nftId}`,
      slug: gift.slug,
      name: gift.name,
      model: gift.model,
      nftId: gift.nftId,
      imageUrl: giftSrc || gift.thumbUrl,
      multiplier: Number(multRef.current.toFixed(2)),
      claimedAt: Date.now(),
    };
    saveClaimedGift(entry);
    setClaimed(true);
    onClaimed?.(entry);
  }

  const rocketBottom = `${8 + progress * 72}%`;

  return (
    <div
      className={`preview-card rocket-plate${phase === "gift" ? " has-gift" : ""}`}
      style={{
        background: "linear-gradient(125deg, #4fc3f7 0%, #1e88e5 42%, #0d47a1 100%)",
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
      <span className="badge badge-hot">ХИТ</span>
      <div className="preview-title">РАКЕТКА</div>
      <div className="preview-sub">
        {phase === "fly"
          ? "Летит · множитель растёт"
          : phase === "boom"
            ? "Взрыв!"
            : claimed
              ? "Подарок в инвентаре"
              : "Забери NFT-подарок"}
      </div>

      <div className={`rocket-mult ${phase === "fly" ? "is-live" : phase === "boom" ? "is-crash" : ""}`}>
        {formatMult(mult)}
      </div>

      <div className="rocket-stage" aria-hidden>
        <div className="rocket-rail" />
        <div
          className={`rocket-ship ${phase === "boom" ? "is-boom" : ""} ${phase === "gift" ? "is-gone" : ""}`}
          style={{ bottom: rocketBottom }}
        >
          <RocketSvg />
          {phase === "fly" ? <span className="rocket-flame" /> : null}
        </div>

        {phase !== "fly" ? (
          <div key={boomKey} className="rocket-boom" style={{ bottom: rocketBottom }}>
            {Array.from({ length: 9 }).map((_, i) => (
              <span key={i} className="rocket-spark" style={{ ["--i" as string]: String(i) }} />
            ))}
          </div>
        ) : null}
      </div>

      {phase === "gift" && gift ? (
        <div
          className="rocket-gift"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          role="presentation"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={giftSrc}
            alt=""
            className="rocket-gift-img"
            width={44}
            height={44}
            onError={() => {
              if (gift.imageUrl && giftSrc !== gift.imageUrl) setGiftSrc(gift.imageUrl);
              else if (gift.thumbUrl && giftSrc !== gift.thumbUrl) setGiftSrc(gift.thumbUrl);
            }}
          />
          <div className="rocket-gift-meta">
            <span className="rocket-gift-name">
              {gift.model} #{gift.nftId}
            </span>
            <span className="rocket-gift-mult">{formatMult(mult)}</span>
          </div>
          <button
            type="button"
            className={`rocket-claim ${claimed ? "is-done" : ""}`}
            disabled={claimed}
            onClick={claim}
          >
            {claimed ? "Забрано" : "Забрать"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function RocketSvg() {
  return (
    <svg className="rocket-svg" viewBox="0 0 32 48" width="22" height="34" aria-hidden>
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
