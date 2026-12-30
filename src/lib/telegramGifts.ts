/** Telegram Stars collectible gifts for the live win feed (Fragment CDN images). */

export type GiftBackdrop = {
  id: string;
  label: string;
  tone: "black" | "color";
  bg: string;
};

export type GiftTier = "common" | "mid" | "rare";

export type GiftCollection = {
  /** Fragment slug → nft.fragment.com/gift/{slug}-{id}.{quality}.jpg|webp */
  slug: string;
  name: string;
  models: string[];
  /** Keep low so random ids usually exist and images load */
  maxId: number;
  tier: GiftTier;
};

export const GIFT_BACKDROPS: GiftBackdrop[] = [
  { id: "void", label: "Void Black", tone: "black", bg: "linear-gradient(160deg,#141418 0%,#050506 100%)" },
  { id: "onyx", label: "Onyx", tone: "black", bg: "linear-gradient(160deg,#22222a 0%,#0c0c10 100%)" },
  { id: "midnight", label: "Midnight", tone: "black", bg: "linear-gradient(160deg,#1a2230 0%,#080c14 100%)" },
  { id: "graphite", label: "Graphite", tone: "black", bg: "linear-gradient(160deg,#2e2e36 0%,#121216 100%)" },
  { id: "ember", label: "Ember", tone: "color", bg: "linear-gradient(145deg,#ff7043,#b71c1c)" },
  { id: "aurora", label: "Aurora", tone: "color", bg: "linear-gradient(145deg,#7c5cff,#1565c0)" },
  { id: "mint", label: "Mint", tone: "color", bg: "linear-gradient(145deg,#69f0ae,#00897b)" },
  { id: "gold", label: "Gold Dust", tone: "color", bg: "linear-gradient(145deg,#ffd54f,#ef6c00)" },
  { id: "rose", label: "Rose", tone: "color", bg: "linear-gradient(145deg,#f48fb1,#c2185b)" },
  { id: "ice", label: "Ice Blue", tone: "color", bg: "linear-gradient(145deg,#81d4fa,#1565c0)" },
  { id: "lilac", label: "Lilac", tone: "color", bg: "linear-gradient(145deg,#ce93d8,#6a1b9a)" },
  { id: "coral", label: "Coral", tone: "color", bg: "linear-gradient(145deg,#ff8a80,#d50000)" },
];

export const GIFT_COLLECTIONS: GiftCollection[] = [
  // Common / cheaper — appear most often
  { slug: "homemadecake", name: "Homemade Cake", models: ["Cherry Kiss", "Vanilla", "Berry Frost"], maxId: 2500, tier: "common" },
  { slug: "jellybunny", name: "Jelly Bunny", models: ["Soft", "Candy", "Neon"], maxId: 2500, tier: "common" },
  { slug: "spicedwine", name: "Spiced Wine", models: ["Vintage", "Mulled", "Ruby"], maxId: 2000, tier: "common" },
  { slug: "santahat", name: "Santa Hat", models: ["Classic", "Snow Tip", "Velvet"], maxId: 1800, tier: "common" },
  { slug: "berrybox", name: "Berry Box", models: ["Fresh", "Jam", "Frost"], maxId: 1800, tier: "common" },
  { slug: "hangingstar", name: "Hanging Star", models: ["Shamrock", "Snowflake", "Aurora"], maxId: 2000, tier: "common" },
  { slug: "jinglebell", name: "Jingle Bell", models: ["Silver", "Festive", "Antique"], maxId: 2000, tier: "common" },
  { slug: "lolpop", name: "Lol Pop", models: ["Candy", "Swirl", "Cherry"], maxId: 2000, tier: "common" },
  { slug: "gingercookie", name: "Ginger Cookie", models: ["Spicy", "Icing", "Festive"], maxId: 2000, tier: "common" },
  { slug: "easteregg", name: "Easter Egg", models: ["Painted", "Gold Speck", "Noir"], maxId: 2500, tier: "common" },
  { slug: "icecream", name: "Ice Cream", models: ["Vanilla", "Berry", "Mint Chip"], maxId: 1500, tier: "common" },
  { slug: "deskcalendar", name: "Desk Calendar", models: ["Monday", "Lucky Day", "Retro"], maxId: 2500, tier: "common" },
  { slug: "scaredcat", name: "Scared Cat", models: ["Jump", "Midnight", "Ghost"], maxId: 1500, tier: "common" },
  { slug: "spyagaric", name: "Spy Agaric", models: ["Agent", "Forest", "Toxic"], maxId: 1800, tier: "common" },
  { slug: "hexpot", name: "Hex Pot", models: ["Brew", "Purple Mist", "Glow"], maxId: 1800, tier: "common" },
  { slug: "kissedfrog", name: "Kissed Frog", models: ["Prince", "Pond", "Gold Crown"], maxId: 1500, tier: "common" },
  { slug: "sakuraflower", name: "Sakura Flower", models: ["Bloom", "Pink Mist", "Night"], maxId: 2000, tier: "common" },
  { slug: "tophat", name: "Top Hat", models: ["Gentleman", "Midnight", "Stripe"], maxId: 1500, tier: "common" },
  { slug: "witchhat", name: "Witch Hat", models: ["Hex", "Moonlight", "Shadow"], maxId: 2000, tier: "common" },
  { slug: "evileye", name: "Evil Eye", models: ["Protect", "Ocean", "Void"], maxId: 1500, tier: "common" },
  { slug: "skullflower", name: "Skull Flower", models: ["Bloom", "Dark Petal", "Ivory"], maxId: 1500, tier: "common" },
  { slug: "flyingbroom", name: "Flying Broom", models: ["Sweep", "Night", "Spark"], maxId: 1500, tier: "common" },
  { slug: "voodoodoll", name: "Voodoo Doll", models: ["Hex", "Stitched", "Shadow"], maxId: 1500, tier: "common" },
  { slug: "trappedheart", name: "Trapped Heart", models: ["Cage", "Ruby", "Noir"], maxId: 1500, tier: "common" },
  { slug: "magicpotion", name: "Magic Potion", models: ["Arcane", "Blue Flame", "Void"], maxId: 1500, tier: "common" },
  { slug: "lovepotion", name: "Love Potion", models: ["Heartfelt", "Pink Mist", "Dark Elixir"], maxId: 1800, tier: "common" },
  { slug: "electricskull", name: "Electric Skull", models: ["Voltage", "Neon", "Void"], maxId: 1500, tier: "common" },
  { slug: "recordplayer", name: "Record Player", models: ["Vinyl", "Retro", "Gold"], maxId: 2000, tier: "common" },
  { slug: "minioscar", name: "Mini Oscar", models: ["Gold", "Stage", "Spotlight"], maxId: 2000, tier: "common" },
  { slug: "tamagadget", name: "Tama Gadget", models: ["Pixel Pet", "Retro", "Lime"], maxId: 2000, tier: "common" },
  { slug: "nekohelmet", name: "Neko Helmet", models: ["Meow", "Pink Ears", "Void"], maxId: 1500, tier: "common" },
  { slug: "toybear", name: "Toy Bear", models: ["Honey", "Scout", "Midnight"], maxId: 1800, tier: "common" },
  { slug: "lootbag", name: "Loot Bag", models: ["Raid", "Lucky", "Shadow"], maxId: 1800, tier: "common" },
  { slug: "heartlocket", name: "Heart Locket", models: ["Open", "Gold Chain", "Noir"], maxId: 1500, tier: "common" },
  { slug: "moonpendant", name: "Moon Pendant", models: ["Crescent", "Silver", "Eclipse"], maxId: 1500, tier: "common" },
  { slug: "crystalball", name: "Crystal Ball", models: ["Oracle", "Fog", "Amethyst"], maxId: 1500, tier: "common" },
  { slug: "genielamp", name: "Genie Lamp", models: ["Wish", "Brass", "Smoke"], maxId: 1200, tier: "common" },
  { slug: "victorymedal", name: "Victory Medal", models: ["Champion", "Silver", "Gold"], maxId: 1500, tier: "common" },
  { slug: "luckylocket", name: "Lucky Locket", models: ["Clover", "Gold", "Noir"], maxId: 1500, tier: "common" },
  { slug: "moneypot", name: "Money Pot", models: ["Jackpot", "Coins", "Black Gold"], maxId: 1500, tier: "common" },
  { slug: "stellarrocket", name: "Stellar Rocket", models: ["Orbit", "Boost", "Cosmic"], maxId: 1500, tier: "common" },

  // Mid
  { slug: "preciouspeach", name: "Precious Peach", models: ["Cherry Secret", "Sunrise", "Velvet"], maxId: 1200, tier: "mid" },
  { slug: "signetring", name: "Signet Ring", models: ["Obsidian", "Royal", "Silver"], maxId: 1000, tier: "mid" },
  { slug: "eternalrose", name: "Eternal Rose", models: ["Crimson", "Black Petal", "Frost"], maxId: 1000, tier: "mid" },
  { slug: "perfumebottle", name: "Perfume Bottle", models: ["Noir", "Bloom", "Amber"], maxId: 1000, tier: "mid" },
  { slug: "heroichelmet", name: "Heroic Helmet", models: ["Knight", "Bronze", "Chrome"], maxId: 1000, tier: "mid" },
  { slug: "lightsword", name: "Light Sword", models: ["Plasma", "Cyan", "Crimson"], maxId: 1000, tier: "mid" },
  { slug: "astralshard", name: "Astral Shard", models: ["Cosmic", "Violet", "Crystal"], maxId: 800, tier: "mid" },
  { slug: "resistancedog", name: "Resistance Dog", models: ["Hero", "Patch", "Night Watch"], maxId: 1200, tier: "mid" },
  { slug: "mythmask", name: "Myth Mask", models: ["Oracle", "Jade", "Fire"], maxId: 1200, tier: "mid" },
  { slug: "snoopdogg", name: "Snoop Dogg", models: ["Westside", "Gold Chain", "Chill"], maxId: 1000, tier: "mid" },

  // Rare / expensive — rarely
  { slug: "durovscap", name: "Durov’s Cap", models: ["Classic", "Night Shift", "Golden Peak"], maxId: 600, tier: "rare" },
  { slug: "plushpepe", name: "Plush Pepe", models: ["Chill", "Rare", "Gold Foil"], maxId: 600, tier: "rare" },
  { slug: "diamondring", name: "Diamond Ring", models: ["Brilliant", "Ice Cut", "Noir"], maxId: 800, tier: "rare" },
  { slug: "swisswatch", name: "Swiss Watch", models: ["Chrono", "Midnight", "Gold"], maxId: 600, tier: "rare" },
];

const BY_TIER: Record<GiftTier, GiftCollection[]> = {
  common: GIFT_COLLECTIONS.filter((c) => c.tier === "common"),
  mid: GIFT_COLLECTIONS.filter((c) => c.tier === "mid"),
  rare: GIFT_COLLECTIONS.filter((c) => c.tier === "rare"),
};

/** Anonymous demo labels — not real players. */
const DEMO_PLAYERS = ["Demo", "Sample", "Пример", "Демо"];

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function randInt(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pickTier(): GiftTier {
  const r = Math.random();
  if (r < 0.82) return "common";
  if (r < 0.96) return "mid";
  return "rare";
}

export type LiveWinKind = "gift" | "stars" | "ton";

export type LiveWin = {
  id: string;
  kind: LiveWinKind;
  player: string;
  bg: string;
  tone: "black" | "color";
  title: string;
  subtitle?: string;
  nft?: boolean;
  nftId?: number;
  slug?: string;
  imageUrl?: string;
  thumbUrl?: string;
  /** Generated sample tile for demo accounts; never a real payout. */
  demo?: boolean;
};

let winSeq = 0;

export type GiftImageQuality = "small" | "medium" | "large" | "webp";

/** The picture's real address on Fragment. Only servers should fetch this. */
export function fragmentGiftUrl(
  slug: string,
  nftId: number,
  quality: GiftImageQuality = "large",
) {
  if (quality === "webp") {
    return `https://nft.fragment.com/gift/${slug}-${nftId}.webp`;
  }
  return `https://nft.fragment.com/gift/${slug}-${nftId}.${quality}.jpg`;
}

/**
 * Where a browser loads a gift picture: our own server, which fetches it from Fragment.
 * Some networks cannot reach Fragment, which left those players with empty gifts.
 */
export function giftImageUrl(
  slug: string,
  nftId: number,
  quality: GiftImageQuality = "large",
) {
  return `/api/gift-image?slug=${slug}&id=${nftId}&q=${quality === "small" ? "medium" : quality}`;
}

/** Bump Fragment gift CDN URLs from .small to a sharper variant. */
export function sharpenGiftUrl(
  url: string,
  quality: Exclude<GiftImageQuality, "small"> = "large",
): string {
  const match = url.match(
    /^(https:\/\/nft\.fragment\.com\/gift\/)([^/]+)-(\d+)\.(?:small|medium|large)\.jpg$/i,
  );
  if (match) {
    return giftImageUrl(match[2]!, Number(match[3]), quality);
  }
  const webp = url.match(/^(https:\/\/nft\.fragment\.com\/gift\/)([^/]+)-(\d+)\.webp$/i);
  if (webp && quality !== "webp") {
    return giftImageUrl(webp[2]!, Number(webp[3]), quality);
  }
  return url;
}

export function giftThumbUrl(slug: string) {
  return `https://fragment.com/file/gifts/${slug}/thumb.webp`;
}

/** Prefer lower ids — Fragment collections are sparse at high numbers. */
export function randomGiftNftId(maxId: number): number {
  const cap = Math.max(1, Math.min(maxId, 400));
  return 1 + Math.floor(Math.random() * cap);
}

/**
 * Probe Fragment until we find an NFT id that actually has art.
 * Missing ids return HTML 404 and show as a blue “?” in Telegram.
 */
export async function pickExistingGiftNft(
  slug: string,
  maxId: number,
  attempts = 10,
): Promise<{ nftId: number; imageUrl: string }> {
  const cap = Math.max(1, Math.min(maxId, 800));
  for (let i = 0; i < attempts; i += 1) {
    const nftId = 1 + Math.floor(Math.random() * cap);
    const imageUrl = giftImageUrl(slug, nftId, "large");
    // a server asks Fragment itself; a browser asks our server
    const probe = typeof window === "undefined" ? fragmentGiftUrl(slug, nftId, "large") : imageUrl;
    try {
      const res = await fetch(probe, { method: "HEAD", cache: "no-store" });
      const type = res.headers.get("content-type") || "";
      if (res.ok && type.includes("image")) {
        return { nftId, imageUrl };
      }
    } catch {
      /* try another id */
    }
  }
  return { nftId: 1, imageUrl: giftImageUrl(slug, 1, "large") };
}

/** Fallback chain when a gift image 404s in the client. */
export function giftImageFallbacks(
  slug: string,
  nftId: number,
  imageUrl: string,
): string[] {
  const large = sharpenGiftUrl(imageUrl, "large");
  const medium = giftImageUrl(slug, nftId, "medium");
  const webp = giftImageUrl(slug, nftId, "webp");
  const safe = giftImageUrl(slug, 1, "large");
  const thumb = giftThumbUrl(slug);
  return [...new Set([large, medium, webp, safe, thumb])];
}

export function preloadImage(url: string, timeoutMs = 1800): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof Image === "undefined") {
      resolve(url);
      return;
    }
    const img = new Image();
    const timer = window.setTimeout(() => {
      img.src = "";
      reject(new Error("timeout"));
    }, timeoutMs);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(url);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("load_failed"));
    };
    img.decoding = "async";
    img.src = url;
  });
}

function createEnhancedGiftWin(player?: string): LiveWin {
  winSeq += 1;
  const tier = pickTier();
  const pool = BY_TIER[tier];
  const collection = pick(pool.length ? pool : BY_TIER.common);
  const model = pick(collection.models);
  // Only colorful patterned Fragment backdrops — no plain/black “ordinary” tiles
  const backdrops = GIFT_BACKDROPS.filter((b) => b.tone === "color");
  const backdrop = pick(backdrops.length ? backdrops : GIFT_BACKDROPS);
  // Cap id range — high numbers are often unminted and 404 on Fragment.
  const nftId = randInt(1, Math.min(collection.maxId, 400));
  return {
    id: `w-${winSeq}-${Date.now()}`,
    kind: "gift",
    player: player ?? pick(DEMO_PLAYERS),
    bg: backdrop.bg,
    tone: "color",
    title: model,
    subtitle: collection.name,
    nft: true,
    nftId,
    // Patterned Fragment backdrop — large JPG for sharp Live / inventory tiles
    imageUrl: giftImageUrl(collection.slug, nftId, "large"),
    thumbUrl: giftImageUrl(collection.slug, nftId, "medium"),
  };
}

export async function createReadyLiveWin(): Promise<LiveWin> {
  // Prefer large patterned backdrop; fall back to medium if needed
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const win = createEnhancedGiftWin();
    if (!win.imageUrl) continue;
    try {
      await preloadImage(win.imageUrl, 2200);
      return win;
    } catch {
      if (win.thumbUrl) {
        try {
          await preloadImage(win.thumbUrl, 1600);
          return { ...win, imageUrl: win.thumbUrl };
        } catch {
          /* try another NFT */
        }
      }
    }
  }
  return createEnhancedGiftWin();
}

export function createRandomLiveWin(): LiveWin {
  // Live rail: only enhanced NFT gifts with patterned backgrounds
  return createEnhancedGiftWin();
}

export function seedLiveWins(count = 8): LiveWin[] {
  return Array.from({ length: count }, () => createEnhancedGiftWin());
}
