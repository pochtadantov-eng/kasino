"use client";

import { useEffect, useRef, useState } from "react";
import {
  giftImageFallbacks,
  sharpenGiftUrl,
} from "@/lib/telegramGifts";

type LottieModule = typeof import("lottie-web/build/player/lottie_light");

const jsonCache = new Map<string, Promise<unknown | null>>();
let lottiePromise: Promise<LottieModule["default"]> | null = null;

export function loadLottie() {
  lottiePromise ??= import("lottie-web/build/player/lottie_light").then(
    (m) => m.default,
  );
  return lottiePromise;
}

export function loadAnimationJson(
  slug: string,
  nftId: number,
): Promise<unknown | null> {
  const key = `${slug}-${nftId}`;
  let hit = jsonCache.get(key);
  if (!hit) {
    hit = fetch(`/api/gift-image?slug=${slug}&id=${nftId}&q=lottie`)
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
 * Falls back through static CDN urls when an NFT id has no art.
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
  const [srcIndex, setSrcIndex] = useState(0);
  const fallbacks = giftImageFallbacks(slug, nftId, imageUrl);
  const still = fallbacks[Math.min(srcIndex, fallbacks.length - 1)]!;

  useEffect(() => {
    setSrcIndex(0);
    setReady(false);
  }, [slug, nftId, imageUrl]);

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
        const instance = lottie.loadAnimation({
          container: el,
          renderer: "svg",
          loop,
          autoplay: true,
          animationData: JSON.parse(JSON.stringify(data)),
          rendererSettings: { preserveAspectRatio: "xMidYMid slice" },
        });
        anim = instance;
        const markReady = () => {
          if (!cancelled) setReady(true);
        };
        instance.addEventListener("DOMLoaded", markReady);
        // Some builds never fire DOMLoaded — reveal after a short beat if SVG landed.
        window.setTimeout(() => {
          if (!cancelled && el.querySelector("svg")) markReady();
        }, 400);
      } catch {
        if (!cancelled) setReady(false);
      }
    })();

    return () => {
      cancelled = true;
      setReady(false);
      anim?.destroy();
      el.innerHTML = "";
    };
  }, [visible, slug, nftId, loop]);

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
        onError={() => {
          setSrcIndex((i) => (i + 1 < fallbacks.length ? i + 1 : i));
        }}
      />
      <div ref={hostRef} className="gift-lottie-host" />
    </div>
  );
}

/** Static gift image with the same fallback chain (lists, strips). */
export function GiftStill({
  slug,
  nftId,
  imageUrl,
  className,
  width,
  height,
}: {
  slug: string;
  nftId?: number;
  imageUrl?: string;
  className?: string;
  width?: number;
  height?: number;
}) {
  const id = nftId && nftId > 0 ? nftId : 1;
  const fallbacks = giftImageFallbacks(
    slug,
    id,
    imageUrl || sharpenGiftUrl(`https://nft.fragment.com/gift/${slug}-${id}.large.jpg`, "large"),
  );
  const [srcIndex, setSrcIndex] = useState(0);
  useEffect(() => setSrcIndex(0), [slug, id, imageUrl]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fallbacks[Math.min(srcIndex, fallbacks.length - 1)]}
      alt=""
      className={className}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      onError={() => setSrcIndex((i) => (i + 1 < fallbacks.length ? i + 1 : i))}
    />
  );
}
