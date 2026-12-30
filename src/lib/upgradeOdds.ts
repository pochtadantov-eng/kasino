/** Fair upgrade odds from gift prices (floors or multiplier fallback). */

export const UPGRADE_HOUSE = 0.92; // player EV ≈ 92% of fair

/** How many gifts can be staked on one spin. */
export const UPGRADE_MAX_SOURCES = 10;

export type UpgradePresetKind = "x" | "pct";

export type UpgradePresetId = "X2" | "X4" | "X8" | "35%" | "55%" | "75%";

export type UpgradePresetDef = {
  id: UpgradePresetId;
  kind: UpgradePresetKind;
  /** Nominal multiplier (X) or chance (%). */
  nominal: number;
};

export const UPGRADE_PRESETS: UpgradePresetDef[] = [
  { id: "X2", kind: "x", nominal: 2 },
  { id: "X4", kind: "x", nominal: 4 },
  { id: "X8", kind: "x", nominal: 8 },
  { id: "35%", kind: "pct", nominal: 35 },
  { id: "55%", kind: "pct", nominal: 55 },
  { id: "75%", kind: "pct", nominal: 75 },
];

/** Same pricing rule as inventory sell: Portals floor, else multiplier×10. */
export function giftTonPrice(
  slug: string,
  multiplier: number,
  floors?: Record<string, number> | null,
): number {
  const floor = floors?.[slug.toLowerCase()];
  if (typeof floor === "number" && floor > 0) {
    return Math.round(floor * 100) / 100;
  }
  return Math.round(multiplier * 10 * 100) / 100;
}

export function clampChance(n: number): number {
  return Math.max(3, Math.min(92, Math.round(n)));
}

/** Chance % to win target worth `targetTon` when risking `sourceTon`. */
export function chanceFromPrices(sourceTon: number, targetTon: number): number {
  if (!(sourceTon > 0) || !(targetTon > 0)) return 3;
  return clampChance((sourceTon / targetTon) * UPGRADE_HOUSE * 100);
}

/** Theoretical chance for an X-multiplier preset. */
export function chanceForMult(mult: number): number {
  if (!(mult > 0)) return 3;
  return clampChance((1 / mult) * UPGRADE_HOUSE * 100);
}

/** Expected target value for a fixed chance %. */
export function targetTonForChance(sourceTon: number, chancePct: number): number {
  if (!(sourceTon > 0) || !(chancePct > 0)) return sourceTon;
  // chance/100 = HOUSE * S/T  =>  T = HOUSE * S / (chance/100)
  return Math.round(((UPGRADE_HOUSE * sourceTon) / (chancePct / 100)) * 100) / 100;
}

export function valueMult(sourceTon: number, targetTon: number): number {
  if (!(sourceTon > 0) || !(targetTon > 0)) return 1;
  return Math.round((targetTon / sourceTon) * 100) / 100;
}

/** Nominal chance shown on a preset chip before prices refine it. */
export function presetNominalChance(preset: UpgradePresetDef): number {
  if (preset.kind === "x") return chanceForMult(preset.nominal);
  return clampChance(preset.nominal);
}

/**
 * Ideal target price band for a preset relative to the source.
 * Used to filter / sort upgrade targets.
 */
export function presetTargetBand(
  sourceTon: number,
  preset: UpgradePresetDef,
): { min: number; max: number; ideal: number } {
  if (preset.kind === "x") {
    const ideal = sourceTon * preset.nominal;
    return { min: ideal * 0.78, max: ideal * 1.28, ideal };
  }
  const ideal = targetTonForChance(sourceTon, preset.nominal);
  return { min: ideal * 0.78, max: ideal * 1.28, ideal };
}

export function targetFitsPreset(
  sourceTon: number,
  targetTon: number,
  preset: UpgradePresetDef,
): boolean {
  if (!(targetTon > sourceTon * 1.02)) return false; // must be a real upgrade
  const { min, max } = presetTargetBand(sourceTon, preset);
  return targetTon >= min && targetTon <= max;
}

/**
 * Resolve the live chance for a roll:
 * prices are source of truth; preset only nudges when prices are missing.
 */
export function resolveUpgradeChance(input: {
  sourceTon: number;
  targetTon: number;
  preset: UpgradePresetDef | null;
}): { chance: number; mult: number; fair: boolean } {
  const { sourceTon, targetTon, preset } = input;
  if (sourceTon > 0 && targetTon > 0) {
    const chance = chanceFromPrices(sourceTon, targetTon);
    const mult = valueMult(sourceTon, targetTon);
    return { chance, mult, fair: true };
  }
  if (preset) {
    const chance = presetNominalChance(preset);
    const mult =
      preset.kind === "x" ? preset.nominal : Math.round((100 / Math.max(1, chance)) * UPGRADE_HOUSE * 100) / 100;
    return { chance, mult, fair: false };
  }
  return { chance: 0, mult: 1, fair: false };
}

/** Green win sector centered at bottom (180°), span = chance% of the circle. */
export function greenSector(chance: number) {
  const span = (Math.max(0, Math.min(100, chance)) / 100) * 360;
  const start = 180 - span / 2;
  const end = 180 + span / 2;
  return { span, start, end };
}

export function inGreenZone(landDeg: number, chance: number) {
  const { start, end } = greenSector(chance);
  const d = ((landDeg % 360) + 360) % 360;
  return d >= start && d <= end;
}

/** Cheapest/priciest target relative to the source that keeps the odds honest. */
export const UPGRADE_MIN_RATIO = 1.02;
export const UPGRADE_MIN_CHANCE = 3;

export function upgradeTargetAllowed(sourceTon: number, targetTon: number): boolean {
  if (!(sourceTon > 0) || !(targetTon > 0)) return false;
  if (targetTon <= sourceTon * UPGRADE_MIN_RATIO) return false;
  return (sourceTon / targetTon) * UPGRADE_HOUSE * 100 >= UPGRADE_MIN_CHANCE;
}

export function formatTon(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (n >= 100) return n.toFixed(0);
  if (n >= 10) return n.toFixed(1);
  if (n > 0 && n < 0.01) return n.toFixed(3);
  return n.toFixed(2);
}
