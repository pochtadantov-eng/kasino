"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  GIFT_COLLECTIONS,
  giftImageUrl,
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

function cubic(t: number, p0: number, p1: number, p2: number, p3: number) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function pathPose(t: number) {
  const c = Math.max(0, Math.min(1, t));
  const x = cubic(c, 0.17, 0.34, 0.56, 0.78);
  const y = cubic(c, 0.17, 0.2, 0.44, 0.82);
  const dt = 0.015;
  const n = Math.min(1, c + dt);
  const nx = cubic(n, 0.17, 0.34, 0.56, 0.78);
  const ny = cubic(n, 0.17, 0.2, 0.44, 0.82);
  const dx = nx - x;
  const dy = ny - y || 1e-4;
  const angle = (Math.atan2(dx * 343, dy * 220) * 180) / Math.PI;
  return {
    x: x * 100,
    y: y * 100,
    angle: angle - 45,
  };
}

function trailPath(until: number) {
  const pts: string[] = [];
  for (let i = 0; i <= 32; i += 1) {
    const p = pathPose((i / 32) * until);
    pts.push(`${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${(100 - p.y).toFixed(2)}`);
  }
  return pts.join(" ");
}

const TRAIL_D = trailPath(1);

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

function tierClass(t: GiftTier) {
  return t === "rare" ? "rp-tier-rare" : t === "mid" ? "rp-tier-mid" : "rp-tier-common";
}

export function RocketPlate({ onOpenGame }: { onOpenGame: () => void }) {
  const [phase, setPhase] = useState<Phase>("fly");
  const [progress, setProgress] = useState(0);
  const [mult, setMult] = useState(1);
  const [tier, setTier] = useState<GiftTier>("common");
  const [gift, setGift] = useState<OfferGift>(() => pickGift("common"));
  const [giftSrc, setGiftSrc] = useState(() => gift.imageUrl);
  const [boomKey, setBoomKey] = useState(0);
  const [boomPos, setBoomPos] = useState({ x: 50, y: 50 });

  const rafRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const crashAtRef = useRef(0.5);
  const tierRef = useRef<GiftTier>("common");
  const giftRef = useRef<OfferGift>(gift);

  useEffect(() => {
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
          const crashPose = pathPose(eased);
          setBoomPos({ x: crashPose.x, y: crashPose.y });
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
  }, []);

  const pose = pathPose(progress);
  const wobble = Math.max(0, (mult - 2.4) * 1.2);

  return (
    <motion.div
      className={`preview-card rp ${tierClass(tier)}`}
      role="button"
      tabIndex={0}
      onClick={onOpenGame}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenGame();
        }
      }}
      animate={
        phase === "boom"
          ? { x: [0, -5, 5, -3, 3, 0], y: [0, 2, -1, 1, 0] }
          : { x: 0, y: 0 }
      }
      transition={{ duration: 0.45 }}
    >
      <div className="rp-bg" aria-hidden>
        <div className="rp-stars" />
        <div className="rp-stars rp-stars-slow" />
        <div className="rp-grid" />
        <div className="rp-vignette" />
      </div>

      <div className="rp-topbar">
        <span className="rp-badge">
          <span className="rp-badge-dot" /> CRASH
        </span>
        <h3 className="rp-title">РАКЕТКА</h3>
      </div>

      <motion.div
        className="rp-meter"
        animate={{
          scale: phase === "boom" ? [1, 1.22, 1] : 1,
        }}
        transition={{ duration: 0.4 }}
      >
        <span className="rp-meter-x">×</span>
        <span className="rp-meter-val">{formatMult(mult)}</span>
      </motion.div>

      <div className="rp-stage" aria-hidden>
        <svg className="rp-trail" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id="rp-trail-grad" x1="0" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(255,138,76,0)" />
              <stop offset="55%" stopColor="rgba(255,196,110,0.55)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.95)" />
            </linearGradient>
            <linearGradient id="rp-trail-ghost" x1="0" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(255,255,255,0)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.18)" />
            </linearGradient>
          </defs>
          <path
            d={TRAIL_D}
            fill="none"
            stroke="url(#rp-trail-ghost)"
            strokeWidth="1"
            strokeDasharray="2 5"
            strokeLinecap="round"
          />
          <path
            d={trailPath(progress)}
            fill="none"
            stroke="url(#rp-trail-grad)"
            strokeWidth="2.4"
            strokeLinecap="round"
            style={{ filter: "drop-shadow(0 0 4px rgba(255,180,90,0.5))" }}
          />
        </svg>

        {phase !== "gift" ? (
          <motion.div
            className="rp-ship"
            style={{ left: `${pose.x}%`, bottom: `${pose.y}%`, x: "-50%", y: "50%" }}
            animate={
              phase === "boom"
                ? { scale: [1, 1.35, 0.1], opacity: [1, 1, 0], rotate: pose.angle }
                : {
                    scale: 1,
                    opacity: 1,
                    rotate: [pose.angle - wobble, pose.angle + wobble, pose.angle - wobble],
                  }
            }
            transition={
              phase === "boom"
                ? { duration: 0.32, ease: "easeOut" }
                : { duration: 0.14, repeat: Infinity, ease: "easeInOut" }
            }
            initial={false}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/rocket.png" alt="" className="rp-ship-img" draggable={false} />
            <div className="rp-ship-glow" />
          </motion.div>
        ) : null}

        <AnimatePresence>
          {phase === "boom" ? (
            <>
              <motion.div
                key={`flash-${boomKey}`}
                className="rp-flash"
                style={
                  {
                    "--fx": `${boomPos.x}%`,
                    "--fy": `${100 - boomPos.y}%`,
                  } as React.CSSProperties
                }
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              />
              <motion.div
                key={`shock-${boomKey}`}
                className="rp-shockwave"
                style={{ left: `${boomPos.x}%`, bottom: `${boomPos.y}%`, x: "-50%", y: "50%" }}
                initial={{ scale: 0, opacity: 0.9 }}
                animate={{ scale: 6, opacity: 0 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
              <motion.div
                key={`shock2-${boomKey}`}
                className="rp-shockwave rp-shockwave-2"
                style={{ left: `${boomPos.x}%`, bottom: `${boomPos.y}%`, x: "-50%", y: "50%" }}
                initial={{ scale: 0, opacity: 0.6 }}
                animate={{ scale: 9, opacity: 0 }}
                transition={{ duration: 0.9, ease: "easeOut", delay: 0.08 }}
              />
            </>
          ) : null}
        </AnimatePresence>

        {phase !== "fly" ? (
          <motion.img
            key={`blast-${boomKey}`}
            src="/art/boom.png"
            alt=""
            className="rp-blast"
            style={{ left: `${boomPos.x}%`, bottom: `${boomPos.y}%`, x: "-50%", y: "50%" }}
            initial={{ scale: 0.2, opacity: 0, rotate: -30 }}
            animate={{ scale: [0.2, 1.35, 1], opacity: [0, 1, 0], rotate: 10 }}
            transition={{ duration: 1.1, times: [0, 0.3, 1], ease: "easeOut" }}
          />
        ) : null}

        {phase !== "fly" ? (
          <div key={`sparks-${boomKey}`} className="rp-sparks" style={{ left: `${boomPos.x}%`, bottom: `${boomPos.y}%` }}>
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

      <div className="rp-gift" aria-live="polite">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={gift.imageUrl}
            className="rp-gift-inner"
            initial={{ opacity: 0, scale: 0.85, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 4 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
          >
            <div className={`rp-gift-img-wrap rp-ring-${tier}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={giftSrc}
                alt=""
                className="rp-gift-img"
                width={48}
                height={48}
                onError={() => {
                  if (gift.thumbUrl && giftSrc !== gift.thumbUrl) setGiftSrc(gift.thumbUrl);
                }}
              />
            </div>
            <div className="rp-gift-meta">
              <span className="rp-gift-name">
                {gift.model} <span className="rp-gift-id">#{gift.nftId}</span>
              </span>
              <span className={`rp-gift-tier rp-ring-${tier}`}>{tierLabel(tier)}</span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

    </motion.div>
  );
}
