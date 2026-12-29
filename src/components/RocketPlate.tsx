"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  GIFT_COLLECTIONS,
  giftImageUrl,
  type GiftCollection,
  type GiftTier,
} from "@/lib/telegramGifts";
import { ClosedMark } from "@/components/ClosedMark";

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
  const list = pool.length ? pool : GIFT_COLLECTIONS;
  const collection = list[Math.floor(Math.random() * list.length)] as GiftCollection;
  const model = collection.models[Math.floor(Math.random() * collection.models.length)]!;
  const nftId = 1 + Math.floor(Math.random() * Math.min(collection.maxId, 400));
  return {
    slug: collection.slug,
    name: collection.name,
    model,
    nftId,
    imageUrl: giftImageUrl(collection.slug, nftId, "large"),
    thumbUrl: giftImageUrl(collection.slug, nftId, "medium"),
    tier,
  };
}

function tierForMult(m: number): GiftTier {
  if (m >= 3.2) return "rare";
  if (m >= 1.85) return "mid";
  return "common";
}

function tierLabel(t: GiftTier) {
  return t === "rare" ? "РЕДКОЕ" : t === "mid" ? "СРЕДНЕЕ" : "ОБЫЧНОЕ";
}

const SPARK_COLORS = ["#fff6c0", "#ffd54f", "#ff8a4c", "#ff5252", "#ffffff"];
const SPARKS = Array.from({ length: 36 }, (_, i) => {
  const angle = (i / 36) * Math.PI * 2 + (i % 3) * 0.11;
  const reach = 34 + ((i * 29) % 58);
  return {
    dx: Math.cos(angle) * reach,
    dy: Math.sin(angle) * reach,
    size: 5 + (i % 5),
    color: SPARK_COLORS[i % SPARK_COLORS.length]!,
  };
});

function formatMult(n: number) {
  const fixed = n.toFixed(2);
  return fixed;
}

const MILESTONES = [1.2, 1.5, 2, 2.8, 3.6, 4.5, 5.5];
const TAG_SLOTS = [
  { left: "40%", top: "54%", rotate: -9 },
  { left: "84%", top: "70%", rotate: 8 },
  { left: "56%", top: "76%", rotate: -4 },
];

export function RocketPlate({ onOpenGame, closed }: { onOpenGame: () => void; closed: boolean }) {
  const [phase, setPhase] = useState<Phase>("fly");
  const [progress, setProgress] = useState(0);
  const [mult, setMult] = useState(1);
  const [tier, setTier] = useState<GiftTier>("common");
  const [gift, setGift] = useState<OfferGift>(() => pickGift("common"));
  const [giftSrc, setGiftSrc] = useState(() => gift.imageUrl);
  const [boomKey, setBoomKey] = useState(0);

  const rafRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const crashAtRef = useRef(0.5);
  const tierRef = useRef<GiftTier>("common");
  const giftRef = useRef<OfferGift>(gift);

  useEffect(() => {
    if (closed) return;
    let alive = true;

    function clearTimers() {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      cancelAnimationFrame(rafRef.current);
    }

    function applyGift(offer: OfferGift) {
      giftRef.current = offer;
      setGift(offer);
      setGiftSrc(offer.imageUrl);
      const pre = new Image();
      pre.onload = () => {
        if (alive && giftRef.current.imageUrl === offer.imageUrl) setGiftSrc(offer.imageUrl);
      };
      pre.onerror = () => {
        if (alive) setGiftSrc(offer.thumbUrl);
      };
      pre.src = offer.imageUrl;
    }

    function flight() {
      if (!alive) return;
      clearTimers();
      crashAtRef.current = 0.32 + Math.random() * 0.52;
      tierRef.current = "common";
      setPhase("fly");
      setProgress(0);
      setMult(1);
      setTier("common");
      applyGift(pickGift("common"));
      const started = performance.now();

      const tick = (now: number) => {
        if (!alive) return;
        const elapsed = (now - started) / 1000;
        const p = Math.min(1, elapsed / 4.1);
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const m = 1 + Math.pow(eased, 1.15) * 5.4;
        setProgress(eased);
        setMult(m);

        const nextTier = tierForMult(m);
        if (nextTier !== tierRef.current) {
          tierRef.current = nextTier;
          setTier(nextTier);
          applyGift(pickGift(nextTier));
        }

        if (eased >= crashAtRef.current || elapsed > 5.6) {
          setBoomKey((k) => k + 1);
          setPhase("boom");
          applyGift(pickGift(tierForMult(m)));

          timersRef.current.push(
            window.setTimeout(() => {
              if (!alive) return;
              setPhase("gift");
            }, 480),
          );
          timersRef.current.push(
            window.setTimeout(() => {
              if (!alive) return;
              flight();
            }, 3800),
          );
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    }

    flight();
    return () => {
      alive = false;
      clearTimers();
    };
  }, [closed]);

  const wobble = Math.max(0, (mult - 2.2) * 1.6);
  const passed = MILESTONES.filter((m) => mult >= m);

  return (
    <motion.div
      className={`preview-card banner rk${closed ? " is-closed" : ""}`}
      role="button"
      tabIndex={closed ? -1 : 0}
      aria-disabled={closed}
      onClick={closed ? undefined : onOpenGame}
      onKeyDown={(e) => {
        if (!closed && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onOpenGame();
        }
      }}
      animate={phase === "boom" ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
      transition={{ duration: 0.45 }}
    >
      <div className="rk-streaks" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              top: `${(i * 53) % 100}%`,
              animationDelay: `${-(i * 0.17)}s`,
              animationDuration: `${0.9 + (i % 4) * 0.25}s`,
            }}
          />
        ))}
      </div>

      <span className="banner-badge is-hot">
        <img src="/art/fire.png" alt="" />
        ХИТ
      </span>
      <span className="banner-title">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M14 4c3-2 6-2 6-2s0 3-2 6l-6 7-4-4 6-7ZM7 12l-4 1 3-5 5-1-4 5Zm5 5-1 5 5-3 1-5-5 3ZM5 16c-2 1-3 5-3 5s4-1 5-3l-2-2Z" />
        </svg>
        РАКЕТКА
      </span>

      <div aria-hidden>
        {phase === "fly"
          ? passed.slice(-4, -1).map((m) => {
              const slot = TAG_SLOTS[MILESTONES.indexOf(m) % TAG_SLOTS.length]!;
              return (
                <motion.span
                  key={m}
                  className="rk-tag is-small"
                  style={{ left: slot.left, top: slot.top, rotate: slot.rotate }}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 0.95, x: -14, y: 6 }}
                  transition={{ duration: 0.5 }}
                >
                  x{formatMult(m)}
                </motion.span>
              );
            })
          : null}

        <motion.span
          className={`rk-tag is-main is-${tier}${phase === "fly" ? "" : " is-crashed"}`}
          style={{ rotate: -7 }}
          animate={{ scale: phase === "boom" ? [1, 1.35, 1] : 1 }}
          transition={{ duration: 0.4 }}
        >
          x{formatMult(mult)}
        </motion.span>

        {phase === "fly" ? (
          <div className="rk-ship" style={{ transform: `translate(${progress * 12}px, ${-progress * 16}px)` }}>
            <motion.div
              animate={{ rotate: [-wobble, wobble, -wobble], y: [0, -5, 0] }}
              transition={{
                rotate: { duration: 0.14, repeat: Infinity },
                y: { duration: 1.2, repeat: Infinity, ease: "easeInOut" },
              }}
            >
              <span className="rk-flame" />
              <img src="/art/rocket.png" alt="" />
            </motion.div>
          </div>
        ) : null}

        {phase !== "fly" ? (
          <div className="rk-burst" key={`burst-${boomKey}`}>
            <motion.img
              src="/art/boom.png"
              alt=""
              initial={{ scale: 0.2, opacity: 0, rotate: -30 }}
              animate={{ scale: [0.2, 1.5, 1.1], opacity: [0, 1, 0], rotate: 10 }}
              transition={{ duration: 1.1, times: [0, 0.3, 1], ease: "easeOut" }}
            />
            {SPARKS.map((spark, i) => (
              <motion.i
                key={i}
                style={{ width: spark.size, height: spark.size, background: spark.color, color: spark.color }}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: spark.dx, y: [0, spark.dy, spark.dy + 26], opacity: [1, 1, 0], scale: 0.45 }}
                transition={{ duration: 1.3, ease: "easeOut" }}
              />
            ))}
          </div>
        ) : null}
      </div>

      <AnimatePresence>
        {phase === "gift" ? (
          <motion.div
            key={gift.imageUrl}
            className={`rk-prize is-${tier}`}
            initial={{ scale: 0, rotate: -25 }}
            animate={{ scale: 1, rotate: 5 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 16 }}
          >
            <img
              src={giftSrc}
              alt=""
              onError={() => setGiftSrc(giftSrc === gift.thumbUrl ? "/art/gift.png" : gift.thumbUrl)}
            />
            <span>{tierLabel(tier)}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {closed ? <ClosedMark /> : null}
    </motion.div>
  );
}
