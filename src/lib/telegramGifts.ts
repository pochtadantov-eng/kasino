/** Telegram Stars collectible gifts for the live win feed (Fragment CDN images). */

export type GiftBackdrop = {
  id: string;
  label: string;
  tone: "black" | "color";
  bg: string;
};

export type GiftCollection = {
  /** Fragment slug → nft.fragment.com/gift/{slug}-{id}.medium.jpg */
  slug: string;
  name: string;
  models: string[];
  maxId: number;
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
  { slug: "durovscap", name: "Durov’s Cap", models: ["Classic", "Night Shift", "Golden Peak"], maxId: 8000 },
  { slug: "jellybunny", name: "Jelly Bunny", models: ["Soft", "Candy", "Neon", "Crystal"], maxId: 12000 },
  { slug: "homemadecake", name: "Homemade Cake", models: ["Cherry Kiss", "Vanilla", "Berry Frost"], maxId: 15000 },
  { slug: "spicedwine", name: "Spiced Wine", models: ["Vintage", "Mulled", "Ruby"], maxId: 12000 },
  { slug: "santahat", name: "Santa Hat", models: ["Classic", "Snow Tip", "Velvet"], maxId: 9000 },
  { slug: "toybear", name: "Toy Bear", models: ["Honey", "Scout", "Midnight"], maxId: 10000 },
  { slug: "plushpepe", name: "Plush Pepe", models: ["Chill", "Rare", "Gold Foil"], maxId: 8000 },
  { slug: "preciouspeach", name: "Precious Peach", models: ["Cherry Secret", "Sunrise", "Velvet"], maxId: 10000 },
  { slug: "signetring", name: "Signet Ring", models: ["Obsidian", "Royal", "Silver"], maxId: 8000 },
  { slug: "diamondring", name: "Diamond Ring", models: ["Brilliant", "Ice Cut", "Noir"], maxId: 15000 },
  { slug: "eternalrose", name: "Eternal Rose", models: ["Crimson", "Black Petal", "Frost"], maxId: 8000 },
  { slug: "perfumebottle", name: "Perfume Bottle", models: ["Noir", "Bloom", "Amber"], maxId: 8000 },
  { slug: "swisswatch", name: "Swiss Watch", models: ["Chrono", "Midnight", "Gold"], maxId: 8000 },
  { slug: "lootbag", name: "Loot Bag", models: ["Raid", "Lucky", "Shadow"], maxId: 10000 },
  { slug: "lovepotion", name: "Love Potion", models: ["Heartfelt", "Pink Mist", "Dark Elixir"], maxId: 10000 },
  { slug: "hangingstar", name: "Hanging Star", models: ["Shamrock", "Snowflake", "Aurora"], maxId: 12000 },
  { slug: "deskcalendar", name: "Desk Calendar", models: ["Monday", "Lucky Day", "Retro"], maxId: 20000 },
  { slug: "jinglebell", name: "Jingle Bell", models: ["Silver", "Festive", "Antique"], maxId: 18000 },
  { slug: "witchhat", name: "Witch Hat", models: ["Hex", "Moonlight", "Shadow"], maxId: 12000 },
  { slug: "electricskull", name: "Electric Skull", models: ["Voltage", "Neon", "Void"], maxId: 8000 },
  { slug: "scaredcat", name: "Scared Cat", models: ["Jump", "Midnight", "Ghost"], maxId: 8000 },
  { slug: "evileye", name: "Evil Eye", models: ["Protect", "Ocean", "Void"], maxId: 8000 },
  { slug: "spyagaric", name: "Spy Agaric", models: ["Agent", "Forest", "Toxic"], maxId: 10000 },
  { slug: "hexpot", name: "Hex Pot", models: ["Brew", "Purple Mist", "Glow"], maxId: 10000 },
  { slug: "kissedfrog", name: "Kissed Frog", models: ["Prince", "Pond", "Gold Crown"], maxId: 8000 },
  { slug: "magicpotion", name: "Magic Potion", models: ["Arcane", "Blue Flame", "Void"], maxId: 8000 },
  { slug: "skullflower", name: "Skull Flower", models: ["Bloom", "Dark Petal", "Ivory"], maxId: 8000 },
  { slug: "berrybox", name: "Berry Box", models: ["Fresh", "Jam", "Frost"], maxId: 9000 },
  { slug: "heartlocket", name: "Heart Locket", models: ["Open", "Gold Chain", "Noir"], maxId: 9000 },
  { slug: "lightsword", name: "Light Sword", models: ["Plasma", "Cyan", "Crimson"], maxId: 8000 },
  { slug: "heroichelmet", name: "Heroic Helmet", models: ["Knight", "Bronze", "Chrome"], maxId: 8000 },
  { slug: "stellarrocket", name: "Stellar Rocket", models: ["Orbit", "Boost", "Cosmic"], maxId: 8000 },
  { slug: "snoopdogg", name: "Snoop Dogg", models: ["Westside", "Gold Chain", "Chill"], maxId: 8000 },
  { slug: "moneypot", name: "Money Pot", models: ["Jackpot", "Coins", "Black Gold"], maxId: 8000 },
  { slug: "icecream", name: "Ice Cream", models: ["Vanilla", "Berry", "Mint Chip"], maxId: 8000 },
  { slug: "moonpendant", name: "Moon Pendant", models: ["Crescent", "Silver", "Eclipse"], maxId: 8000 },
  { slug: "nekohelmet", name: "Neko Helmet", models: ["Meow", "Pink Ears", "Void"], maxId: 9000 },
  { slug: "tamagadget", name: "Tama Gadget", models: ["Pixel Pet", "Retro", "Lime"], maxId: 12000 },
  { slug: "crystalball", name: "Crystal Ball", models: ["Oracle", "Fog", "Amethyst"], maxId: 8000 },
  { slug: "genielamp", name: "Genie Lamp", models: ["Wish", "Brass", "Smoke"], maxId: 7000 },
  { slug: "resistancedog", name: "Resistance Dog", models: ["Hero", "Patch", "Night Watch"], maxId: 15000 },
  { slug: "mythmask", name: "Myth Mask", models: ["Oracle", "Jade", "Fire"], maxId: 15000 },
  { slug: "luckylocket", name: "Lucky Locket", models: ["Clover", "Gold", "Noir"], maxId: 8000 },
  { slug: "victorymedal", name: "Victory Medal", models: ["Champion", "Silver", "Gold"], maxId: 8000 },
  { slug: "easteregg", name: "Easter Egg", models: ["Painted", "Gold Speck", "Noir"], maxId: 20000 },
  { slug: "astralshard", name: "Astral Shard", models: ["Cosmic", "Violet", "Crystal"], maxId: 5000 },
  { slug: "voodoodoll", name: "Voodoo Doll", models: ["Hex", "Stitched", "Shadow"], maxId: 8000 },
  { slug: "flyingbroom", name: "Flying Broom", models: ["Sweep", "Night", "Spark"], maxId: 8000 },
  { slug: "trappedheart", name: "Trapped Heart", models: ["Cage", "Ruby", "Noir"], maxId: 8000 },
  { slug: "recordplayer", name: "Record Player", models: ["Vinyl", "Retro", "Gold"], maxId: 12000 },
  { slug: "sakuraflower", name: "Sakura Flower", models: ["Bloom", "Pink Mist", "Night"], maxId: 12000 },
  { slug: "tophat", name: "Top Hat", models: ["Gentleman", "Midnight", "Stripe"], maxId: 9000 },
  { slug: "minioscar", name: "Mini Oscar", models: ["Gold", "Stage", "Spotlight"], maxId: 12000 },
  { slug: "lolpop", name: "Lol Pop", models: ["Candy", "Swirl", "Cherry"], maxId: 12000 },
  { slug: "gingercookie", name: "Ginger Cookie", models: ["Spicy", "Icing", "Festive"], maxId: 12000 },
];

const NAMES = [
  "Alex", "Mira", "Nik", "Lana", "Leo", "Katya", "Dima", "Sasha", "Ira", "Max",
  "Tina", "Oleg", "Nadia", "Roma", "Vika", "Artem", "Polina", "Ilya", "Anya", "Gleb",
];

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function randInt(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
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
  /** Fragment / CDN image for gifts */
  imageUrl?: string;
  thumbUrl?: string;
};

let winSeq = 0;

export function giftImageUrl(slug: string, nftId: number) {
  return `https://nft.fragment.com/gift/${slug}-${nftId}.medium.jpg`;
}

export function giftThumbUrl(slug: string) {
  return `https://fragment.com/file/gifts/${slug}/thumb.webp`;
}

export function createRandomLiveWin(): LiveWin {
  winSeq += 1;
  const roll = Math.random();
  const player = pick(NAMES);

  if (roll < 0.68) {
    const collection = pick(GIFT_COLLECTIONS);
    const model = pick(collection.models);
    const preferBlack = Math.random() < 0.4;
    const backdrops = GIFT_BACKDROPS.filter((b) => (preferBlack ? b.tone === "black" : b.tone === "color"));
    const backdrop = pick(backdrops.length ? backdrops : GIFT_BACKDROPS);
    const nftId = randInt(1, collection.maxId);
    return {
      id: `w-${winSeq}-${Date.now()}`,
      kind: "gift",
      player,
      bg: backdrop.bg,
      tone: backdrop.tone,
      title: model,
      subtitle: collection.name,
      nft: true,
      nftId,
      imageUrl: giftImageUrl(collection.slug, nftId),
      thumbUrl: giftThumbUrl(collection.slug),
    };
  }

  if (roll < 0.86) {
    const amount = pick([1, 2, 3, 5, 7, 10, 15, 25]);
    return {
      id: `w-${winSeq}-${Date.now()}`,
      kind: "stars",
      player,
      bg: "linear-gradient(145deg,#ffd54f,#ff8a00)",
      tone: "color",
      title: `+${amount}`,
      subtitle: "Stars",
    };
  }

  const ton = pick([0.01, 0.02, 0.05, 0.1, 0.15, 0.25, 0.5, 1]);
  return {
    id: `w-${winSeq}-${Date.now()}`,
    kind: "ton",
    player,
    bg: "linear-gradient(145deg,#2d83ec,#1a4f9c)",
    tone: "color",
    title: `+${ton}`,
    subtitle: "TON",
  };
}

export function seedLiveWins(count = 10): LiveWin[] {
  return Array.from({ length: count }, () => createRandomLiveWin());
}
