"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { GiftLottie } from "@/components/GiftLottie";
import { TonIcon } from "@/components/TonIcon";
import { playCoinDing, playWinFanfare } from "@/lib/caseSound";
import type { ClaimedGift } from "@/lib/claimedGifts";
import { giftImageFallbacks } from "@/lib/telegramGifts";
import { formatTon } from "@/lib/upgradeOdds";

const W = 224;
const H = 296;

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
  const [start] = useState(() => liftOff(from));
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
        playCoinDing();
        buzz("medium");
      });
      at(800, () => {
        playWinFanfare();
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
      // silent: the gift arrives, a hammer hits it, it splits in two and is gone
      at(500, () => setStep(1));
      at(880, () => {
        setStep(2);
        buzz("heavy");
      });
      at(1900, () => done.current());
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
      className={`uo is-${kind}${win && step === 1 ? " is-leaving" : ""}${step === 2 ? " is-burst" : ""}`}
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
        ) : step < 2 ? (
          <motion.div
            className="uo-card"
            initial={start}
            animate={{ scale: 1, y: 0, opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: [0.3, 0.75, 0.3, 1] }}
          >
            <img
              className="uo-art"
              src={still}
              alt=""
              onError={() => setArtIndex((i) => Math.min(i + 1, sources.length - 1))}
            />
            {caption}
            {step === 1 ? (
              <motion.svg
                className="uo-hammer"
                viewBox="0 0 120 120"
                aria-hidden
                initial={{ rotate: -75, y: -70, opacity: 0 }}
                animate={{ rotate: [-75, -75, 18], y: [-70, -40, 0], opacity: [0, 1, 1] }}
                transition={{ duration: 0.36, ease: "easeIn" }}
              >
                <rect x="54" y="38" width="12" height="76" rx="5" fill="#8b5a2b" />
                <rect x="22" y="14" width="76" height="34" rx="7" fill="#9aa3b5" stroke="#5b6475" strokeWidth="3" />
                <rect x="22" y="14" width="76" height="9" rx="4" fill="#c7cedc" />
              </motion.svg>
            ) : null}
          </motion.div>
        ) : (
          (["left", "right"] as const).map((side) => (
            <motion.div
              key={side}
              className="uo-card uo-half"
              style={{ clipPath: side === "left" ? "inset(0 50% 0 0)" : "inset(0 0 0 50%)" }}
              initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
              animate={{
                x: side === "left" ? -46 : 46,
                y: [0, 8, 340],
                rotate: side === "left" ? -16 : 16,
                opacity: [1, 1, 0],
              }}
              transition={{ duration: 0.85, ease: "easeIn" }}
            >
              <img className="uo-art" src={still} alt="" />
              {caption}
            </motion.div>
          ))
        )}
      </div>
    </div>,
    document.body,
  );
}
