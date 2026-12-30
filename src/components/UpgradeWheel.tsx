"use client";

import { useId } from "react";
import { GiftStill } from "@/components/GiftLottie";
import type { Bezier } from "@/lib/caseSound";

type Pick = { slug: string; nftId: number; imageUrl: string; name: string };

/** How a spin slows down; the clicks are timed from the same curve. */
export const SPIN_EASE: Bezier = [0.1, 0.7, 0.08, 1];

const C = 150;
/** Middle of the chance track. */
const R = 116;
const CIRC = 2 * Math.PI * R;

export function UpgradeWheel({
  chance,
  needleDeg,
  spinning,
  spinMs,
  source,
  more,
  target,
  onSpinStart,
}: {
  /** Staked gifts besides the pictured one. */
  more: number;
  /** The pointer has actually started to move. */
  onSpinStart: () => void;
  chance: number;
  needleDeg: number;
  spinning: boolean;
  spinMs: number;
  source: Pick | null;
  target: Pick | null;
}) {
  const id = useId();
  const len = (Math.max(0, Math.min(100, chance)) / 100) * CIRC;

  return (
    <div className={`uw${spinning ? " is-spinning" : ""}${chance > 0 ? " is-armed" : ""}`} aria-hidden>
      <svg viewBox="0 0 300 300" className="uw-svg">
        <defs>
          <linearGradient id={`${id}rim`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4b3f73" />
            <stop offset="0.5" stopColor="#1d1830" />
            <stop offset="1" stopColor="#35294f" />
          </linearGradient>
          <linearGradient id={`${id}arc`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d9f99d" />
            <stop offset="0.45" stopColor="#4ade80" />
            <stop offset="1" stopColor="#10b981" />
          </linearGradient>
        </defs>

        <circle cx={C} cy={C} r="140" fill="none" stroke={`url(#${id}rim)`} strokeWidth="16" />
        <circle cx={C} cy={C} r="148.5" fill="none" stroke="rgba(196,181,253,0.35)" strokeWidth="1.5" />
        <circle cx={C} cy={C} r="131.5" fill="none" stroke="rgba(0,0,0,0.6)" strokeWidth="1.5" />
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2;
          return (
            <circle
              key={i}
              className="uw-bulb"
              cx={C + Math.sin(a) * 140}
              cy={C - Math.cos(a) * 140}
              r="3.1"
              style={{ animationDelay: `${(i % 6) * -0.16}s` }}
            />
          );
        })}

        <circle cx={C} cy={C} r={R} fill="none" stroke="#17141f" strokeWidth="26" />
        {Array.from({ length: 60 }, (_, i) => (
          <line
            key={i}
            x1={C}
            y1={C - R - 11}
            x2={C}
            y2={C - R - (i % 5 === 0 ? 2 : 6)}
            stroke={i % 5 === 0 ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.16)"}
            strokeWidth="1.3"
            transform={`rotate(${i * 6} ${C} ${C})`}
          />
        ))}
        {/* the win sector is centred on the bottom, as the server counts it */}
        <circle
          className="uw-arc"
          cx={C}
          cy={C}
          r={R}
          fill="none"
          stroke={`url(#${id}arc)`}
          strokeWidth="22"
          strokeDasharray={`${len} ${CIRC}`}
          strokeDashoffset={-(CIRC - len) / 2}
          transform={`rotate(-90 ${C} ${C})`}
        />

        <g
          className="uw-needle"
          onTransitionStart={() => spinning && onSpinStart()}
          style={{
            transform: `rotate(${needleDeg}deg)`,
            transitionDuration: spinning ? `${spinMs}ms` : "0.35s",
            transitionTimingFunction: spinning ? `cubic-bezier(${SPIN_EASE.join()})` : "ease",
          }}
        >
          {/* rides on the track and stays inside the rim */}
          <path
            d={`M${C} ${C - 100} L${C - 14} ${C - 134} Q${C} ${C - 141} ${C + 14} ${C - 134} Z`}
            fill="#fff"
            stroke="#7c3aed"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx={C} cy={C - 126} r="4" fill="#7c3aed" />
        </g>
      </svg>

      <div className="uw-core">
        {!source ? (
          <>
            <svg className="uw-gift-icon" viewBox="0 0 24 24" fill="none">
              <path
                d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M2 7h20v5H2V7Zm10 0v14M12 7H7.5A2.5 2.5 0 0 1 7.5 2C10 2 12 4.5 12 7Zm0 0h4.5A2.5 2.5 0 0 0 16.5 2C14 2 12 4.5 12 7Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p className="uw-hint">Выберите подарки для улучшения</p>
          </>
        ) : target ? (
          <>
            <div className="uw-pair">
              <span className="uw-stake">
                <GiftStill key={source.imageUrl} slug={source.slug} nftId={source.nftId} imageUrl={source.imageUrl} className="uw-mini" />
                {more ? <i>+{more}</i> : null}
              </span>
              <span>➜</span>
              <GiftStill key={target.imageUrl} slug={target.slug} nftId={target.nftId} imageUrl={target.imageUrl} className="uw-mini is-target" />
            </div>
            <b className="uw-chance">{chance}%</b>
            <span className="uw-label">шанс</span>
          </>
        ) : (
          <>
            <GiftStill key={source.imageUrl} slug={source.slug} nftId={source.nftId} imageUrl={source.imageUrl} className="uw-solo" />
            <span className="uw-label">
              {chance > 0 ? `шанс ${chance}%` : more ? `${source.name} +${more}` : source.name}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
