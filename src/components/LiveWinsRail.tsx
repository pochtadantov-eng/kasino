"use client";

import { useEffect, useRef, useState } from "react";
import { sharpenGiftUrl, type LiveWin } from "@/lib/telegramGifts";
import { StarIcon, TonIcon } from "@/components/TonIcon";

const MAX_ITEMS = 16;
/** Tile width + gap — must match CSS (.live-win width 72 + gap 8) */
const STEP_PX = 80;
const POLL_MS = 3500;

export function LiveWinsRail({
  inTelegram,
  demo,
}: {
  inTelegram: boolean;
  demo: boolean;
}) {
  const [wins, setWins] = useState<LiveWin[]>([]);
  const [shift, setShift] = useState(0);
  const [animate, setAnimate] = useState(false);
  const busyRef = useRef(false);
  const seenRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;

    async function pushNew(win: LiveWin) {
      if (!alive || busyRef.current) return;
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
    }

    async function poll() {
      if (!alive) return;
      try {
        const res = await fetch("/api/live/wins");
        if (res.ok) {
          const data = (await res.json()) as { wins?: LiveWin[] };
          const list = Array.isArray(data.wins) ? data.wins : [];
          if (seenRef.current.size === 0) {
            // First load: show recent real wins without fabricating extras
            for (const w of list.slice(0, 8).reverse()) {
              seenRef.current.add(w.id);
            }
            if (alive) setWins(list.slice(0, MAX_ITEMS));
          } else {
            const fresh = list.filter((w) => !seenRef.current.has(w.id));
            for (const w of fresh.reverse()) {
              seenRef.current.add(w.id);
              await pushNew(w);
            }
          }
        }
      } catch {
        /* keep current rail */
      }
      if (alive) timer = setTimeout(() => void poll(), POLL_MS);
    }

    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  return (
    <div
      className="live-block"
      data-demo={demo || undefined}
      data-tg={inTelegram || undefined}
    >
      <div className="live-side" aria-hidden>
        <span className="live-dot" />
        <span className="live-side-label">онлайн</span>
      </div>

      <div className="live-rail" aria-label="Онлайн-лента выигрышей" aria-live="polite">
        <div
          className={`live-rail-track ${animate ? "is-animating" : ""}`}
          style={{ transform: `translate3d(${shift}px,0,0)` }}
        >
          {wins.length === 0 ? (
            <div className="live-win live-win-empty" aria-hidden>
              <div className="live-win-media live-win-media-empty" />
            </div>
          ) : (
            wins.map((win) => <LiveWinTile key={win.id} win={win} />)
          )}
        </div>
      </div>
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
