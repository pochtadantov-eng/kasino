/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { GiftSticker } from "@/components/GiftSticker";
import { clock, useSecondsLeft } from "@/components/useCountdown";

const SPARKS = [
  { left: "14%", top: "34%", delay: "0s" },
  { left: "82%", top: "28%", delay: "-0.7s" },
  { left: "72%", top: "76%", delay: "-1.4s" },
  { left: "20%", top: "80%", delay: "-1.9s" },
];

function Stage({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="drop-stage" aria-hidden>
      <span className="drop-rays" />
      <span className="drop-title">{title}</span>
      {children}
      {SPARKS.map((spark) => (
        <i key={spark.delay} className="drop-spark" style={{ left: spark.left, top: spark.top, animationDelay: spark.delay }} />
      ))}
    </span>
  );
}

export function PromoCards({ onOpenCases, onOpenFree }: { onOpenCases: () => void; onOpenFree: () => void }) {
  const [freeAt, setFreeAt] = useState(0);
  const freeLeft = useSecondsLeft(freeAt);

  useEffect(() => {
    let alive = true;
    fetch("/api/cases/free", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ waitMs: number }>) : null))
      .then((data) => {
        if (alive && data) setFreeAt(Date.now() + data.waitMs);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="promo-grid">
      <button type="button" className="drop is-gold" onClick={onOpenFree}>
        <Stage title={<>FREE<em>24</em></>}>
          <GiftSticker kind="ring" fallback="/art/ring.png" className="drop-art is-left" />
          <img src="/art/nail-bracelet.png" alt="" className="drop-art is-main" />
          <GiftSticker kind="diamond" fallback="/art/gem.png" className="drop-art is-right" />
        </Stage>
        <span className="drop-foot">
          <span>
            <b>Бонус дня</b>
            <small>{freeLeft ? `через ${clock(freeLeft)}` : "готов"}</small>
          </span>
          <span className="drop-btn">FREE</span>
        </span>
      </button>

      <button type="button" className="drop is-violet" onClick={onOpenCases}>
        <Stage title="КЕЙСЫ">
          <img src="/art/durov-cap-a.png" alt="" className="drop-art is-left" />
          <img src="/art/plush-pepe.png" alt="" className="drop-art is-main" />
          <img src="/art/durov-cap-b.png" alt="" className="drop-art is-right" />
        </Stage>
        <span className="drop-foot">
          <span>
            <b>Подарки</b>
            <small>от 1 TON</small>
          </span>
          <span className="drop-btn">Открыть</span>
        </span>
      </button>
    </div>
  );
}
