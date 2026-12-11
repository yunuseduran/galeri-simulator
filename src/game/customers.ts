import type { Customer, CustomerStyle, GameState, OwnedCar } from "../types";
import { isAvailable } from "../types";
import { hasCase } from "./cases";
import { CUSTOMER_EMOJIS } from "../data/names";
import { randomPersonName } from "./carFactory";
import { perceivedValue } from "./valuation";
import { chance, pick, rand, randInt, roundMoney, uid } from "./rng";
import { arrivalFame, hasLuxury, prestigePay } from "./company";
import { cafeGenerosityBonus, cafePatienceBonus } from "./facilities";

/** Müşteri ilan fiyatından fazlasını ödemez ve önermez (teklif 1.000 ₺'ye yuvarlı, ilanın en çok %97'si) */
export function clampToAsk<T extends { maxPay: number; openingOffer: number }>(c: T, ask: number): T {
  if (ask <= 0) return c;
  const maxPay = Math.min(c.maxPay, ask);
  const cap = Math.floor((ask * 0.97) / 1000) * 1000;
  return { ...c, maxPay, openingOffer: Math.min(c.openingOffer, cap, maxPay) };
}

/** İlan fiyatı / algılanan değer */
export function priceRatio(state: GameState, o: OwnedCar): number {
  const pv = perceivedValue(o.car, state.marketModifiers, state.day);
  return pv > 0 ? o.askingPrice / pv : 1;
}

/** Fiyata göre müşterinin bu ilana gelme ağırlığı (varsayılan +%8 fiyat 1,0 bandında) */
export function arrivalWeight(ratio: number): number {
  if (ratio <= 0.95) return 1.3;
  if (ratio <= 1.1) return 1.0;
  if (ratio <= 1.2) return 0.6;
  if (ratio <= 1.35) return 0.25;
  return 0.05;
}

/** Müşteri tarzları (eşit olasılıkla seçilir) ve aracın değerine göre ödeyebilecekleri en yüksek oran */
export const PAY_RANGES: { style: CustomerStyle; range: [number, number] }[] = [
  { style: "normal", range: [0.9, 1.03] },
  { style: "normal", range: [0.9, 1.03] },
  { style: "siki", range: [0.82, 0.95] },
  { style: "siki", range: [0.82, 0.95] },
  { style: "acele", range: [1.0, 1.12] },
  { style: "titiz", range: [0.92, 1.05] },
];

/** İtibar, danışman, kariyer ve kafeteryanın ödeme oranına katkısı */
export function payBonus(state: GameState): number {
  let b = ((state.reputation - 50) / 100) * 0.1;
  if (state.staff.some((st) => st.role === "danisman")) b += 0.04; // danışman müşteriyi tatlı dille ikna eder
  if (state.level >= 8) b += 0.03; // kariyer ayrıcalığı: ikna kabiliyeti
  b += prestigePay(state); // prestij: tanınan galericiye güvenirler
  return b + cafeGenerosityBonus(state); // kafeterya: çay içen müşteri cömert olur
}

/** Fotoğraf ve öne çıkarma dahil, ilanın müşteri çekme ağırlığı */
export function listingWeight(state: GameState, o: OwnedCar): number {
  return arrivalWeight(priceRatio(state, o)) * (o.photo ? 1.25 : 1) * ((o.boostUntil ?? 0) >= state.day ? 1.5 : 1);
}

/** Müşterinin gelebileceği araçlar: ilansız, yolda, hukuki sorunlu ve davalı araç sayılmaz */
export function sellableCars(state: GameState): OwnedCar[] {
  return state.inventory.filter(
    (o) => o.listed && !o.legal && isAvailable(o, state.day) && !hasCase(state, { carId: o.car.id })
  );
}

/** Günde beklenen müşteri sayısı; toplam ağırlığın en çok 4 araçlığı sayılır */
export function arrivalBase(state: GameState, totalWeight: number): number {
  const diffMult = state.difficulty === "kolay" ? 1.3 : state.difficulty === "zor" ? 0.7 : 1;
  const repMult = 0.7 + state.reputation / 80;
  const staffMult = state.staff.some((st) => st.role === "danisman") ? 1.4 : 1;
  const fameMult = state.level >= 12 ? 1.25 : 1; // kariyer ayrıcalığı: ünlü galeri
  return Math.min(4, totalWeight) * 0.8 * diffMult * repMult * staffMult * fameMult * arrivalFame(state);
}

export function generateCustomer(state: GameState, owned: OwnedCar): Customer {
  const style = pick(PAY_RANGES).style;

  const pv = perceivedValue(owned.car, state.marketModifiers, state.day);
  const maxMult = rand(...PAY_RANGES.find((r) => r.style === style)!.range) + payBonus(state);

  let maxPay = roundMoney(pv * maxMult, 1000);
  let openingOffer = roundMoney(maxPay * rand(0.78, 0.9), 1000);
  // Müşteri ilan fiyatından fazlasını ödemez; ucuz ilanda fırsatı kaçırmamak için ilan fiyatını öder
  const ask = owned.askingPrice;
  if (ask > 0 && ask <= pv * 0.95) {
    // gerçekten ucuz ilan: müşteri fırsatı kaçırmamak için ilan fiyatını öder
    maxPay = ask;
    openingOffer = Math.min(ask, roundMoney(ask * rand(0.9, 0.97), 1000));
  } else if (ask > 0) {
    const c = clampToAsk({ maxPay, openingOffer }, ask);
    maxPay = c.maxPay;
    openingOffer = c.openingOffer;
  }

  return {
    id: uid("cus"),
    name: randomPersonName(),
    emoji: pick(CUSTOMER_EMOJIS),
    carId: owned.car.id,
    style,
    maxPay,
    patience: (style === "acele" ? 3 : style === "siki" ? 5 : 4) + cafePatienceBonus(state) + (hasLuxury(state, "saat") ? 1 : 0),
    openingOffer,
    leavesDay: state.day + (style === "acele" ? 1 : randInt(1, 3)),
    lastOffer: null,
    gone: false,
  };
}

/** Gün başında galeriye gelecek müşterileri üretir */
export function dailyCustomers(state: GameState): Customer[] {
  const sellable = sellableCars(state);
  if (sellable.length === 0) return [];
  const weights = sellable.map((o) => listingWeight(state, o));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const pickWeighted = (): OwnedCar => {
    let r = Math.random() * totalW;
    for (let i = 0; i < sellable.length; i++) {
      r -= weights[i];
      if (r <= 0) return sellable[i];
    }
    return sellable[sellable.length - 1];
  };

  const base = arrivalBase(state, totalW);

  const out: Customer[] = [];
  let n = Math.floor(base);
  if (chance(base - n)) n++;
  n = Math.min(5, n);
  for (let i = 0; i < n; i++) {
    out.push(generateCustomer(state, pickWeighted()));
  }
  return out;
}
