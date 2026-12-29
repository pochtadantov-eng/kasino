"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Particles, { ParticlesProvider } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
import type { Engine, ISourceOptions } from "@tsparticles/engine";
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

async function initParticles(engine: Engine): Promise<void> {
  await loadSlim(engine);
}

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
  const x = cubic(c, 0.06, 0.28, 0.55, 0.78);
  const y = cubic(c, 0.1, 0.14, 0.42, 0.86);
  const dt = 0.015;
  const n = Math.min(1, c + dt);
  const nx = cubic(n, 0.06, 0.28, 0.55, 0.78);
  const ny = cubic(n, 0.1, 0.14, 0.42, 0.86);
  const dx = nx - x;
  const dy = ny - y || 1e-4;
  const angleFromVertical = (Math.atan2(dx, dy) * 180) / Math.PI;
  return {
    x: x * 100,
    y: y * 100,
    angle: angleFromVertical - 12,
  };
}

const TRAIL_D = (() => {
  const pts: string[] = [];
  for (let i = 0; i <= 32; i += 1) {
    const t = i / 32;
    const p = pathPose(t);
    pts.push(`${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${(100 - p.y).toFixed(2)}`);
  }
  return pts.join(" ");
})();

function makeBoomOptions(leftPct: number, topPct: number): ISourceOptions {
  return {
    fullScreen: { enable: false },
    detectRetina: true,
    fpsLimit: 60,
    background: { color: "transparent" },
    particles: {
      number: { value: 0 },
      color: { value: ["#fff6c0", "#ffd54f", "#ff8a4c", "#ff5252", "#ffffff"] },
      shape: { type: "circle" },
      opacity: {
        value: 1,
        animation: { enable: true, speed: 1.4, startValue: "max", destroy: "min" },
      },
      size: { value: { min: 0.8, max: 3.6 } },
      move: {
        enable: true,
        gravity: { enable: true, acceleration: 8.5 },
        speed: { min: 8, max: 18 },
        direction: "none",
        random: true,
        straight: false,
        outModes: { default: "destroy" },
        decay: 0.06,
      },
      life: { duration: { value: 1.2, sync: false }, count: 1 },
    },
    emitters: [
      {
        direction: "none",
        life: { count: 1, duration: 0.08, delay: 0 },
        rate: { delay: 0, quantity: 48 },
        size: { width: 0, height: 0, mode: "percent" },
        position: { x: leftPct, y: topPct },
      },
    ],
  };
}

function formatMult(n: number) {
  const fixed = n.toFixed(2);
  return fixed;
}

function tierClass(t: GiftTier) {
  return t === "rare" ? "rp-tier-rare" : t === "mid" ? "rp-tier-mid" : "rp-tier-common";
}

function RocketShip() {
  return (
    <svg
      viewBox="0 0 60 84"
      className="rp-ship-svg"
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id="rp-body-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a6a85" />
          <stop offset="0.18" stopColor="#c8d2e2" />
          <stop offset="0.5" stopColor="#ffffff" />
          <stop offset="0.82" stopColor="#aab6cc" />
          <stop offset="1" stopColor="#5a6a85" />
        </linearGradient>
        <linearGradient id="rp-nose-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe28a" />
          <stop offset="0.25" stopColor="#ff8f3c" />
          <stop offset="0.7" stopColor="#e63946" />
          <stop offset="1" stopColor="#8b0a1a" />
        </linearGradient>
        <linearGradient id="rp-fin-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff5a6b" />
          <stop offset="0.5" stopColor="#d81e32" />
          <stop offset="1" stopColor="#6e0510" />
        </linearGradient>
        <radialGradient id="rp-window-grad" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#e3f6ff" />
          <stop offset="0.35" stopColor="#4fc3f7" />
          <stop offset="0.75" stopColor="#0277bd" />
          <stop offset="1" stopColor="#01304d" />
        </radialGradient>
        <linearGradient id="rp-ring-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8d99b1" />
          <stop offset="0.5" stopColor="#2b3242" />
          <stop offset="1" stopColor="#4a5468" />
        </linearGradient>
        <radialGradient id="rp-nozzle-grad" cx="0.5" cy="0.1" r="0.7">
          <stop offset="0" stopColor="#1a1f2a" />
          <stop offset="0.6" stopColor="#0a0d14" />
          <stop offset="1" stopColor="#000000" />
        </radialGradient>
      </defs>

      {/* LEFT FIN */}
      <path
        d="M18,56 Q10,62 10,72 Q14,70 20,67 L20,56 Z"
        fill="url(#rp-fin-grad)"
      />
      <path
        d="M18,56 Q10,62 10,72"
        fill="none"
        stroke="rgba(0,0,0,0.35)"
        strokeWidth="0.6"
      />
      {/* fin highlight */}
      <path d="M18,56 L18,66 L14,69 Z" fill="rgba(255,255,255,0.18)" />

      {/* RIGHT FIN */}
      <path
        d="M42,56 Q50,62 50,72 Q46,70 40,67 L40,56 Z"
        fill="url(#rp-fin-grad)"
      />
      {/* darker right fin (back-lit) */}
      <path d="M42,56 L42,67 L46,69 Z" fill="rgba(0,0,0,0.22)" />

      {/* BODY */}
      <rect x="20" y="24" width="20" height="40" rx="2.5" fill="url(#rp-body-grad)" />

      {/* body highlight strip */}
      <rect x="22.5" y="26" width="2.2" height="36" rx="1.1" fill="rgba(255,255,255,0.75)" />
      {/* body shading strip */}
      <rect x="35.5" y="26" width="2.6" height="36" rx="1.3" fill="rgba(0,0,0,0.18)" />
      {/* subtle center panel line */}
      <line x1="30" y1="26" x2="30" y2="62" stroke="rgba(0,0,0,0.08)" strokeWidth="0.4" />

      {/* rivets */}
      <circle cx="23.5" cy="60" r="0.6" fill="rgba(0,0,0,0.35)" />
      <circle cx="36.5" cy="60" r="0.6" fill="rgba(0,0,0,0.35)" />
      <circle cx="23.5" cy="44" r="0.6" fill="rgba(0,0,0,0.3)" />
      <circle cx="36.5" cy="44" r="0.6" fill="rgba(0,0,0,0.3)" />

      {/* NOSE CONE */}
      <path d="M20,24 L30,2 L40,24 Z" fill="url(#rp-nose-grad)" />
      {/* nose highlight */}
      <path d="M22,24 L30,6 L27,24 Z" fill="rgba(255,255,255,0.28)" />
      {/* nose tip spark */}
      <circle cx="30" cy="3" r="1.4" fill="#fff6c0" opacity="0.9" />

      {/* seam between nose and body */}
      <rect x="20" y="23" width="20" height="1.6" rx="0.8" fill="rgba(0,0,0,0.4)" />
      <rect x="20" y="22.6" width="20" height="0.5" fill="rgba(255,255,255,0.35)" />

      {/* WINDOW */}
      <circle cx="30" cy="36" r="6.8" fill="rgba(0,0,0,0.5)" />
      <circle cx="30" cy="36" r="6" fill="url(#rp-window-grad)" />
      {/* window rim highlight */}
      <circle cx="30" cy="36" r="6" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.6" />
      {/* window glossy highlights */}
      <ellipse cx="27.8" cy="33.8" rx="2.4" ry="1.5" fill="rgba(255,255,255,0.75)" />
      <circle cx="32.5" cy="38.5" r="0.9" fill="rgba(255,255,255,0.5)" />

      {/* BOTTOM RING */}
      <rect x="18.5" y="60" width="23" height="4.2" rx="1.6" fill="url(#rp-ring-grad)" />
      <rect x="18.5" y="60" width="23" height="1.2" rx="0.6" fill="rgba(255,255,255,0.3)" />
      <rect x="18.5" y="63.2" width="23" height="1" rx="0.5" fill="rgba(0,0,0,0.4)" />

      {/* NOZZLE */}
      <path
        d="M22,64 L38,64 L35,70 L25,70 Z"
        fill="url(#rp-nozzle-grad)"
      />
      <ellipse cx="30" cy="70" rx="5" ry="1.4" fill="#000" opacity="0.85" />
      <ellipse cx="30" cy="69.6" rx="4.6" ry="1" fill="rgba(80,55,20,0.8)" />
    </svg>
  );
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

  const trailLen = Math.max(0.08, progress);
  const boomOptions = useMemo(
    () => makeBoomOptions(boomPos.x, 100 - boomPos.y),
    [boomPos.x, boomPos.y],
  );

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
          <span className="rp-badge-dot" /> LIVE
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
            d={TRAIL_D}
            fill="none"
            stroke="url(#rp-trail-grad)"
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${trailLen} ${Math.max(0.001, 1 - trailLen + 0.001)}`}
            style={{ filter: "drop-shadow(0 0 4px rgba(255,180,90,0.5))" }}
          />
        </svg>

        {phase !== "gift" ? (
          <motion.div
            className="rp-ship"
            style={{ left: `${pose.x}%`, bottom: `${pose.y}%` }}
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
            <RocketShip />
            <div className="rp-ship-glow" />
            <div className="rp-ship-flame" />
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
                style={{ left: `${boomPos.x}%`, bottom: `${boomPos.y}%` }}
                initial={{ scale: 0, opacity: 0.9 }}
                animate={{ scale: 6, opacity: 0 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
              <motion.div
                key={`shock2-${boomKey}`}
                className="rp-shockwave rp-shockwave-2"
                style={{ left: `${boomPos.x}%`, bottom: `${boomPos.y}%` }}
                initial={{ scale: 0, opacity: 0.6 }}
                animate={{ scale: 9, opacity: 0 }}
                transition={{ duration: 0.9, ease: "easeOut", delay: 0.08 }}
              />
              <ParticlesProvider init={initParticles}>
                <Particles
                  key={`burst-${boomKey}`}
                  id={`rp-boom-${boomKey}`}
                  className="rp-particles"
                  options={boomOptions}
                />
              </ParticlesProvider>
            </>
          ) : null}
        </AnimatePresence>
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

      <div className="rp-sub">
        {phase === "fly"
          ? "Crash · приз растёт с иксом"
          : phase === "boom"
            ? "Взрыв!"
            : "Твой приз за этот заезд"}
      </div>
    </motion.div>
  );
}
