"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { loadAnimationJson, loadLottie } from "@/components/GiftLottie";
import { giftImageUrl } from "@/lib/telegramGifts";

/** The collection's picture without a backdrop; falls back to the Fragment one. */
export function GiftCut({ slug, className }: { slug: string; className?: string }) {
  const [step, setStep] = useState(0);
  if (step > 1) {
    return (
      <span className={className} aria-hidden>
        🎁
      </span>
    );
  }
  return (
    <img
      src={step === 0 ? `/art/gifts/${slug}.webp` : giftImageUrl(slug, 12, "medium")}
      alt=""
      className={className}
      decoding="async"
      onError={() => setStep(step + 1)}
    />
  );
}

/** Other early collectible numbers to try when the wanted one has no animation. */
const FALLBACK_IDS = [1, 2, 3, 4, 5, 6, 8, 9, 10];

type Animation = { layers?: { nm?: string }[] };

/** One exact collectible: the item layer of its own animation, without the backdrop. */
export function NftCut({
  slug,
  nftId,
  animated = false,
  className,
  style,
}: {
  slug: string;
  nftId: number;
  animated?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let destroy = () => {};
    setFailed(false);
    void (async () => {
      const lottie = await loadLottie();
      // One collectible may have no animation of its own (not minted, no file):
      // take the next ones rather than leave the prize standing still.
      let data: Animation | null = null;
      let layers: Animation["layers"];
      for (const id of [nftId, ...FALLBACK_IDS.filter((x) => x !== nftId)]) {
        if (cancelled) return;
        const found = (await loadAnimationJson(slug, id)) as Animation | null;
        const gift = found?.layers?.filter((layer) => layer.nm === "Gift");
        if (found && gift?.length) {
          data = found;
          layers = gift;
          break;
        }
      }
      if (cancelled || !box.current) return;
      if (!data || !layers?.length) {
        setFailed(true);
        return;
      }
      const animation = lottie.loadAnimation({
        container: box.current,
        renderer: "svg",
        loop: animated,
        autoplay: animated,
        // lottie mutates what it is given, and the JSON is cached
        animationData: structuredClone({ ...data, layers }),
      });
      destroy = () => animation.destroy();
      // The canvas has wide margins for the backdrop; frame the item itself.
      const frame = () => {
        const svg = box.current?.querySelector("svg");
        const item = svg?.querySelector<SVGGElement>(":scope > g");
        if (!svg || !item) return;
        const { x, y, width, height } = item.getBBox();
        const side = Math.max(width, height) * 1.02;
        if (side > 0) svg.setAttribute("viewBox", `${x + width / 2 - side / 2} ${y + height / 2 - side / 2} ${side} ${side}`);
      };
      animation.addEventListener("DOMLoaded", frame);
      frame();
    })().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      destroy();
    };
  }, [slug, nftId, animated]);

  if (failed) return <GiftCut slug={slug} className={className} />;
  return <span ref={box} className={className} style={style} aria-hidden />;
}
