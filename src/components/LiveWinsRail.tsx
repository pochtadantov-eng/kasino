"use client";

import { useEffect, useRef, useState } from "react";
import { createReadyLiveWin, seedLiveWins, type LiveWin } from "@/lib/telegramGifts";
import { StarIcon, TonIcon } from "@/components/TonIcon";

const MAX_ITEMS = 16;
/** Tile width + gap — must match CSS (.live-win width 72 + gap 10) */
const STEP_PX = 82;

export function LiveWinsRail({
  inTelegram,
  demo,
}: {
  inTelegram: boolean;
  demo: boolean;
}) {
  const [wins, setWins] = useState<LiveWin[]>(() => seedLiveWins(8));
  const [shift, setShift] = useState(0);
  const [animate, setAnimate] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;

    async function pushOne() {
      if (!alive) return;
      if (busyRef.current) {
        timer = setTimeout(() => void pushOne(), 100);
        return;
      }

      const win = await createReadyLiveWin();
      if (!alive) return;

      busyRef.current = true;
      setAnimate(false);
      setShift(-STEP_PX);
      setWins((prev) => [win, ...prev].slice(0, MAX_ITEMS));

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

      const delay = 400 + Math.random() * 300;
      timer = setTimeout(() => void pushOne(), delay);
    }

    timer = setTimeout(() => void pushOne(), 300);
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
  }, [win.imageUrl, win.id]);

  const isGift = win.kind === "gift";
  // Gifts: neutral chrome; stars/ton use dark tiles so official marks stay readable
  const style =
    isGift
      ? undefined
      : win.kind === "stars"
        ? { background: "linear-gradient(160deg,#2a1a08 0%,#1a1208 55%,#0e0c0a 100%)" }
        : { background: "linear-gradient(160deg,#0a1a2e 0%,#071018 55%,#05080c 100%)" };

  return (
    <div
      className={`live-win live-win-${win.kind}${isGift ? " live-win-gift" : ""}`}
      style={style}
      title={`${win.player}: ${win.title}${win.subtitle ? ` · ${win.subtitle}` : ""}`}
    >
      {win.nft ? <span className="live-nft">NFT</span> : null}

      <div className="live-win-media">
        {isGift && src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            className="live-win-img"
            width={64}
            height={64}
            loading="eager"
            decoding="async"
            onError={() => {
              if (win.thumbUrl && src !== win.thumbUrl) setSrc(win.thumbUrl);
            }}
          />
        ) : win.kind === "ton" ? (
          <span className="live-win-icon-wrap live-win-icon-ton">
            <TonIcon size={36} />
          </span>
        ) : (
          <span className="live-win-icon-wrap live-win-icon-star">
            <StarIcon size={30} variant="gold" />
          </span>
        )}
      </div>

      <div className="live-win-meta">
        <span className="live-win-title">{win.title}</span>
        {win.nft && win.nftId != null ? (
          <span className="live-win-id">#{win.nftId}</span>
        ) : (
          <span className="live-win-player">{win.player}</span>
        )}
      </div>
    </div>
  );
}
