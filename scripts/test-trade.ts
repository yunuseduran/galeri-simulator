/** Alım satım: ilan planı, ilan arama, plaka, oto pazarı. Çalıştırma: npm run test:trade */
import { applyAction, migrateSave, newGameState, type Action } from "../src/game/state";
import { dailyCustomers, listingWeight } from "../src/game/customers";
import { generateListing } from "../src/game/carFactory";
import { carValue, perceivedValue } from "../src/game/valuation";
import { boostCost, dailySaleChance, photoCost, saleDays } from "../src/game/listingPlan";
import { dropPrices, EMPTY_QUERY, filterListings, fold, MAX_DROPS } from "../src/game/listingSearch";
import { customPlatePrice, ordinaryPlate, plateLabel, plateValue, validatePlate } from "../src/game/plates";
import { bazaarBlock, isWeekend, stallBlock, weekdayName } from "../src/game/bazaar";
import { uploadable } from "../src/game/cloudLogic";
import type { GameState, OwnedCar } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

function owned(s: GameState, mult = 1.05, base?: number): OwnedCar {
  const car = generateListing(s.day, s.homeCity).car;
  if (base) Object.assign(car, { basePrice: base, year: 2022, km: 68000, tramer: 0, segment: "orta" });
  car.hiddenFaults = [];
  car.knownFaults = [];
  const pv = perceivedValue(car, s.marketModifiers, s.day);
  const paid = Math.round(pv * 0.87);
  return { car, boughtPrice: paid, boughtDay: s.day, totalSpent: paid, askingPrice: Math.round(pv * mult), listed: true };
}
function game(cars = 1, mult = 1.05): GameState {
  const s = newGameState("T", "Test", 34);
  s.inventory = Array.from({ length: cars }, () => owned(s, mult));
  return s;
}

// ---- ilan verme ----
{
  const s = game();
  const o = s.inventory[0];
  o.listed = false;
  const v = carValue(o.car);
  const a = applyAction(s, { type: "PUBLISH_LISTING", carId: o.car.id, price: 500000, photo: true, boost: true });
  const c = photoCost(v) + boostCost(v);
  assert(a.inventory[0].listed && a.inventory[0].askingPrice === 500000 && a.inventory[0].photo, "ilan yayınlanır, fotoğraf kaydolur");
  assert(a.money === s.money - c && a.inventory[0].totalSpent === o.totalSpent + c, "ekstra ücreti kasadan ve maliyete");
  const b = applyAction(a, { type: "PUBLISH_LISTING", carId: o.car.id, price: 500000, photo: true, boost: true });
  assert(b.money === a.money, "aynı ekstra iki kez ücretlenmez");
  const poor = { ...s, money: 100 };
  assert(applyAction(poor, { type: "PUBLISH_LISTING", carId: o.car.id, price: 500000, photo: true, boost: false }) === poor, "para yetmezse yayınlanmaz");
  const free = applyAction(poor, { type: "PUBLISH_LISTING", carId: o.car.id, price: 500000, photo: false, boost: false });
  assert(free.inventory[0].listed && free.money === 100, "ekstrasız ilan parasız kasayla da verilir");
  assert(applyAction(s, { type: "PUBLISH_LISTING", carId: o.car.id, price: NaN, photo: false, boost: false }) === s, "geçersiz fiyat reddedilir");
}
{
  let s = game();
  s.money = 5_000_000;
  const id = s.inventory[0].car.id;
  const plain = listingWeight(s, s.inventory[0]);
  s = applyAction(s, { type: "PUBLISH_LISTING", carId: id, price: s.inventory[0].askingPrice, photo: false, boost: true });
  let days = 0;
  for (let d = s.day + 1; d < s.day + 12; d++) if (listingWeight({ ...s, day: d }, s.inventory[0]) > plain * 1.4) days++;
  assert(days === 7, `öne çıkarma 7 sabah müşteri çeker (${days})`);
}
// Tahmin, gerçek müşteri üretimine uyuyor mu
for (const [mult, cars, photo] of [[0.97, 1, false], [1.05, 1, false], [1.05, 4, false], [1.05, 1, true]] as const) {
  const s = game(cars, mult);
  const o = s.inventory[0];
  if (photo) o.photo = true;
  const p = dailySaleChance(s, o, o.askingPrice, photo, false);
  let hit = 0;
  const N = 8000;
  for (let i = 0; i < N; i++)
    if (dailyCustomers(s).some((c) => c.carId === o.car.id && c.maxPay >= o.askingPrice * 0.95)) hit++;
  const med = (x: number) => Math.log(0.5) / Math.log(1 - Math.min(0.999, x));
  const real = hit / N;
  assert(Math.abs(p - real) < 0.12 || Math.abs(med(p) / med(real) - 1) < 0.35, `satış tahmini tutuyor (×${mult}, ${cars} araç): günde %${Math.round(p * 100)} / %${Math.round(real * 100)}`);
}
assert(saleDays(0.001) === null && saleDays(0.5)!.lo === 1, "satılmaz fiyatta tahmin yok");
{
  const s = game();
  s.inventory[0].legal = "haciz";
  assert(dailySaleChance(s, s.inventory[0], 500000, false, false) === 0, "hukuki sorunlu araçta satış tahmini yok");
}

// ---- ilan arama ----
{
  const s = game(0);
  assert(filterListings(s, EMPTY_QUERY).length === s.listings.length, "boş sorgu hepsini verir");
  const l = s.listings[0];
  const q = filterListings(s, { ...EMPTY_QUERY, text: `${l.car.brand.toLocaleUpperCase("tr-TR")} ${l.car.year}` });
  assert(q.some((x) => x.l.id === l.id), "marka ve yılla aranır");
  assert(fold("İSTANBUL ŞĞÜ") === "istanbul sgu", "arama Türkçe harfe duyarsız");
  const f = filterListings(s, { ...EMPTY_QUERY, gear: "manuel", maxPrice: 600000, sort: "ucuz" });
  assert(f.every((x, i) => x.l.car.gear === "manuel" && x.l.askingPrice <= 600000 && (i === 0 || f[i - 1].l.askingPrice <= x.l.askingPrice)), "süzgeç ve sıralama");
  const fav = applyAction(s, { type: "TOGGLE_FAV", listingId: l.id });
  assert(filterListings(fav, { ...EMPTY_QUERY, quick: ["favori"] }).length === 1, "favori süzgeci");
  assert(migrateSave(clone(uploadable(fav)))!.listings.some((x) => x.id === l.id && x.fav), "favori bulut kaydında korunur");
  let many: GameState = s;
  for (const x of s.listings.slice(0, 25)) many = applyAction(many, { type: "TOGGLE_FAV", listingId: x.id });
  assert(many.listings.filter((x) => x.fav).length === 20, "en çok 20 favori");

  const ls = [...Array.from({ length: 50 }, () => generateListing(1, 34)), ...Array.from({ length: 20 }, () => generateListing(1, 34, true))];
  const before = clone(ls);
  dropPrices(ls, 1);
  assert(JSON.stringify(ls) === JSON.stringify(before), "ilk gün fiyat düşmez");
  for (let d = 2; d < 80; d++) dropPrices(ls, d);
  assert(ls.every((x) => (x.drops ?? 0) <= MAX_DROPS && x.minPrice <= x.askingPrice), "en çok 2 düşüş, taban fiyatı aşmaz");
  assert(ls.every((x, i) => x.askingPrice >= before[i].askingPrice * 0.82), "toplam düşüş sınırlı");
  assert(ls.filter((x) => x.car.segment === "luks").every((x) => x.minPrice >= 10_000_000), "lüks taban korunur");
}

// ---- plaka ----
{
  const ok = (city: number, letters: string, digits: string) => validatePlate({ city, letters, digits }) === null;
  assert(ok(34, "A", "1234") && ok(6, "AB", "123") && ok(35, "ABC", "12"), "geçerli plakalar");
  assert(!ok(34, "A", "12") && !ok(82, "AB", "123") && !ok(34, "ŞA", "123") && !ok(34, "ABCD", "12") && !ok(34, "AB", "000") && !ok(34, "AMK", "12"), "geçersiz plakalar reddedilir");
  const val = (city: number, letters: string, digits: string) => plateValue({ city, letters, digits });
  assert(val(34, "F", "7777") > val(34, "AB", "1234") && val(34, "AB", "1234") > val(34, "GAL", "813"), "nadir plaka daha değerli");
  assert(val(34, "F", "7777") <= 250000 && val(34, "GAL", "813") >= 5000, "değer sınırları");
  assert(customPlatePrice({ city: 34, letters: "F", digits: "7777" }) > val(34, "F", "7777"), "kendi plakan değerinden pahalı");
  let s = game();
  assert(s.plateOffers!.items.length === 6 && s.plateOffers!.items.filter((x) => x.bargain).length === 2, "noterde 6 plaka, 2'si fırsat");
  assert(s.plateOffers!.items.every((x) => validatePlate(x) === null && (!x.bargain || x.price < x.value)), "noter plakaları geçerli");
  const of = s.plateOffers!.items[0];
  const bought = applyAction(s, { type: "PLATE_BUY", offerId: of.id });
  assert(bought.plates.length === 1 && bought.money === s.money - of.price, "noterden plaka alınır");
  s = applyAction(s, { type: "PLATE_CUSTOM", city: 34, letters: "F", digits: "7777" });
  assert(s.plates.length === 1, "kendi plakası çıkarılır");
  assert(applyAction(s, { type: "PLATE_CUSTOM", city: 34, letters: "F", digits: "7777" }) === s, "aynı plaka iki kez alınmaz");
  const id = s.inventory[0].car.id;
  const v0 = carValue(s.inventory[0].car);
  const t0 = s.inventory[0].totalSpent;
  const on = applyAction(s, { type: "PLATE_ATTACH", plateId: s.plates[0].id, carId: id });
  const v1 = carValue(on.inventory[0].car);
  assert(v1 > v0 && v1 <= v0 * 1.085 && on.plates.length === 0, "plaka değer katar, en çok %8");
  assert(on.inventory[0].totalSpent === t0 + s.plates[0].cost, "plaka ücreti maliyete yazılır");
  const off = applyAction(on, { type: "PLATE_DETACH", carId: id });
  assert(off.plates.length === 1 && off.inventory[0].totalSpent === t0 && off.money === on.money - 3000 && carValue(off.inventory[0].car) === v0, "tak-sök para basmaz");
  const p = ordinaryPlate(id, 34);
  assert(plateLabel(p) === plateLabel(ordinaryPlate(id, 34)) && validatePlate(p) === null, "sıradan plaka sabit ve geçerli");
  const w = clone(s);
  w.day = 7;
  assert(applyAction(w, { type: "END_DAY" }).plateOffers!.week === 1, "yeni haftada noter yenilenir");
  const old = clone(s) as Partial<GameState>;
  delete old.plates;
  delete old.plateOffers;
  delete old.bazaar;
  delete old.lastBazaarWeek;
  const m = migrateSave(old as GameState)!;
  assert(m.plates.length === 0 && m.plateOffers!.items.length === 6 && m.bazaar === null && m.lastBazaarWeek === -1, "eski kayıt açılır");
}

// ---- oto pazarı ----
{
  assert(weekdayName(1) === "Pazartesi" && isWeekend(6) && isWeekend(7) && !isWeekend(8) && !isWeekend(5), "hafta sonu günleri");
  const s = game(4);
  const ids = s.inventory.map((o) => o.car.id);
  const open = (x: GameState, carIds: string[]) => applyAction(x, { type: "BAZAAR_OPEN", carIds });
  assert(open(s, [ids[0]]) === s && bazaarBlock(s) !== null, "hafta içi pazar yok");
  s.day = 6;
  assert(open({ ...s, hour: 14 }, [ids[0]]).bazaar === null && open({ ...s, currentCity: 6 }, [ids[0]]).bazaar === null, "geç saatte ya da başka ilde girilmez");
  assert(open(s, ids) === s && open({ ...s, money: 100 }, [ids[0]]).bazaar === null, "en çok 3 araç, parasız tezgâh yok");
  const b = open(s, ids.slice(0, 2));
  assert(b.bazaar!.buyers.length >= 4 && b.bazaar!.buyers.length <= 6 && b.money === s.money - 5000 && b.hour === 18, "tezgâh açılır");
  assert(b.listings.filter((l) => l.bazaar).length === 6, "pazarda 6 araç satılır");
  assert(b.bazaar!.buyers.every((x) => x.offer <= x.max && x.max <= b.inventory.find((o) => o.car.id === x.carId)!.askingPrice), "teklif ilan fiyatını aşmaz");
  assert(open({ ...b, hour: 8, day: 7 }, [ids[2]]).bazaar!.day === 6, "hafta sonunda bir kez");
  const first = b.bazaar!.buyers[0];
  assert(applyAction(b, { type: "BAZAAR_SELL", buyerId: b.bazaar!.buyers[1].id }) === b, "sıra atlanmaz");
  const sold = applyAction(b, { type: "BAZAAR_SELL", buyerId: first.id });
  assert(sold.money >= b.money + first.offer && sold.inventory.length === 3 && sold.bazaar!.buyers.every((x) => x.carId !== first.carId), "satış nakit, aracın öbür alıcıları gider");
  const asked = applyAction(b, { type: "BAZAAR_ASK", buyerId: first.id });
  assert(asked.bazaar!.buyers[0].id !== first.id || asked.bazaar!.buyers[0].offer >= first.offer, "biraz daha iste");
  if (asked.bazaar!.buyers[0].id === first.id)
    assert(applyAction(asked, { type: "BAZAAR_ASK", buyerId: first.id }) === asked, "bir kez istenir");
  const up = migrateSave(clone(uploadable(b)))!;
  assert(up.bazaar!.buyers.length === b.bazaar!.buyers.length && up.listings.filter((l) => l.bazaar).length === 6, "pazar kayıttan aynen döner");
  const l = b.listings.find((x) => x.bazaar)!;
  assert(applyAction({ ...b, inventory: [], money: 99_000_000 }, { type: "BUY", listingId: l.id, price: l.askingPrice }).inventory.length === 1, "pazardan araç alınır");
  const next = applyAction(b, { type: "END_DAY" });
  assert(next.bazaar === null && !next.listings.some((x) => x.bazaar), "gün bitince pazar kalkar");
  const blocked = clone(s);
  blocked.inventory[0].legal = "haciz";
  assert(stallBlock(blocked, blocked.inventory[0]) !== null && open(blocked, [ids[0]]) === blocked, "sorunlu araç tezgâha konmaz");
}

// ---- denge: oto pazarı kullanan en çok 1,4 kat kazanır ----
function play(bazaar: boolean, weeks: number): number {
  let s = newGameState("T", "Test", 34);
  s.money = 20_000_000;
  const act = (a: Action) => (s = applyAction(s, a));
  for (let d = 0; d < weeks * 7; d++) {
    while (s.inventory.length < 3) {
      const o = owned(s, 1.05, 1_500_000); // hep benzer değerde araç: ölçüm gürültüsüz olsun
      s.money -= o.totalSpent;
      s.inventory.push(o);
    }
    s.reputation = 60;
    // değeri düşüp satılamayan araç yeri tıkamasın
    for (const o of [...s.inventory]) if (s.day - o.boughtDay > 10) act({ type: "WHOLESALE", carId: o.car.id });
    for (const c of [...s.customers]) {
      const o = s.inventory.find((x) => x.car.id === c.carId);
      if (o && c.maxPay >= o.totalSpent * 1.08) act({ type: "CUSTOMER_DEAL", customerId: c.id, price: c.maxPay });
    }
    if (bazaar && bazaarBlock(s) === null && s.inventory.length) {
      act({ type: "BAZAAR_OPEN", carIds: s.inventory.slice(0, 3).map((o) => o.car.id) });
      while (s.bazaar?.buyers.length) {
        const b = s.bazaar.buyers[0];
        const o = s.inventory.find((x) => x.car.id === b.carId);
        if (o && b.offer >= o.totalSpent * 1.08) act({ type: "BAZAAR_SELL", buyerId: b.id });
        else act({ type: b.asked ? "BAZAAR_PASS" : "BAZAAR_ASK", buyerId: b.id });
      }
    }
    s = { ...s, listings: [], marketModifiers: [] };
    act({ type: "END_DAY" });
  }
  if (process.env.SIM) console.log(bazaar, s.stats.carsSold, s.stats.totalProfit);
  return s.stats.totalProfit;
}
{
  let a = 0;
  let b = 0;
  for (let i = 0; i < 3; i++) {
    a += play(false, 60);
    b += play(true, 60);
  }
  assert(a > 0 && b / a <= 1.4 && b / a >= 0.9, `oto pazarı dengeli (${(b / a).toFixed(2)} kat)`);
}
console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
