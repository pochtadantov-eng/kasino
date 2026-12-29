"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { ClosedMark } from "@/components/ClosedMark";

const BALL_RADIUS = 11;
const FLIGHT_MS = 4200;
const GHOSTS = [3, 2, 1];

/** Folds an unbounded coordinate back into 0..1, as if reflecting off both walls. */
function reflect(v: number) {
  const m = ((v % 2) + 2) % 2;
  return m <= 1 ? m : 2 - m;
}

/** Accelerates from rest, then brakes to a full stop. */
function travel(t: number) {
  const u = Math.pow(t, 0.8);
  return u * u * (3 - 2 * u);
}

export function RoulettePlate({ onOpen, closed }: { onOpen: () => void; closed: boolean }) {
  const [fireShare, setFireShare] = useState(50);
  const [winner, setWinner] = useState<"fire" | "ice" | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const ballRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (closed) return;
    let raf = 0;
    let timer = 0;

    function round() {
      const share = 30 + Math.floor(Math.random() * 41);
      setFireShare(share);
      setWinner(null);

      const x0 = Math.random();
      const y0 = Math.random();
      const angle = Math.random() * Math.PI * 2;
      const distance = 7 + Math.random() * 4;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance;

      const place = (s: number) => {
        ballRefs.current.forEach((ball, i) => {
          if (!ball) return;
          const lag = (GHOSTS.length - i) * 0.008;
          const at = Math.max(0, s - lag);
          ball.style.left = `${reflect(x0 + dx * at) * 100}%`;
          ball.style.top = `${reflect(y0 + dy * at) * 100}%`;
        });
      };
      place(0);

      let started = 0;
      const tick = (now: number) => {
        // the pause before launch lets the zones finish resizing
        if (!started) started = now + 1000;
        const t = Math.max(0, Math.min(1, (now - started) / FLIGHT_MS));
        place(travel(t));
        if (t < 1) {
          raf = requestAnimationFrame(tick);
          return;
        }
        const width = fieldRef.current?.clientWidth ?? 1;
        const stopX = BALL_RADIUS + reflect(x0 + dx) * (width - BALL_RADIUS * 2);
        setWinner(stopX < (width * share) / 100 ? "fire" : "ice");
        timer = window.setTimeout(round, 1800);
      };
      raf = requestAnimationFrame(tick);
    }

    round();
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [closed]);

  return (
    <button
      type="button"
      className={`preview-card banner fi${winner ? ` is-${winner}` : ""}${closed ? " is-closed" : ""}`}
      onClick={onOpen}
      disabled={closed}
    >
      <div ref={fieldRef} className="fi-field" aria-hidden>
        <div className="fi-zone fi-fire" style={{ width: `${fireShare}%` }} />
        <div className="fi-zone fi-ice" style={{ width: `${100 - fireShare}%` }} />
        <img className="fi-art fi-art-fire" src="/art/fire.png" alt="" />
        <img className="fi-art fi-art-ice" src="/art/snowflake.png" alt="" />
        <span className="fi-vs">VS</span>
        <div className="fi-balls">
          {[...GHOSTS, 0].map((ghost, i) => (
            <span
              key={ghost}
              ref={(el) => {
                ballRefs.current[i] = el;
              }}
              className={`fi-ball${ghost ? " is-ghost" : ""}`}
              style={ghost ? { opacity: 0.4 / ghost, scale: `${1 - ghost * 0.14}` } : undefined}
            />
          ))}
        </div>
      </div>
      <span className="banner-badge is-fire">ОГОНЬ {fireShare}%</span>
      <span className="banner-badge is-ice">ХОЛОД {100 - fireShare}%</span>
      <span className="banner-title">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path
            d="M4 4l12 12M20 4L8 16M13.5 19.5l6-6M4.5 13.5l6 6M17 17l3.5 3.5M7 17l-3.5 3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
        РУЛЕТКА
      </span>
      {closed ? <ClosedMark /> : null}
    </button>
  );
}
