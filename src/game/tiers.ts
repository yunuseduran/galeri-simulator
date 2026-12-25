// Kupa puanından küme: her küme 300 puan. Sunucudaki tier_of 9'da (Efsane) durur;
// Baronlar rakip ararken Efsanelerle aynı havuzdadır, ayrım yalnız burada gösterilir.

export type TierGroup = "Amatör" | "Usta" | "Profesyonel" | "Efsane" | "Baron";

export interface Tier {
  index: number; // 0..10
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
export const BARON_AT = 3000;

export function tierOf(trophies: number): Tier {
  const t = Math.max(0, Math.floor(trophies || 0));
  const index = Math.min(10, Math.floor(t / TIER_SIZE));
  if (index === 10) return { index, group: "Baron", step: null, label: "Baron", short: "Baron", min: BARON_AT, next: null };
  if (index === 9) return { index, group: "Efsane", step: null, label: "Efsane", short: "E", min: LEGEND_AT, next: BARON_AT };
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

export const TIER_EMOJI: Record<TierGroup, string> = { Amatör: "🥉", Usta: "🥈", Profesyonel: "🥇", Efsane: "💎", Baron: "👑" };

/**
 * Küme atlama tebriği: daha önce görülen kümeyle (seen) bugünkü puanı karşılaştırır.
 * İlk görüşte ve düşüşte tebrik yoktur; her durumda yeni küme kaydedilir.
 */
export function promotionStep(seen: number | null, trophies: number): { show: boolean; tier: Tier; seen: number } {
  const tier = tierOf(trophies);
  return { show: seen !== null && tier.index > seen, tier, seen: tier.index };
}
