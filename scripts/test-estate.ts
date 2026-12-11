/** Emlak, inşaat, şube, fuar ve prestij. Çalıştırma: npm run test:estate */
import { applyAction, migrateSave, newGameState, transportFor, type Action } from "../src/game/state";
import { generateListing } from "../src/game/carFactory";
import { arrivalBase, payBonus } from "../src/game/customers";
import { perceivedValue } from "../src/game/valuation";
import { buildFlatValue, estateAction, estateCount, estateDayEnd, flatValueOf, netSale, stageCost, weeklyRent } from "../src/game/estate";
import { companyDayEnd, daysToExpo, expoScore, LUXURIES, prestige, prestigePay, prestigeTitle } from "../src/game/company";
import type { GameState, OwnedCar, Property } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const noop = () => {};
const game = (money = 60_000_000): GameState => ({ ...newGameState("T", "Test", 34), money });
function days(s: GameState, n: number, r: () => number = () => 0.5): GameState {
  s = clone(s);
  for (let i = 0; i < n; i++) {
    s.day++;
    estateDayEnd(s, noop, r);
    companyDayEnd(s, noop, r);
  }
  return s;
}
/** Sabit şansla emlak eylemi */
function est(s: GameState, a: Parameters<typeof estateAction>[1], r: () => number = () => 0.5): GameState {
  const n = clone(s);
  return estateAction(n, a, noop, r) ? n : s;
}
const land = (value = 7_000_000, flats = 10): Property => ({ id: "L", kind: "arsa", city: 34, value, boughtPrice: value, flats });

// ---- emlak ----
{
  const s = game();
  const items = s.estateOffers!.items;
  assert(items.length === 6 && items.filter((x) => x.kind === "arsa").every((x) => x.flats! >= 6 && x.flats! <= 12), "ayda 6 ilan");
  let b: GameState = s;
  for (const o of items) b = applyAction(b, { type: "ESTATE_BUY", offerId: o.id });
  assert(b.properties.length >= 4 && b.estateOffers!.items.length === 6 - b.properties.length, "mülk alınır, ilan kalkar");
  for (const o of items) assert(netSale(o.value) < o.price, "hemen satınca zarar edilir");
  const p = b.properties.find((x) => x.kind !== "arsa")!;
  const sold = applyAction(b, { type: "ESTATE_SELL", id: p.id });
  assert(sold.money === b.money + netSale(p.value) && !sold.properties.some((x) => x.id === p.id) && sold.stats.totalProfit === b.stats.totalProfit, "satılır, lige sayılmaz");
  const w = days(b, 7);
  assert(w.money > b.money && w.stats.exchangeProfit > 0, "haftalık kira gelir");
  assert(days(s, 28).estateOffers!.month === 1, "ay dönünce ilanlar yenilenir");
  const full = clone(s);
  full.properties = Array.from({ length: 8 }, (_, i) => ({ ...land(), id: "x" + i }));
  assert(applyAction(full, { type: "ESTATE_BUY", offerId: items[0].id }) === full, "en çok 8 mülk");
  assert(applyAction({ ...s, money: 10 }, { type: "ESTATE_BUY", offerId: items[0].id }).properties.length === 0, "parasız alınmaz");
  const old = clone(s) as Partial<GameState>;
  for (const k of ["properties", "estateOffers", "branches", "expo"] as const) delete old[k];
  const m = migrateSave(old as GameState)!;
  assert(m.properties.length === 0 && m.estateOffers!.items.length === 6 && m.branches.length === 0 && !!applyAction(m, { type: "END_DAY" }), "eski kayıt açılır");
}

// ---- müteahhit ----
{
  const s = game();
  s.properties = [land()];
  const o = est(s, { type: "LAND_OFFERS", id: "L" }, Math.random);
  const items = o.properties[0].contractors!.items;
  assert(items.length === 3 && items.every((x) => x.share >= 0.38 && x.share <= 0.52 && x.weeks >= 8 && x.weeks <= 12), "üç müteahhit teklifi");
  assert(est(o, { type: "LAND_OFFERS", id: "L" }) === o, "ayda bir kez teklif");
  const c = est(o, { type: "CONTRACT", id: "L", offerId: items[0].id }, () => 0.99);
  const b = c.properties[0];
  assert(b.kind === "insaat" && c.money === o.money && b.build!.quitDay === undefined, "kat karşılığı para çıkmaz");
  const done = days(c, items[0].weeks * 7);
  const ap = done.properties[0];
  assert(ap.kind === "apartman" && ap.flats === Math.max(1, Math.round(10 * items[0].share)) && ap.value === ap.flats * ap.flatValue!, "daireler teslim edilir");
  const bad = est(o, { type: "CONTRACT", id: "L", offerId: items[0].id }, () => 0.001);
  assert(days(bad, 80).properties[0].kind === "arsa", "işi bırakırsa arsa sende kalır");
  let x = done;
  const n = ap.flats!;
  x = applyAction(x, { type: "FLAT_RENT", id: "L", rented: n });
  assert(weeklyRent(x.properties[0]) > 0 && applyAction(x, { type: "FLAT_RENT", id: "L", rented: n + 1 }) === x, "daire kiralanır");
  for (let i = 0; i < n; i++) x = applyAction(x, { type: "FLAT_SELL", id: "L" });
  assert(x.properties.length === 0 && x.money > done.money, "daireler tek tek satılır");
  assert(Math.abs(x.stats.exchangeProfit - done.stats.exchangeProfit - (x.money - done.money - 7_000_000)) < 10, "inşaat kârı doğru hesaplanır");
}

// ---- kendin yap ----
{
  let s = game();
  s.properties = [land()];
  const fv = flatValueOf(s.properties[0]);
  assert(Math.abs(fv - 2_000_000) < 1000, "daire değeri arsadan hesaplanır");
  s = est(s, { type: "BUILD_START", id: "L" });
  const m0 = s.money;
  const one = est(s, { type: "BUILD_STAGE", id: "L", quality: "normal" });
  assert(one.money === m0 - stageCost(s.properties[0], "normal") && one.properties[0].value === 7_000_000 + m0 - one.money, "aşama ödenir, değere eklenir");
  assert(est(one, { type: "BUILD_STAGE", id: "L", quality: "normal" }) === one, "aşama sürerken yenisi başlamaz");
  assert(days(s, 60).properties[0].build!.stage === 0, "para verilmeyince inşaat bekler");
  assert(est({ ...s, money: 5 }, { type: "BUILD_STAGE", id: "L", quality: "normal" }).properties[0].build!.endDay === undefined, "para yetmezse başlamaz");
  assert(est(one, { type: "FLAT_PRESELL", id: "L" }) === one, "kaba bitmeden topraktan satılmaz");
  const run = (q: "ucuz" | "normal" | "kaliteli", r: () => number, presell = 0): GameState => {
    let x = s;
    for (let i = 0; i < 4; i++) {
      x = est(x, { type: "BUILD_STAGE", id: "L", quality: q }, r);
      x = days(x, 21, () => 0.4);
      if (i === 1) for (let k = 0; k < presell; k++) x = est(x, { type: "FLAT_PRESELL", id: "L" });
    }
    return x;
  };
  const norm = run("normal", () => 0.5);
  assert(norm.properties[0].kind === "apartman" && norm.properties[0].flats === 10, "dört aşamada biter");
  assert(run("ucuz", () => 0.1).properties[0].flatValue! < norm.properties[0].flatValue!, "ucuz usta değeri düşürebilir");
  assert(run("kaliteli", () => 0.5).properties[0].flatValue! > norm.properties[0].flatValue!, "kaliteli malzeme değer katar");
  const pre = run("normal", () => 0.5, 3);
  assert(pre.properties[0].flats === 7, "topraktan satılan daire bir daha satılmaz");
  assert(run("normal", () => 0.5, 10).properties.length === 0, "hepsi topraktan satılırsa inşaat kapanır");
  let sell = norm;
  for (let i = 0; i < 10; i++) sell = applyAction(sell, { type: "FLAT_SELL", id: "L" });
  const gain = sell.money - m0 - 7_000_000;
  assert(gain > 2_000_000 && gain < 7_000_000, `kendi inşaatı kazandırır (${Math.round(gain / 1e4) / 100} mn)`);
  let two = game();
  two.properties = [land(), { ...land(), id: "M" }, { ...land(), id: "N" }];
  for (const id of ["L", "M", "N"]) two = est(two, { type: "BUILD_START", id });
  assert(two.properties.filter((p) => p.kind === "insaat").length === 2 && estateCount(two) === 3, "aynı anda 2 inşaat");
  assert(buildFlatValue(two.properties[0]) === 2_000_000, "kalite çarpanı 1'den başlar");
}

// ---- şube ----
{
  const s = game();
  const b = applyAction(s, { type: "BRANCH_OPEN", plate: 6 });
  assert(b.branches.length === 1 && b.money === s.money - 1_500_000, "şube açılır");
  assert(Math.abs(transportFor(b, 6) - transportFor(s, 6) / 2) <= 100, "şube ilinden nakliye yarı fiyat");
  assert(applyAction(s, { type: "BRANCH_OPEN", plate: 34 }) === s && applyAction(b, { type: "BRANCH_OPEN", plate: 6 }) === b && applyAction(s, { type: "BRANCH_OPEN", plate: 99 }) === s, "kendi ilinde, aynı ilde ya da olmayan ilde açılmaz");
  let x: GameState = b;
  for (const p of [35, 7, 16]) x = applyAction(x, { type: "BRANCH_OPEN", plate: p });
  assert(x.branches.length === 3, "en çok 3 şube");
  assert(days(b, 7).money === b.money - 30000, "haftalık gider");
  assert(applyAction(b, { type: "BRANCH_CLOSE", plate: 6 }).branches.length === 0, "şube kapanır");
}

// ---- fuar ----
{
  const s = game();
  const car = generateListing(1, 34).car;
  Object.assign(car, { hiddenFaults: [], knownFaults: [], cleanliness: 100, cosmetics: { seatCover: true, rims: true, multimedia: true, tint: true, ceramic: true } });
  for (const k of Object.keys(car.parts) as (keyof typeof car.parts)[]) car.parts[k] = 98;
  const o: OwnedCar = { car, boughtPrice: 1, boughtDay: 1, totalSpent: 1, askingPrice: 1, listed: false };
  s.inventory = [o];
  assert(daysToExpo(1) === 81 && daysToExpo(82) === 0 && daysToExpo(84) === 0 && daysToExpo(85) === 81, "fuar takvimi");
  assert(applyAction(s, { type: "EXPO_ENTER", carId: car.id }) === s, "fuar kapalıyken girilmez");
  s.day = 82;
  assert(expoScore(o) >= 85, "bakımlı araç altına oynar");
  const e = applyAction(s, { type: "EXPO_ENTER", carId: car.id });
  assert(e.expo.medal === "altin" && e.money === s.money + 130_000 && e.reputation === 56, "altın madalya");
  assert(arrivalBase(e, 1) > arrivalBase(s, 1) * 1.2, "altın müşteri getirir");
  assert(applyAction({ ...e, day: 83 }, { type: "EXPO_ENTER", carId: car.id }).expo.round === 0 && applyAction(e, { type: "EXPO_ENTER", carId: car.id }) === e, "fuara bir kez girilir");
}

// ---- prestij ----
{
  const s = game(500_000_000);
  let x: GameState = s;
  for (const l of LUXURIES) x = applyAction(x, { type: "LUX_BUY", key: l.key });
  assert(prestige(x) === 108 && prestigeTitle(108) === "Cemiyet Lideri" && prestigeTitle(0) === "Mahalleli", "prestij puanı ve unvan");
  assert(Math.abs(prestigePay(x) - 0.02) < 1e-9 && payBonus({ ...x, reputation: 50 }) - payBonus({ ...s, reputation: 50 }) < 0.0201, "müşteri en çok %2 fazla öder");
  assert(applyAction(x, { type: "LUX_BUY", key: "yat" }) === x, "her varlıktan bir tane");
  const y = applyAction(x, { type: "LUX_SELL", key: "yat" });
  assert(y.money === x.money + 30_000_000, "satınca %75'i döner");
  assert(applyAction(x, { type: "LUX_SELL", key: "yurt" }) === x && x.reputation === 55, "bağış geri alınmaz");
}

// ---- denge: 12 ay ----
function estatePlay(mode: "muteahhit" | "kendi" | "kira"): number {
  let s = game();
  for (let d = 0; d < 336; d++) {
    for (const p of [...s.properties]) {
      if (p.kind === "apartman") for (let i = 0; i < (p.flats ?? 0); i++) s = est(s, { type: "FLAT_SELL", id: p.id });
      if (p.kind === "arsa" && mode === "kendi") s = est(s, { type: "BUILD_START", id: p.id });
      if (p.kind === "arsa" && mode === "muteahhit") {
        s = est(s, { type: "LAND_OFFERS", id: p.id }, Math.random);
        const c = s.properties.find((x) => x.id === p.id)?.contractors?.items[1];
        if (c) s = est(s, { type: "CONTRACT", id: p.id, offerId: c.id }, Math.random);
      }
      if (p.kind === "insaat") s = est(s, { type: "BUILD_STAGE", id: p.id, quality: "normal" }, Math.random);
    }
    const spare = mode === "kendi" ? 25_000_000 : 0;
    for (const o of s.estateOffers!.items)
      if (s.money - o.price > spare && (mode === "kira" ? o.kind === "dukkan" : o.kind === "dukkan" || o.kind === "arsa"))
        s = est(s, { type: "ESTATE_BUY", offerId: o.id });
    s = days(s, 1, Math.random);
  }
  return s.money + s.properties.reduce((a, p) => a + p.value, 0) - 60_000_000;
}
function trade(): number {
  let s = game();
  const act = (a: Action) => (s = applyAction(s, a));
  for (let d = 0; d < 336; d++) {
    while (s.inventory.length < 4) {
      const car = generateListing(s.day, 34).car;
      Object.assign(car, { basePrice: 1_500_000, year: 2022, km: 68000, tramer: 0, hiddenFaults: [], knownFaults: [] });
      const pv = perceivedValue(car, [], s.day);
      const paid = Math.round(pv * 0.87);
      s.money -= paid;
      s.inventory.push({ car, boughtPrice: paid, boughtDay: s.day, totalSpent: paid, askingPrice: Math.round(pv * 1.05), listed: true });
    }
    for (const o of [...s.inventory]) if (s.day - o.boughtDay > 10) act({ type: "WHOLESALE", carId: o.car.id });
    for (const c of [...s.customers]) {
      const o = s.inventory.find((x) => x.car.id === c.carId);
      if (o && c.maxPay >= o.totalSpent * 1.08) act({ type: "CUSTOMER_DEAL", customerId: c.id, price: c.maxPay });
    }
    if (s.tax.due) act({ type: "TAX_PAY" });
    s = { ...s, reputation: 60, listings: [], marketModifiers: [] };
    act({ type: "END_DAY" });
  }
  return s.money + s.inventory.reduce((a, o) => a + o.totalSpent, 0) - 60_000_000;
}
{
  const avg = (f: () => number, n: number) => Array.from({ length: n }, f).reduce((a, b) => a + b, 0) / n;
  const t = avg(trade, 2);
  const k = avg(() => estatePlay("kendi"), 12);
  const m = avg(() => estatePlay("muteahhit"), 12);
  const r = avg(() => estatePlay("kira"), 12);
  console.log(`  12 ayda (mn): ticaret ${(t / 1e6).toFixed(1)}, kendi inşaat ${(k / 1e6).toFixed(1)}, müteahhit ${(m / 1e6).toFixed(1)}, kira ${(r / 1e6).toFixed(1)}`);
  assert(Math.max(k, m, r) <= t * 0.6 && Math.min(k, m, r) > 0, "emlak, araç ticaretinin en çok %60'ı");
  assert(Math.max(k, m) / Math.min(k, m) <= 2, "müteahhit ile kendin yap dengeli");
}
console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
