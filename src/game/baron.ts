// Baron yolu: Baron kümesine ne kadar kaldığı ve oyuna çağıran telefon hatırlatmaları.
import { BARON_AT, LEGEND_AT, TIER_SIZE, tierOf, type TierGroup } from "./tiers";

/** Puanlı kapışmada kazanılan kupa (sunucudaki resolve_duels ile aynı) */
export const WIN_TROPHIES = 30;

export const ROAD_STOPS: { group: TierGroup; at: number }[] = [
  { group: "Amatör", at: 0 },
  { group: "Usta", at: 3 * TIER_SIZE },
  { group: "Profesyonel", at: 6 * TIER_SIZE },
  { group: "Efsane", at: LEGEND_AT },
  { group: "Baron", at: BARON_AT },
];

export interface BaronRoad {
  baron: boolean;
  /** Kalan kupa */
  left: number;
  /** Üst üste kazanılırsa kaç galibiyet eder */
  wins: number;
  pct: number;
}

export function baronRoad(trophies: number): BaronRoad {
  const left = Math.max(0, BARON_AT - Math.max(0, Math.floor(trophies || 0)));
  return {
    baron: left === 0,
    left,
    wins: Math.ceil(left / WIN_TROPHIES),
    pct: Math.floor(((BARON_AT - left) / BARON_AT) * 100),
  };
}

export interface Reminder {
  id: number;
  at: Date;
  title: string;
  body: string;
}

const REMIND_HOUR = 19;
/** Son girişten kaç gün sonra; gelmeyen oyuncuyu bıktırmamak için seyrekleşir ve biter */
const REMIND_DAYS = [1, 2, 3, 5, 7, 14];
const ID_BASE = 9100;
export const REMINDER_IDS = REMIND_DAYS.map((_, i) => ID_BASE + i);

/** trophies null ise puan henüz bilinmiyordur (çevrimdışı) */
export function reminders(trophies: number | null, now: Date): Reminder[] {
  const n = (x: number) => x.toLocaleString("tr-TR");
  const road = trophies === null ? null : baronRoad(trophies);
  const texts: [string, string][] = road?.baron
    ? [
        ["👑 Tahtın seni bekliyor", "Baronluk korunmak ister: bugün galerini ziyaret et."],
        ["⚔️ Rakipler Baronluğunun peşinde", "Bugün bir kapışma kazan, aradaki farkı aç."],
        ["🤝 Baronun galerisinde müşteri var", "Kapıdaki müşterileri bekletme, pazarlığa otur."],
        ["👑 Baron ortalarda yok", "Galerini aç, ligde kimin Baron olduğunu hatırlat."],
        ["🏪 Pazarda yeni araçlar var", "Bir Baron fırsatı kaçırmaz, ilanlara göz at."],
        ["👑 Baron koltuğun duruyor", "Galerin bıraktığın gibi. Kaldığın yerden devam et."],
      ]
    : [
        ["👑 Baron olma yolunda", "Bugün galerini ziyaret et, bir adım daha yaklaş."],
        [
          "⚔️ Kapışma vakti",
          road ? `Baron olmana ${n(road.left)} kupa kaldı. Bugün 3 kapışma hakkın var.` : "Baron olmak için kupa topla. Bugün 3 kapışma hakkın var.",
        ],
        ["🤝 Müşteriler kapıda", "Baronlar müşteri bekletmez. Bugün bir araç sat."],
        [
          "🏆 Ligde yerini kaptırma",
          road ? `${tierOf(trophies!).label} kümesindesin, zirvede Baronlar var. Bugün bir kapışma kazan.` : "Zirvede Baronlar var. Bugün bir kapışma kazan.",
        ],
        ["🏪 Pazarda yeni araçlar var", "Baronluk iyi bir alışla başlar, ilanlara göz at."],
        ["👑 Baronluk hâlâ mümkün", "Galerin bıraktığın gibi duruyor. Kaldığın yerden devam et."],
      ];
  return REMIND_DAYS.map((d, i) => ({
    id: REMINDER_IDS[i],
    at: new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, REMIND_HOUR),
    title: texts[i][0],
    body: texts[i][1],
  }));
}
