// Emlak: daire, dükkân, arsa; arsaya kat karşılığı ya da kendi inşaatın.
import type { ContractorOffer, EstateOffer, GameState, Property } from "../types";
import { cityByPlate } from "../data/cities";
import { randomPersonName } from "./carFactory";
import { book, monthDay, monthOf, type LogFn, type Rnd } from "./finance";
import { roundMoney, uid } from "./rng";

export const ESTATE_MAX = 8;
export const ESTATE_FEE = 0.04;
export const BUILD_MAX = 2;
/** Arsa, üstüne çıkacak dairelerin toplam değerinin bu kadarı */
const LAND_SHARE = 0.35;
/** Kendi inşaatının toplam maliyeti (daire değerine oran), dört aşamaya bölünür */
const BUILD_COST = 0.42;
export const PRESELL_RATE = 0.85;
export const STAGE_DAYS = 14;
export const STAGES = ["Temel", "Kaba inşaat", "İnce iş", "Teslim"] as const;

export type StageQuality = "ucuz" | "normal" | "kaliteli";
export const QUALITY: Record<StageQuality, { label: string; cost: number; note: string }> = {
  ucuz: { label: "Ucuz usta", cost: 0.85, note: "%15 ucuz; 4'te 1 ihtimalle iş uzar, dairelerin değeri %3 düşer" },
  normal: { label: "Normal", cost: 1, note: "Sürprizsiz" },
  kaliteli: { label: "Kaliteli malzeme", cost: 1.15, note: "%15 pahalı; dairelerin değeri %2 artar" },
};

export type EstateAction =
  | { type: "ESTATE_BUY"; offerId: string }
  | { type: "ESTATE_SELL"; id: string }
  | { type: "FLAT_SELL"; id: string }
  | { type: "FLAT_RENT"; id: string; rented: number }
  | { type: "LAND_OFFERS"; id: string }
  | { type: "CONTRACT"; id: string; offerId: string }
  | { type: "BUILD_START"; id: string }
  | { type: "BUILD_STAGE"; id: string; quality: StageQuality }
  | { type: "FLAT_PRESELL"; id: string };

const money = (n: number) => n.toLocaleString("tr-TR") + " ₺";
const span = (r: Rnd, a: number, b: number) => a + r() * (b - a);
const spanInt = (r: Rnd, a: number, b: number) => a + Math.floor(r() * (b - a + 1));

export const KIND_INFO: Record<Property["kind"], { label: string; emoji: string }> = {
  daire: { label: "Daire", emoji: "🏠" },
  dukkan: { label: "Dükkân", emoji: "🏪" },
  arsa: { label: "Arsa", emoji: "🟫" },
  insaat: { label: "İnşaat", emoji: "🏗️" },
  apartman: { label: "Apartman", emoji: "🏢" },
  luks: { label: "Prestij", emoji: "💎" },
};

/** Emlak sayılan mülkler (prestij varlıkları hariç) */
export const estates = (s: GameState): Property[] => s.properties.filter((p) => p.kind !== "luks");
/** 8 mülk sınırına sayılanlar (biten apartman sayılmaz) */
export const estateCount = (s: GameState): number => estates(s).filter((p) => p.kind !== "apartman").length;
export const buildCount = (s: GameState): number => s.properties.filter((p) => p.kind === "insaat").length;
export const estateValue = (s: GameState): number => estates(s).reduce((a, p) => a + p.value, 0);
export const netSale = (value: number): number => roundMoney(value * (1 - ESTATE_FEE), 1000);

/** Haftalık kira (boş kalma riski hariç) */
export function weeklyRent(p: Property): number {
  if (p.kind === "daire") return roundMoney(p.value * 0.0025, 100);
  if (p.kind === "dukkan") return roundMoney(p.value * 0.004, 100);
  if (p.kind === "apartman") return roundMoney((p.rentedFlats ?? 0) * (p.flatValue ?? 0) * 0.0025, 100);
  return 0;
}

/** Arsaya çıkacak bir dairenin değeri */
export const flatValueOf = (p: Property): number => roundMoney(p.value / LAND_SHARE / Math.max(1, p.flats ?? 1), 1000);

/** Kendi inşaatında sıradaki aşamanın maliyeti */
export function stageCost(p: Property, q: StageQuality): number {
  const b = p.build;
  if (!b || b.mode !== "kendi") return 0;
  return roundMoney(((p.flatValue ?? 0) * (p.flats ?? 0) * BUILD_COST * QUALITY[q].cost) / STAGES.length, 1000);
}

/** Yapım sürerken bir dairenin şu anki (malzeme kalitesine göre) değeri */
export const buildFlatValue = (p: Property): number => roundMoney((p.flatValue ?? 0) * (p.build?.quality ?? 1), 1000);

const BIG_CITIES = [34, 6, 35, 7, 16, 41, 48];

/** Her ay 6 ilan: 2 daire, 2 dükkân, 2 arsa */
export function ensureEstate(s: GameState, r: Rnd = Math.random): void {
  s.properties = s.properties ?? [];
  const month = monthOf(s.day);
  if (s.estateOffers && s.estateOffers.month === month) return;
  const items: EstateOffer[] = [];
  const ranges = { daire: [2, 8], dukkan: [4, 15], arsa: [3, 12] } as const;
  for (const kind of ["daire", "dukkan", "arsa"] as const)
    for (let i = 0; i < 2; i++) {
      const [a, b] = ranges[kind];
      const value = roundMoney(span(r, a, b) * 1e6, 10000);
      items.push({
        id: uid("eml"),
        kind,
        city: i === 0 ? s.homeCity : BIG_CITIES[Math.floor(r() * BIG_CITIES.length)],
        value,
        price: roundMoney(value * span(r, 0.97, 1.08), 10000),
        flats: kind === "arsa" ? spanInt(r, 6, 12) : undefined,
      });
    }
  s.estateOffers = { month, items };
}

function makeContractors(r: Rnd): ContractorOffer[] {
  return Array.from({ length: 3 }, () => {
    const share = Math.round(span(r, 0.38, 0.52) * 100) / 100;
    let stars = share > 0.47 ? 1 : share > 0.42 ? 2 : 3;
    if (r() < 0.2) stars = Math.min(3, stars + 1);
    return { id: uid("mut"), name: `${randomPersonName().split(" ").pop()} Yapı`, share, weeks: spanInt(r, 8, 12), stars: stars as 1 | 2 | 3 };
  }).sort((a, b) => b.share - a.share);
}

/** Yapım biter: daireler tek "apartman" kaydı olur */
function finishBuild(p: Property, flats: number, flatValue: number): void {
  p.kind = "apartman";
  p.flats = flats;
  p.flatValue = flatValue;
  p.rentedFlats = 0;
  p.value = flats * flatValue;
  p.build = undefined;
  p.contractors = undefined;
}

const profit = (s: GameState, n: number) => (s.stats.exchangeProfit = (s.stats.exchangeProfit ?? 0) + Math.round(n));

/** Emlak eylemleri; olmazsa false (durum değişmemiş sayılır) */
export function estateAction(s: GameState, a: EstateAction, log: LogFn, r: Rnd = Math.random): boolean {
  if (a.type === "ESTATE_BUY") {
    const o = s.estateOffers?.items.find((x) => x.id === a.offerId);
    if (!o || s.money < o.price || estateCount(s) >= ESTATE_MAX) return false;
    s.money -= o.price;
    s.estateOffers!.items = s.estateOffers!.items.filter((x) => x.id !== o.id);
    s.properties.push({ id: o.id, kind: o.kind, city: o.city, value: o.value, boughtPrice: o.price, flats: o.flats });
    log(`${KIND_INFO[o.kind].emoji} ${cityByPlate(o.city).name} ilinde ${KIND_INFO[o.kind].label.toLowerCase()} alındı.`, -o.price, "gider");
    return true;
  }
  const p = s.properties.find((x) => x.id === a.id);
  if (!p) return false;
  const place = cityByPlate(p.city).name;

  if (a.type === "ESTATE_SELL") {
    if (p.kind !== "daire" && p.kind !== "dukkan" && p.kind !== "arsa") return false;
    const got = netSale(p.value);
    s.money += got;
    profit(s, got - p.boughtPrice);
    s.properties = s.properties.filter((x) => x.id !== p.id);
    log(`${KIND_INFO[p.kind].emoji} ${place} ilindeki ${KIND_INFO[p.kind].label.toLowerCase()} satıldı.`, got, got >= p.boughtPrice ? "gelir" : "uyari");
    return true;
  }

  if (a.type === "FLAT_SELL") {
    if (p.kind !== "apartman" || !p.flats) return false;
    const got = netSale(p.flatValue!);
    const basis = p.boughtPrice / p.flats;
    s.money += got;
    profit(s, got - basis);
    p.boughtPrice = Math.round(p.boughtPrice - basis);
    p.flats--;
    p.rentedFlats = Math.min(p.rentedFlats ?? 0, p.flats);
    p.value = p.flats * p.flatValue!;
    if (p.flats === 0) s.properties = s.properties.filter((x) => x.id !== p.id);
    log(`🏢 ${place} ilindeki apartmandan bir daire satıldı.`, got, "gelir");
    return true;
  }

  if (a.type === "FLAT_RENT") {
    const n = Math.floor(a.rented);
    if (p.kind !== "apartman" || !(n >= 0 && n <= (p.flats ?? 0))) return false;
    p.rentedFlats = n;
    return true;
  }

  if (a.type === "LAND_OFFERS") {
    // ayda bir kez üç teklif
    if (p.kind !== "arsa" || (p.contractors && p.contractors.month === monthOf(s.day))) return false;
    p.contractors = { month: monthOf(s.day), items: makeContractors(r) };
    return true;
  }

  if (a.type === "CONTRACT") {
    const o = p.contractors?.items.find((x) => x.id === a.offerId);
    if (p.kind !== "arsa" || !o || buildCount(s) >= BUILD_MAX) return false;
    const i = o.stars - 1;
    const quit = [0.15, 0.07, 0.02][i] * (s.staff.some((x) => x.role === "avukat") ? 0.5 : 1);
    const late = r() < [0.5, 0.3, 0.1][i] ? spanInt(r, 2, 4) * 7 : 0;
    const days = o.weeks * 7;
    p.flatValue = flatValueOf(p);
    p.kind = "insaat";
    p.build = {
      mode: "muteahhit",
      name: o.name,
      share: o.share,
      planDay: s.day + days,
      doneDay: s.day + days + late,
      quitDay: r() < quit ? s.day + Math.floor(days * span(r, 0.3, 0.8)) : undefined,
      quality: 1,
    };
    p.contractors = undefined;
    log(`🏗️ ${o.name} ile kat karşılığı anlaştın: dairelerin %${Math.round(o.share * 100)}'i senin.`, undefined, "olay");
    return true;
  }

  if (a.type === "BUILD_START") {
    if (p.kind !== "arsa" || buildCount(s) >= BUILD_MAX) return false;
    p.flatValue = flatValueOf(p);
    p.kind = "insaat";
    p.contractors = undefined;
    p.build = { mode: "kendi", stage: 0, quality: 1, presold: 0 };
    log(`🏗️ ${place} ilinde kendi inşaatına başladın. İlk iş: temel.`, undefined, "olay");
    return true;
  }

  const b = p.build;
  if (p.kind !== "insaat" || !b || b.mode !== "kendi") return false;

  if (a.type === "BUILD_STAGE") {
    if (b.endDay !== undefined || (b.stage ?? 0) >= STAGES.length || !QUALITY[a.quality]) return false;
    const cost = stageCost(p, a.quality);
    if (s.money < cost) return false;
    s.money -= cost;
    p.value += cost;
    p.boughtPrice += cost;
    let days = STAGE_DAYS;
    if (a.quality === "kaliteli") b.quality *= 1.02;
    if (a.quality === "ucuz" && r() < 0.25) {
      days += 7;
      b.quality *= 0.97;
      log("👷 Ucuz usta işi bozdu: bu aşama bir hafta uzayacak, dairelerin değeri %3 düştü.", undefined, "uyari");
    }
    b.endDay = s.day + days;
    log(`🏗️ ${place} inşaatında ${STAGES[b.stage!].toLowerCase()} aşaması başladı.`, -cost, "gider");
    return true;
  }

  if (a.type === "FLAT_PRESELL") {
    // temel ve kaba bittikten sonra
    if ((b.stage ?? 0) < 2 || (b.presold ?? 0) >= (p.flats ?? 0)) return false;
    const got = roundMoney(buildFlatValue(p) * PRESELL_RATE, 1000);
    s.money += got;
    b.presold = (b.presold ?? 0) + 1;
    p.value = Math.max(0, p.value - got);
    p.boughtPrice -= got;
    log(`🏗️ ${place} inşaatından bir daire topraktan satıldı.`, got, "gelir");
    return true;
  }
  return false;
}

export function estateDayEnd(s: GameState, log: LogFn, r: Rnd = Math.random): void {
  ensureEstate(s, r);
  for (const p of [...s.properties]) {
    const b = p.build;
    if (p.kind !== "insaat" || !b) continue;
    const place = cityByPlate(p.city).name;
    if (b.mode === "muteahhit") {
      if (b.quitDay !== undefined && s.day >= b.quitDay) {
        p.kind = "arsa";
        p.build = undefined;
        log(`🏗️ ${b.name} işi yarım bırakıp gitti! ${place} arsası sende, yeni müteahhit bulabilirsin.`, undefined, "uyari");
      } else if (s.day >= b.doneDay!) {
        finishBuild(p, Math.max(1, Math.round((p.flats ?? 1) * b.share!)), p.flatValue!);
        log(`🏢 ${b.name} inşaatı teslim etti: ${place} ilinde ${p.flats} dairen var!`, undefined, "olay");
      } else if (s.day === b.planDay) {
        log(`🏗️ ${b.name}: "Biraz gecikeceğiz abi." ${place} inşaatı uzuyor.`, undefined, "uyari");
      }
    } else if (b.endDay !== undefined && s.day >= b.endDay) {
      b.endDay = undefined;
      b.stage = (b.stage ?? 0) + 1;
      if (b.stage >= STAGES.length) {
        const left = (p.flats ?? 0) - (b.presold ?? 0);
        if (left > 0) finishBuild(p, left, buildFlatValue(p));
        else {
          profit(s, -p.boughtPrice);
          s.properties = s.properties.filter((x) => x.id !== p.id);
        }
        log(`🏢 ${place} inşaatın bitti! ${left > 0 ? `${left} dairen satışa hazır.` : "Bütün daireler topraktan satılmıştı."}`, undefined, "olay");
      } else log(`🏗️ ${place} inşaatında ${STAGES[b.stage - 1].toLowerCase()} bitti. Sıradaki: ${STAGES[b.stage].toLowerCase()}.`, undefined, "olay");
    }
  }

  if (s.day % 7 !== 1) return;
  let rent = 0;
  let empty = 0;
  for (const p of estates(s)) {
    if (p.kind === "dukkan" && r() < 0.08) empty++;
    else rent += weeklyRent(p);
    const k = 1 - 0.01 + r() * 0.025;
    if (p.kind === "apartman") {
      p.flatValue = roundMoney(p.flatValue! * k, 1000);
      p.value = p.flats! * p.flatValue;
    } else if (p.kind !== "insaat") p.value = roundMoney(p.value * k, 1000);
  }
  if (rent > 0) {
    s.money += rent;
    profit(s, rent);
    book(s, "yatirim", rent);
    log("🏠 Emlak kiraları geldi.", rent, "gelir");
  }
  if (empty > 0) log(`🏪 ${empty} dükkânın bu hafta boş kaldı.`, undefined, "info");
}

/** İnşaatın özeti (kalan gün ya da beklenen karar) */
export function buildStatus(s: GameState, p: Property): string {
  const b = p.build;
  if (!b) return "";
  if (b.mode === "muteahhit") {
    const left = b.planDay! - s.day;
    return `${b.name} · payın %${Math.round(b.share! * 100)} · ${left > 0 ? `${left} gün kaldı` : "gecikiyor"}`;
  }
  const name = STAGES[b.stage ?? 0];
  return b.endDay !== undefined ? `${name} sürüyor · ${b.endDay - s.day} gün kaldı` : `${name} için karar bekliyor`;
}

export const estateMoney = money;
export const daysToNewOffers = (day: number): number => 29 - monthDay(day);
