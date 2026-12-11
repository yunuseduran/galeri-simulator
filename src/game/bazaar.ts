// Hafta sonu oto pazarı: tezgâh aç, sırayla gelen alıcılara aynı gün nakit sat, o güne özel araç al.
import type { BazaarBuyer, GameState, Listing, OwnedCar } from "../types";
import { isAvailable } from "../types";
import { CUSTOMER_EMOJIS } from "../data/names";
import { generateListing, randomPersonName } from "./carFactory";
import { hasCase } from "./cases";
import { carValue, perceivedValue } from "./valuation";
import { chance, pick, rand, randInt, roundMoney, uid } from "./rng";

export const BAZAAR_FEE = 2500;
export const BAZAAR_MAX_CARS = 3;
export const BAZAAR_CLOSE_HOUR = 14;
export const BAZAAR_END_HOUR = 18;
const BAZAAR_STOCK = 6;

const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
/** 0 = pazartesi; oyunun 1. günü pazartesidir */
export const weekdayIndex = (day: number): number => (((day - 1) % 7) + 7) % 7;
export const weekdayName = (day: number): string => DAYS[weekdayIndex(day)];
export const weekdayShort = (day: number): string => SHORT[weekdayIndex(day)];
export const weekOf = (day: number): number => Math.floor((day - 1) / 7);
export const isWeekend = (day: number): boolean => weekdayIndex(day) >= 5;
/** Pazara kaç gün kaldı (hafta sonu 0) */
export const daysToBazaar = (day: number): number => Math.max(0, 5 - weekdayIndex(day));

/** Pazara girememe nedeni ya da null */
export function bazaarBlock(s: GameState): string | null {
  if (!isWeekend(s.day)) return `Oto pazarı hafta sonu kurulur (${daysToBazaar(s.day)} gün sonra).`;
  if (s.lastBazaarWeek === weekOf(s.day)) return "Bu hafta sonu pazara gittin. Haftaya görüşürüz!";
  if (s.currentCity !== s.homeCity) return "Pazar kendi ilinde kurulur. Önce galerine dön.";
  if (s.hour >= BAZAAR_CLOSE_HOUR) return "Pazara saat 14.00'ten önce gidilir.";
  return null;
}

/** Araç tezgâha konamıyorsa nedeni, yoksa null */
export function stallBlock(s: GameState, o: OwnedCar): string | null {
  if (o.legal || hasCase(s, { carId: o.car.id })) return "hukuki sorunlu";
  if (o.rental && o.rental.untilDay > s.day) return "kirada";
  if (!isAvailable(o, s.day)) return "yolda";
  if (s.jobs.some((j) => j.carId === o.car.id)) return "tamirde";
  if (o.askingPrice <= 0) return "fiyatı yok";
  return null;
}

export function makeBuyers(s: GameState, cars: OwnedCar[]): BazaarBuyer[] {
  const out: BazaarBuyer[] = [];
  for (const o of cars) {
    const pv = perceivedValue(o.car, s.marketModifiers, s.day);
    const n = 2 + (chance(0.5) ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const max = Math.min(o.askingPrice, roundMoney(pv * rand(0.82, 1), 1000));
      const offer = Math.min(max, roundMoney(max * rand(0.88, 0.97), 1000));
      const r = Math.random();
      out.push({
        id: uid("byr"),
        name: randomPersonName(),
        emoji: pick(CUSTOMER_EMOJIS),
        carId: o.car.id,
        offer,
        max,
        mood: r < 0.55 ? "artir" : r < 0.8 ? "kal" : "git",
        asked: false,
      });
    }
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Pazarda satılan, o güne özel araçlar */
export function bazaarListings(s: GameState): Listing[] {
  return Array.from({ length: BAZAAR_STOCK }, () => {
    const l = generateListing(s.day, s.homeCity);
    const seen = carValue({ ...l.car, hiddenFaults: [] }, s.marketModifiers, s.day);
    l.sellerType = "sahibinden";
    l.sellerName = randomPersonName();
    l.legal = chance(0.06) ? pick(["haciz", "rehin", "sahte"] as const) : undefined;
    l.askingPrice = roundMoney(seen * rand(0.8, 0.98), 5000);
    l.minPrice = roundMoney(l.askingPrice * rand(0.9, 0.96), 1000);
    l.honest = chance(0.5);
    l.expiresDay = s.day + 1;
    l.bazaar = true;
    return l;
  });
}
