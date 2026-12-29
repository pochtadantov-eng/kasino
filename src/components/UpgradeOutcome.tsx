"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { GiftLottie } from "@/components/GiftLottie";
import { TonIcon } from "@/components/TonIcon";
import { isCaseSoundMuted, playCoinDing, playLoseTrombone, playWinFanfare } from "@/lib/caseSound";
import type { ClaimedGift } from "@/lib/claimedGifts";
import { giftImageFallbacks } from "@/lib/telegramGifts";
import { formatTon } from "@/lib/upgradeOdds";

const W = 224;
const H = 296;
const COLS = 5;
const ROWS = 7;

/** Lines of the two cracks, drawn from where the card was hit. */
const CRACKS = [
  ["M112 118 L96 92 L104 70 L84 44 L88 0", "M112 118 L140 132 L150 158 L186 168 L224 196", "M112 118 L80 130 L62 120 L30 136 L0 128"],
  [
    "M112 118 L134 98 L132 72 L168 50 L176 14 L196 0",
    "M112 118 L104 152 L118 180 L98 214 L110 254 L96 296",
    "M112 118 L74 102 L48 72 L0 56",
    "M112 118 L150 118 L170 104 L224 96",
    "M112 118 L90 162 L48 188 L30 232 L0 250",
    "M84 98 L96 92 L134 98 L146 120 L130 146 L104 152 L80 130 L84 98",
  ],
];

type Shard = {
  left: number;
  top: number;
  width: number;
  height: number;
  clip: string;
  dx: number;
  lift: number;
  spin: number;
  delay: number;
};

/** Cuts the card into jagged triangles that still fit together exactly. */
function makeShards(): Shard[] {
  const points = Array.from({ length: ROWS + 1 }, (_, r) =>
    Array.from({ length: COLS + 1 }, (_, c) => {
      const jitter = (edge: boolean, size: number) => (edge ? 0 : (Math.random() - 0.5) * size * 0.65);
      return {
        x: (c * W) / COLS + jitter(c === 0 || c === COLS, W / COLS),
        y: (r * H) / ROWS + jitter(r === 0 || r === ROWS, H / ROWS),
      };
    }),
  );
  const shards: Shard[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const [a, b, d, e] = [points[r]![c]!, points[r]![c + 1]!, points[r + 1]![c]!, points[r + 1]![c + 1]!];
      for (const tri of [[a, b, e], [a, e, d]]) {
        const left = Math.min(...tri.map((p) => p.x));
        const top = Math.min(...tri.map((p) => p.y));
        const centre = tri.reduce((sum, p) => sum + p.x, 0) / 3;
        shards.push({
          left,
          top,
          width: Math.max(...tri.map((p) => p.x)) - left,
          height: Math.max(...tri.map((p) => p.y)) - top,
          clip: `polygon(${tri.map((p) => `${p.x - left}px ${p.y - top}px`).join(",")})`,
          dx: (centre - W / 2) * (0.5 + Math.random() * 0.8),
          lift: 20 + Math.random() * 55,
          spin: (Math.random() - 0.5) * 420,
          delay: Math.random() * 0.08,
        });
      }
    }
  }
  return shards;
}

/** Where the staked gift stood on the screen: its centre and width. */
export type GiftSpot = { x: number; y: number; size: number };

/** The card's starting transform that lays its picture exactly over that spot. */
function liftOff(spot: GiftSpot | undefined) {
  if (!spot) return { x: 0, y: -40, scale: 0.5, opacity: 0 };
  const scale = spot.size / W;
  return {
    x: spot.x - window.innerWidth / 2,
    // the picture sits above the card's middle
    y: spot.y - window.innerHeight / 2 - (scale * (W - H)) / 2,
    scale,
    opacity: 1,
  };
}

export function UpgradeOutcome({
  kind,
  gift,
  ton,
  chance,
  from,
  onDone,
}: {
  from?: GiftSpot;
  kind: "win" | "lose";
  gift: ClaimedGift;
  ton: number;
  chance: number;
  onDone: () => void;
}) {
  const win = kind === "win";
  const [step, setStep] = useState(0);
  const [shards] = useState(makeShards);
  const [start] = useState(() => liftOff(from));
  const [art, setArt] = useState("");
  const [artIndex, setArtIndex] = useState(0);
  const [flight, setFlight] = useState({ x: 0, y: 0 });
  const card = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const sources = giftImageFallbacks(gift.slug, gift.nftId, gift.imageUrl);
  const still = sources[Math.min(artIndex, sources.length - 1)]!;

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const buzz = (style: string) => window.Telegram?.WebApp?.HapticFeedback?.impactOccurred(style as "light");
    if (win) {
      at(320, () => {
        if (!isCaseSoundMuted()) playCoinDing();
        buzz("medium");
      });
      at(800, () => {
        if (!isCaseSoundMuted()) playWinFanfare();
      });
      at(1750, () => {
        const from = card.current?.getBoundingClientRect();
        const to = document.querySelector('[data-nav="inventory"]')?.getBoundingClientRect();
        if (from && to) {
          setFlight({
            x: to.left + to.width / 2 - (from.left + from.width / 2),
            y: to.top + to.height / 2 - (from.top + from.height / 2),
          });
        }
        setStep(1);
      });
      at(2320, () => {
        document
          .querySelector('[data-nav="inventory"]')
          ?.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }], 360);
        done.current();
      });
    } else {
      // the gift reaches the middle first; each "уа" then lands with a blow
      at(500, () => {
        if (!isCaseSoundMuted()) playLoseTrombone();
        setStep(1);
        buzz("light");
      });
      at(880, () => {
        setStep(2);
        buzz("medium");
      });
      at(1260, () => {
        setStep(3);
        buzz("heavy");
      });
      at(2200, () => done.current());
    }
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [win]);

  const caption = (
    <div className="uo-meta">
      <span className="uo-title">{win ? "Вы выиграли" : "Вы проиграли"}</span>
      <b>{gift.name}</b>
      <span className="uo-price">
        <TonIcon size={13} />
        {formatTon(ton)}
        {win ? "" : ` · шанс был ${chance}%`}
      </span>
    </div>
  );

  return createPortal(
    <div
      className={`uo is-${kind}${win && step === 1 ? " is-leaving" : ""}${step === 3 ? " is-burst" : ""}`}
      role="status"
      onClick={() => done.current()}
    >
      <div ref={card} className="uo-stage" style={{ width: W, height: H }}>
        {win ? (
          <>
            {step === 0 ? (
              <>
                <span className="uo-rays" aria-hidden />
                <span className="uo-sparks" aria-hidden>
                  {Array.from({ length: 22 }, (_, i) => (
                    <i key={i} style={{ "--a": `${(i * 360) / 22}deg`, "--d": `${130 + (i % 4) * 26}px` } as React.CSSProperties} />
                  ))}
                </span>
              </>
            ) : null}
            <motion.div
              className="uo-card"
              initial={{ scale: 0.25, rotate: -14, opacity: 0 }}
              animate={
                step === 0
                  ? { scale: [0.25, 1.1, 1], rotate: 0, opacity: 1 }
                  : { x: flight.x, y: flight.y, scale: 0.08, rotate: 22, opacity: [1, 1, 0] }
              }
              transition={step === 0 ? { duration: 0.42 } : { duration: 0.55, ease: [0.5, -0.25, 0.8, 0.6] }}
            >
              <GiftLottie slug={gift.slug} nftId={gift.nftId} imageUrl={gift.imageUrl} className="uo-art" />
              {caption}
            </motion.div>
          </>
        ) : step < 3 ? (
          <motion.div
            className={`uo-card${step ? " is-hurt" : ""}`}
            initial={start}
            // a harder shake with every crack
            animate={{ scale: 1, y: 0, opacity: 1, x: step ? [0, -9 * step, 8 * step, -5 * step, 0] : 0 }}
            transition={{ duration: step ? 0.25 : 0.45, ease: [0.3, 0.75, 0.3, 1] }}
          >
            <img
              className="uo-art"
              src={still}
              alt=""
              onLoad={(e) => setArt(e.currentTarget.src)}
              onError={() => setArtIndex((i) => Math.min(i + 1, sources.length - 1))}
            />
            {caption}
            <svg className="uo-cracks" viewBox={`0 0 ${W} ${H}`} aria-hidden>
              {CRACKS.slice(0, step).flat().map((d) => (
                <path key={d} d={d} pathLength={1} />
              ))}
            </svg>
          </motion.div>
        ) : (
          shards.map((s, i) => (
            <motion.span
              key={i}
              className="uo-shard"
              style={{
                left: s.left,
                top: s.top,
                width: s.width,
                height: s.height,
                clipPath: s.clip,
                backgroundImage: art ? `url("${art}")` : undefined,
                backgroundSize: `${W}px ${W}px`,
                backgroundPosition: `${-s.left}px ${-s.top}px`,
              }}
              initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
              animate={{ x: s.dx, y: [0, -s.lift, 520], rotate: s.spin, opacity: [1, 1, 0], scale: 0.35 }}
              transition={{ duration: 0.75, delay: s.delay, ease: "easeIn" }}
            />
          ))
        )}
      </div>
    </div>,
    document.body,
  );
}
