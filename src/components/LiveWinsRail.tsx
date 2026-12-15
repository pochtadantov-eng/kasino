"use client";

import { useEffect, useRef, useState } from "react";
import {
  createReadyLiveWin,
  seedLiveWins,
  sharpenGiftUrl,
  type LiveWin,
} from "@/lib/telegramGifts";
import { StarIcon, TonIcon } from "@/components/TonIcon";

const MAX_ITEMS = 16;
/** Tile width + gap — must match CSS (.live-win width 72 + gap 8) */
const STEP_PX = 80;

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
    <div
      className="live-block live-block-demo"
      data-demo={demo || undefined}
      data-tg={inTelegram || undefined}
    >
      <div className="live-side" aria-hidden>
        <span className="live-dot live-dot-demo" />
        <span className="live-side-label">Демо</span>
      </div>

      <div
        className="live-rail"
        aria-label="Демонстрационная лента подарков, не реальные ставки и выплаты"
        aria-live="polite"
      >
        <div
          className={`live-rail-track ${animate ? "is-animating" : ""}`}
          style={{ transform: `translate3d(${shift}px,0,0)` }}
        >
          {wins.map((win) => (
            <LiveWinTile key={win.id} win={win} />
          ))}
        </div>
      </div>
      <p className="live-demo-caption">Пример ленты · не реальные выигрыши</p>
    </div>
  );
}

function LiveWinTile({ win }: { win: LiveWin }) {
  const hi = win.imageUrl ? sharpenGiftUrl(win.imageUrl, "large") : "";
  const mid = win.imageUrl
    ? sharpenGiftUrl(win.imageUrl, "medium")
    : win.thumbUrl
      ? sharpenGiftUrl(win.thumbUrl, "medium")
      : "";
  const [src, setSrc] = useState(hi || mid);

  useEffect(() => {
    setSrc(hi || mid);
  }, [hi, mid, win.id]);

  const isGift = win.kind === "gift";

  return (
    <div
      className={`live-win live-win-${win.kind}${isGift ? " live-win-gift" : ""}`}
      title={`${win.player}: ${win.title}${win.subtitle ? ` · ${win.subtitle}` : ""}`}
    >
      <div className="live-win-media">
        {isGift && src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            srcSet={mid && hi ? `${mid} 1x, ${hi} 2x` : undefined}
            alt=""
            className="live-win-img"
            width={72}
            height={72}
            loading="eager"
            decoding="async"
            onError={() => {
              if (src === hi && mid && mid !== hi) setSrc(mid);
              else setSrc("");
            }}
          />
        ) : win.kind === "ton" ? (
          <span className="live-win-icon-wrap live-win-icon-ton">
            <TonIcon size={34} />
          </span>
        ) : (
          <span className="live-win-icon-wrap live-win-icon-star">
            <StarIcon size={28} variant="gold" />
          </span>
        )}
      </div>
    </div>
  );
}
