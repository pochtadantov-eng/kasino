"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  ensureLiveFeedRunning,
  getLiveFeedSnapshot,
  setDemoLiveFeed,
  subscribeLiveFeed,
} from "@/lib/liveFeedStore";
import { type LiveWin } from "@/lib/telegramGifts";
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

  useEffect(() => {
    setDemoLiveFeed(demo);
  }, [demo]);

  return (
    <div
      className="live-block"
      data-demo={demo || undefined}
      data-tg={inTelegram || undefined}
    >
      <span className="live-online">
        <b>Live</b>
        <i aria-hidden />
      </span>
      <div className="live-rail">
        <div
          className={`live-rail-track ${snap.animate ? "is-animating" : ""}`}
          style={{ transform: `translate3d(${snap.shift}px,0,0)` }}
        >
          {snap.wins.map((win) => (
            <LiveWinTile key={win.id} win={win} />
          ))}
          {snap.wins.length === 0 ? <span className="live-empty">Здесь появятся выигрыши игроков</span> : null}
        </div>
      </div>
    </div>
  );
}

function GiftStill({ slug }: { slug?: string }) {
  const [own, setOwn] = useState(Boolean(slug));
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={own ? `/art/gifts/${slug}.webp` : "/art/gem.png"}
      alt=""
      className="live-win-img"
      width={72}
      height={72}
      onError={() => setOwn(false)}
    />
  );
}

function LiveWinTile({ win }: { win: LiveWin }) {
  const isGift = win.kind === "gift";

  return (
    <div
      className={`live-win live-win-${win.kind}${isGift ? " live-win-gift" : ""}`}
      title={`${win.title}${win.subtitle ? ` · ${win.subtitle}` : ""}`}
    >
      <div className="live-win-media">
        {isGift ? (
          <GiftStill slug={win.slug} />
        ) : win.kind === "ton" ? (
          <span className="live-win-icon-wrap live-win-icon-ton">
            <TonIcon size={30} />
            <small className="live-win-amt">{win.title}</small>
          </span>
        ) : (
          <span className="live-win-icon-wrap live-win-icon-star">
            <StarIcon size={26} variant="gold" />
            <small className="live-win-amt">{win.title}</small>
          </span>
        )}
      </div>
    </div>
  );
}
