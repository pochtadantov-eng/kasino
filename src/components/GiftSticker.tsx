"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";

/** A regular Telegram gift, animated. Shows the fallback picture until (or unless) it loads. */
export function GiftSticker({
  kind,
  fallback,
  className,
}: {
  kind: "ring" | "diamond";
  fallback: string;
  className: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let destroy = () => {};
    void (async () => {
      const res = await fetch(`/api/gift-art/${kind}`);
      if (!res.ok) return;
      const animationData = await res.json();
      // lottie-web touches `document` on import, so it can't load during SSR.
      const lottie = (await import("lottie-web")).default;
      if (cancelled || !box.current) return;
      const animation = lottie.loadAnimation({
        container: box.current,
        renderer: "svg",
        loop: true,
        autoplay: true,
        animationData,
      });
      destroy = () => animation.destroy();
      setReady(true);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      destroy();
    };
  }, [kind]);

  return (
    <span className={className}>
      {ready ? null : <img src={fallback} alt="" />}
      <span ref={box} />
    </span>
  );
}
