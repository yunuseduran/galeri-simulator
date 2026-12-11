import type { Car, Listing, PartKey, SellerMood } from "../types";
import { PART_KEYS } from "../types";
import { MODELS, COLORS } from "../data/cars";
import { CITIES } from "../data/cities";
import { FIRST_NAMES, LAST_NAMES, GALLERY_SUFFIXES } from "../data/names";
import { makeFault } from "./faults";
import { carValue, expectedKm } from "./valuation";
import { chance, pick, pickWeighted, rand, randInt, roundMoney, uid } from "./rng";

export function randomPersonName(): string {
  return `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
}

/** Lüks araçların fiyat tabanı: ilan ve pazarlık tabanı her zaman bunun üstündedir */
export const LUXURY_FLOOR = 10_000_000;
/** Kasası bu tutarı aşan oyunculara lüks ilanlar çıkar */
export const LUXURY_UNLOCK_MONEY = 10_000_000;

const NORMAL_MODELS = MODELS.filter((m) => m.segment !== "luks");
const LUXURY_MODELS = MODELS.filter((m) => m.segment === "luks");

export function generateCar(luxury = false): Car {
  const def = pickWeighted(luxury ? LUXURY_MODELS : NORMAL_MODELS, (m) => m.weight);
  const year = randInt(def.minYear, Math.min(def.maxYear, 2026));
  const exp = expectedKm(year);
  const km = Math.max(1000, Math.min(465000, Math.round(exp * rand(0.5, 1.7))));

  // Genel yıpranma seviyesi araca karakter verir
  const wearBase = rand(45, 98);
  const parts = {} as Record<PartKey, number>;
  for (const k of PART_KEYS) {
    parts[k] = Math.round(Math.min(100, Math.max(15, wearBase + rand(-18, 12))));
  }

  const paintedPanels = chance(0.55) ? randInt(1, 5) : 0;
  const changedPanels = chance(0.25) ? randInt(1, 3) : 0;
  const tramer =
    paintedPanels + changedPanels > 0 && chance(0.7)
      ? roundMoney(def.basePrice * rand(0.005, 0.06), 500)
      : 0;

  const car: Car = {
    id: uid("car"),
    brand: def.brand,
    model: def.model,
    chassis: def.chassis?.find((c) => year >= c.minYear && year <= c.maxYear)?.code,
    segment: def.segment,
    year,
    km,
    color: pick(COLORS),
    fuel: pick(def.fuels),
    gear: def.segment === "klasik" ? "manuel" : chance(0.5) ? "otomatik" : "manuel",
    basePrice: def.basePrice,
    parts,
    paintedPanels,
    changedPanels,
    tramer,
    hiddenFaults: [],
    knownFaults: [],
    cosmetics: {
      seatCover: false,
      rims: chance(0.15),
      multimedia: chance(0.2),
      tint: chance(0.25),
      ceramic: false,
    },
    cleanliness: randInt(35, 90),
  };

  // Gizli arızalar: yıpranmış araçlarda daha olası
  const faultChance = wearBase < 60 ? 0.75 : wearBase < 75 ? 0.45 : 0.2;
  if (chance(faultChance)) {
    car.hiddenFaults.push(makeFault(def.basePrice));
    if (chance(0.35)) car.hiddenFaults.push(makeFault(def.basePrice));
  }
  // Aynı arızadan iki tane olmasın
  car.hiddenFaults = car.hiddenFaults.filter(
    (f, i, arr) => arr.findIndex((g) => g.label === f.label) === i
  );

  // Lüks araç: yıpranma/km ne olursa olsun değeri 10 mn ₺ tabanının rahatça üstünde kalsın
  // (acil satıcı indirimi ve pazarlıktan sonra bile fiyat 10 mn ₺ altına düşmesin)
  if (luxury) {
    for (let i = 0; i < 12 && carValue({ ...car, hiddenFaults: [] }) < LUXURY_FLOOR * 1.3; i++) {
      car.basePrice = Math.round(car.basePrice * 1.12);
    }
  }

  return car;
}

/** Galeriye aracını satmaya gelen satıcı: yarısı acele eder (ucuz), daha az dürüst, 1-2 gün bekler */
export function generateWalkIn(day: number, homeCity: number): Listing {
  const l = generateListing(day, homeCity);
  const urgent = chance(0.5);
  const perceived = carValue({ ...l.car, hiddenFaults: [] });
  const askMult = urgent ? rand(0.82, 0.95) : rand(0.95, 1.08);
  l.sellerType = "sahibinden";
  l.sellerName = randomPersonName();
  l.sellerMood = urgent ? "acil" : "normal";
  if (l.legal) l.legal = undefined; // kapıya gelen satıcı hukuki tuzak taşımaz; risk gizli kusurdadır
  l.askingPrice = roundMoney(perceived * askMult, 5000);
  l.minPrice = roundMoney(l.askingPrice * (urgent ? rand(0.85, 0.92) : rand(0.9, 0.96)), 1000);
  l.honest = chance(0.55);
  l.expiresDay = day + randInt(1, 2);
  l.walkIn = true;
  return l;
}

export function generateListing(day: number, preferCity?: number, luxury = false): Listing {
  const car = generateCar(luxury);
  const value = carValue(car);
  const sellerType = chance(0.7) ? "sahibinden" : "galeriden";
  const mood: SellerMood = chance(0.2) ? "acil" : chance(0.65) ? "normal" : "sabirli";

  // İsteme fiyatı: gerçek değere göre. Gizli arızayı satıcı da bilmiyor olabilir,
  // bu yüzden "algılanan" değer üzerinden fiyatlanır -> fırsat ve tuzaklar doğar.
  const perceived = carValue({ ...car, hiddenFaults: [] });
  let askMult: number;
  if (mood === "acil") askMult = rand(0.82, 0.95);
  else if (mood === "sabirli") askMult = rand(1.05, 1.25);
  else askMult = rand(0.95, 1.12);
  if (sellerType === "galeriden") askMult += 0.05;

  // Hukuki tuzak: haczli/rehinli/evrağı şüpheli araçlar cazip (düşük) fiyatla ilan edilir
  let legal: Listing["legal"];
  if (chance(0.09)) {
    legal = pick(["haciz", "rehin", "sahte"] as const);
    askMult *= rand(0.72, 0.85);
  }

  let askingPrice = roundMoney(perceived * askMult, 5000);
  const minMult = mood === "acil" ? rand(0.85, 0.92) : mood === "sabirli" ? rand(0.93, 0.97) : rand(0.88, 0.95);
  let minPrice = roundMoney(askingPrice * minMult, 1000);
  if (luxury) {
    // Lüks ilanlar hiçbir koşulda 10 mn ₺'nin altına inmez (istenen de pazarlık tabanı da)
    askingPrice = Math.max(askingPrice, roundMoney(LUXURY_FLOOR + rand(300000, 1500000), 5000));
    minPrice = Math.max(minPrice, LUXURY_FLOOR);
  }

  const sellerName =
    sellerType === "galeriden"
      ? `${pick(LAST_NAMES)} ${pick(GALLERY_SUFFIXES)}`
      : randomPersonName();

  return {
    id: uid("lst"),
    car,
    cityPlate: preferCity ?? pick(CITIES).plate,
    sellerName,
    sellerType,
    sellerMood: mood,
    askingPrice,
    minPrice,
    honest: chance(0.75),
    expiresDay: day + randInt(2, 6),
    listedDay: day,
    expertised: false,
    testDriven: false,
    negotiationDead: false,
    legal,
    legalChecked: false,
  };
}
