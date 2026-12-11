/** Kart, vergi, mevduat, taksi plakası ve gelir-gider dökümü. Çalıştırma: npm run test:finance */
import { applyAction, migrateSave, newGameState, type Action } from "../src/game/state";
import { generateListing } from "../src/game/carFactory";
import { perceivedValue } from "../src/game/valuation";
import {
  cardBlock, cardDebt, cardLimit, cardRoom, financeDayEnd, financeNet, monthDay, taxEstimate, TAXI_DEFS,
} from "../src/game/finance";
import type { GameState } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const game = (money = 5_000_000): GameState => {
  const s = newGameState("T", "Test", 34);
  s.money = money;
  s.stats.carsSold = 10;
  s.achievements = { satis: 2, alim: 1, gezgin: 1, yol: 1 }; // başarım ödülü kasayı karıştırmasın
  s.reputation = 60;
  return s;
};
const noop = () => {};
/** Yalnız finans gün sonu: rastgele olaylar karışmasın */
function days(s: GameState, n: number): GameState {
  s = clone(s);
  for (let i = 0; i < n; i++) {
    s.day++;
    financeDayEnd(s, noop, () => 0.5);
  }
  return s;
}

assert(monthDay(1) === 1 && monthDay(28) === 28 && monthDay(29) === 1, "ay 28 gün");

// ---- kart ----
{
  const s = game();
  assert(cardBlock({ ...s, stats: { ...s.stats, carsSold: 4 } }) !== null && cardBlock({ ...s, reputation: 40 }) !== null && cardBlock(s) === null, "kart şartları");
  const c = applyAction(s, { type: "CARD_APPLY" });
  assert(c.card!.limit === cardLimit(s) && cardLimit(s) === 100000 + 180000 + 40000, "kart limiti");
  const t = applyAction(c, { type: "TRAVEL", plate: 6 });
  assert(t.money === c.money && t.card!.spent > 0 && cardRoom(t) === c.card!.limit - t.card!.spent, "yol masrafı karta yazılır");
  const broke = applyAction({ ...c, money: 0 }, { type: "TRAVEL", plate: 6 });
  assert(broke.currentCity === 6, "nakit yokken kart işe yarar");
  const off = applyAction(applyAction(c, { type: "CARD_TOGGLE" }), { type: "TRAVEL", plate: 6 });
  assert(off.money < c.money && off.card!.spent === 0, "anahtar kapalıyken nakitten");
  const lim = clone(c);
  lim.card!.spent = lim.card!.limit;
  const cash = applyAction(lim, { type: "TRAVEL", plate: 6 });
  assert(cash.money < lim.money && cash.card!.spent === lim.card!.limit, "limit dolunca nakitten");
  const l = c.listings[0];
  l.car.hiddenFaults = [];
  const rich = { ...c, inventory: [], achievements: { ...c.achievements, alim: 3, kar: 9 }, money: 90_000_000, currentCity: l.cityPlate };
  const buy = applyAction(rich, { type: "BUY", listingId: l.id, price: l.askingPrice, deliver: "nakliye" });
  assert(buy.card!.spent === 0 && buy.money < rich.money, "araç karta yazılmaz");

  // ekstre: tam ödeme
  const b = clone(c);
  b.day = 27;
  b.card!.spent = 100000;
  const st = days(b, 2);
  assert(st.card!.statement?.amount === 100000 && st.card!.statement.dueDay === 35 && monthDay(35) === 7 && st.card!.spent === 0, "ekstre kesilir, son ödeme ayın 7'si");
  const full = applyAction(st, { type: "CARD_PAY", amount: 1e9 });
  assert(full.card!.statement === null && full.money === st.money - 100000 + 1000 && cardDebt(full) === 0, "tam ödemede %1 puan");
  const half = days(applyAction(st, { type: "CARD_PAY", amount: 50000 }), 8);
  assert(half.card!.carry === 52000 && !half.card!.locked && half.reputation === 60, "kısmi ödemede %4 faiz devreder");
  const none = days(st, 8);
  assert(none.card!.carry === 108000 && none.card!.locked && none.reputation === 57 && cardRoom(none) === 0, "ödenmezse %8 faiz ve kilit");
  const fixed = applyAction(none, { type: "CARD_PAY", amount: 108000 });
  assert(!fixed.card!.locked && cardDebt(fixed) === 0, "borç kapanınca kilit açılır");
  assert(applyAction({ ...st, money: 10 }, { type: "CARD_PAY", amount: 100000 }).card!.statement?.paid === 0, "parasız ödeme yapılmaz");
  let x = st;
  for (let i = 0; i < 5; i++) x = applyAction(x, { type: "CARD_PAY", amount: 20000 });
  assert(x.money === st.money - 100000 + 1000, "parça parça ödemede puan bir kez");
}

// ---- vergi ----
{
  const s = game();
  s.day = 27;
  s.tax.monthProfit = 1_000_000;
  assert(taxEstimate(s) === 80000, "vergi kârın %8'i");
  const d = days(s, 2);
  assert(d.tax.due?.amount === 80000 && monthDay(d.tax.due.dueDay) === 14 && d.tax.monthProfit === 0, "ay başında tahakkuk eder");
  const paid = applyAction(d, { type: "TAX_PAY" });
  assert(paid.tax.due === null && paid.money === d.money - 80000, "vergi ödenir");
  assert(days({ ...s, tax: { monthProfit: -500000, due: null } }, 2).tax.due === null, "zararda vergi yok");
  const late = days(d, 16);
  assert(late.tax.due!.amount === 80000 + 800 * 3, "gecikince günde %1");
  const forced = days(d, 25);
  assert(forced.tax.due === null && forced.reputation === 56 && forced.money < d.money - 80000, "sonunda zorla çekilir");
  const acc = clone(s);
  acc.staff.push({ id: "m", name: "M", role: "muhasebeci", weeklySalary: 18000, hiredDay: 1 });
  const a2 = days(acc, 2);
  assert(a2.tax.due!.amount === 56000, "muhasebeci %30 azaltır");
  const a3 = days(a2, 14);
  assert(a3.tax.due === null && a3.money === a2.money - 56000 && a3.reputation === 60, "muhasebeci son gün öder");
  assert(days({ ...a2, money: 10 }, 14).tax.due !== null, "para yoksa muhasebeci ödeyemez");
  const old = clone(s) as Partial<GameState>;
  for (const k of ["card", "tax", "finance", "deposits", "taxis", "taxiPrices"] as const) delete old[k];
  old.stats!.totalProfit = 50_000_000;
  const m = migrateSave(old as GameState)!;
  assert(m.tax.monthProfit === 0 && m.card === null && m.deposits.length === 0 && m.taxiPrices.taksi > 0, "eski kayıt geriye dönük vergilenmez");
  assert(!!applyAction(m, { type: "END_DAY" }).finance, "eski kayıtta gün biter");
}

// ---- mevduat ve taksi plakası ----
{
  const s = game(10_000_000);
  const d = applyAction(s, { type: "DEPOSIT_OPEN", amount: 1_000_000, days: 28 });
  assert(d.money === 9_000_000 && d.deposits.length === 1, "mevduat açılır");
  assert(applyAction(s, { type: "DEPOSIT_OPEN", amount: 50_000, days: 7 }) === s && applyAction(s, { type: "DEPOSIT_OPEN", amount: 5e7, days: 7 }) === s, "alt ve üst sınır");
  const end = days(d, 28);
  assert(end.money === 10_024_000 && end.deposits.length === 0 && end.stats.exchangeProfit === 24000 && end.stats.totalProfit === 0, "vadesinde faiziyle döner, lige sayılmaz");
  const br = applyAction(d, { type: "DEPOSIT_BREAK", id: d.deposits[0].id });
  assert(br.money === 10_000_000 && br.deposits.length === 0, "erken bozunca faiz yok");
  let q = s;
  for (let i = 0; i < 5; i++) q = applyAction(q, { type: "DEPOSIT_OPEN", amount: 100_000, days: 7 });
  assert(q.deposits.length === 3, "en çok 3 mevduat");
  const t = applyAction(s, { type: "TAXI_BUY", kind: "taksi" });
  assert(t.taxis.length === 1 && t.money === s.money - TAXI_DEFS.taksi.base, "taksi plakası alınır");
  const sold = applyAction(t, { type: "TAXI_SELL", id: t.taxis[0].id });
  assert(sold.money < s.money && sold.taxis.length === 0 && sold.stats.exchangeProfit < 0, "al-sat masrafı var");
  const w = days(t, 7);
  assert(w.money > t.money && w.stats.exchangeProfit > 0, "haftalık kira gelir");
  let five = game(90_000_000);
  for (let i = 0; i < 7; i++) five = applyAction(five, { type: "TAXI_BUY", kind: "servis" });
  assert(five.taxis.length === 5, "en çok 5 plaka");
}

// ---- gelir-gider dökümü ----
{
  let s = game(20_000_000);
  const m0 = s.money;
  const acts: Action[] = [{ type: "TRAVEL", plate: 6 }, { type: "TRAVEL", plate: 34 }, { type: "DEPOSIT_OPEN", amount: 500_000, days: 7 }, { type: "TAXI_BUY", kind: "servis" }];
  for (const a of acts) s = applyAction(s, a);
  for (let i = 0; i < 20; i++) s = applyAction(s, { type: "END_DAY" });
  assert(Math.abs(financeNet(s.finance.cur) - (s.money - m0)) < 1, "döküm toplamı kasadaki değişime eşit");
  assert((s.finance.cur.sabit ?? 0) < 0 && (s.finance.cur.masraf ?? 0) < 0 && (s.finance.cur.yatirim ?? 0) !== 0, "kategoriler ayrı");
  for (let i = 0; i < 10; i++) s = applyAction(s, { type: "END_DAY" });
  assert(s.finance.month === 1 && financeNet(s.finance.prev) !== 0, "ay dönünce geçen aya geçer");
}

// ---- denge: 12 ay ----
function trade(withTax: boolean): number {
  let s = game(10_000_000);
  const act = (a: Action) => (s = applyAction(s, a));
  const start = s.money;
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
    if (!withTax) s = { ...s, tax: { monthProfit: 0, due: null } };
    s = { ...s, reputation: 60, listings: [], marketModifiers: [] };
    act({ type: "END_DAY" });
  }
  return s.money + s.inventory.reduce((a, o) => a + o.totalSpent, 0) - start;
}
function invest(): number {
  let s = game(10_000_000);
  s = applyAction(s, { type: "TAXI_BUY", kind: "taksi" });
  for (let d = 0; d < 336; d++) {
    if (s.deposits.length === 0) s = applyAction(s, { type: "DEPOSIT_OPEN", amount: s.money, days: 28 });
    s = clone(s);
    s.day++;
    financeDayEnd(s, noop);
  }
  return s.money + s.deposits.reduce((a, x) => a + x.amount, 0) + s.taxis.reduce((a, x) => a + x.value, 0) - 10_000_000;
}
{
  let t = 0;
  let free = 0;
  let inv = 0;
  for (let i = 0; i < 3; i++) {
    t += trade(true);
    free += trade(false);
    inv += invest();
  }
  console.log(`  12 ayda: ticaret ${Math.round(t / 3e3)}k, vergisiz ${Math.round(free / 3e3)}k, yatırım ${Math.round(inv / 3e3)}k`);
  assert(inv > 0 && inv <= t * 0.25, `yatırım ticaretin en çok dörtte biri (%${Math.round((inv / t) * 100)})`);
  assert(t >= free * 0.86, `vergi geliri makul düşürür (%${Math.round((1 - t / free) * 100)})`);
}
console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
