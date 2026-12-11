// İlan pazarında arama, süzme, sıralama ve fiyat düşüşü.
import type { Fuel, Gear, GameState, Listing } from "../types";
import { cityByPlate, roadDistance } from "../data/cities";
import { LUXURY_FLOOR } from "./carFactory";
import { roundMoney } from "./rng";

export type QuickFilter = "yeni" | "dusen" | "acil" | "yakin" | "butce" | "favori";
export type ListingSort = "yakin" | "ucuz" | "yeni" | "az-km";

export interface ListingQuery {
  text: string;
  quick: QuickFilter[];
  brand: string;
  minYear: number;
  maxKm: number;
  minPrice: number;
  maxPrice: number;
  fuel: Fuel | "";
  gear: Gear | "";
  sort: ListingSort;
}

export const EMPTY_QUERY: ListingQuery = {
  text: "",
  quick: [],
  brand: "",
  minYear: 0,
  maxKm: 0,
  minPrice: 0,
  maxPrice: 0,
  fuel: "",
  gear: "",
  sort: "yakin",
};

export const MAX_FAVS = 20;
export const MAX_DROPS = 2;

export function isFiltering(q: ListingQuery): boolean {
  return !!(q.text.trim() || q.quick.length || q.brand || q.minYear || q.maxKm || q.minPrice || q.maxPrice || q.fuel || q.gear || q.sort !== "yakin");
}

const TR: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", é: "e", ë: "e" };
/** Arama için: küçük harf, Türkçe harfler sadeleşir */
export function fold(t: string): string {
  return t.toLocaleLowerCase("tr-TR").normalize("NFC").replace(/[çğıöşüéë]/g, (c) => TR[c]);
}

export interface Found {
  l: Listing;
  km: number;
}

export function filterListings(
  state: Pick<GameState, "listings" | "currentCity" | "day" | "money">,
  q: ListingQuery
): Found[] {
  const tokens = fold(q.text).split(/\s+/).filter(Boolean);
  const out: Found[] = [];
  for (const l of state.listings) {
    const c = l.car;
    if (tokens.length) {
      const hay = fold(`${c.year} ${c.brand} ${c.model} ${c.chassis ?? ""} ${cityByPlate(l.cityPlate).name} ${c.color}`);
      if (!tokens.every((t) => hay.includes(t))) continue;
    }
    if (q.brand && c.brand !== q.brand) continue;
    if (q.minYear && c.year < q.minYear) continue;
    if (q.maxKm && c.km > q.maxKm) continue;
    if (q.minPrice && l.askingPrice < q.minPrice) continue;
    if (q.maxPrice && l.askingPrice > q.maxPrice) continue;
    if (q.fuel && c.fuel !== q.fuel) continue;
    if (q.gear && c.gear !== q.gear) continue;
    const km = roadDistance(state.currentCity, l.cityPlate);
    const ok = q.quick.every((f) => {
      if (f === "yeni") return l.listedDay === state.day;
      if (f === "dusen") return (l.drops ?? 0) > 0;
      if (f === "acil") return l.sellerMood === "acil";
      if (f === "yakin") return km <= 300;
      if (f === "butce") return l.askingPrice <= state.money;
      return !!l.fav;
    });
    if (ok) out.push({ l, km });
  }
  const price = (a: Found, b: Found) => a.l.askingPrice - b.l.askingPrice;
  out.sort((a, b) => {
    if (q.sort === "ucuz") return price(a, b);
    if (q.sort === "yeni") return (b.l.listedDay ?? 0) - (a.l.listedDay ?? 0) || price(a, b);
    if (q.sort === "az-km") return a.l.car.km - b.l.car.km;
    return a.km - b.km || price(a, b);
  });
  return out;
}

/** Satılmayan ilanlar zamanla ucuzlar: fiyat ve gizli taban aynı oranda iner */
export function dropPrices(listings: Listing[], day: number, rnd: () => number = Math.random): void {
  for (const l of listings) {
    if (l.walkIn || l.bazaar || (l.listedDay ?? 0) >= day || (l.drops ?? 0) >= MAX_DROPS) continue;
    if (rnd() >= (l.sellerMood === "acil" ? 0.25 : 0.12)) continue;
    const k = 1 - (0.04 + rnd() * 0.05);
    let ask = roundMoney(l.askingPrice * k, 1000);
    let min = roundMoney(l.minPrice * k, 1000);
    if (l.car.segment === "luks") {
      ask = Math.max(ask, LUXURY_FLOOR);
      min = Math.max(min, LUXURY_FLOOR);
    }
    if (ask >= l.askingPrice) continue;
    l.firstPrice = l.firstPrice ?? l.askingPrice;
    l.askingPrice = ask;
    l.minPrice = Math.min(min, ask);
    l.drops = (l.drops ?? 0) + 1;
  }
}
