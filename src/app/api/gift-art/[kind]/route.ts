import { gunzipSync } from "node:zlib";
import { botToken, telegramApi } from "@/lib/telegram";

/** Regular Telegram gifts shown on the home cards. */
const GIFTS: Record<string, { emoji: string; stars: number }> = {
  ring: { emoji: "💍", stars: 100 },
  diamond: { emoji: "💎", stars: 100 },
};

type Gift = {
  star_count: number;
  sticker: { emoji?: string; file_id: string; is_animated: boolean };
};

const cache = new Map<string, Buffer>();

async function loadAnimation(kind: string): Promise<Buffer | null> {
  const want = GIFTS[kind]!;
  const list = await telegramApi<{ gifts: Gift[] }>("getAvailableGifts", {});
  if (!list.ok) return null;
  const gift = list.result.gifts.find(
    (g) => g.star_count === want.stars && g.sticker.emoji === want.emoji && g.sticker.is_animated,
  );
  if (!gift) return null;
  const file = await telegramApi<{ file_path?: string }>("getFile", { file_id: gift.sticker.file_id });
  if (!file.ok || !file.result.file_path) return null;
  // The download URL contains the bot token, so it stays on the server.
  const res = await fetch(`https://api.telegram.org/file/bot${botToken()}/${file.result.file_path}`, {
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;
  // A .tgs sticker is a gzipped Lottie animation.
  return gunzipSync(Buffer.from(await res.arrayBuffer()), { maxOutputLength: 2 * 1024 * 1024 });
}

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!Object.hasOwn(GIFTS, kind)) return Response.json({ error: "unknown_gift" }, { status: 404 });

  let animation = cache.get(kind);
  if (!animation) {
    const loaded = await loadAnimation(kind).catch(() => null);
    if (!loaded) return Response.json({ error: "gift_unavailable" }, { status: 404 });
    cache.set(kind, loaded);
    animation = loaded;
  }
  return new Response(new Uint8Array(animation), {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
