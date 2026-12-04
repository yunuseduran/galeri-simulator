/** Borsa / kripto / ihracat testleri. Çalıştırma: npm run test:exchange */
import { applyAction, migrateSave, newGameState } from "../src/game/state";
import { ASSETS, assetDef, buyQuote, sellQuote, ensureExchange, EXPORT_COMMISSION, EXPORT_INSPECTION_FEE, initialExchange, portfolioValue, stepExchange } from "../src/game/exchange";
import { generateListing } from "../src/game/carFactory";
import { carValue } from "../src/game/valuation";
import { makeFault } from "../src/game/faults";
import type { ExchangeState, GameState } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

const s0 = newGameState("T", "Test", 34, "normal");
assert(Object.keys(s0.exchange.prices).length === ASSETS.length, `${ASSETS.length} varlığın fiyatı var`);
assert(s0.exports.length >= 4, "başlangıçta ≥4 ihracat talebi");

// Al / sat
const bought = applyAction(s0, { type: "EX_BUY", key: "ANAH", amount: 100000 });
assert(bought.money === s0.money - 100000, "alım kasadan düştü");
const h = bought.exchange.holdings.ANAH;
assert(h && h.qty > 0 && h.cost === 100000, "pozisyon açıldı");
assert(h.qty * bought.exchange.prices.ANAH < 100000, "komisyon ve alış farkı düşüldü");
assert(portfolioValue(bought) > 0, "portföy değeri hesaplanıyor");

const rich = JSON.parse(JSON.stringify(bought)) as GameState;
rich.exchange.prices.ANAH *= 1.5;
const sold = applyAction(rich, { type: "EX_SELL", key: "ANAH", fraction: 1 });
assert(!sold.exchange.holdings.ANAH, "tamamı satılınca pozisyon silindi");
assert(sold.money > bought.money + 100000, "fiyat %50 artınca kârla satıldı");
assert((sold.stats.exchangeProfit ?? 0) > 0, "gerçekleşen kâr borsa istatistiğine yazıldı");
assert(applyAction(s0, { type: "EX_BUY", key: "BTK", amount: s0.money + 1 }) === s0, "yetersiz bakiyeyle alım reddedildi");

// Fiyat hareketi: 200 gün, hepsi pozitif ve sınırlı
let st = s0;
for (let i = 0; i < 200; i++) st = applyAction(st, { type: "END_DAY" });
assert(ASSETS.every((a) => st.exchange.prices[a.key] > 0), "200 gün sonra tüm fiyatlar pozitif");
assert(ASSETS.every((a) => st.exchange.history[a.key].length <= 30), "geçmiş 30 günle sınırlı");
assert(ASSETS.some((a) => st.exchange.prices[a.key] !== a.start), "fiyatlar hareket etti");
assert(st.exports.length >= 4, "ihracat talepleri sürekli yenileniyor");

// ---- Piyasa modeli ----
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
{
  const kinds = (k: string) => ASSETS.filter((a) => a.kind === k).length;
  assert(ASSETS.length === 25 && kinds("hisse") === 12 && kinds("kripto") === 10 && kinds("doviz") === 3, "25 varlık: 12 hisse, 10 kripto, 3 döviz/emtia");
  assert(ASSETS.filter((a) => a.kind === "hisse").every((a) => !!a.sector), "her hissenin sektörü var");
  const ex0 = initialExchange();
  assert(ex0.regime === "yatay" && ex0.news.length === 0, "başlangıç: yatay piyasa, haber yok");

  // çöken spekülatif hisse yapay olarak geri itilmez
  const g = assetDef("GNSM");
  const rnd = mulberry32(7);
  let ratioSum = 0;
  for (let i = 0; i < 2000; i++) {
    const ex = initialExchange();
    ex.prices.GNSM = g.start * 0.05;
    ex.relistDay = { GNSM: 9999 }; // zaten çökmüş, yeniden yapılanma uzakta: yalnız fiyat hareketi ölçülür
    for (let d = 0; d < 30; d++) {
      ex.regime = "ayi";
      ex.regimeUntilDay = 999;
      stepExchange(ex, { day: d + 2, carMarket: 0 }, rnd);
    }
    ratioSum += ex.prices.GNSM / (g.start * 0.05);
  }
  assert(ratioSum / 2000 < 1.3, `çöken hisseye yapay destek yok (30 günde ortalama oran ${(ratioSum / 2000).toFixed(2)})`);

  // 120 gün: taban ve NaN, haber ve hava kuralları
  const ex = initialExchange();
  const r2 = mulberry32(11);
  let bad = false;
  let regimeOk = true;
  const seen = new Map<string, { rel: string; day: number }>();
  let kesinN = 0, kesinT = 0, soyN = 0, soyT = 0, resolveOk = true;
  for (let d = 2; d < 2000; d++) {
    stepExchange(ex, { day: d, carMarket: 0 }, r2);
    if (Object.values(ex.prices).some((p) => !(p >= 0.01) || Number.isNaN(p))) bad = true;
    const left = ex.regimeUntilDay - d;
    if (left < 0 || left > 25) regimeOk = false;
    for (const n of ex.news) {
      if (!seen.has(n.id)) {
        seen.set(n.id, { rel: n.reliability, day: n.day });
        if (n.resolveDay !== n.day + 1) resolveOk = false;
      }
      if (n.resolved && n.resolveDay === d) {
        if (n.reliability === "kesin") { kesinN++; if (n.cameTrue) kesinT++; }
        if (n.reliability === "soylenti") { soyN++; if (n.cameTrue) soyT++; }
      }
    }
  }
  assert(!bad, "2000 günde hiçbir fiyat 0,01 altına inmez, NaN yok");
  assert(regimeOk, "piyasa havası en çok 25 gün sürer");
  assert(resolveOk && seen.size > 500, `haberler ertesi gün sonuçlanır (${seen.size} haber)`);
  assert(kesinN > 50 && kesinT / kesinN >= 0.8 && kesinT / kesinN <= 0.98, `kesin haberler çoğunlukla doğru (%${Math.round((kesinT / kesinN) * 100)})`);
  assert(soyN > 50 && soyT / soyN >= 0.35 && soyT / soyN <= 0.65, `söylentiler yarı yarıya (%${Math.round((soyT / soyN) * 100)})`);

  // araba piyasası otomotiv hisselerini etkiler
  const autoKeys = ASSETS.filter((a) => a.sector === "otomotiv").map((a) => a.key);
  const avgAuto = (car: number) => {
    const rr = mulberry32(99);
    let sum = 0;
    for (let i = 0; i < 300; i++) {
      const e = initialExchange();
      for (let d = 2; d < 62; d++) stepExchange(e, { day: d, carMarket: car }, rr);
      sum += autoKeys.reduce((s, k) => s + e.prices[k] / assetDef(k).start, 0) / autoKeys.length;
    }
    return sum / 300;
  };
  assert(avgAuto(0.1) > avgAuto(0), "araba piyasası yükselince otomotiv hisseleri ortalamada daha iyi");

  // eski biçim korunur
  const legacy = { prices: { BTK: 1234, DGK: 3.3 }, history: { BTK: [1234], DGK: [3.3] }, holdings: { DGK: { qty: 10, cost: 50 } } } as unknown as ExchangeState;
  const up = ensureExchange(legacy, 40);
  assert(up.prices.BTK === 1234 && up.prices.DGK === 3.3 && up.holdings.DGK.qty === 10, "eski kayıtta fiyat ve varlıklar korunur");
  assert(Object.keys(up.prices).length === 25 && up.regime === "yatay" && up.regimeUntilDay === 50 && Array.isArray(up.news), "eski kayda yeni varlıklar ve hava eklenir");
}

// ---- Alım-satım kuralları ----
{
  const anah = assetDef("ANAH");
  const b = buyQuote(anah, 100, 100000);
  assert(b.avgPrice > 100 && sellQuote(anah, 100, b.qty).avgPrice < 100, "alış orta fiyatın üstünde, satış altında");
  assert(sellQuote(anah, 100, b.qty).proceeds < 100000, "hemen al-sat döngüsü para kaybettirir");
  assert(buyQuote(anah, 100, 1_000_000_000).impactPct <= 0.2 + 1e-9, "kayma en çok %20");
  assert(buyQuote(anah, 100, 1_000_000).impactPct > buyQuote(anah, 100, 10_000).impactPct, "büyük emir daha çok kayar");

  const buy = applyAction(s0, { type: "EX_BUY", key: "ANAH", amount: 200000 });
  const up = JSON.parse(JSON.stringify(buy)) as GameState;
  up.exchange.prices.ANAH *= 1.5;
  const half = applyAction(up, { type: "EX_SELL", key: "ANAH", fraction: 0.5 });
  const all = applyAction(half, { type: "EX_SELL", key: "ANAH", fraction: 1 });
  assert(all.stats.totalProfit === s0.stats.totalProfit, "borsa kârı toplam kâra (lige) yazılmaz");
  assert((all.stats.exchangeProfit ?? 0) > 0 && half.stats.exchangeProfit! < all.stats.exchangeProfit!, "borsa kârı ayrı tutulur");
  assert(buy.xp - s0.xp === 3 && half.xp - up.xp === 3, "her işlem sabit +3 XP");
  assert(JSON.stringify(all.achievements) === JSON.stringify(up.achievements), "borsa satışı başarım tetiklemez");

  const crash = JSON.parse(JSON.stringify(buy)) as GameState;
  crash.exchange.prices.ANAH = 0.01;
  const cs = applyAction(crash, { type: "EX_SELL", key: "ANAH", fraction: 1 });
  assert(!Number.isNaN(cs.money) && cs.money >= crash.money && !Number.isNaN(cs.stats.exchangeProfit), "0,01 ₺'de satış NaN üretmez");

  const legacy = JSON.parse(JSON.stringify(buy)) as GameState & { stats: { exchangeProfit?: number } };
  legacy.exchange = { prices: { ...legacy.exchange.prices }, history: legacy.exchange.history, holdings: legacy.exchange.holdings } as ExchangeState;
  for (const k of ["SLR", "GNSM", "ALTN"]) delete legacy.exchange.prices[k];
  delete legacy.stats.exchangeProfit;
  const pv = portfolioValue(legacy);
  const m = migrateSave(JSON.parse(JSON.stringify(legacy)))!;
  assert(m.stats.exchangeProfit === 0 && m.exchange.holdings.ANAH.qty === legacy.exchange.holdings.ANAH.qty && portfolioValue(m) === pv, "eski kayıt: varlıklar ve portföy değeri aynı, borsa kârı 0");
  assert(m.exchange.regime === "yatay" && m.exchange.prices.ALTN === assetDef("ALTN").start, "eski kayda hava ve yeni varlıklar eklenir");

  let d = s0;
  for (let i = 0; i < 200; i++) d = applyAction(d, { type: "END_DAY" });
  assert(d.exchange.news.length <= 10 && ASSETS.every((a) => d.exchange.prices[a.key] >= 0.01), "200 gün: haber listesi budanır, fiyatlar ≥ 0,01");
}

// ---- inceleme düzeltmeleri ----
{
  // emir bölmek kaymayı azaltmaz (gün içi hacim birikir)
  let one = JSON.parse(JSON.stringify(s0)) as GameState;
  one.money = 50_000_000;
  let ten = JSON.parse(JSON.stringify(one)) as GameState;
  one = applyAction(one, { type: "EX_BUY", key: "DGK", amount: 5_000_000 });
  for (let i = 0; i < 10; i++) ten = applyAction(ten, { type: "EX_BUY", key: "DGK", amount: 500_000 });
  const q1 = one.exchange.holdings.DGK.qty, q10 = ten.exchange.holdings.DGK.qty;
  assert(q10 <= q1 * 1.01, `emir bölmek kaymadan kaçırmaz (tek ${q1}, on parça ${q10})`);
  const next = applyAction(ten, { type: "END_DAY" });
  assert(Object.keys(next.exchange.dayVolume ?? {}).length === 0, "gün içi hacim gün sonunda sıfırlanır");

  // araba piyasası haberi yalnız yeni olayda, bitişte değil
  const e1 = initialExchange();
  stepExchange(e1, { day: 2, carMarket: 0.1 }, mulberry32(3));
  const n1 = e1.news.filter((n) => n.kind === "araba-piyasasi").length;
  stepExchange(e1, { day: 3, carMarket: 0 }, mulberry32(4));
  const n2 = e1.news.filter((n) => n.kind === "araba-piyasasi" && n.day === 3).length;
  assert(n1 === 1 && n2 === 0, "araba piyasası haberi olay başlarken çıkar, biterken çıkmaz");

  // eski kayda eklenen LiraStabil dolardan başlar
  const leg = { prices: { USD: 58 }, history: { USD: [58] }, holdings: {} } as unknown as ExchangeState;
  assert(ensureExchange(leg, 300).prices.LRS === 58, "eski kayda eklenen LRS doların fiyatıyla başlar");

  // çöken varlık yeniden yapılanır: tekrar tekrar batmaz, sonsuza dek tabanda kalmaz
  const e2 = initialExchange();
  e2.holdings.GNSM = { qty: 100, cost: 900 };
  e2.prices.GNSM = assetDef("GNSM").start * 0.3;
  e2.regime = "ayi";
  e2.regimeUntilDay = 999;
  const r3 = mulberry32(5);
  let crashes = 0;
  let relisted = false;
  for (let d = 2; d < 200; d++) {
    const out = stepExchange(e2, { day: d, carMarket: 0 }, r3);
    crashes += out.filter((x) => x.includes("konkordato")).length;
    if (out.some((x) => x.includes("yeniden"))) relisted = true;
    e2.regime = "ayi";
    e2.regimeUntilDay = 999;
  }
  assert(crashes >= 1 && relisted && !e2.holdings.GNSM, `konkordato sonrası yeniden yapılanma, eski hisseler silinir (${crashes} konkordato)`);

  // küçük alımda kuruş kaybı yok: yalnız alınan miktarın bedeli düşer
  const tiny = applyAction(s0, { type: "EX_BUY", key: "BTK", amount: 400 });
  const spent = s0.money - tiny.money;
  const hq = tiny.exchange.holdings.BTK?.qty ?? 0;
  assert(hq > 0 && spent <= Math.ceil(hq * tiny.exchange.prices.BTK * 1.03), `küçük alımda yalnız alınan miktar ödenir (${spent} ₺)`);
}

// İhracat
function exportCase(withHidden: boolean) {
  const s = JSON.parse(JSON.stringify(s0)) as GameState;
  const car = generateListing(s.day, 34).car;
  car.hiddenFaults = withHidden ? [makeFault(car.basePrice)] : [];
  car.knownFaults = [];
  car.year = 2018;
  car.km = 90000;
  s.inventory = [{ car, boughtPrice: 400000, boughtDay: 1, totalSpent: 400000, askingPrice: 600000 }];
  s.exports = [{ id: "e1", country: "Almanya", flag: "🇩🇪", segment: car.segment, minYear: 2010, maxKm: 200000, premium: 1.2, expiresDay: s.day + 5 }];
  return s;
}
{
  const s = exportCase(false);
  const value = carValue(s.inventory[0].car);
  const r = applyAction(s, { type: "EXPORT_SELL", offerId: "e1", carId: s.inventory[0].car.id });
  const entry = r.log.find((e) => e.text.includes("ihraç edildi"));
  const expected = Math.round(Math.round((value * 1.2) / 1000) * 1000 * (1 - EXPORT_COMMISSION));
  assert(r.inventory.length === 0, "araç ihraç edildi");
  assert(entry?.amount === expected, `net tutar prim ve komisyonla hesaplandı (${entry?.amount} = ${expected})`);
  assert(entry!.amount! > value, "ihracat piyasa değerinin üstünde ödedi");
  assert(r.exports.length === 0, "kullanılan talep kapandı");
}
{
  const s = exportCase(true);
  const r = applyAction(s, { type: "EXPORT_SELL", offerId: "e1", carId: s.inventory[0].car.id });
  assert(r.inventory.length === 1, "gizli arızalı araç ihracatta reddedildi (araç kaldı)");
  assert(r.inventory[0].totalSpent === 400000 + EXPORT_INSPECTION_FEE, "ekspertiz ücreti maliyete yazıldı");
  assert(r.inventory[0].car.knownFaults.length === 1, "bulunan arıza artık bilinen arıza");
}
{
  const s = exportCase(false);
  s.inventory[0].car.year = 2005;
  assert(applyAction(s, { type: "EXPORT_SELL", offerId: "e1", carId: s.inventory[0].car.id }) === s, "şartı sağlamayan araç ihraç edilemez");
}

console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
