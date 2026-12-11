// İlan verme: ekstraların ücreti ve tahmini satış süresi.
import type { GameState, OwnedCar } from "../types";
import { arrivalBase, listingWeight, payBonus, PAY_RANGES, priceRatio, sellableCars } from "./customers";
import { DANISMAN_BASE, danismanSaleChance } from "./advisor";
import { roundMoney } from "./rng";

export const BOOST_DAYS = 7;

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const photoCost = (value: number): number => clamp(roundMoney(value * 0.003, 500), 2000, 15000);
export const boostCost = (value: number): number => clamp(roundMoney(value * 0.0025, 500), 2000, 12000);

/** Müşterinin ilan fiyatının en az %95'ini ödemeye razı olma olasılığı */
export function acceptChance(state: GameState, ratio: number): number {
  if (ratio <= 0.95) return 1;
  const need = ratio * 0.95 - payBonus(state);
  const p = PAY_RANGES.map(({ range: [a, b] }) => clamp((b - need) / (b - a), 0, 1));
  return p.reduce((x, y) => x + y, 0) / p.length;
}

/** İlanın bir günde ilan fiyatına yakın satılma olasılığı */
export function dailySaleChance(state: GameState, owned: OwnedCar, price: number, photo: boolean, boost: boolean): number {
  const trial: OwnedCar = {
    ...owned,
    askingPrice: price,
    listed: true,
    photo: owned.photo || photo,
    boostUntil: boost ? state.day + BOOST_DAYS : owned.boostUntil,
  };
  const s: GameState = { ...state, inventory: state.inventory.map((o) => (o.car.id === owned.car.id ? trial : o)) };
  const cars = sellableCars(s);
  if (!cars.includes(trial)) return 0;
  const total = cars.reduce((a, o) => a + listingWeight(s, o), 0);
  const ratio = priceRatio(s, trial);
  // Günde n müşteri kesin, biri kesir olasılığıyla gelir (dailyCustomers ile aynı)
  const base = Math.min(5, arrivalBase(s, total));
  const n = Math.floor(base);
  const x = (listingWeight(s, trial) / total) * acceptChance(s, ratio);
  const noBuyer = (1 - x) ** n * (1 - (base - n) * x);
  // Danışman fotoğraf ve öne çıkarmadan etkilenmez; günde tek zar, rastgele bir araç
  const free = cars.filter((o) => !s.jobs.some((j) => j.carId === o.car.id));
  const advisor =
    s.staff.some((x) => x.role === "danisman") && free.includes(trial)
      ? (DANISMAN_BASE * danismanSaleChance(ratio)) / free.length
      : 0;
  return 1 - (1 - advisor) * noBuyer;
}

/** Satış süresi aralığı (gün); null: pratikte satılmaz */
export function saleDays(p: number): { lo: number; hi: number } | null {
  if (p < 0.015) return null;
  const q = (u: number) => Math.max(1, Math.ceil(Math.log(1 - u) / Math.log(1 - Math.min(0.999, p))));
  return { lo: q(0.3), hi: q(0.7) };
}

export function saleDaysText(p: number): string {
  const d = saleDays(p);
  if (!d) return "bu fiyata zor satılır";
  if (d.lo >= 30) return "30 günden uzun";
  return d.lo === d.hi ? `yaklaşık ${d.lo} gün` : `${d.lo}–${d.hi} gün`;
}
