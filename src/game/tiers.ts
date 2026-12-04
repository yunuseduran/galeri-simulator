// Kupa puanından küme (sunucudaki tier_of ile aynı: her küme 300 puan)

export type TierGroup = "Amatör" | "Usta" | "Profesyonel" | "Efsane";

export interface Tier {
  index: number; // 0..9
  group: TierGroup;
  step: 1 | 2 | 3 | null;
  label: string;
  short: string;
  min: number;
  next: number | null; // bir sonraki kümenin başladığı puan
}

const GROUPS: TierGroup[] = ["Amatör", "Usta", "Profesyonel"];
export const TIER_SIZE = 300;
export const LEGEND_AT = 2700;

export function tierOf(trophies: number): Tier {
  const t = Math.max(0, Math.floor(trophies || 0));
  const index = Math.min(9, Math.floor(t / TIER_SIZE));
  if (index === 9) return { index, group: "Efsane", step: null, label: "Efsane", short: "E", min: LEGEND_AT, next: null };
  const group = GROUPS[Math.floor(index / 3)];
  const step = ((index % 3) + 1) as 1 | 2 | 3;
  return {
    index,
    group,
    step,
    label: `${group} ${step}`,
    short: `${group[0]}${step}`,
    min: index * TIER_SIZE,
    next: (index + 1) * TIER_SIZE,
  };
}

export const TIER_EMOJI: Record<TierGroup, string> = { Amatör: "🥉", Usta: "🥈", Profesyonel: "🥇", Efsane: "👑" };
