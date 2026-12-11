// Şirket ve prestij: şubeler, oto fuarı, prestij varlıkları.
import type { GameState, OwnedCar } from "../types";
import { PART_KEYS, isAvailable } from "../types";
import { cityByPlate } from "../data/cities";
import { book, monthDay, type LogFn, type Rnd } from "./finance";
import { roundMoney, uid } from "./rng";

const money = (n: number) => n.toLocaleString("tr-TR") + " ₺";

// ---------- Prestij ----------
export interface LuxuryDef {
  key: string;
  emoji: string;
  name: string;
  price: number;
  points: number;
  perk: string;
  /** Müşterinin fazladan ödediği oran */
  pay?: number;
  /** Gelen müşteri artışı */
  arrivals?: number;
  donation?: boolean;
}

export const LUXURIES: LuxuryDef[] = [
  { key: "tespih", emoji: "📿", name: "Tespih koleksiyonu", price: 150_000, points: 2, perk: "Aracını satmaya gelenler artar" },
  { key: "takim", emoji: "🤵", name: "Ismarlama takım elbise", price: 250_000, points: 3, perk: "%2 daha çok müşteri", arrivals: 0.02 },
  { key: "saat", emoji: "⌚", name: "Mekanik kol saati", price: 400_000, points: 4, perk: "Müşteri pazarlıkta daha sabırlı" },
  { key: "sanat", emoji: "🖼️", name: "Ofis sanat koleksiyonu", price: 1_500_000, points: 6, perk: "Müşteri %0,5 fazla öder", pay: 0.005 },
  { key: "kulup", emoji: "🎩", name: "Şehir kulübü üyeliği", price: 2_000_000, points: 7, perk: "Mezat %2 ucuz başlar" },
  { key: "makam", emoji: "🚘", name: "Klasik makam aracı", price: 3_000_000, points: 8, perk: "%4 daha çok müşteri", arrivals: 0.04 },
  { key: "yurt", emoji: "🧒", name: "Çocuk yurdu bağışı", price: 5_000_000, points: 12, perk: "İtibar +5, geri alınmaz", donation: true },
  { key: "yayla", emoji: "🏔️", name: "Yayla evi", price: 6_000_000, points: 10, perk: "Her pazartesi itibar +1 (80'e kadar)" },
  { key: "at", emoji: "🐎", name: "Yarış atı", price: 8_000_000, points: 10, perk: "Ayda bir yarışta ödül şansı" },
  { key: "tekne", emoji: "🚤", name: "Sürat teknesi", price: 12_000_000, points: 12, perk: "Bir ihracat alıcısı fazla" },
  { key: "yazlik", emoji: "🏖️", name: "Sahil yazlığı", price: 15_000_000, points: 14, perk: "Müşteri %0,5 fazla öder", pay: 0.005 },
  { key: "yat", emoji: "🛥️", name: "Yat", price: 40_000_000, points: 20, perk: "Müşteri %1 fazla öder", pay: 0.01 },
];
export const LUX_RESALE = 0.75;
export const HORSE_PRIZE = 150_000;

export const luxuryDef = (key: string): LuxuryDef | undefined => LUXURIES.find((x) => x.key === key);
export const hasLuxury = (s: GameState, key: string): boolean => !!s.properties?.some((p) => p.kind === "luks" && p.key === key);
const ownedLux = (s: GameState): LuxuryDef[] => LUXURIES.filter((x) => hasLuxury(s, x.key));

export const prestige = (s: GameState): number => ownedLux(s).reduce((a, x) => a + x.points, 0);
export const prestigePay = (s: GameState): number => Math.min(0.02, ownedLux(s).reduce((a, x) => a + (x.pay ?? 0), 0));
/** Gelen müşteri çarpanı: prestij + fuar ünü */
export const arrivalFame = (s: GameState): number =>
  (1 + ownedLux(s).reduce((a, x) => a + (x.arrivals ?? 0), 0)) * ((s.expo?.fameUntil ?? 0) >= s.day ? 1.25 : 1);

const PRESTIGE_TITLES: [number, string][] = [
  [90, "Cemiyet Lideri"],
  [60, "Şehrin Eşrafı"],
  [35, "Saygın İş İnsanı"],
  [15, "Tanınan Esnaf"],
  [0, "Mahalleli"],
];
export const prestigeTitle = (points: number): string => PRESTIGE_TITLES.find(([min]) => points >= min)![1];
export function nextPrestige(points: number): { min: number; title: string } | null {
  const t = [...PRESTIGE_TITLES].reverse().find(([min]) => min > points);
  return t ? { min: t[0], title: t[1] } : null;
}

// ---------- Şube ----------
export const BRANCH_COSTS = [1_500_000, 3_000_000, 5_000_000];
export const BRANCH_WEEKLY = 30_000;
export const nextBranchCost = (s: GameState): number | null => BRANCH_COSTS[s.branches.length] ?? null;
export const hasBranch = (s: GameState, plate: number): boolean => !!s.branches?.includes(plate);

// ---------- Oto fuarı ----------
export const EXPO_CYCLE = 84;
export const EXPO_FEE = 20_000;
export const EXPO_OPEN = 3;
export const expoRound = (day: number): number => Math.floor((day - 1) / EXPO_CYCLE);
/** Fuara kaç gün kaldı (açıksa 0) */
export const daysToExpo = (day: number): number => Math.max(0, EXPO_CYCLE - EXPO_OPEN - ((day - 1) % EXPO_CYCLE));
export const EXPO_PRIZES = {
  altin: { label: "🥇 Altın", money: 150_000, rep: 6, min: 85 },
  gumus: { label: "🥈 Gümüş", money: 80_000, rep: 4, min: 72 },
  bronz: { label: "🥉 Bronz", money: 40_000, rep: 2, min: 58 },
} as const;

/** Şans hariç fuar puanı (en çok 96) */
export function expoScore(o: OwnedCar): number {
  const c = o.car;
  const cond = PART_KEYS.reduce((a, k) => a + c.parts[k], 0) / PART_KEYS.length;
  const cosmetics = Object.values(c.cosmetics).filter(Boolean).length;
  return Math.max(0, cond * 0.5 + c.cleanliness * 0.2 + cosmetics * 4 + (c.plate ? 6 : 0) - c.knownFaults.length * 8);
}

export const expoBlock = (s: GameState): string | null =>
  daysToExpo(s.day) > 0
    ? `Fuar ${daysToExpo(s.day)} gün sonra açılıyor.`
    : s.expo.round === expoRound(s.day)
      ? "Bu fuara katıldın."
      : null;

export type CompanyAction =
  | { type: "BRANCH_OPEN"; plate: number }
  | { type: "BRANCH_CLOSE"; plate: number }
  | { type: "EXPO_ENTER"; carId: string }
  | { type: "LUX_BUY"; key: string }
  | { type: "LUX_SELL"; key: string };

export function companyAction(s: GameState, a: CompanyAction, log: LogFn, r: Rnd = Math.random): boolean {
  if (a.type === "BRANCH_OPEN") {
    const cost = nextBranchCost(s);
    if (cost === null || s.money < cost || a.plate === s.homeCity || hasBranch(s, a.plate)) return false;
    if (!Number.isInteger(a.plate) || a.plate < 1 || a.plate > 81) return false;
    s.money -= cost;
    s.branches.push(a.plate);
    log(`🏢 ${cityByPlate(a.plate).name} şuben açıldı!`, -cost, "gider");
    return true;
  }
  if (a.type === "BRANCH_CLOSE") {
    if (!hasBranch(s, a.plate)) return false;
    s.branches = s.branches.filter((x) => x !== a.plate);
    log(`🏢 ${cityByPlate(a.plate).name} şubesi kapatıldı.`, undefined, "info");
    return true;
  }
  if (a.type === "EXPO_ENTER") {
    const o = s.inventory.find((x) => x.car.id === a.carId);
    if (!o || expoBlock(s) || o.legal || !isAvailable(o, s.day) || s.money < EXPO_FEE) return false;
    s.money -= EXPO_FEE;
    const score = Math.round(expoScore(o) + r() * 10);
    const medal = score >= EXPO_PRIZES.altin.min ? "altin" : score >= EXPO_PRIZES.gumus.min ? "gumus" : score >= EXPO_PRIZES.bronz.min ? "bronz" : null;
    s.expo = { ...s.expo, round: expoRound(s.day), medal, score };
    if (medal) {
      const p = EXPO_PRIZES[medal];
      s.money += p.money;
      s.reputation = Math.min(100, s.reputation + p.rep);
      if (medal === "altin") s.expo.fameUntil = s.day + 7;
      log(`🏆 Oto fuarında ${o.car.brand} ${o.car.model} ${p.label} aldı! İtibar +${p.rep}`, p.money - EXPO_FEE, "olay");
    } else log(`🏆 Oto fuarında ${o.car.brand} ${o.car.model} derece alamadı (${score} puan).`, -EXPO_FEE, "info");
    return true;
  }
  const d = luxuryDef(a.key);
  if (!d) return false;
  if (a.type === "LUX_BUY") {
    if (hasLuxury(s, d.key) || s.money < d.price) return false;
    s.money -= d.price;
    s.properties.push({
      id: uid("lks"),
      kind: "luks",
      key: d.key,
      city: s.homeCity,
      value: d.donation ? 0 : roundMoney(d.price * LUX_RESALE, 1000),
      boughtPrice: d.price,
    });
    if (d.donation) s.reputation = Math.min(100, s.reputation + 5);
    log(`${d.emoji} ${d.name}${d.donation ? " yapıldı. İtibar +5" : " artık senin."}`, -d.price, "gider");
    return true;
  }
  if (d.donation || !hasLuxury(s, d.key)) return false;
  const got = roundMoney(d.price * LUX_RESALE, 1000);
  s.properties = s.properties.filter((p) => !(p.kind === "luks" && p.key === d.key));
  s.money += got;
  log(`${d.emoji} ${d.name} satıldı.`, got, "info");
  return true;
}

export function companyDayEnd(s: GameState, log: LogFn, r: Rnd = Math.random): void {
  if (s.day % 7 === 1) {
    const cost = s.branches.length * BRANCH_WEEKLY;
    if (cost > 0) {
      s.money -= cost;
      book(s, "sabit", -cost);
      log(`🏢 Şubelerin haftalık gideri ödendi.`, -cost, "gider");
    }
    if (hasLuxury(s, "yayla") && s.reputation < 80) s.reputation += 1;
  }
  if (monthDay(s.day) === 1 && hasLuxury(s, "at")) {
    if (r() < 0.35) {
      s.money += HORSE_PRIZE;
      book(s, "diger", HORSE_PRIZE);
      log(`🐎 Atın yarışı kazandı! Ödül ${money(HORSE_PRIZE)}.`, HORSE_PRIZE, "gelir");
    } else log("🐎 Atın bu ayki yarışta dereceye giremedi.", undefined, "info");
  }
  if (daysToExpo(s.day) === 0 && (s.day - 1) % EXPO_CYCLE === EXPO_CYCLE - EXPO_OPEN)
    log("🏆 Oto fuarı açıldı! Tesis ekranındaki Şirket sekmesinden aracını yarıştır.", undefined, "olay");
}
