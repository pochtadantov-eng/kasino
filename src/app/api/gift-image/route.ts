import { GIFT_COLLECTIONS, fragmentGiftUrl } from "@/lib/telegramGifts";

/**
 * Gift pictures served from our own domain. Some networks cannot reach Fragment's
 * CDN, which left those players with different pictures; the server fetches them
 * once and the CDN in front of it keeps the copy.
 */
const QUALITIES = new Set(["medium", "large", "webp"]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug") ?? "";
  const id = Number(url.searchParams.get("id"));
  const quality = url.searchParams.get("q") ?? "large";

  const collection = GIFT_COLLECTIONS.find((c) => c.slug === slug);
  const lottie = quality === "lottie";
  if (!collection || !Number.isInteger(id) || id < 1 || id > collection.maxId || !(lottie || QUALITIES.has(quality))) {
    return new Response("bad request", { status: 400 });
  }

  try {
    const target = lottie
      ? `https://nft.fragment.com/gift/${slug}-${id}.lottie.json`
      : fragmentGiftUrl(slug, id, quality as "medium" | "large" | "webp");
    const upstream = await fetch(target, { signal: AbortSignal.timeout(8000) });
    const type = upstream.headers.get("content-type") ?? "";
    // Fragment answers a missing file with an HTML page, so that is what to refuse
    if (!upstream.ok || type.startsWith("text/html") || (!lottie && !type.startsWith("image/"))) {
      return new Response("not found", { status: 404 });
    }
    return new Response(upstream.body, {
      headers: {
        "content-type": lottie ? "application/json" : type,
        "cache-control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  } catch {
    return new Response("unavailable", { status: 502 });
  }
}
