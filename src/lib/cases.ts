/**
 * Gift cases: price in TON, server-side prize table built from live gift floors.
 * Prize table is tuned so the expected return stays below the price (house edge),
 * most opens are a loss and only a minority of rolls end in profit.
 */

import { GIFT_COLLECTIONS } from "@/lib/telegramGifts";

export const CASE_RTP = 0.9;

export type CaseDef = {
  id: string;
  name: string;
  tagline: string;
  price: number;
  coverSlug: string;
  accent: string;
  /** Only these collections can drop here; keeps neighbouring cases from sharing their top prizes. */
  allow?: string[];
};

export const CASES: CaseDef[] = [
  { id: "c05", name: "Копилка-ферма", tagline: "Фарм по копеечке", price: 0.5, coverSlug: "moneypot", accent: "#9bdc3c", allow: [] },
  { id: "c1", name: "Летний Лизун", tagline: "Первый шаг к подарку", price: 1, coverSlug: "icecream", accent: "#22b8f0", allow: ["lovepotion", "hangingstar", "lightsword", "gingercookie", "victorymedal", "easteregg"] },
  { id: "c1b", name: "Лунный сундучок", tagline: "Тонна за тонну", price: 1, coverSlug: "moonpendant", accent: "#7a8cff", allow: ["stellarrocket", "lolpop", "tamagadget", "spicedwine", "deskcalendar", "hexpot"] },
  { id: "c2", name: "Конфетный налёт", tagline: "Сладко и недорого", price: 2, coverSlug: "lolpop", accent: "#ff6fae", allow: ["lolpop", "icecream", "easteregg", "tamagadget", "homemadecake", "moneypot"] },
  { id: "c5", name: "Музыкальный желейка", tagline: "Подарки повеселее", price: 5, coverSlug: "jellybunny", accent: "#ff7a3d", allow: ["berrybox", "gingercookie", "jellybunny", "spyagaric", "lightsword", "voodoodoll", "lovepotion"] },
  { id: "c7", name: "Счастливая семёрка", tagline: "Семь — значит повезёт", price: 7, coverSlug: "luckylocket", accent: "#ffb21f", allow: ["moneypot", "spicedwine", "hexpot", "homemadecake", "deskcalendar", "santahat", "mythmask", "sakuraflower", "crystalball"] },
  { id: "c8", name: "Восьмёрка бесконечности", tagline: "Ещё один шанс", price: 8, coverSlug: "evileye", accent: "#32d6c4", allow: ["gingercookie", "spyagaric", "lightsword", "moonpendant", "hangingstar", "evileye", "skullflower", "flyingbroom", "recordplayer"] },
  { id: "c15", name: "Мистер Шляпа", tagline: "Для тех, кто в шляпе", price: 15, coverSlug: "tophat", accent: "#2fc774", allow: ["tophat", "kissedfrog", "genielamp", "lovepotion", "skullflower", "evileye", "luckylocket", "recordplayer", "trappedheart", "toybear"] },
  { id: "c25", name: "Напиток Урагана Хокаге", tagline: "Варим что-то дорогое", price: 25, coverSlug: "lovepotion", accent: "#ff4f9a", allow: ["trappedheart", "crystalball", "electricskull", "eternalrose", "sakuraflower", "spyagaric", "toybear", "signetring", "diamondring", "genielamp"] },
  { id: "c50", name: "Поцелуй мои ролексы", tagline: "Для серьёзной игры", price: 50, coverSlug: "swisswatch", accent: "#4a7dff", allow: ["nekohelmet", "voodoodoll", "kissedfrog", "magicpotion", "minioscar", "swisswatch", "scaredcat", "signetring", "diamondring", "electricskull"] },
  { id: "c100", name: "Слива с огорода", tagline: "Топовые коллекции", price: 100, coverSlug: "preciouspeach", accent: "#8f52ff", allow: ["preciouspeach", "scaredcat", "perfumebottle", "minioscar", "swisswatch", "kissedfrog", "magicpotion", "voodoodoll", "nekohelmet"] },
  { id: "c300", name: "Богатый Пепе, бедный Пепе", tagline: "Крупные призы", price: 300, coverSlug: "plushpepe", accent: "#f2a900", allow: ["resistancedog", "durovscap", "lootbag", "heroichelmet", "astralshard", "perfumebottle", "plushpepe"] },
  { id: "c500", name: "Золотая лихорадка", tagline: "Для тех, кто пришёл за большим", price: 500, coverSlug: "heartlocket", accent: "#ffcf3a", allow: ["heartlocket", "plushpepe", "scaredcat", "preciouspeach", "astralshard"] },
  { id: "c1000", name: "Королевская ложа", tagline: "Самый дорогой кейс", price: 1000, coverSlug: "durovscap", accent: "#e8465b", allow: ["plushpepe", "heartlocket", "durovscap", "resistancedog"] },
];

/** The daily case: opens for nothing, once per FREE_CASE_HOURS. */
export const FREE_CASE: CaseDef = {
  id: "free",
  name: "FREE 24",
  tagline: "Раз в 24 часа",
  price: 0,
  coverSlug: "moneypot",
  accent: "#ffc21a",
};

export const FREE_CASE_HOURS = 24;

/** [TON, chance]. The smallest amount takes whatever chance the rest leaves. */
const FREE_TON: [number, number][] = [
  [0.05, 0.3478],
  [0.5, 0.04],
  [1, 0.01],
  [5, 0.001],
  [8, 0.0005],
  [15, 0.0002],
];
const FREE_TON_MIN = 0.005;
const FREE_GIFT_MAX_TON = 40;
/** Cheapest gift first; together 0.05%. */
const FREE_GIFT_CHANCES = [0.0002, 0.00015, 0.0001, 0.00005];

/** How many paid cases can be opened at once. */
export const CASE_COUNTS = [1, 3, 6] as const;

export type Rarity = "jackpot" | "rare" | "profit" | "loss";

/** Colour of an item against the case price; the free case is measured against 1 TON. */
export function caseRarity(value: number, price: number): Rarity {
  price ||= 1;
  if (value >= price * 8) return "jackpot";
  if (value >= price * 2.5) return "rare";
  return value > price ? "profit" : "loss";
}

export function getCase(id: string): CaseDef | null {
  return [FREE_CASE, ...CASES].find((c) => c.id === id) ?? null;
}

/** Fallback floors (TON) when Portals is unreachable. */
const FALLBACK_FLOORS: Record<string, number> = {
  icecream: 7.64,
  lolpop: 7.61,
  easteregg: 7.56,
  stellarrocket: 8.01,
  tamagadget: 7.79,
  moneypot: 8.26,
  spicedwine: 8.36,
  gingercookie: 8.49,
  hexpot: 8.48,
  homemadecake: 8.58,
  deskcalendar: 8.73,
  victorymedal: 7.94,
  spyagaric: 10.52,
  lightsword: 10.92,
  moonpendant: 11,
  santahat: 11.35,
  mythmask: 13.86,
  berrybox: 14.99,
  hangingstar: 14,
  evileye: 14.17,
  sakuraflower: 15.87,
  jellybunny: 16.14,
  tophat: 16.52,
  skullflower: 18.39,
  flyingbroom: 18.93,
  luckylocket: 19.19,
  recordplayer: 20.5,
  crystalball: 22.1,
  lovepotion: 25.35,
  trappedheart: 27.81,
  electricskull: 44.39,
  eternalrose: 45.32,
  toybear: 46.86,
  signetring: 52.7,
  genielamp: 54.47,
  diamondring: 54.67,
  nekohelmet: 59.51,
  voodoodoll: 66,
  swisswatch: 81.99,
  kissedfrog: 83.3,
  magicpotion: 83.41,
  minioscar: 99.49,
  perfumebottle: 106.45,
  astralshard: 172.36,
  lootbag: 180.69,
  heroichelmet: 228.6,
  scaredcat: 336.5,
  preciouspeach: 342.1,
  durovscap: 515.98,
  resistancedog: 556.2,
  heartlocket: 1659.99,
  plushpepe: 8730,
};

export type CasePrize = {
  id: string;
  kind: "ton" | "gift";
  /** Prize value in TON (TON amount or gift floor). */
  value: number;
  slug?: string;
  name?: string;
  /** Probability 0..1 */
  chance: number;
  /** value > case price */
  profit: boolean;
};

export type CaseTable = {
  caseId: string;
  price: number;
  prizes: CasePrize[];
  rtp: number;
  winChance: number;
  giftChance: number;
};

type RawPrize = Omit<CasePrize, "chance" | "profit"> & { share: number };

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function giftPool(floors: Record<string, number>, allow?: string[]) {
  const out: { slug: string; name: string; value: number }[] = [];
  for (const c of GIFT_COLLECTIONS) {
    if (allow && !allow.includes(c.slug)) continue;
    const value = floors[c.slug] ?? FALLBACK_FLOORS[c.slug];
    if (typeof value === "number" && value > 0) {
      out.push({ slug: c.slug, name: c.name, value });
    }
  }
  return out.sort((a, b) => a.value - b.value);
}

/** Pick up to `count` items spread across the sorted list. */
function spread<T>(list: T[], count: number): T[] {
  if (list.length <= count) return list;
  const out: T[] = [];
  for (let i = 0; i < count; i += 1) {
    out.push(list[Math.round((i * (list.length - 1)) / (count - 1))]!);
  }
  return out;
}

function normalize(items: RawPrize[]): RawPrize[] {
  const sum = items.reduce((a, b) => a + b.share, 0);
  if (!(sum > 0)) return [];
  return items.map((i) => ({ ...i, share: i.share / sum }));
}

function buildFreeCaseTable(floors: Record<string, number>): CaseTable {
  const gifts = spread(
    giftPool(floors).filter((g) => g.value <= FREE_GIFT_MAX_TON),
    FREE_GIFT_CHANCES.length,
  ).map((g, i) => ({
    id: `gift_${g.slug}`,
    kind: "gift" as const,
    value: g.value,
    slug: g.slug,
    name: g.name,
    chance: FREE_GIFT_CHANCES[i]!,
    profit: true,
  }));
  const ton = FREE_TON.map(([value, chance]) => ({
    id: `ton_${value}`,
    kind: "ton" as const,
    value,
    chance,
    profit: true,
  }));
  const taken = [...ton, ...gifts].reduce((a, p) => a + p.chance, 0);
  const prizes: CasePrize[] = [
    ...gifts,
    ...ton,
    { id: `ton_${FREE_TON_MIN}`, kind: "ton", value: FREE_TON_MIN, chance: 1 - taken, profit: true },
  ];
  prizes.sort((a, b) => b.value - a.value);
  const giftChance = gifts.reduce((a, p) => a + p.chance, 0);
  // nothing is paid for it, so there is no return to speak of
  return { caseId: FREE_CASE.id, price: 0, prizes, rtp: 0, winChance: 1, giftChance };
}

export function buildCaseTable(def: CaseDef, floors: Record<string, number>): CaseTable {
  if (def.id === FREE_CASE.id) return buildFreeCaseTable(floors);
  const P = def.price;
  const pool = giftPool(floors, def.allow);

  // --- Loss group: always below price ---
  const lossTon: RawPrize[] = [
    [0.1, 30],
    [0.25, 35],
    [0.5, 25],
    [0.8, 10],
  ].map(([m, share]) => ({
    id: `ton_${m}`,
    kind: "ton" as const,
    value: round2(P * m!),
    share: share!,
  }));
  const lossGifts = spread(
    pool.filter((g) => g.value >= P * 0.35 && g.value <= P * 0.95),
    3,
  ).map((g) => ({
    id: `gift_${g.slug}`,
    kind: "gift" as const,
    value: g.value,
    slug: g.slug,
    name: g.name,
    share: 18,
  }));
  const lossItems = normalize([...lossTon, ...lossGifts]);
  const lossMean = lossItems.reduce((a, b) => a + b.share * b.value, 0);

  // --- Win group: above price ---
  const winTon: RawPrize[] = [
    [1.3, 55],
    [2, 30],
    [3.5, 15],
  ].map(([m, share]) => ({
    id: `ton_${m}`,
    kind: "ton" as const,
    value: round2(P * m!),
    share: share!,
  }));
  const winGiftSrc = spread(
    pool.filter((g) => g.value >= P * 1.15 && g.value <= P * 14),
    5,
  );
  const winGifts: RawPrize[] = winGiftSrc.map((g) => ({
    id: `gift_${g.slug}`,
    kind: "gift" as const,
    value: g.value,
    slug: g.slug,
    name: g.name,
    // cheaper gifts drop more often
    share: 1 / Math.pow(g.value / P, 1.3),
  }));
  const jackpotSrc = pool.filter((g) => g.value > P * 14 && g.value <= P * 80);
  const jackpot = jackpotSrc.length
    ? jackpotSrc.reduce((best, g) =>
        Math.abs(g.value - P * 25) < Math.abs(best.value - P * 25) ? g : best,
      )
    : null;

  const tonMass = 0.55;
  const giftMass = winGifts.length ? 0.4 : 0;
  const jackMass = jackpot ? 0.05 : 0;
  const massSum = tonMass + giftMass + jackMass;

  const winItems: RawPrize[] = [
    ...normalize(winTon).map((i) => ({ ...i, share: (i.share * tonMass) / massSum })),
    ...normalize(winGifts).map((i) => ({ ...i, share: (i.share * giftMass) / massSum })),
    ...(jackpot
      ? [
          {
            id: `gift_${jackpot.slug}`,
            kind: "gift" as const,
            value: jackpot.value,
            slug: jackpot.slug,
            name: jackpot.name,
            share: jackMass / massSum,
          },
        ]
      : []),
  ];
  const winMean = winItems.reduce((a, b) => a + b.share * b.value, 0);

  // EV = W*winMean + (1-W)*lossMean = RTP*P
  let W = (CASE_RTP * P - lossMean) / (winMean - lossMean);
  W = Math.max(0.02, Math.min(0.32, W));

  const prizes: CasePrize[] = [
    ...winItems.map((i) => ({
      id: i.id,
      kind: i.kind,
      value: i.value,
      slug: i.slug,
      name: i.name,
      chance: W * i.share,
      profit: true,
    })),
    ...lossItems.map((i) => ({
      id: i.id,
      kind: i.kind,
      value: i.value,
      slug: i.slug,
      name: i.name,
      chance: (1 - W) * i.share,
      profit: false,
    })),
  ];

  // Avoid duplicate ids between win/loss groups (same TON multipliers can't clash, but gifts could)
  const seen = new Set<string>();
  for (const p of prizes) {
    let id = p.id;
    let n = 1;
    while (seen.has(id)) id = `${p.id}_${n++}`;
    seen.add(id);
    p.id = id;
  }

  prizes.sort((a, b) => b.value - a.value);
  const rtp = prizes.reduce((a, p) => a + p.chance * p.value, 0) / P;
  const winChance = prizes.filter((p) => p.profit).reduce((a, p) => a + p.chance, 0);
  const giftChance = prizes.filter((p) => p.kind === "gift").reduce((a, p) => a + p.chance, 0);

  return { caseId: def.id, price: P, prizes, rtp, winChance, giftChance };
}

/** Pick a prize using a uniform random in [0,1). */
export function rollPrize(table: CaseTable, r: number): CasePrize {
  let acc = 0;
  for (const p of table.prizes) {
    acc += p.chance;
    if (r < acc) return p;
  }
  return table.prizes[table.prizes.length - 1]!;
}
