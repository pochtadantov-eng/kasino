"use client";

import { useEffect, useRef, useState } from "react";
import { createRandomLiveWin, seedLiveWins, type LiveWin } from "@/lib/telegramGifts";

const MAX_ITEMS = 28;

export function LiveWinsRail({
  inTelegram,
  demo,
}: {
  inTelegram: boolean;
  demo: boolean;
}) {
  const [wins, setWins] = useState<LiveWin[]>(() => seedLiveWins(14));
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;

    function schedule() {
      const delay = 900 + Math.random() * 1600;
      timer = setTimeout(() => {
        if (!alive) return;
        setWins((prev) => {
          const next = [...prev, createRandomLiveWin()];
          return next.slice(-MAX_ITEMS);
        });
        schedule();
      }, delay);
    }

    schedule();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  // Marquee: strip drifts left so cards travel right-to-left; new wins append at the end.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const speed = 36; // px/sec

    function tick(now: number) {
      const track = trackRef.current;
      if (!track) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      offsetRef.current += speed * dt;
      const width = track.scrollWidth / 2;
      if (width > 0 && offsetRef.current >= width) {
        offsetRef.current -= width;
      }
      track.style.transform = `translate3d(${-offsetRef.current}px,0,0)`;
      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const strip = [...wins, ...wins];

  return (
    <div className="live-block">
      <div className="flex items-center gap-2 px-4 pb-2">
        <span className="live-dot" aria-hidden />
        <span className="text-sm font-semibold">Live</span>
        <span className="text-xs text-[var(--muted)]">история онлайн</span>
        <span className="ml-auto text-[10px] uppercase tracking-wide text-[var(--muted)]">
          {inTelegram ? "Telegram" : "превью"}
          {demo ? " · демо" : ""}
        </span>
      </div>

      <div className="live-rail" aria-label="Лента выигрышей" aria-live="polite">
        <div className="live-rail-track" ref={trackRef}>
          {strip.map((win, i) => (
            <LiveWinTile key={`${win.id}-${i}`} win={win} />
          ))}
        </div>
      </div>
    </div>
  );
}

function LiveWinTile({ win }: { win: LiveWin }) {
  return (
    <div
      className={`live-win ${win.tone === "black" ? "live-win-black" : ""}`}
      style={{ background: win.bg }}
      title={`${win.player}: ${win.title}${win.subtitle ? ` · ${win.subtitle}` : ""}`}
    >
      {win.nft ? <span className="live-nft">NFT</span> : null}
      <span className="live-win-emoji" aria-hidden>
        {win.emoji}
      </span>
      <span className="live-win-title">{win.title}</span>
      {win.subtitle ? <span className="live-win-sub">{win.subtitle}</span> : null}
      {win.nft && win.nftId != null ? (
        <span className="live-win-id">#{win.nftId}</span>
      ) : (
        <span className="live-win-player">{win.player}</span>
      )}
    </div>
  );
}
