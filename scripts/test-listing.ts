/** İlan, satış danışmanı ve gelen satıcı testleri. Çalıştırma: npm run test:listing */
import { applyAction, migrateSave, newGameState } from "../src/game/state";
import { dailyCustomers, generateCustomer, priceRatio } from "../src/game/customers";
import { generateListing, generateWalkIn } from "../src/game/carFactory";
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

// ---- satış danışmanı ----
function withAdvisor(mults: number[]): GameState {
  const s = gallery(mults);
  s.staff = [{ id: "d1", name: "Danışman", role: "danisman", weeklySalary: 25000, hiredDay: 1 }];
  s.money = 20_000_000;
  return s;
}
const advisorSold = (s: GameState) => s.log.filter((e) => e.day === s.day && e.text.includes("Danışmanınız"));
function advisorWeekly(mult: number, reps: number): number {
  let sales = 0;
  for (let r = 0; r < reps; r++) {
    let s = withAdvisor([mult, mult, mult, mult]);
    for (let d = 0; d < 28; d++) {
      s.marketModifiers = []; // fiyat oranı sabit kalsın (piyasa olayları değeri oynatmasın)
      s = applyAction(s, { type: "END_DAY" });
      sales += advisorSold(s).length;
      // satılanın yerine aynı fiyatlı araç ilana konur
      while (s.inventory.length < 4) s.inventory.push(owned(s, mult));
    }
  }
  return sales / reps / 4;
}
{
  const w = advisorWeekly(1.08, 20);
  assert(w >= 1 && w <= 3, `danışman varsayılan fiyatta haftada 1-3 satar (${w.toFixed(2)})`);
  assert(advisorWeekly(1.4, 10) === 0, "çok pahalı ilanı danışman satamaz");

  let st = withAdvisor([1.0]);
  st.inventory[0].legal = "haciz";
  let legalSold = false;
  for (let d = 0; d < 40; d++) {
    st.inventory.forEach((o) => (o.legalDeadline = st.day + 99));
    st = applyAction(st, { type: "END_DAY" });
    if (advisorSold(st).length > 0) legalSold = true;
  }
  assert(!legalSold, "danışman hukuki sorunlu aracı satmaz");

  const j = withAdvisor([1.0]);
  const job = { id: "j1", carId: j.inventory[0].car.id, type: "clean", label: "Temizlik", cost: 1000, daysLeft: 99 } as GameState["jobs"][number];
  let jt = j;
  let jobSold = false;
  for (let d = 0; d < 40; d++) {
    jt.jobs = [clone(job)];
    jt = applyAction(jt, { type: "END_DAY" });
    if (advisorSold(jt).length > 0) jobSold = true;
  }
  assert(!jobSold, "atölyede işi süren aracı danışman satmaz");

  // prim maliyete eklenir, kasa ilan fiyatı kadar artar, o araca bakan müşteri gider
  let found: { before: GameState; after: GameState } | null = null;
  for (let k = 0; k < 2000 && !found; k++) {
    const before = withAdvisor([1.0]);
    before.customers = [{ ...generateCustomer(before, before.inventory[0]), id: "x1", leavesDay: before.day + 5 }];
    const after = applyAction(before, { type: "END_DAY" });
    if (advisorSold(after).length > 0) found = { before, after };
  }
  assert(!!found, "danışman satış yapar");
  if (found) {
    const fo = found.before.inventory[0];
    const entry = advisorSold(found.after)[0];
    const fee = Math.round(fo.askingPrice * 0.02);
    assert(entry.amount === fo.askingPrice - fee && entry.text.includes(fo.askingPrice.toLocaleString("tr-TR")), `danışman ilan fiyatından satar, prim nakitten düşer (${entry.amount} = ${fo.askingPrice} − ${fee})`);
    assert(entry.text.includes("prim"), "kayıtta prim yazar");
    const profitDelta = found.after.stats.totalProfit - found.before.stats.totalProfit;
    assert(profitDelta === fo.askingPrice - (fo.totalSpent + fee), `kâr = ilan − (maliyet + prim) (${profitDelta})`);
    assert(!found.after.customers.some((c) => c.carId === fo.car.id), "satılan araca bakan müşteri gider");
  }
}

// ---- aracını satmaya gelen satıcı ----
{
  let total = 0;
  let maxWaiting = 0;
  const REPS = 40;
  for (let r = 0; r < REPS; r++) {
    let s = clone(s0);
    s.inventory = [];
    for (let d = 0; d < 100; d++) {
      const before = new Set(s.listings.filter((l) => l.walkIn).map((l) => l.id));
      s = applyAction(s, { type: "END_DAY" });
      const now = s.listings.filter((l) => l.walkIn);
      total += now.filter((l) => !before.has(l.id)).length;
      maxWaiting = Math.max(maxWaiting, now.length);
    }
  }
  const avg = total / REPS;
  assert(avg >= 25 && avg <= 45, `100 günde 25-45 satıcı gelir (${avg.toFixed(1)})`);
  assert(maxWaiting <= 2, `aynı anda en çok 2 satıcı bekler (${maxWaiting})`);

  let acil = 0;
  let honest = 0;
  let shape = true;
  for (let i = 0; i < 1000; i++) {
    const w = generateWalkIn(5, 34);
    if (!w.walkIn || w.cityPlate !== 34 || ![1, 2].includes(w.expiresDay - 5)) shape = false;
    if (w.sellerMood === "acil") acil++;
    if (w.honest) honest++;
  }
  assert(shape, "satıcı ilanı galerinin ilinde, 1-2 gün kalır");
  assert(acil >= 350 && acil <= 650, `satıcıların yaklaşık yarısı acil (${acil}/1000)`);
  assert(honest < 750, `gelen satıcı normal ilandan daha az dürüst (${honest}/1000)`);

  const s = clone(s0);
  s.inventory = [];
  s.money = 50_000_000;
  const w = generateWalkIn(s.day, s.homeCity);
  s.listings.push(w);
  s.currentCity = s.homeCity;
  const b = applyAction(s, { type: "BUY", listingId: w.id, price: w.askingPrice, deliver: "nakliye" });
  const ob = b.inventory[0];
  assert(b.inventory.length === 1 && !ob.inTransitUntilDay && ob.totalSpent === w.askingPrice && ob.listed === false, "galerideki satıcıdan alım: nakliye yok, aynı gün galeride");
  const away = clone(s);
  away.currentCity = s.homeCity === 6 ? 34 : 6;
  assert(applyAction(away, { type: "BUY", listingId: w.id, price: w.askingPrice, deliver: "nakliye" }) === away, "başka ildeyken galerideki satıcıyla anlaşılamaz");
}


// ---- inceleme düzeltmeleri ----
{
  // I1: fiyat düşünce bekleyen müşterinin tavanı ve teklifi yeni fiyata iner
  const s = gallery([1.08]);
  const o = s.inventory[0];
  s.customers = [{ ...generateCustomer(s, o), id: "c9", maxPay: o.askingPrice, openingOffer: Math.round(o.askingPrice * 0.95) }];
  const low = Math.round(o.askingPrice * 0.9);
  const r = applyAction(s, { type: "SET_ASKING", carId: o.car.id, price: low });
  const c = r.customers[0];
  assert(c.maxPay <= low && c.openingOffer <= Math.floor(low * 0.97), "fiyat düşünce bekleyen müşterinin tavanı ve teklifi iner");

  // I2: danışmanın satışı galeri büyüdükçe katlanmaz
  const w12 = (() => {
    let sales = 0;
    for (let k = 0; k < 15; k++) {
      let st = withAdvisor(Array(12).fill(1.08));
      st.gallerySlots = 20;
      for (let d = 0; d < 28; d++) {
        st.marketModifiers = [];
        st = applyAction(st, { type: "END_DAY" });
        sales += advisorSold(st).length;
        while (st.inventory.length < 12) st.inventory.push(owned(st, 1.08));
      }
    }
    return sales / 15 / 4;
  })();
  assert(w12 <= 3, `12 araçlık galeride de danışman haftada en çok ~3 satar (${w12.toFixed(2)})`);

  // I3: değerin hemen altındaki fiyat herkesi ilan fiyatına razı etmez
  const near = gallery([0.99]);
  let atAsk = 0;
  for (let i = 0; i < 500; i++) if (generateCustomer(near, near.inventory[0]).maxPay === near.inventory[0].askingPrice) atAsk++;
  assert(atAsk < 450, `değerin %1 altında herkes ilan fiyatını ödemez (${atAsk}/500)`);

  // I4: hukuki sorunu çözülmemiş araca müşteri gelmez
  const lg = gallery([1.0]);
  lg.inventory[0].legal = "haciz";
  lg.inventory[0].legalDeadline = lg.day + 3;
  let n = 0;
  for (let i = 0; i < 50; i++) n += dailyCustomers(lg).length;
  assert(n === 0, "hukuki sorunlu araca müşteri gelmez");

  // M8: teklifler 1.000 ₺'ye yuvarlı
  let round = true;
  for (let i = 0; i < 200; i++) if (generateCustomer(gallery([0.9]), gallery([0.9]).inventory[0]).openingOffer % 1000 !== 0) round = false;
  assert(round, "müşteri teklifleri 1.000 ₺'ye yuvarlı");
}

console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
