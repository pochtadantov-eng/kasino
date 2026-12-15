"use client";

import { useEffect, useRef, useState } from "react";
import { createRandomLiveWin, seedLiveWins, type LiveWin } from "@/lib/telegramGifts";
import { StarIcon, TonIcon } from "@/components/TonIcon";

const MAX_ITEMS = 18;
/** Tile width + gap — must match CSS (.live-win width 76 + gap 10) */
const STEP_PX = 86;

export function LiveWinsRail({
  inTelegram,
  demo,
}: {
  inTelegram: boolean;
  demo: boolean;
}) {
  const [wins, setWins] = useState<LiveWin[]>(() => seedLiveWins(10));
  const [shift, setShift] = useState(0);
  const [animate, setAnimate] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;

    function pushOne() {
      if (!alive || busyRef.current) {
        timer = setTimeout(pushOne, 80);
        return;
      }
      busyRef.current = true;

      // 1) Insert left while holding the track shifted left by one tile (no transition)
      setAnimate(false);
      setShift(-STEP_PX);
      setWins((prev) => [createRandomLiveWin(), ...prev].slice(0, MAX_ITEMS));

      // 2) Next frame: animate shift to 0 → history slides one cube to the right
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!alive) return;
          setAnimate(true);
          setShift(0);
        });
      });

      window.setTimeout(() => {
        busyRef.current = false;
      }, 220);

      // Several operations per second
      const delay = 280 + Math.random() * 320;
      timer = setTimeout(pushOne, delay);
    }

    timer = setTimeout(pushOne, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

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
        <div
          className={`live-rail-track ${animate ? "is-animating" : ""}`}
          style={{ transform: `translate3d(${shift}px,0,0)` }}
        >
          {wins.map((win) => (
            <LiveWinTile key={win.id} win={win} />
          ))}
        </div>
      </div>
    </div>
  );
}

function LiveWinTile({ win }: { win: LiveWin }) {
  const [src, setSrc] = useState(win.imageUrl ?? "");

  useEffect(() => {
    setSrc(win.imageUrl ?? "");
  }, [win.imageUrl]);

  return (
    <div
      className={`live-win ${win.tone === "black" ? "live-win-black" : ""} live-win-${win.kind}`}
      style={{ background: win.bg }}
      title={`${win.player}: ${win.title}${win.subtitle ? ` · ${win.subtitle}` : ""}`}
    >
      {win.nft ? <span className="live-nft">NFT</span> : null}

      <div className="live-win-media">
        {win.kind === "gift" && src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            className="live-win-img"
            loading="lazy"
            decoding="async"
            onError={() => {
              if (win.thumbUrl && src !== win.thumbUrl) setSrc(win.thumbUrl);
            }}
          />
        ) : win.kind === "ton" ? (
          <TonIcon size={34} />
        ) : (
          <StarIcon size={32} />
        )}
      </div>

      <span className="live-win-title">{win.title}</span>
      {win.nft && win.nftId != null ? (
        <span className="live-win-id">#{win.nftId}</span>
      ) : (
        <span className="live-win-player">{win.player}</span>
      )}
    </div>
  );
}
