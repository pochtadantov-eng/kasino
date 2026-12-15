import { fetchGiftFloors } from "@/lib/giftFloors";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const limited = rateLimit("gift-floors", 120, 60 * 1000);
  if (!limited.ok) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limited.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const floors = await fetchGiftFloors();
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug")?.trim().toLowerCase();

  if (slug) {
    const ton = floors.bySlug[slug] ?? null;
    return Response.json(
      {
        slug,
        ton,
        source: floors.source,
        markets: { portals: ton },
        updatedAt: floors.at,
      },
      { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=240" } },
    );
  }

  return Response.json(
    {
      source: floors.source,
      updatedAt: floors.at,
      floors: floors.bySlug,
    },
    { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=240" } },
  );
}
