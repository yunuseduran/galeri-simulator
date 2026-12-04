/**
 * Borsa denge simülasyonu: 2.000 bağımsız piyasa × 120 gün, 1.000.000 ₺ ile stratejiler.
 * Gerçek alım-satım kurallarıyla (fark, kayma, komisyon). Kabul tablosu tasarım belgesinde.
 * Çalıştırma: npm run test:exchange-sim
 */
import { ASSETS, assetDef, buyQuote, initialExchange, sellQuote, stepExchange } from "../src/game/exchange";
import type { ExchangeState } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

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

const START = 1_000_000;
const DAYS = 120;
const RUNS = Number(process.env.SIM_RUNS ?? 2000);

class Book {
  cash = START;
  pos = new Map<string, { qty: number; day: number }>();
  /** Bu stratejinin gün içi hacmi (oyundaki gibi birikir) */
  vol = new Map<string, number>();
  volDay = 0;
  constructor(private ex: ExchangeState, private chunks = 1) {}
  private used(key: string, day: number) {
    if (day !== this.volDay) {
      this.vol.clear();
      this.volDay = day;
    }
    return this.vol.get(key) ?? 0;
  }
  buy(key: string, amount: number, day: number) {
    amount = Math.min(amount, this.cash);
    if (amount < 100) return;
    // emir bölme: aynı tutarı parçalara ayırarak gönder
    for (let i = 0; i < this.chunks; i++) this.buyOne(key, amount / this.chunks, day);
  }
  private buyOne(key: string, amount: number, day: number) {
    const q = buyQuote(assetDef(key), this.ex.prices[key], amount, this.used(key, day));
    if (q.qty <= 0) return;
    this.vol.set(key, this.used(key, day) + q.cost);
    this.cash -= q.cost;
    const p = this.pos.get(key);
    this.pos.set(key, { qty: (p?.qty ?? 0) + q.qty, day: p?.day ?? day });
  }
  sell(key: string, day = this.volDay) {
    const p = this.pos.get(key);
    if (!p) return;
    const part = p.qty / this.chunks;
    for (let i = 0; i < this.chunks; i++) {
      this.cash += sellQuote(assetDef(key), this.ex.prices[key], part, this.used(key, day)).proceeds;
      this.vol.set(key, this.used(key, day) + part * this.ex.prices[key]);
    }
    this.pos.delete(key);
  }
  sellAll() {
    for (const k of [...this.pos.keys()]) this.sell(k);
  }
  result() {
    return this.cash / START - 1;
  }
}

const STOCKS = ASSETS.filter((a) => a.kind === "hisse").map((a) => a.key);
const MEMES = ["DGK", "PPK", "MTV"];
const TRADABLE = ASSETS.map((a) => a.key);
const firstOfSector = (sector: string) => ASSETS.find((a) => a.sector === sector)!.key;

type Strat = "rastgele" | "dusen" | "altut" | "meme" | "haber" | "doviz" | "haberHepsi" | "arabaBitis";
const results: Record<Strat, number[]> = { rastgele: [], dusen: [], altut: [], meme: [], haber: [], doviz: [], haberHepsi: [], arabaBitis: [] };
let bankruptcies = 0;
let rugs = 0;

const mrnd = mulberry32(20261204);
const srnd = mulberry32(4121);

for (let run = 0; run < RUNS; run++) {
  const ex = initialExchange(1);
  const B: Record<Strat, Book> = {
    rastgele: new Book(ex),
    dusen: new Book(ex),
    altut: new Book(ex),
    meme: new Book(ex),
    haber: new Book(ex),
    doviz: new Book(ex),
    // istismar denemeleri: tüm nakitle haber, 10 parçaya bölünmüş emirle; araba olayı bitişine oynama
    haberHepsi: new Book(ex, 10),
    arabaBitis: new Book(ex, 10),
  };
  for (const k of STOCKS) B.altut.buy(k, START / STOCKS.length, 1);
  for (const k of MEMES) B.meme.buy(k, START / MEMES.length, 1);
  B.doviz.buy("USD", START / 2, 1);
  B.doviz.buy("ALTN", START / 2, 1);

  let car = 0;
  let carUntil = 0;
  const newsSell = new Map<string, number>(); // varlık → satış günü
  const newsSellAll = new Map<string, number>();
  for (let day = 2; day <= DAYS; day++) {
    // araba olayının son günü: durgunluktaysa otomotiv al, ertesi gün sat (bitiş günü defterde görünür)
    for (const k of [...B.arabaBitis.pos.keys()]) B.arabaBitis.sell(k, day);
    if (car < 0 && day === carUntil) for (const k of ["OTOS", "LSTK"]) B.arabaBitis.buy(k, B.arabaBitis.cash / 2, day);
    if (day > carUntil) car = 0;
    if (mrnd() < 0.18) {
      car = (mrnd() < 0.5 ? 1 : -1) * (0.06 + mrnd() * 0.09);
      carUntil = day + 2 + Math.floor(mrnd() * 3);
    }
    const prev = { ...ex.prices };
    // yeniden yapılanan varlıkta eski pozisyonlar silinir (oyundaki gibi)
    const relisting = Object.entries(ex.relistDay ?? {}).filter(([, d]) => d <= day).map(([k]) => k);
    for (const b of Object.values(B)) for (const k of relisting) b.pos.delete(k);
    for (const t of stepExchange(ex, { day, carMarket: car }, mrnd)) {
      if (t.includes("konkordato")) bankruptcies++;
      if (t.includes("sıfırlandı")) rugs++;
    }

    // rastgele al-sat
    if (srnd() < 0.5) B.rastgele.buy(TRADABLE[Math.floor(srnd() * TRADABLE.length)], B.rastgele.cash * 0.2, day);
    else if (B.rastgele.pos.size > 0) {
      const keys = [...B.rastgele.pos.keys()];
      B.rastgele.sell(keys[Math.floor(srnd() * keys.length)]);
    }

    // düşeni al: %10+ düşene gir, 10 gün tut
    for (const [k, p] of [...B.dusen.pos]) if (day - p.day >= 10) B.dusen.sell(k);
    for (const k of TRADABLE) {
      if (k === "LRS" || B.dusen.pos.has(k)) continue;
      if (ex.prices[k] / prev[k] - 1 <= -0.1) B.dusen.buy(k, B.dusen.cash * 0.2, day);
    }

    // haber takipçisi: sonuçlananı sat, yeni kesin/güçlü olumluya gir, olumsuzda elde varsa sat
    for (const [k, d] of [...newsSell]) {
      if (d <= day) {
        B.haber.sell(k);
        newsSell.delete(k);
      }
    }
    for (const [k, d] of [...newsSellAll]) {
      if (d <= day) {
        B.haberHepsi.sell(k, day);
        newsSellAll.delete(k);
      }
    }
    for (const n of ex.news) {
      if (n.day !== day || n.resolved || n.direction < 0 || (n.reliability !== "kesin" && n.reliability !== "guclu")) continue;
      const key = n.assetKey ?? firstOfSector(n.sector!);
      if (!B.haberHepsi.pos.has(key) && B.haberHepsi.cash > 1000) {
        B.haberHepsi.buy(key, B.haberHepsi.cash, day);
        newsSellAll.set(key, n.resolveDay);
      }
    }
    for (const n of ex.news) {
      if (n.day !== day || n.resolved || (n.reliability !== "kesin" && n.reliability !== "guclu")) continue;
      const key = n.assetKey ?? firstOfSector(n.sector!);
      if (n.direction > 0) {
        if (!B.haber.pos.has(key)) {
          B.haber.buy(key, B.haber.cash * 0.2, day);
          newsSell.set(key, n.resolveDay);
        }
      } else if (B.haber.pos.has(key)) {
        B.haber.sell(key);
        newsSell.delete(key);
      }
    }
  }
  for (const s of Object.keys(B) as Strat[]) {
    B[s].sellAll();
    results[s].push(B[s].result());
  }
}

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const pct = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const f = (x: number) => (x * 100).toFixed(1) + "%";
for (const s of Object.keys(results) as Strat[]) {
  const r = results[s];
  console.log(`  ${s.padEnd(9)} ort ${f(mean(r)).padStart(7)} | %10 ${f(pct(r, 0.1)).padStart(7)} | %50 ${f(pct(r, 0.5)).padStart(7)} | %90 ${f(pct(r, 0.9)).padStart(7)}`);
}
console.log(`  olaylar/piyasa: konkordato ${(bankruptcies / RUNS).toFixed(2)}, sıfırlanma ${(rugs / RUNS).toFixed(2)}`);

const m = (s: Strat) => mean(results[s]);
assert(m("rastgele") < -0.03, `rastgele al-sat ortalamada kaybeder (< −%3): ${f(m("rastgele"))}`);
assert(m("dusen") <= 0, `düşeni al kazanmaz (≤ %0): ${f(m("dusen"))}`);
assert(m("altut") >= -0.05 && m("altut") <= 0.08, `al-tut −%5…+%8: ${f(m("altut"))}`);
const memeBad = results.meme.filter((x) => x < -0.5).length / RUNS;
assert(m("meme") < 0 && memeBad >= 0.25, `meme kumarı: ortalama < 0 (${f(m("meme"))}), ≥%25 oyunda −%50'den kötü (${f(memeBad)})`);
assert(m("haber") >= 0.03 && m("haber") <= 0.2 && m("haber") > m("altut"), `haber takipçisi +%3…+%20 ve al-tuttan iyi: ${f(m("haber"))}`);
assert(m("doviz") >= 0 && m("doviz") <= 0.09, `döviz/altın 0…+%9: ${f(m("doviz"))}`);
assert((Object.keys(results) as Strat[]).every((s) => m(s) <= 0.25), "hiçbir strateji (bölünmüş emirle tüm nakit dahil) ortalamada +%25'i geçmez");
assert(m("arabaBitis") <= 0.03, `araba olayı bitişine oynamak kazandırmaz (≤ +%3): ${f(m("arabaBitis"))}`);

// ---- uzun vade: 300 piyasa × 600 gün ----
{
  const lr = mulberry32(600);
  const ratio: Record<string, number[]> = { BTK: [], ETR: [], ANAH: [], GNSM: [] };
  let memeFloor = 0;
  let memeTotal = 0;
  let crashes = 0;
  const N = Math.max(50, Math.round(RUNS / 7));
  for (let run = 0; run < N; run++) {
    const ex = initialExchange(1);
    for (let day = 2; day <= 600; day++) {
      for (const t of stepExchange(ex, { day, carMarket: 0 }, lr)) if (t.includes("konkordato")) crashes++;
    }
    for (const k of Object.keys(ratio)) ratio[k].push(ex.prices[k] / assetDef(k).start);
    for (const k of MEMES) {
      memeTotal++;
      if (ex.prices[k] <= assetDef(k).start * 0.02) memeFloor++;
    }
  }
  for (const k of Object.keys(ratio)) console.log(`  600 gün ${k.padEnd(4)} medyan ×${pct(ratio[k], 0.5).toFixed(2)}`);
  console.log(`  600 gün meme tabanda: ${f(memeFloor / memeTotal)}, konkordato/piyasa ${(crashes / N).toFixed(2)}`);
  assert(["BTK", "ETR", "ANAH"].every((k) => pct(ratio[k], 0.5) >= 0.5 && pct(ratio[k], 0.5) <= 3), "600 günde büyük varlıklar erimez ya da uçmaz (medyan ×0,5–×3)");
  assert(memeFloor / memeTotal <= 0.2, "600 günde meme coinler çoğunlukla tabanda kalmaz (yeniden başlar)");
  assert(crashes / N <= 2, "600 günde konkordato sıklığı makul (≤ 2)");
}
assert(bankruptcies / RUNS >= 0.1 && bankruptcies / RUNS <= 0.6, `konkordato sıklığı 0,1–0,6: ${(bankruptcies / RUNS).toFixed(2)}`);
assert(rugs / RUNS >= 0.3 && rugs / RUNS <= 1.2, `meme sıfırlanma sıklığı 0,3–1,2: ${(rugs / RUNS).toFixed(2)}`);
console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
