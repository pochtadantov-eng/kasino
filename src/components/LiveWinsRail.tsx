"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  ensureLiveFeedRunning,
  getLiveFeedSnapshot,
  subscribeLiveFeed,
} from "@/lib/liveFeedStore";
import { sharpenGiftUrl, type LiveWin } from "@/lib/telegramGifts";
import { StarIcon, TonIcon } from "@/components/TonIcon";

export function LiveWinsRail({
  inTelegram,
  demo,
}: {
  inTelegram: boolean;
  demo: boolean;
}) {
  const snap = useSyncExternalStore(
    subscribeLiveFeed,
    getLiveFeedSnapshot,
    getLiveFeedSnapshot,
  );

  useEffect(() => {
    ensureLiveFeedRunning();
  }, []);

  return (
    <div
      className="live-block"
      data-demo={demo || undefined}
      data-tg={inTelegram || undefined}
    >
      <div className="live-side" aria-hidden>
        <span className="live-dot" />
        <span className="live-side-label">демо</span>
      </div>

      <div className="live-rail" aria-label="Демо-лента подарков" aria-live="polite">
        <div
          className={`live-rail-track ${snap.animate ? "is-animating" : ""}`}
          style={{ transform: `translate3d(${snap.shift}px,0,0)` }}
        >
          {snap.wins.map((win) => (
            <LiveWinTile key={win.id} win={win} />
          ))}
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
