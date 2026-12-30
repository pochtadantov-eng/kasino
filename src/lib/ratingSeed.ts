import { RATING_SIZE, WINNERS_SIZE, type Rating, type RatingRow, type Winner } from "@/lib/ratingShared";

/**
 * Test players for filling the rating while the bot is being tried out.
 * Off unless RATING_SEED=1 is set in the environment; nothing is written to the database.
 */
export function ratingSeedEnabled(): boolean {
  return process.env.RATING_SEED?.trim() === "1";
}

const NAMES = [
  "alex_ton", "mira", "dmitry_k", "lucky_fox", "nika", "stas777", "ton_whale", "anya", "kolya_bet", "sergey",
  "vika", "max_play", "ilya", "olga_s", "tim", "roma", "zhenya", "kate", "pavel_x", "dasha",
  "gleb", "yana", "artem", "lena", "bogdan", "sofia", "egor", "polina", "vlad", "ksenia",
];

/** A fixed pseudo-random sequence, so the list is the same on every request. */
function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const SEED_COUNT = 40;

function seedPlayers() {
  return Array.from({ length: SEED_COUNT }, (_, i) => {
    // spending falls off geometrically so the top places are far apart
    const spent = Math.round((3000 * Math.pow(0.88, i) * (0.9 + seeded(i, 1) * 0.2) + 5) * 100) / 100;
    const won = Math.round(spent * (0.4 + seeded(i, 2) * 0.9) * 100) / 100;
    return { id: `seed-${i}`, name: `${NAMES[i % NAMES.length]}${i >= NAMES.length ? i : ""}`, spent, won };
  });
}

/** Mixes the test players into a rating computed from real bets. */
export function withSeed(real: Rating): Rating {
  const seeds = seedPlayers();

  const rows: RatingRow[] = [
    ...real.rows,
    ...seeds.map((s) => ({ place: 0, name: s.name, photoUrl: null, spent: s.spent, me: false })),
  ]
    .sort((a, b) => b.spent - a.spent || Number(b.me) - Number(a.me))
    .slice(0, RATING_SIZE)
    .map((r, i) => ({ ...r, place: i + 1 }));

  const mine = rows.find((r) => r.me);
  const winners: Winner[] = [
    ...real.winners,
    ...seeds.map((s) => ({ id: s.id, nickname: s.name, avatarUrl: null, totalWon: s.won, me: false })),
  ]
    .sort((a, b) => b.totalWon - a.totalWon)
    .slice(0, WINNERS_SIZE);

  return {
    ...real,
    rows,
    winners,
    me: { place: mine?.place ?? null, spent: real.me.spent },
  };
}
