import type { Customer, CustomerStyle, GameState, OwnedCar } from "../types";
import { isAvailable } from "../types";
import { hasCase } from "./cases";
import { CUSTOMER_EMOJIS } from "../data/names";
import { randomPersonName } from "./carFactory";
import { perceivedValue } from "./valuation";
import { chance, pick, rand, randInt, roundMoney, uid } from "./rng";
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

export function generateCustomer(state: GameState, owned: OwnedCar): Customer {
  const styles: CustomerStyle[] = ["normal", "normal", "siki", "siki", "acele", "titiz"];
  const style = pick(styles);

  const pv = perceivedValue(owned.car, state.marketModifiers, state.day);
  const repBonus = (state.reputation - 50) / 100; // -0.5 .. +0.5
  const hasDanisman = state.staff.some((st) => st.role === "danisman");

  let maxMult: number;
  switch (style) {
    case "acele":
      maxMult = rand(1.0, 1.12);
      break;
    case "siki":
      maxMult = rand(0.82, 0.95);
      break;
    case "titiz":
      maxMult = rand(0.92, 1.05);
      break;
    default:
      maxMult = rand(0.9, 1.03);
  }
  maxMult += repBonus * 0.1;
  if (hasDanisman) maxMult += 0.04; // danışman müşteriyi tatlı dille ikna eder
  if (state.level >= 8) maxMult += 0.03; // kariyer ayrıcalığı: ikna kabiliyeti
  maxMult += cafeGenerosityBonus(state); // kafeterya: çay içen müşteri cömert olur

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
    patience: (style === "acele" ? 3 : style === "siki" ? 5 : 4) + cafePatienceBonus(state),
    openingOffer,
    leavesDay: state.day + (style === "acele" ? 1 : randInt(1, 3)),
    lastOffer: null,
    gone: false,
  };
}

/** Gün başında galeriye gelecek müşterileri üretir */
export function dailyCustomers(state: GameState): Customer[] {
  const sellable = state.inventory.filter(
    (o) => o.listed && !o.legal && isAvailable(o, state.day) && !hasCase(state, { carId: o.car.id }) // ilansız, hukuki sorunlu ve davalı araca müşteri gelmez
  );
  if (sellable.length === 0) return [];
  const weights = sellable.map((o) => arrivalWeight(priceRatio(state, o)));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const pickWeighted = (): OwnedCar => {
    let r = Math.random() * totalW;
    for (let i = 0; i < sellable.length; i++) {
      r -= weights[i];
      if (r <= 0) return sellable[i];
    }
    return sellable[sellable.length - 1];
  };

  const diffMult =
    state.difficulty === "kolay" ? 1.3 : state.difficulty === "zor" ? 0.7 : 1;
  const repMult = 0.7 + state.reputation / 80;
  const staffMult = state.staff.some((st) => st.role === "danisman") ? 1.4 : 1;
  const fameMult = state.level >= 12 ? 1.25 : 1; // kariyer ayrıcalığı: ünlü galeri
  // İlandaki araçların fiyat ağırlığı toplamı (en çok 4 araç kadar)
  const base = Math.min(4, totalW) * 0.8 * diffMult * repMult * staffMult * fameMult;

  const out: Customer[] = [];
  let n = Math.floor(base);
  if (chance(base - n)) n++;
  n = Math.min(5, n);
  for (let i = 0; i < n; i++) {
    out.push(generateCustomer(state, pickWeighted()));
  }
  return out;
}
