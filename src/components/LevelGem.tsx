/** A cut crystal drawn in code, one colour set per level. */

const GEMS: { light: string; mid: string; dark: string }[] = [
  { light: "#f0b27a", mid: "#cd7f32", dark: "#7a3f12" }, // bronze
  { light: "#f4f7fb", mid: "#c9d1de", dark: "#7b8498" }, // silver
  { light: "#ffe58a", mid: "#ffc93c", dark: "#a8740a" }, // gold
  { light: "#b6ecff", mid: "#4cc9ff", dark: "#1566a8" }, // sapphire
  { light: "#a7f5cc", mid: "#3ddc97", dark: "#0f7a4e" }, // emerald
  { light: "#ffb08f", mid: "#ff6a3d", dark: "#8d2a0c" }, // magma
  { light: "#e3c4ff", mid: "#c084fc", dark: "#6b2bb0" }, // violet
];

export function LevelGem({ level, size = 44, locked = false }: { level: number; size?: number; locked?: boolean }) {
  const c = GEMS[Math.max(0, Math.min(level, GEMS.length - 1))]!;
  return (
    <svg
      width={size}
      height={size * 0.875}
      viewBox="0 0 64 56"
      aria-hidden
      style={{ flex: "none", filter: locked ? "saturate(0.85) brightness(0.8)" : `drop-shadow(0 4px 10px ${c.mid}66)` }}
    >
      <polygon points="16,6 48,6 44,22 20,22" fill={c.light} />
      <polygon points="16,6 20,22 4,22" fill={c.mid} />
      <polygon points="48,6 60,22 44,22" fill={c.dark} opacity="0.75" />
      <polygon points="4,22 20,22 32,54" fill={c.dark} />
      <polygon points="20,22 44,22 32,54" fill={c.mid} />
      <polygon points="44,22 60,22 32,54" fill={c.dark} opacity="0.85" />
      <polygon points="16,6 48,6 60,22 32,54 4,22" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1" strokeLinejoin="round" />
      <path d="M22 9 L30 9 L27 18 L21 18 Z" fill="#fff" opacity="0.45" />
      <path d="M50 4 l1.6 3.6 3.6 1.6 -3.6 1.6 -1.6 3.6 -1.6 -3.6 -3.6 -1.6 3.6 -1.6 z" fill="#fff" opacity="0.9" />
    </svg>
  );
}
