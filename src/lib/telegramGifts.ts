/** Curated Telegram Stars / collectible gifts for the live win feed. */

export type GiftBackdrop = {
  id: string;
  label: string;
  /** Dark / black-style backdrops vs colorful ones */
  tone: "black" | "color";
  bg: string;
};

export type GiftCollection = {
  id: string;
  name: string;
  emoji: string;
  models: string[];
};

export const GIFT_BACKDROPS: GiftBackdrop[] = [
  { id: "void", label: "Void Black", tone: "black", bg: "linear-gradient(145deg,#1a1a1f 0%,#0a0a0c 100%)" },
  { id: "onyx", label: "Onyx", tone: "black", bg: "linear-gradient(145deg,#2a2a32 0%,#111116 100%)" },
  { id: "midnight", label: "Midnight", tone: "black", bg: "linear-gradient(145deg,#1b2430 0%,#0b1018 100%)" },
  { id: "graphite", label: "Graphite", tone: "black", bg: "linear-gradient(160deg,#3a3a42 0%,#16161a 70%)" },
  { id: "ember", label: "Ember", tone: "color", bg: "linear-gradient(145deg,#ff7043,#c62828)" },
  { id: "aurora", label: "Aurora", tone: "color", bg: "linear-gradient(145deg,#7c5cff,#2979ff)" },
  { id: "mint", label: "Mint", tone: "color", bg: "linear-gradient(145deg,#69f0ae,#00bfa5)" },
  { id: "gold", label: "Gold Dust", tone: "color", bg: "linear-gradient(145deg,#ffd54f,#ff8f00)" },
  { id: "rose", label: "Rose", tone: "color", bg: "linear-gradient(145deg,#f48fb1,#e91e63)" },
  { id: "ice", label: "Ice Blue", tone: "color", bg: "linear-gradient(145deg,#80d8ff,#2979ff)" },
  { id: "lilac", label: "Lilac", tone: "color", bg: "linear-gradient(145deg,#ce93d8,#7b1fa2)" },
  { id: "coral", label: "Coral", tone: "color", bg: "linear-gradient(145deg,#ff8a80,#ff1744)" },
];

export const GIFT_COLLECTIONS: GiftCollection[] = [
  { id: "durov-cap", name: "Durov’s Cap", emoji: "🧢", models: ["Classic", "Night Shift", "Golden Peak", "Pixel"] },
  { id: "jelly-bunny", name: "Jelly Bunny", emoji: "🐰", models: ["Soft", "Candy", "Neon", "Crystal"] },
  { id: "homemade-cake", name: "Homemade Cake", emoji: "🎂", models: ["Cherry Kiss", "Vanilla", "Berry Frost", "Cocoa"] },
  { id: "spiced-wine", name: "Spiced Wine", emoji: "🍷", models: ["Vintage", "Mulled", "Ruby", "Oak"] },
  { id: "santa-hat", name: "Santa Hat", emoji: "🎅", models: ["Classic", "Snow Tip", "Velvet", "Spark"] },
  { id: "toy-bear", name: "Toy Bear", emoji: "🧸", models: ["Honey", "Scout", "Midnight", "Patch"] },
  { id: "plush-pepe", name: "Plush Pepe", emoji: "🐸", models: ["Chill", "Rare", "Gold Foil", "Pixel"] },
  { id: "precious-peach", name: "Precious Peach", emoji: "🍑", models: ["Cherry Secret", "Sunrise", "Velvet", "Jade"] },
  { id: "signet-ring", name: "Signet Ring", emoji: "💍", models: ["Obsidian", "Royal", "Silver", "Ember"] },
  { id: "diamond-ring", name: "Diamond Ring", emoji: "💎", models: ["Brilliant", "Ice Cut", "Rose", "Noir"] },
  { id: "eternal-rose", name: "Eternal Rose", emoji: "🌹", models: ["Crimson", "Black Petal", "Gold Dust", "Frost"] },
  { id: "perfume-bottle", name: "Perfume Bottle", emoji: "🧴", models: ["Noir", "Bloom", "Amber", "Crystal"] },
  { id: "swiss-watch", name: "Swiss Watch", emoji: "⌚", models: ["Chrono", "Midnight", "Gold", "Carbon"] },
  { id: "loot-bag", name: "Loot Bag", emoji: "🎒", models: ["Raid", "Lucky", "Shadow", "Neon"] },
  { id: "love-potion", name: "Love Potion", emoji: "🧪", models: ["Heartfelt", "Pink Mist", "Dark Elixir", "Spark"] },
  { id: "hanging-star", name: "Hanging Star", emoji: "⭐", models: ["Shamrock", "Snowflake", "Aurora", "Gold"] },
  { id: "desk-calendar", name: "Desk Calendar", emoji: "📅", models: ["Monday", "Lucky Day", "Midnight", "Retro"] },
  { id: "jingle-bell", name: "Jingle Bell", emoji: "🔔", models: ["Silver", "Festive", "Antique", "Neon"] },
  { id: "witch-hat", name: "Witch Hat", emoji: "🧙", models: ["Hex", "Moonlight", "Shadow", "Spark"] },
  { id: "electric-skull", name: "Electric Skull", emoji: "💀", models: ["Voltage", "Neon", "Bone", "Void"] },
  { id: "scared-cat", name: "Scared Cat", emoji: "🐱", models: ["Jump", "Midnight", "Orange", "Ghost"] },
  { id: "evil-eye", name: "Evil Eye", emoji: "🧿", models: ["Protect", "Ocean", "Gold Rim", "Void"] },
  { id: "spy-agaric", name: "Spy Agaric", emoji: "🍄", models: ["Agent", "Forest", "Toxic", "Pixel"] },
  { id: "hex-pot", name: "Hex Pot", emoji: "⚗️", models: ["Brew", "Purple Mist", "Ash", "Glow"] },
  { id: "kissed-frog", name: "Kissed Frog", emoji: "🐸", models: ["Prince", "Pond", "Gold Crown", "Slimy"] },
  { id: "magic-potion", name: "Magic Potion", emoji: "🧃", models: ["Arcane", "Blue Flame", "Green Mist", "Void"] },
  { id: "skull-flower", name: "Skull Flower", emoji: "🌸", models: ["Bloom", "Dark Petal", "Ivory", "Neon"] },
  { id: "berry-box", name: "Berry Box", emoji: "🫐", models: ["Fresh", "Jam", "Frost", "Gift Wrap"] },
  { id: "heart-locket", name: "Heart Locket", emoji: "💖", models: ["Open", "Gold Chain", "Ruby", "Noir"] },
  { id: "light-sword", name: "Light Sword", emoji: "🗡️", models: ["Plasma", "Cyan", "Crimson", "Void Edge"] },
  { id: "heroic-helmet", name: "Heroic Helmet", emoji: "⛑️", models: ["Knight", "Bronze", "Chrome", "Battle"] },
  { id: "stellar-rocket", name: "Stellar Rocket", emoji: "🚀", models: ["Orbit", "Boost", "Cosmic", "Chrome"] },
  { id: "snoop-dogg", name: "Snoop Dogg", emoji: "🎤", models: ["Westside", "Gold Chain", "Chill", "Stage"] },
  { id: "money-pot", name: "Money Pot", emoji: "💰", models: ["Jackpot", "Coins", "Rainbow", "Black Gold"] },
  { id: "ice-cream", name: "Ice Cream", emoji: "🍦", models: ["Vanilla", "Berry", "Mint Chip", "Noir Soft"] },
  { id: "moon-pendant", name: "Moon Pendant", emoji: "🌙", models: ["Crescent", "Silver", "Eclipse", "Glow"] },
  { id: "neko-helmet", name: "Neko Helmet", emoji: "😺", models: ["Meow", "Pink Ears", "Battle Cat", "Void"] },
  { id: "tama-gadget", name: "Tama Gadget", emoji: "👾", models: ["Pixel Pet", "Retro", "Lime", "Night"] },
  { id: "crystal-ball", name: "Crystal Ball", emoji: "🔮", models: ["Oracle", "Fog", "Amethyst", "Void Gaze"] },
  { id: "genie-lamp", name: "Genie Lamp", emoji: "🪔", models: ["Wish", "Brass", "Smoke", "Gold"] },
  { id: "resistance-dog", name: "Resistance Dog", emoji: "🐕", models: ["Hero", "Patch", "Night Watch", "Gold Tag"] },
  { id: "myth-mask", name: "Myth Mask", emoji: "🎭", models: ["Oracle", "Jade", "Bone", "Fire"] },
  { id: "hoarse-horse", name: "Hoarse Horse", emoji: "🐴", models: ["Gallop", "Midnight", "Bronze", "Storm"] },
  { id: "lucky-locket", name: "Lucky Locket", emoji: "🍀", models: ["Clover", "Gold", "Charm", "Noir"] },
  { id: "victory-medal", name: "Victory Medal", emoji: "🏅", models: ["Champion", "Silver", "Gold", "Black Ribbon"] },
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
  /** Gift card background */
  bg: string;
  tone: "black" | "color";
  emoji: string;
  title: string;
  subtitle?: string;
  nft?: boolean;
  nftId?: number;
};

let winSeq = 0;

export function createRandomLiveWin(): LiveWin {
  winSeq += 1;
  const roll = Math.random();
  const player = pick(NAMES);

  // ~62% gifts, ~23% stars, ~15% TON
  if (roll < 0.62) {
    const collection = pick(GIFT_COLLECTIONS);
    const model = pick(collection.models);
    const preferBlack = Math.random() < 0.38;
    const backdrops = GIFT_BACKDROPS.filter((b) => (preferBlack ? b.tone === "black" : b.tone === "color"));
    const backdrop = pick(backdrops.length ? backdrops : GIFT_BACKDROPS);
    const nft = Math.random() < 0.55;
    return {
      id: `w-${winSeq}-${Date.now()}`,
      kind: "gift",
      player,
      bg: backdrop.bg,
      tone: backdrop.tone,
      emoji: collection.emoji,
      title: model,
      subtitle: collection.name,
      nft,
      nftId: nft ? randInt(1, 99999) : undefined,
    };
  }

  if (roll < 0.85) {
    const amount = pick([1, 2, 3, 5, 7, 10, 15, 25, 50]);
    return {
      id: `w-${winSeq}-${Date.now()}`,
      kind: "stars",
      player,
      bg: "linear-gradient(145deg,#ffd54f,#ff8a00)",
      tone: "color",
      emoji: "★",
      title: `+${amount}`,
      subtitle: "Stars",
    };
  }

  const ton = pick([0.01, 0.02, 0.05, 0.1, 0.15, 0.25, 0.5, 1]);
  return {
    id: `w-${winSeq}-${Date.now()}`,
    kind: "ton",
    player,
    bg: "linear-gradient(145deg,#4fc3f7,#1565c0)",
    tone: "color",
    emoji: "◆",
    title: `+${ton}`,
    subtitle: "TON",
  };
}

export function seedLiveWins(count = 12): LiveWin[] {
  return Array.from({ length: count }, () => createRandomLiveWin());
}
