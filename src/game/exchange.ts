import type { ExchangeState, ExportOffer, GameState, MarketModifier, MarketNews, MarketRegime, Reliability, Segment } from "../types";
import { SEGMENT_LABELS } from "../types";
import { pick, rand, randInt, uid } from "./rng";

// ---------- Piyasa modeli ----------
// Kurgusal varlıklar (gerçek şirket/coin isimleri kullanılmaz). Fiyatlar orta fiyattır;
// alış/satış farkı ve emir kayması alım-satım anında uygulanır (buyQuote / sellQuote).
// Rastgelelik dışarıdan verilir: denge simülasyonu belirlenimli çalışır.

export type AssetKind = "hisse" | "kripto" | "doviz";
export type Sector = "otomotiv" | "banka" | "enerji" | "holding" | "teknoloji" | "perakende" | "ulasim" | "insaat";
export type Rnd = () => number;

export interface AssetDef {
  key: string;
  name: string;
  emoji: string;
  kind: AssetKind;
  start: number;
  /** Varlığa özgü günlük oynaklık */
  vol: number;
  /** Varlığa özgü günlük eğilim */
  drift: number;
  /** İşlem komisyonu */
  fee: number;
  desc: string;
  sector?: Sector;
  /** Piyasa faktörüne duyarlılık */
  beta: number;
  /** Alış/satış farkı (oran) */
  spread: number;
  /** Günlük derinlik (₺): emir tutarı bunun yanında büyükse fiyat kayar */
  liquidity: number;
  risk: "saglam" | "orta" | "spekulatif";
  /** Sıfırlanabilen meme coin */
  meme?: boolean;
}

export const SECTOR_LABELS: Record<Sector, string> = {
  otomotiv: "Otomotiv",
  banka: "Bankacılık",
  enerji: "Enerji",
  holding: "Holding",
  teknoloji: "Teknoloji",
  perakende: "Perakende",
  ulasim: "Ulaşım",
  insaat: "İnşaat",
};

/** Meme olmayan kriptonun kendi eğilimi: oynaklık erimesini (vol²/2) dengeler + küçük pay (600 günlük simülasyonla ayarlandı) */
const MARKET_CRYPTO_DRIFT = 0.0002;

/** Derinlik çarpanı (denge simülasyonuyla ayarlandı) */
const LIQ = 5;

const H = (key: string, name: string, emoji: string, start: number, sector: Sector, vol: number, beta: number, liquidity: number, risk: AssetDef["risk"], desc: string): AssetDef => ({
  key, name, emoji, kind: "hisse", start, vol, drift: 0.0003, fee: 0.004, desc, sector, beta, spread: risk === "spekulatif" ? 0.012 : 0.005, liquidity: liquidity * LIQ, risk,
});
const K = (key: string, name: string, emoji: string, start: number, vol: number, beta: number, liquidity: number, risk: AssetDef["risk"], desc: string, meme = false): AssetDef => ({
  key, name, emoji, kind: "kripto", start, vol, drift: meme ? -0.002 : MARKET_CRYPTO_DRIFT + 0.5 * (vol * vol + (beta * 0.03) ** 2), fee: 0.01, desc, beta, spread: meme ? 0.03 : risk === "spekulatif" ? 0.02 : 0.01, liquidity: liquidity * LIQ, risk, meme,
});

export const ASSETS: AssetDef[] = [
  H("ANAH", "Anadolu Holding", "🏛️", 85, "holding", 0.011, 0.9, 25_000_000, "saglam", "Sağlam, yavaş büyüyen holding."),
  H("OTOS", "Oto Sanayi A.Ş.", "🚗", 140, "otomotiv", 0.016, 1.1, 12_000_000, "orta", "Araba piyasasıyla birlikte hareket eder."),
  H("LSTK", "Lastik Sanayi", "🛞", 62, "otomotiv", 0.017, 1.0, 6_000_000, "orta", "Otomotiv yan sanayi; araç satışlarına duyarlı."),
  H("ENRJ", "Enerji A.Ş.", "⚡", 52, "enerji", 0.02, 1.1, 10_000_000, "orta", "Oynak enerji hissesi."),
  H("PTRL", "Petrol Rafineri", "🛢️", 310, "enerji", 0.016, 0.9, 15_000_000, "saglam", "Petrol fiyatı haberlerinden etkilenir."),
  H("BANK", "Bankacılık A.Ş.", "🏦", 33, "banka", 0.017, 1.3, 20_000_000, "orta", "Faiz kararlarına çok duyarlı."),
  H("KTLM", "Katılım Bankası", "🕌", 21, "banka", 0.015, 1.1, 8_000_000, "orta", "Daha sakin bir banka hissesi."),
  H("TKNO", "Tekno Yazılım", "💻", 175, "teknoloji", 0.022, 1.4, 9_000_000, "orta", "Büyüme hissesi: boğada uçar, ayıda düşer."),
  H("MRKT", "Market Zinciri", "🛒", 98, "perakende", 0.012, 0.7, 12_000_000, "saglam", "Defansif: kötü günde az düşer."),
  H("UCAK", "Hava Yolları", "✈️", 260, "ulasim", 0.02, 1.2, 14_000_000, "orta", "Yakıt ve turizm haberleriyle oynar."),
  H("YAPI", "Yapı İnşaat", "🏗️", 18, "insaat", 0.021, 1.3, 5_000_000, "orta", "Faiz düşünce yükselir."),
  H("GNSM", "Genç Girişim A.Ş.", "🚀", 9.5, "teknoloji", 0.038, 1.6, 1_500_000, "spekulatif", "Küçük ve borçlu: ya katlar ya batar."),
  K("BTK", "Bitkoin", "₿", 3_200_000, 0.03, 1.0, 40_000_000, "orta", "Kripto kralı: büyük kazanç, büyük düşüş."),
  K("ETR", "Etheri", "💠", 140_000, 0.036, 1.15, 25_000_000, "orta", "Bitkoin'den de oynak."),
  K("SLR", "Solaris", "☀️", 7_400, 0.045, 1.3, 8_000_000, "orta", "Hızlı zincir; boğada parlar."),
  K("ZNC", "Zincir", "🔗", 610, 0.042, 1.2, 6_000_000, "orta", "Veri ağı tokeni."),
  K("ADA", "Ada Token", "🏝️", 24, 0.04, 1.1, 5_000_000, "orta", "Yavaş ama sadık topluluk."),
  K("KRTL", "Kartal Coin", "🦅", 3.8, 0.06, 1.3, 2_000_000, "spekulatif", "Yerli girişim tokeni; haberlere çok duyarlı."),
  K("MTV", "Metaverse Token", "🕶️", 1.9, 0.07, 1.4, 1_500_000, "spekulatif", "Moda geçerse sıfırlanabilir.", true),
  K("DGK", "DogeKurt", "🐺", 12.5, 0.08, 1.5, 2_000_000, "spekulatif", "Meme coin: ya 3 katı ya sıfır.", true),
  K("PPK", "PepeKedi", "🐸", 0.42, 0.09, 1.5, 1_200_000, "spekulatif", "Meme coin: tamamen spekülasyon.", true),
  { key: "LRS", name: "LiraStabil", emoji: "🪙", kind: "kripto", start: 41, vol: 0.002, drift: 0, fee: 0.01, desc: "Dolara bağlı sabit coin; nadiren bağ kopar.", beta: 0, spread: 0.006, liquidity: 30_000_000, risk: "orta" },
  { key: "USD", name: "Dolar", emoji: "💵", kind: "doviz", start: 41, vol: 0.004, drift: 0.0005, fee: 0.002, desc: "Lira değer kaybettikçe yavaşça artar.", beta: 0, spread: 0.008, liquidity: 200_000_000, risk: "saglam" },
  { key: "EUR", name: "Euro", emoji: "💶", kind: "doviz", start: 47, vol: 0.005, drift: 0.0005, fee: 0.002, desc: "Dolara yakın seyreder.", beta: 0, spread: 0.008, liquidity: 150_000_000, risk: "saglam" },
  { key: "ALTN", name: "Gram Altın", emoji: "🥇", kind: "doviz", start: 4_200, vol: 0.009, drift: 0.0006, fee: 0.002, desc: "Güvenli liman; belirsizlikte yükselir.", beta: 0, spread: 0.012, liquidity: 80_000_000, risk: "saglam" },
];

export function assetDef(key: string): AssetDef {
  const a = ASSETS.find((x) => x.key === key);
  if (!a) throw new Error("Bilinmeyen varlık: " + key);
  return a;
}

export const REGIME_LABEL: Record<MarketRegime, string> = { boga: "🐂 Boğa piyasası", yatay: "➖ Yatay piyasa", ayi: "🐻 Ayı piyasası" };

/** Piyasa parametreleri (denge simülasyonu bu değerlerle kabul tablosunu tutturur) */
export const MARKET = {
  regimeP: { boga: 0.3, yatay: 0.45, ayi: 0.25 } as Record<MarketRegime, number>,
  regimeDays: [8, 25] as [number, number],
  stockDrift: { boga: 0.0012, yatay: 0, ayi: -0.0016 } as Record<MarketRegime, number>,
  stockVol: { boga: 0.008, yatay: 0.008, ayi: 0.013 } as Record<MarketRegime, number>,
  cryptoDrift: { boga: 0.003, yatay: -0.0005, ayi: -0.0045 } as Record<MarketRegime, number>,
  cryptoVol: { boga: 0.025, yatay: 0.025, ayi: 0.04 } as Record<MarketRegime, number>,
  sectorVol: 0.006,
  carMarketPull: 0.02,
  shockP: { hisse: 0.02, kripto: 0.035 },
  shockSize: [2, 3.5] as [number, number],
  bankruptcyP: 0.035,
  bankruptcyBelow: 0.7,
  rugP: 0.0025,
  newsPerDay: [0.35, 0.45, 0.2] as [number, number, number],
  reliabilityP: { kesin: 0.25, guclu: 0.35, soylenti: 0.4 } as Record<Reliability, number>,
  trueP: { kesin: 0.9, guclu: 0.7, soylenti: 0.5 } as Record<Reliability, number>,
  newsMag: { hisse: [0.03, 0.12], kripto: [0.06, 0.25] } as Record<"hisse" | "kripto", [number, number]>,
  prePrice: 0.25,
  denyKick: 0.15,
  depegP: 0.002,
};

export const RELIABILITY_LABEL: Record<Reliability, string> = { kesin: "Kesin", guclu: "Güçlü söylenti", soylenti: "Söylenti" };

interface NewsTemplate {
  kind: string;
  target: "hisse" | "kripto" | "sektor";
  sectors?: Sector[];
  dir: 1 | -1;
  text: string;
}

const NEWS: NewsTemplate[] = [
  { kind: "bilanco", target: "hisse", dir: 1, text: "{varlik} beklentilerin üzerinde bilanço açıklayacak" },
  { kind: "bilanco", target: "hisse", dir: -1, text: "{varlik} zarar açıklamaya hazırlanıyor" },
  { kind: "ihale", target: "hisse", dir: 1, text: "{varlik} büyük bir kamu ihalesini kazanmak üzere" },
  { kind: "ihale", target: "hisse", dir: -1, text: "{varlik} kritik ihaleyi kaybetti" },
  { kind: "temettu", target: "hisse", dir: 1, text: "{varlik} yüksek temettü dağıtacak" },
  { kind: "dava", target: "hisse", dir: -1, text: "{varlik} hakkında rekabet soruşturması açılacak" },
  { kind: "yonetim", target: "hisse", dir: -1, text: "{varlik} genel müdürü istifa ediyor" },
  { kind: "ortaklik", target: "hisse", dir: 1, text: "{varlik} yabancı bir ortakla anlaşmaya yakın" },
  { kind: "geri-alim", target: "hisse", dir: 1, text: "{varlik} hisse geri alım programı başlatacak" },
  { kind: "sermaye", target: "hisse", dir: -1, text: "{varlik} bedelli sermaye artırımına gidiyor" },
  { kind: "faiz", target: "sektor", sectors: ["banka", "insaat"], dir: 1, text: "Merkez Bankası faiz indirecek; {sektor} hisseleri hareketlenebilir" },
  { kind: "faiz", target: "sektor", sectors: ["banka", "insaat"], dir: -1, text: "Faiz artışı bekleniyor; {sektor} sektörü baskı altında" },
  { kind: "petrol", target: "sektor", sectors: ["enerji"], dir: 1, text: "Petrol fiyatları yükselişte; {sektor} şirketleri kazançlı çıkabilir" },
  { kind: "petrol", target: "sektor", sectors: ["ulasim"], dir: -1, text: "Yakıt zammı kapıda; {sektor} şirketlerinin maliyeti artacak" },
  { kind: "turizm", target: "sektor", sectors: ["ulasim"], dir: 1, text: "Turizm sezonu rekor bekleniyor; {sektor} hisseleri ilgi görebilir" },
  { kind: "tesvik", target: "sektor", sectors: ["otomotiv"], dir: 1, text: "Otomotive yeni teşvik paketi geliyor" },
  { kind: "otv", target: "sektor", sectors: ["otomotiv"], dir: -1, text: "Araçlarda ÖTV artışı gündemde; {sektor} hisseleri tedirgin" },
  { kind: "teknoloji", target: "sektor", sectors: ["teknoloji"], dir: 1, text: "Yapay zekâ yatırımlarına destek açıklanacak; {sektor} hisseleri gündemde" },
  { kind: "tuketim", target: "sektor", sectors: ["perakende"], dir: -1, text: "Tüketici güveni düştü; {sektor} satışları yavaşlıyor" },
  { kind: "konut", target: "sektor", sectors: ["insaat"], dir: 1, text: "Konut kredisi kampanyası başlıyor; {sektor} şirketleri sevinebilir" },
  { kind: "listeleme", target: "kripto", dir: 1, text: "{varlik} büyük bir borsada listelenecek" },
  { kind: "listeleme", target: "kripto", dir: -1, text: "{varlik} bir borsadan çıkarılıyor" },
  { kind: "hack", target: "kripto", dir: -1, text: "{varlik} ağında güvenlik açığı bulundu" },
  { kind: "balina", target: "kripto", dir: -1, text: "Büyük bir {varlik} cüzdanı satışa hazırlanıyor" },
  { kind: "guncelleme", target: "kripto", dir: 1, text: "{varlik} ağ güncellemesi yaklaşıyor; ilgi artıyor" },
  { kind: "unlu", target: "kripto", dir: 1, text: "Ünlü bir iş insanı {varlik} aldığını ima etti" },
  { kind: "duzenleme", target: "kripto", dir: -1, text: "Kripto düzenlemesi sertleşiyor; {varlik} yatırımcıları tedirgin" },
  { kind: "etf", target: "kripto", dir: 1, text: "{varlik} fonuna onay çıkabilir" },
];

// ---------- rastgelelik yardımcıları ----------
const gaussR = (rnd: Rnd) => {
  const u = 1 - rnd();
  const v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const rangeR = (rnd: Rnd, a: number, b: number) => a + (b - a) * rnd();
const pickR = <T,>(rnd: Rnd, arr: T[]): T => arr[Math.min(arr.length - 1, Math.floor(rnd() * arr.length))];
function weighted<T extends string>(rnd: Rnd, w: Record<T, number>): T {
  const keys = Object.keys(w) as T[];
  let r = rnd() * keys.reduce((s, k) => s + w[k], 0);
  for (const k of keys) {
    r -= w[k];
    if (r <= 0) return k;
  }
  return keys[keys.length - 1];
}

function roundPrice(n: number): number {
  if (n >= 1000) return Math.round(n);
  if (n >= 1) return Math.round(n * 100) / 100;
  return Math.max(0.01, Math.round(n * 10000) / 10000);
}

export function initialExchange(day = 1): ExchangeState {
  const prices: Record<string, number> = {};
  const history: Record<string, number[]> = {};
  for (const a of ASSETS) {
    prices[a.key] = a.start;
    history[a.key] = [a.start];
  }
  return { prices, history, holdings: {}, regime: "yatay", regimeUntilDay: day + 10, news: [] };
}

/** Eksik varlıkları ve alanları tamamlar (eski kayıtlar için); mevcut fiyat ve varlıklar değişmez */
export function ensureExchange(ex: ExchangeState | undefined, day = 1): ExchangeState {
  const e = ex ?? initialExchange(day);
  e.prices = e.prices ?? {};
  e.history = e.history ?? {};
  e.holdings = e.holdings ?? {};
  for (const a of ASSETS) {
    if (e.prices[a.key] === undefined) {
      // sabit coin, eski kayıtta yükselmiş dolardan başlar (bedava fark kapanması olmasın)
      const p0 = a.key === "LRS" && e.prices.USD ? e.prices.USD : a.start;
      e.prices[a.key] = p0;
      e.history[a.key] = [p0];
    }
    e.history[a.key] = e.history[a.key] ?? [e.prices[a.key]];
  }
  if (!e.regime) {
    e.regime = "yatay";
    e.regimeUntilDay = day + 10;
  }
  e.regimeUntilDay = e.regimeUntilDay ?? day + 10;
  e.news = Array.isArray(e.news) ? e.news : [];
  return e;
}

/** Aktif araba piyasası değiştiricilerinin ortalama etkisi (ör. +0.1 = araç fiyatları %10 yukarı) */
export function carMarketSignal(mods: MarketModifier[], day: number): number {
  const active = mods.filter((m) => m.untilDay >= day);
  if (active.length === 0) return 0;
  return active.reduce((s, m) => s + (m.factor - 1), 0) / active.length;
}

function makeNews(day: number, idx: number, rnd: Rnd): MarketNews {
  const tpl = pickR(rnd, NEWS);
  const reliability = weighted(rnd, MARKET.reliabilityP);
  let assetKey: string | undefined;
  let sector: Sector | undefined;
  let name: string;
  let kind: "hisse" | "kripto";
  if (tpl.target === "sektor") {
    sector = pickR(rnd, tpl.sectors!);
    name = SECTOR_LABELS[sector];
    kind = "hisse";
  } else {
    const pool = ASSETS.filter((a) => a.kind === tpl.target && a.key !== "LRS");
    const a = pickR(rnd, pool);
    assetKey = a.key;
    name = a.name;
    kind = tpl.target;
  }
  const [lo, hi] = MARKET.newsMag[kind];
  const magnitude = rangeR(rnd, lo, hi) * (sector ? 0.7 : 1);
  const text = tpl.text.replace("{varlik}", name).replace("{sektor}", name);
  return {
    id: `nw${day}_${idx}`,
    day,
    resolveDay: day + 1,
    assetKey,
    sector,
    kind: tpl.kind,
    text,
    reliability,
    direction: tpl.dir,
    magnitude,
  };
}

function newsTargets(n: MarketNews): AssetDef[] {
  if (n.assetKey) return [assetDef(n.assetKey)];
  return ASSETS.filter((a) => a.sector === n.sector);
}

/**
 * Bir günlük piyasa hareketi (yerinde değiştirir). Deftere yazılacak önemli olayları döner:
 * hava değişimi, büyük hareketler, konkordato, sıfırlanma, bağ kopması. Haberler ekranda ayrıca gösterilir.
 */
export function stepExchange(ex: ExchangeState, ctx: { day: number; carMarket: number }, rnd: Rnd = Math.random): string[] {
  const out: string[] = [];
  const day = ctx.day;
  ensureExchange(ex, day);
  ex.dayVolume = {}; // gün içi işlem hacmi (kayma) yeni günde sıfırlanır
  ex.relistDay = ex.relistDay ?? {};

  // 1) hava
  if (day >= ex.regimeUntilDay) {
    const prev = ex.regime;
    ex.regime = weighted(rnd, MARKET.regimeP);
    ex.regimeUntilDay = day + Math.round(rangeR(rnd, MARKET.regimeDays[0], MARKET.regimeDays[1]));
    if (ex.regime !== prev) out.push(`📊 Piyasalarda hava değişti: ${REGIME_LABEL[ex.regime]} başladı.`);
  }
  const reg = ex.regime;

  // 2) faktörler
  const mStock = MARKET.stockDrift[reg] + MARKET.stockVol[reg] * gaussR(rnd);
  const mCrypto = MARKET.cryptoDrift[reg] + MARKET.cryptoVol[reg] * gaussR(rnd);
  const sec: Record<string, number> = {};
  for (const s of Object.keys(SECTOR_LABELS)) sec[s] = MARKET.sectorVol * gaussR(rnd);
  sec.otomotiv += ctx.carMarket * MARKET.carMarketPull;

  // 3) haber etkileri: dünkü haberler sonuçlanır
  const newsEffect: Record<string, number> = {};
  const addEffect = (n: MarketNews, x: number) => {
    for (const a of newsTargets(n)) newsEffect[a.key] = (newsEffect[a.key] ?? 0) + x;
  };
  for (const n of ex.news) {
    if (n.resolved || n.resolveDay > day) continue;
    n.resolved = true;
    n.cameTrue = rnd() < MARKET.trueP[n.reliability];
    const pre = MARKET.prePrice * n.magnitude * MARKET.trueP[n.reliability];
    addEffect(n, n.cameTrue ? n.direction * (n.magnitude - pre) : -n.direction * (pre + n.magnitude * MARKET.denyKick));
  }

  // araba piyasasında yeni olay: otomotiv için kesin haber, aynı gün etkili.
  // Olay biterken (sinyal sıfıra dönerken) haber ve sıçrama yok: bitiş günü önceden bilindiği için.
  const lastCar = ex.lastCarMarket ?? 0;
  if (Math.abs(ctx.carMarket) - Math.abs(lastCar) >= 0.03) {
    const up = ctx.carMarket > lastCar;
    const mag = Math.min(0.08, Math.abs(ctx.carMarket - lastCar) * 0.4);
    const n: MarketNews = {
      id: `nwcar${day}`,
      day,
      resolveDay: day,
      sector: "otomotiv",
      kind: "araba-piyasasi",
      text: up ? "Araba piyasası canlandı; otomotiv hisseleri talep görüyor" : "Araba piyasasında durgunluk; otomotiv hisseleri satış yiyor",
      reliability: "kesin",
      direction: up ? 1 : -1,
      magnitude: mag,
      resolved: true,
      cameTrue: true,
    };
    addEffect(n, n.direction * mag);
    ex.news.push(n);
  }
  ex.lastCarMarket = ctx.carMarket;

  // yeni haberler (çıktığı gün kısmen fiyatlanır)
  const count = weighted(rnd, { "0": MARKET.newsPerDay[0], "1": MARKET.newsPerDay[1], "2": MARKET.newsPerDay[2] });
  for (let i = 0; i < Number(count); i++) {
    const n = makeNews(day, i, rnd);
    addEffect(n, n.direction * MARKET.prePrice * n.magnitude * MARKET.trueP[n.reliability]);
    ex.news.push(n);
  }
  // eski haberler budanır (son 2 gün kalır, en çok 10)
  ex.news = ex.news.filter((n) => n.day >= day - 1).slice(-10);

  // 4) fiyatlar
  const usd = ex.prices.USD;
  for (const a of ASSETS) {
    // yeniden yapılanma: çöküşten 10 gün sonra eski hisseler silinir, varlık taze fiyatla döner
    const relist = ex.relistDay[a.key];
    if (relist !== undefined && day >= relist) {
      const held = ex.holdings[a.key];
      delete ex.holdings[a.key];
      delete ex.relistDay[a.key];
      const fresh = roundPrice(a.start * rangeR(rnd, 0.6, 1));
      ex.prices[a.key] = fresh;
      ex.history[a.key] = [fresh];
      out.push(
        `♻️ ${a.emoji} ${a.name} yeniden yapılandırıldı ve tekrar işlem görüyor.${held ? ` Elinizdeki ${held.qty.toLocaleString("tr-TR", { maximumFractionDigits: 4 })} adet değersiz sayıldı.` : ""}`
      );
      continue;
    }
    const prev = ex.prices[a.key];
    let r: number;
    if (a.key === "LRS") {
      // dolara bağlı: farkın yarısını kapatır, nadiren bağ kopar
      const target = usd * (1 + a.vol * gaussR(rnd));
      let next = prev + 0.5 * (target - prev);
      if (rnd() < MARKET.depegP) {
        next *= rangeR(rnd, 0.9, 0.97);
        out.push(`⚠️ ${a.emoji} ${a.name} dolarla bağını kaybetti!`);
      }
      r = next / prev - 1;
    } else if (a.kind === "doviz") {
      r = a.drift + a.vol * gaussR(rnd);
    } else {
      const m = a.kind === "hisse" ? mStock : mCrypto;
      r = a.beta * m + (a.sector ? sec[a.sector] : 0) + a.drift + a.vol * gaussR(rnd) + (newsEffect[a.key] ?? 0);
      if (rnd() < MARKET.shockP[a.kind]) r += (rnd() < 0.5 ? 1 : -1) * a.vol * rangeR(rnd, MARKET.shockSize[0], MARKET.shockSize[1]);
    }
    r = Math.max(-0.5, Math.min(0.5, r));
    let next = prev * (1 + r);

    // riskler: konkordato (spekülatif hisse, ayıda ve düşükken), meme sıfırlanması. Çöken varlık
    // 10 gün çöküş fiyatından işlem görür (çıkmak isteyen çıkar), sonra yeniden yapılanır.
    let crashed = false;
    const pending = ex.relistDay[a.key] !== undefined;
    if (!pending && a.kind === "hisse" && a.risk === "spekulatif" && reg === "ayi" && next < a.start * MARKET.bankruptcyBelow && rnd() < MARKET.bankruptcyP) {
      next *= 1 - rangeR(rnd, 0.85, 0.95);
      crashed = true;
      out.push(`💥 ${a.emoji} ${a.name} konkordato ilan etti! Hisse çöktü; 10 gün sonra yeniden yapılanacak, eski hisseler silinecek.`);
    } else if (!pending && a.meme && rnd() < MARKET.rugP) {
      next *= 1 - rangeR(rnd, 0.9, 0.98);
      crashed = true;
      out.push(`💥 ${a.emoji} ${a.name} kurucuları kayboldu: coin sıfırlandı! 10 gün sonra yeni ekiple yeniden başlayacak, eski coinler silinecek.`);
    }
    if (crashed) ex.relistDay[a.key] = day + 10;

    next = roundPrice(Math.max(0.01, next));
    ex.prices[a.key] = next;
    const h = ex.history[a.key] ?? [];
    h.push(next);
    if (h.length > 30) h.shift();
    ex.history[a.key] = h;
    const chg = next / prev - 1;
    if (!crashed && a.key !== "LRS" && Math.abs(chg) >= (a.kind === "kripto" ? 0.15 : a.kind === "hisse" ? 0.08 : 0.03)) {
      out.push(chg > 0 ? `📈 ${a.emoji} ${a.name} fırladı: %${Math.round(chg * 100)} yükseldi!` : `📉 ${a.emoji} ${a.name} sert düştü: %${Math.round(-chg * 100)}`);
    }
  }
  return out;
}

/** [u, u+n] hacim aralığındaki ortalama kayma: anlık kayma x/derinlik, en çok %20 (birikimli, bölmeye dayanıklı) */
function avgImpact(a: AssetDef, used: number, n: number): number {
  const L = a.liquidity;
  const cap = 0.2;
  const area = (x: number) => (x <= cap * L ? (x * x) / (2 * L) : (cap * cap * L) / 2 + cap * (x - cap * L));
  if (n <= 0) return Math.min(cap, used / L);
  return (area(used + n) - area(used)) / n;
}

/**
 * Alış: en çok `amount` ₺ (komisyon dahil) ile alınacak adet; fiyat = orta × (1 + fark/2) × (1 + kayma).
 * Kayma o gün o varlıkta yapılmış işlemlerle (`used`, ₺) birikir: emir bölmek kaymadan kaçırmaz.
 * `cost` gerçekten ödenen tutardır (adet 4 haneye yuvarlandığı için `amount`'tan az olabilir).
 */
export function buyQuote(a: AssetDef, mid: number, amount: number, used = 0): { qty: number; avgPrice: number; impactPct: number; fee: number; cost: number } {
  const net = Math.max(0, amount / (1 + a.fee));
  const impactPct = avgImpact(a, used, net);
  const avgPrice = mid * (1 + a.spread / 2) * (1 + impactPct);
  const qty = avgPrice > 0 ? Math.floor((net / avgPrice) * 10000) / 10000 : 0;
  const gross = qty * avgPrice;
  const fee = gross * a.fee;
  return { qty, avgPrice, impactPct, fee, cost: Math.min(amount, Math.ceil(gross + fee)) };
}

/** Satış: adet karşılığı eline geçecek tutar; fiyat = orta × (1 − fark/2) × (1 − kayma), kayma gün içi hacimle birikir */
export function sellQuote(a: AssetDef, mid: number, qty: number, used = 0): { proceeds: number; avgPrice: number; impactPct: number; fee: number } {
  const impactPct = avgImpact(a, used, qty * mid);
  const avgPrice = mid * (1 - a.spread / 2) * (1 - impactPct);
  const gross = qty * avgPrice;
  const fee = gross * a.fee;
  return { proceeds: Math.max(0, Math.round(gross - fee)), avgPrice, impactPct, fee };
}

/** Portföyün güncel değeri (orta fiyat) */
export function portfolioValue(s: GameState): number {
  let v = 0;
  for (const [k, h] of Object.entries(s.exchange.holdings)) v += h.qty * (s.exchange.prices[k] ?? 0);
  return v;
}

// ---- İhracat ----

const COUNTRIES: { name: string; flag: string; segments: Segment[] }[] = [
  { name: "Almanya", flag: "🇩🇪", segments: ["orta", "ust", "suv"] },
  { name: "Bulgaristan", flag: "🇧🇬", segments: ["ekonomi", "orta", "ticari"] },
  { name: "Irak", flag: "🇮🇶", segments: ["suv", "ust", "orta"] },
  { name: "Azerbaycan", flag: "🇦🇿", segments: ["orta", "suv", "ekonomi"] },
  { name: "Gürcistan", flag: "🇬🇪", segments: ["ekonomi", "orta", "suv"] },
  { name: "Romanya", flag: "🇷🇴", segments: ["ekonomi", "ticari", "orta"] },
  { name: "Katar", flag: "🇶🇦", segments: ["ust", "suv", "luks"] },
  { name: "Libya", flag: "🇱🇾", segments: ["klasik", "ticari", "ekonomi"] },
];

export function makeExportOffer(day: number): ExportOffer {
  const c = pick(COUNTRIES);
  const segment = pick(c.segments);
  return {
    id: uid("exp"),
    country: c.name,
    flag: c.flag,
    segment,
    minYear: segment === "klasik" ? 1990 : randInt(2008, 2020),
    maxKm: pick([120000, 160000, 200000, 250000]),
    premium: Math.round(rand(1.1, 1.3) * 100) / 100,
    expiresDay: day + randInt(3, 8),
  };
}

/** İhracat talepleri: süresi dolanları temizle, en az 4 talep tut */
export function refreshExportOffers(s: GameState): void {
  s.exports = s.exports.filter((o) => o.expiresDay > s.day);
  const n = s.properties?.some((p) => p.key === "tekne") ? 5 : 4; // sürat teknesi: bir alıcı fazla
  while (s.exports.length < n) s.exports.push(makeExportOffer(s.day));
}

export const EXPORT_COMMISSION = 0.03;
export const EXPORT_INSPECTION_FEE = 6000;

export function offerLabel(o: ExportOffer): string {
  return `${o.flag} ${o.country} — ${SEGMENT_LABELS[o.segment]}, ${o.minYear}+ model, ≤${(o.maxKm / 1000).toFixed(0)}.000 km, +%${Math.round((o.premium - 1) * 100)} prim`;
}
