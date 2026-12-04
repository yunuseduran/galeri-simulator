# Borsa Gerçekçiliği — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Borsa yan gelir olur. Piyasa havası, sektörler, haber/söylentiler, gerçek riskler ve alım-satım sürtünmesi eklenir; varlık sayısı 25'e çıkar. Borsa kârı lige sayılmaz.

**Architecture:**
- `src/game/exchange.ts` saf bir piyasa modeli olur. Rastgelelik dışarıdan verilir; fiyat adımı ile alış/satış teklif hesapları buradadır.
- `state.tsx`, `EX_BUY` / `EX_SELL` / `END_DAY` / `migrateSave` içinde bu modeli kullanır.
- Denge, binlerce piyasalık belirlenimli bir simülasyon testiyle kilitlenir.
- `Exchange.tsx` yeniden düzenlenir: hava rozeti, haber paneli, sektör çipleri, alış/satış fiyatları, kayma uyarısı.

**Tech Stack:** React 18 + TypeScript, esbuild ile Node testleri.

**Spec:** `docs/superpowers/specs/2026-12-04-borsa-gercekcilik-design.md`

## Global Constraints

- **İsimler:** hepsi kurgusal. Mevcut anahtarlar ve fiyatlar korunur: ANAH, OTOS, ENRJ, BANK, BTK, ETR, DGK, USD, EUR.
- **Varlıklar:**
  - 12 hisse: ANAH, OTOS, LSTK, ENRJ, PTRL, BANK, KTLM, TKNO, MRKT, UCAK, YAPI, GNSM.
  - 10 kripto: BTK, ETR, DGK, SLR, ZNC, ADA, KRTL, PPK, LRS, MTV.
  - 3 döviz/emtia: USD, EUR, ALTN.
- **Sektörler:** `otomotiv | banka | enerji | holding | teknoloji | perakende | ulasim | insaat`.
- **Yapay destek yok:** ne `ratio < 0.15` itmesi ne `start*0.02` tabanı. En düşük fiyat 0,01 ₺. Günlük getiri ±%50 ile sınırlı ve simetrik.
- **Riskler:**
  - Konkordato −%85..−%95, yalnız spekülatif hissede (GNSM) olur.
  - Sıfırlanma −%90..−%98, yalnız DGK, PPK, MTV'de olur.
- **Haber güvenilirliği:** kesin ~%90, güçlü söylenti ~%70, söylenti ~%50 gerçekleşir.
  - Gerçekleşen haberde sıçrama: hisse %3–12, kripto %6–25.
  - Söylenti çıktığı gün beklenen etkinin ~%25'i fiyata yansır.
- **Hava:** boğa %30, yatay %45, ayı %25; süresi 8–25 gün.
- **Araba piyasası haberi** `marketModifiers` olayıyla aynı gün yazılır, önceden değil.
- **Alım-satım maliyetleri:**
  - Alış = orta × (1 + spread/2) × (1 + kayma). Satış = orta × (1 − spread/2) × (1 − kayma).
  - Kayma = 0,5 × tutar / liquidity, en çok %20.
  - Komisyon: hisse %0,4, kripto %1, döviz %0,2.
- **Fiyatlar ve değerleme:** `exchange.prices` orta fiyattır. Portföy değeri orta fiyatla hesaplanır.
- **Kâr ve XP:**
  - `EX_SELL` kârı `stats.exchangeProfit`'e yazar, `stats.totalProfit`'e yazmaz.
  - Her alım ve satım sabit +3 XP verir. `EX_SELL` `checkMilestones` çağırmaz.
- **Eski kayıt:**
  - Eksik varlıklar başlangıç fiyatıyla eklenir.
  - `regime = "yatay"`, `regimeUntilDay = day + 10`, `news = []`, `stats.exchangeProfit = 0`.
  - Mevcut fiyatlar ve oyuncunun elindekiler değişmez.
- **Kabul tablosu** (spec'teki gibi; 2.000 piyasa × 120 gün, 1.000.000 ₺):

  | Strateji | Beklenen ortalama getiri |
  |---|---|
  | Rastgele al-sat | < −%3 |
  | Düşeni al | ≤ %0 |
  | Al-tut (hisse) | −%5 … +%8 |
  | Meme | ortalama < %0 ve oyunların ≥ %25'inde −%50'den kötü |
  | Haber takipçisi | +%3 … +%20 ve al-tuttan yüksek |
  | Döviz/altın | 0 … +%9 |

  Hiçbir strateji ortalamada +%25'i geçmez. Olay sıklığı: konkordato 0,1–0,6, meme sıfırlanması 0,3–1,2.

## Review Focus

1. **Eski kayıt:** elinde DGK/BTK olan bir kayıt yüklenince portföy değeri değişmez, varlıkları kaybolmaz, ekran çökmez.
2. **Elindeki varlık çökünce:** konkordato ya da sıfırlanma sonrası kart doğru görünür. Satış 0,01 ₺ tabanında da çalışır. Sıfıra bölme ya da NaN çıkmaz.
3. **Çok büyük tutarlı alım:** kayma %20'de sınırlanır, tahmini fiyat ile gerçekleşen fiyat aynıdır, kasa eksiye düşmez.
4. **Kâr ayrımı:** borsa kârı `stats.totalProfit`'i hiçbir yoldan (satış, kısmi satış) değiştirmez. Kâr Makinesi rozeti borsa satışıyla tetiklenmez.
5. **Dar ekran (375 px):** haber paneli ve sektör çipleri taşmaz, kartlar tek sütundur.

---

### Task 1: Piyasa modeli (saf)

**Files:**
- Modify: `src/types.ts` (`ExchangeState`, yeni `MarketNews`)
- Modify: `src/game/exchange.ts`
- Modify: `scripts/test-exchange.ts` (yeni model testleri; mevcut ihracat testleri kalır)

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type MarketRegime = "boga" | "yatay" | "ayi";
  export type Reliability = "kesin" | "guclu" | "soylenti";
  export interface MarketNews {
    id: string; day: number; resolveDay: number;
    assetKey?: string; sector?: string;
    kind: string; text: string; reliability: Reliability;
    direction: 1 | -1; magnitude: number; // gerçekleşirse oransal sıçrama (0.03-0.25)
    resolved?: boolean; cameTrue?: boolean;
  }
  // ExchangeState'e eklenir:
  //   regime: MarketRegime; regimeUntilDay: number; news: MarketNews[]; lastCarMarket?: number;
  ```
- Produces (`exchange.ts`):
  - `export type Sector = "otomotiv" | "banka" | "enerji" | "holding" | "teknoloji" | "perakende" | "ulasim" | "insaat";`
  - `AssetDef` alanlarına eklenenler: `sector?: Sector; beta: number; spread: number; liquidity: number; risk: "saglam" | "orta" | "spekulatif"; meme?: boolean`
  - `initialExchange(day = 1): ExchangeState`
  - `ensureExchange(ex: ExchangeState | undefined, day = 1): ExchangeState`
  - `stepExchange(ex: ExchangeState, ctx: { day: number; carMarket: number }, rnd: () => number = Math.random): string[]`
    - Yerinde değiştirir. Deftere yazılacak metinleri döner: büyük hareketler, yeni haberler, sonuçlanan haberler, konkordato, sıfırlanma, hava değişimi.
  - `carMarketSignal(mods: MarketModifier[], day: number): number`: aktif değiştiricilerin `factor − 1` ortalaması (yoksa 0).
  - `REGIME_LABEL: Record<MarketRegime, string>`

- [ ] **Step 1: Başarısız testleri yaz** (`scripts/test-exchange.ts`):
  - Sabit tohumlu rastgelelik için testte küçük bir `mulberry32(seed)` yaz.
  - `ASSETS` 25 varlık içerir; 12 hisse, 10 kripto, 3 döviz. Her hissenin `sector`'ü var.
  - `initialExchange()` sonucunda `regime === "yatay"` ve `news.length === 0`.
  - Konkordato ve sıfırlanma, tabanın yeniden yükselişe zorlanmadığını gösterir:
    - GNSM fiyatı `start*0.05`'e çekilip 30 gün `regime="ayi"` ile adımlanır.
    - Ortalama günlük değişim pozitif ve yapay olarak büyük olmamalı.
    - Somut test: aynı tohumla 2.000 tekrarda GNSM'nin `start*0.05`'ten 30 gün sonraki ortalama oranı < 1,3.
  - `stepExchange` 120 gün boyunca hiçbir fiyatı 0,01'in altına indirmez ve NaN üretmez.
  - Haberler:
    - Her haber `resolveDay === day + 1` ile oluşur.
    - Ertesi gün sonuçlanır (`resolved: true`).
    - 5.000 haberde "kesin" haberlerin %80–98'i, "söylenti" haberlerinin %35–65'i gerçekleşir.
  - Hava 8–25 günde bir değişir. `regimeUntilDay - day` her zaman 1..25 aralığında.
  - `carMarket = 0.10` ile 60 günde otomotiv hisselerinin ortalama getirisi, `carMarket = 0` ile aynı tohumdan yüksek.
  - `ensureExchange`, eski biçimdeki (yalnız prices/history/holdings) bir nesnede fiyatları ve `holdings`'i korur, yeni 16 varlığı ve hava/haber alanlarını ekler.
- [ ] **Step 2:** `npm run test:exchange` → FAIL (yeni dışa aktarımlar yok).
- [ ] **Step 3: Uygula.**
  - Rastgelelik yardımcıları yerel olsun: `rnd` ile `gauss`, `chanceR`, `rangeR`, `pickR`.
  - Hava → piyasa faktörleri (hisse/kripto ayrı) → sektör faktörleri (otomotive `carMarket × 0.02` eğilim) → varlık getirisi (`beta·m + sec + vol·gauss + haber`) → simetrik şok → konkordato/sıfırlanma → haber sonuçlandırma → yeni haber üretimi (çıktığı gün ~%25 ön fiyatlama) → geçmiş.
  - Döviz/ALTN: piyasa faktöründen bağımsız, küçük artı eğilim.
  - LRS: USD'ye ~1:1 bağlı (fiyatı USD fiyatı × (1 + küçük gürültü)); nadiren %3–10 bağ kopması, sonra yavaşça geri döner.
  - En az 25 haber şablonu, `{varlik}` ve `{sektor}` değişkenleriyle.
  - Araba piyasası: `ctx.carMarket`, `ex.lastCarMarket`'ten belirgin biçimde (≥ 0,03) farklıysa otomotiv sektörü için o gün bir "araba piyasası" haberi yazılır. Bu haber kesindir ve o gün etkilidir. Sonra `lastCarMarket` güncellenir.
- [ ] **Step 4:** `npm run test:exchange` → PASS.
- [ ] **Step 5: Commit** — `feat: borsa piyasa modeli (hava, sektor, haber, riskler)`

### Task 2: Alım-satım kuralları ve oyuna bağlama

**Files:**
- Modify: `src/game/exchange.ts` (teklif fonksiyonları)
- Modify: `src/game/state.tsx` (`EX_BUY`, `EX_SELL`, `END_DAY` sırası, `migrateSave`, `newGameState`)
- Modify: `src/types.ts` (`stats.exchangeProfit`)
- Modify: `scripts/test-exchange.ts`

**Interfaces:**
- Consumes: Task 1'deki `AssetDef` alanları, `stepExchange`, `carMarketSignal`.
- Produces:
  - `buyQuote(a: AssetDef, mid: number, amount: number): { qty: number; avgPrice: number; impactPct: number; fee: number }`
    - `amount` ₺, komisyon dahil ödenen.
  - `sellQuote(a: AssetDef, mid: number, qty: number): { proceeds: number; avgPrice: number; impactPct: number; fee: number }`
  - `stats.exchangeProfit: number`

- [ ] **Step 1: Başarısız testleri yaz:**
  - `buyQuote(ANAH, 100, 100000).avgPrice > 100` ve `sellQuote(ANAH, 100, q).avgPrice < 100`.
  - Hemen al-sat döngüsü para kaybettirir: `proceeds < 100000`.
  - Kayma: 1.000.000.000 ₺ tutarlı alımda `impactPct <= 0.20`.
  - `EX_BUY` → `EX_SELL` (fiyat %50 artırılmış) sonrası:
    - `stats.totalProfit` değişmez.
    - `stats.exchangeProfit > 0`.
    - XP farkı alım için 3, satış için 3.
    - `achievements` değişmez.
  - Kısmi satış (`fraction: 0.5`) ve 0,01 ₺ fiyatta satış NaN üretmez; kasa artar ya da aynı kalır.
  - `migrateSave` eski bir kayıtta (`exchange` yalnız prices/history/holdings, `stats.exchangeProfit` yok):
    - `exchangeProfit === 0`.
    - Holdings ve fiyatlar aynı.
    - `portfolioValue` aynı.
  - 200 gün `END_DAY`: tüm fiyatlar ≥ 0,01; geçmiş ≤ 30; `news` ≤ 10 öğe tutulur (eski haberler budanır).
- [ ] **Step 2:** `npm run test:exchange` → FAIL.
- [ ] **Step 3: Uygula.**
  - `EX_BUY` / `EX_SELL` teklif fonksiyonlarını kullanır.
  - `END_DAY`'de `stepExchange`, `applyDailyEvents`'ten **sonra** çağrılır ki aynı günün araba piyasası değişikliği görülsün. Çağrı: `stepExchange(s.exchange, { day: s.day, carMarket: carMarketSignal(s.marketModifiers, s.day) })`.
  - Mevcut `refreshExportOffers` çağrısının sırası değişmez.
  - **Ruling:** `END_DAY` içindeki diğer adımların sırası değişmez; yalnız borsa adımı taşınır.
  - Deftere: büyük hareket ve haber metinleri `kind: "olay"` olarak yazılır. Satış kaydı `"Borsa kârı"` / `"Borsa zararı"` diye yazar.
- [ ] **Step 4:** `npm test` → hepsi geçer.
- [ ] **Step 5: Commit** — `feat: borsa alim-satim farki, kayma, kar ayrimi`

### Task 3: Denge simülasyonu ve ayar

**Files:**
- Create: `scripts/test-exchange-sim.ts`
- Modify: `package.json` (`test:exchange-sim`; `npm test` zincirine ekle; süre < 60 sn)
- Modify: `src/game/exchange.ts` (yalnız parametreler)

**Interfaces:**
- Consumes: `initialExchange`, `stepExchange`, `buyQuote`, `sellQuote`, `ASSETS`.

- [ ] **Step 1: Simülasyonu yaz.**
  - `mulberry32(20261204)` tohumu kullanılır. 2.000 piyasa × 120 gün. Her piyasa `carMarket` için her gün %18 olasılıkla ±0,06–0,15 değer alır (oyundaki olay sıklığı).
  - Stratejiler spec'teki gibi:
    - Rastgele al-sat: her gün %50 al (nakdin %20'si, rastgele varlık) / %50 rastgele bir pozisyonu sat.
    - Düşeni al: günlük ≥ %10 düşen varlığa nakdin %20'si, 10 gün tut.
    - Al-tut: 12 hisseye eşit.
    - Meme: DGK, PPK, MTV'ye eşit.
    - Haber takipçisi: kesin ya da güçlü olumlu habere nakdin %20'si, sonuçlanınca sat; olumsuzda elde varsa sat.
    - Döviz/altın: USD ve ALTN yarı yarıya.
  - Hepsi `buyQuote` / `sellQuote` ile işlem yapar. 120. gün hepsi satılır.
  - Kabul tablosu ve olay sıklıkları assert edilir. Her strateji için ortalama ve %10/%50/%90 dilimleri yazdırılır.
- [ ] **Step 2:** `npm run test:exchange-sim` → büyük olasılıkla bazı satırlar FAIL. Çıktıyı oku.
- [ ] **Step 3:** Parametreleri (eğilim, oynaklık, beta, haber sıklığı/büyüklüğü, ön fiyatlama, spread, olay olasılıkları) tablo sağlanana kadar ayarla. Model yapısı değişmez. Her ayar turu ledger'a tek satır yazılır.
- [ ] **Step 4:** `npm test` → hepsi geçer (Task 1 ve 2 testleri ayardan sonra da geçmeli).
- [ ] **Step 5: Commit** — `test: borsa denge simulasyonu ve parametre ayari`

### Task 4: Borsa ekranı

**Files:**
- Modify: `src/components/Exchange.tsx`
- Modify: `src/styles.css`
- Modify: `src/components/Tour.tsx` (borsa adımı metni varsa güncelle)

**Interfaces:**
- Consumes: `ASSETS`, `REGIME_LABEL`, `buyQuote`, `sellQuote`, `portfolioValue`, `state.exchange.news`, `state.stats.exchangeProfit`.

- [ ] **Step 1: Üst kart:**
  - Portföy değeri ve kâr/zarar (orta fiyat).
  - Hava rozeti, kalan süre yaklaşık: "birkaç gün" / "1-2 hafta".
  - "Toplam borsa kârı: X ₺ (lige sayılmaz)".
- [ ] **Step 2: Haber paneli:**
  - Bugünün haberleri; güvenilirlik etiketi (kesin yeşil, güçlü sarı, söylenti gri), sonuçlananlarda ✅/❌.
  - Dokununca ilgili kart görünür alana kaydırılır.
  - Telefonda katlanabilir (varsayılan açık, en çok 5 satır).
- [ ] **Step 3: Sekmeler ve kartlar:**
  - Sekmeler: Hisse · Kripto · Döviz & Altın. Hisse sekmesinde sektör çipleri ("Tümü" + 8 sektör), yatay kaydırılabilir.
  - Kartta:
    - alış ve satış fiyatı
    - günlük değişim
    - çizgi grafik
    - sektör ve risk etiketi
    - elindeki miktar, kâr/zarar, "şimdi satarsan ≈ X ₺"
    - tutar girişi ve `buyQuote` ile "≈ N adet · ortalama F ₺"; kayma > %1 ise sarı uyarı
- [ ] **Step 4: Tarayıcıda doğrula.**
  - Geçici bir test sayfası kullanılır, commit edilmez. Sayfa elinde varlık olan ve haberleri dolu bir oyun durumu yükler.
  - Kontrol: 375×812 ve 812×375'te taşma yok, al/sat çalışıyor, haber dokunuşu kaydırıyor.
  - Sonra `npm test && npm run build`.
- [ ] **Step 5: Commit** — `feat: borsa ekrani (hava, haberler, sektorler, alis-satis fiyati)`

### Task 5: Doğrulama, inceleme, APK

- [ ] **Step 1:** `npm test`, `npm run build` → geçer.
- [ ] **Step 2:** Dalın bu plan kapsamındaki commit'leri için en yetenekli modelle bağımsız inceleme. Review Focus maddeleri istekte. Önemli bulgular RED→GREEN düzeltilir.
- [ ] **Step 3:** `npx cap sync android`, debug APK, kullanıcıya gönder. Main'e birleştirme kullanıcı onayıyla.
