"use client";

import { useEffect, useRef, useState } from "react";
import { sharpenGiftUrl } from "@/lib/telegramGifts";

type LottieModule = typeof import("lottie-web/build/player/lottie_light");

const jsonCache = new Map<string, Promise<unknown | null>>();
let lottiePromise: Promise<LottieModule["default"]> | null = null;

function loadLottie() {
  lottiePromise ??= import("lottie-web/build/player/lottie_light").then(
    (m) => m.default,
  );
  return lottiePromise;
}

function loadAnimationJson(
  slug: string,
  nftId: number,
): Promise<unknown | null> {
  const key = `${slug}-${nftId}`;
  let hit = jsonCache.get(key);
  if (!hit) {
    hit = fetch(`https://nft.fragment.com/gift/${key}.lottie.json`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    jsonCache.set(key, hit);
    if (jsonCache.size > 60) {
      const first = jsonCache.keys().next().value;
      if (first) jsonCache.delete(first);
    }
  }
  return hit;
}

/**
 * Gift picture with the real Fragment Lottie animation on top.
 * Falls back to the static image when the animation is missing.
 */
export function GiftLottie({
  slug,
  nftId,
  imageUrl,
  className,
  loop = true,
}: {
  slug: string;
  nftId: number;
  imageUrl: string;
  className?: string;
  loop?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) setVisible(e.isIntersecting);
      },
      { rootMargin: "80px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || !visible) return;
    let cancelled = false;
    let anim: { destroy: () => void } | null = null;

    (async () => {
      const [lottie, data] = await Promise.all([
        loadLottie(),
        loadAnimationJson(slug, nftId),
      ]);
      if (cancelled || !data) return;
      try {
        anim = lottie.loadAnimation({
          container: el,
          renderer: "svg",
          loop,
          autoplay: true,
          animationData: JSON.parse(JSON.stringify(data)),
          rendererSettings: { preserveAspectRatio: "xMidYMid slice" },
        });
        setReady(true);
      } catch {
        setReady(false);
      }
    })();

    return () => {
      cancelled = true;
      setReady(false);
      anim?.destroy();
      el.innerHTML = "";
    };
  }, [visible, slug, nftId, loop]);

  const still = sharpenGiftUrl(imageUrl, "large");

  return (
    <div className={`gift-lottie ${className ?? ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={still}
        alt=""
        className="gift-lottie-still"
        style={{ opacity: ready ? 0 : 1 }}
        loading="lazy"
        decoding="async"
      />
      <div ref={hostRef} className="gift-lottie-host" />
    </div>
  );
}
