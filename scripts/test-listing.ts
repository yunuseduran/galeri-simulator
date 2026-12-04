/** İlan, satış danışmanı ve gelen satıcı testleri. Çalıştırma: npm run test:listing */
import { applyAction, migrateSave, newGameState } from "../src/game/state";
import { dailyCustomers, generateCustomer, priceRatio } from "../src/game/customers";
import { generateListing } from "../src/game/carFactory";
import { perceivedValue } from "../src/game/valuation";
import type { Customer, GameState, OwnedCar } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

const s0 = newGameState("T", "Test", 34);
s0.reputation = 50;

function owned(s: GameState, mult: number, listed = true): OwnedCar {
  const car = generateListing(s.day, 34).car;
  car.hiddenFaults = [];
  const pv = perceivedValue(car, s.marketModifiers, s.day);
  return { car, boughtPrice: Math.round(pv * 0.8), boughtDay: 1, totalSpent: Math.round(pv * 0.8), askingPrice: Math.round(pv * mult), listed };
}
function gallery(mults: number[], listed = true): GameState {
  const s = clone(s0);
  s.inventory = mults.map((m) => owned(s, m, listed));
  s.customers = [];
  return s;
}

// ---- ilan durumu ----
{
  const s = gallery([1.08, 1.08], false);
  let n = 0;
  for (let i = 0; i < 50; i++) n += dailyCustomers(s).length;
  assert(n === 0, "ilanda olmayan araca müşteri gelmez");
  const l = applyAction(s, { type: "SET_LISTED", carId: s.inventory[0].car.id, listed: true });
  assert(l.inventory[0].listed === true && l.inventory[1].listed === false, "SET_LISTED aracı ilana koyar");
  let m = 0;
  for (let i = 0; i < 50; i++) m += dailyCustomers(l).length;
  assert(m > 0, "ilana konunca müşteri gelir");
}

// ---- fiyatın müşteri akışına etkisi ----
{
  const s = gallery([1.4, 1.0]);
  const [exp, fair] = s.inventory.map((o) => o.car.id);
  let a = 0;
  let b = 0;
  for (let i = 0; i < 2000; i++) {
    for (const c of dailyCustomers(s)) {
      if (c.carId === exp) a++;
      if (c.carId === fair) b++;
    }
  }
  assert(b > 0 && a < b * 0.15, `pahalı ilana az müşteri (${a} / ${b})`);
  assert(Math.abs(priceRatio(s, s.inventory[0]) - 1.4) < 0.01, "fiyat oranı ilan / algılanan değer");
}

// ---- varsayılan fiyatta müşteri sayısı bugünkü gibi ----
{
  const s = gallery([1.08, 1.08, 1.08, 1.08]);
  const repMult = 0.7 + s.reputation / 80;
  const expected = Math.min(5, 4 * 0.8 * repMult);
  let n = 0;
  const R = 4000;
  for (let i = 0; i < R; i++) n += dailyCustomers(s).length;
  const avg = n / R;
  assert(Math.abs(avg - expected) / expected <= 0.1, `varsayılan fiyatta günlük müşteri bugünkü gibi (${avg.toFixed(2)} ≈ ${expected.toFixed(2)})`);
}

// ---- müşteri tavanı ----
{
  const s = gallery([1.08]);
  const o = s.inventory[0];
  let ok = true;
  for (let i = 0; i < 1000; i++) {
    const c = generateCustomer(s, o);
    if (c.maxPay > o.askingPrice || c.openingOffer > o.askingPrice * 0.97 + 1) ok = false;
  }
  assert(ok, "müşteri ilan fiyatından fazlasını ne önerir ne öder");
  const cheap = gallery([0.9]);
  const co = cheap.inventory[0];
  let ok2 = true;
  for (let i = 0; i < 500; i++) {
    const c = generateCustomer(cheap, co);
    if (c.maxPay !== co.askingPrice || c.openingOffer < co.askingPrice * 0.9 - 1000 || c.openingOffer > co.askingPrice * 0.97 + 1000) ok2 = false;
  }
  assert(ok2, "ucuz ilanda müşteri ilan fiyatını öder, açılışı ilanın %90-97'si");
}

// ---- anlaşma anında tavan ----
{
  const s = gallery([1.08]);
  const o = s.inventory[0];
  const cust: Customer = { ...generateCustomer(s, o), id: "c1", maxPay: o.askingPrice };
  s.customers = [cust];
  const half = Math.round(o.askingPrice / 2);
  const lowered = applyAction(s, { type: "SET_ASKING", carId: o.car.id, price: half });
  const sold = applyAction(lowered, { type: "CUSTOMER_DEAL", customerId: "c1", price: o.askingPrice });
  const saleLog = sold.log.find((e) => e.text.includes("satıldı"));
  assert(saleLog?.amount === half, `fiyat düşürülünce müşteri yeni ilan fiyatından fazla ödemez (${saleLog?.amount} = ${half})`);
}

// ---- alım ve eski kayıt ----
{
  const s = clone(s0);
  s.inventory = [];
  s.money = 50_000_000;
  const l = s.listings.find((x) => x.cityPlate === s.homeCity && !x.legal) ?? s.listings[0];
  const b = applyAction(s, { type: "BUY", listingId: l.id, price: l.askingPrice, deliver: "nakliye" });
  assert(b.inventory.length === 1 && b.inventory[0].listed === false, "yeni alınan araç ilanda değil");
  const old = gallery([1.08]);
  delete (old.inventory[0] as Partial<OwnedCar>).listed;
  const m = migrateSave(clone(old))!;
  assert(m.inventory[0].listed === true, "eski kayıttaki araç ilanda başlar");
}

console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
