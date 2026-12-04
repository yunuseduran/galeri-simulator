# İlan, Satış Danışmanı ve Araç Bozdurma — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- Müşteri yalnız ilandaki araca gelir. İlan fiyatı müşteri sayısını ve ödeme tavanını belirler.
- Pazarlıkta ilan fiyatı görünür.
- Satış danışmanı kendi başına ilan fiyatından satar.
- Galeriye aracını satmaya gelen satıcılar olur.

**Architecture:**
- `OwnedCar.listed` ve `Listing.walkIn` alanları eklenir.
- Müşteri üretimi (`customers.ts`) ilan fiyatı oranına göre ağırlıklı seçim yapar ve tavan uygular.
- `state.tsx`'te müşteri satışı ortak `completeSale` yardımcısına çıkarılır. Danışman satışı ve gelen satıcı üretimi `END_DAY`'e eklenir.
- Arayüz: galeri kartında ilan düğmesi, pazarlıkta ilan fiyatı çubuğu ve uyarı, Müşteriler sekmesinde "Aracını satmaya gelenler".

**Tech Stack:** React 18 + TypeScript, esbuild ile Node testleri.

**Spec:** `docs/superpowers/specs/2026-12-04-ilan-danisman-bozdurma-design.md`

## Global Constraints

- **Fiyat oranı** = `askingPrice / perceivedValue(car, marketModifiers, day)`.
- **Gelme ağırlığı:**

  | Oran | Ağırlık |
  |---|---|
  | ≤ 0,95 | 1,3 |
  | ≤ 1,10 | 1,0 |
  | ≤ 1,20 | 0,6 |
  | ≤ 1,35 | 0,25 |
  | > 1,35 | 0,05 |

  Günlük üst sınırlar aynı kalır: en çok 4 araç sayılır, günde en çok 5 müşteri.
- **Müşteri tavanı:**
  - `maxPay = min(maxPay, askingPrice)`. Oluşurken **ve** anlaşma anında uygulanır.
  - İlan < algılanan değer ise `maxPay = askingPrice` ve açılış teklifi ilanın %90–97'si.
  - Aksi halde `openingOffer = min(openingOffer, askingPrice × 0,97)`.
- **Danışman:**
  - Günde en çok 1 satış, ilan fiyatından, %2 prim.
  - Satış olasılığı `DANISMAN_BASE × fiyatÇarpanı`. Fiyat çarpanı: oran ≤ 1,10 → 1, ≤ 1,20 → 0,5, ≤ 1,35 → 0,15, daha yüksek → 0.
  - Satmadığı araçlar: ilanda olmayan, satılamayan (nakliye ya da kira), davalı, hukuki sorunlu, atölyede işi süren.
  - Prim aracın `totalSpent`'ine eklenir.
- **Gelen satıcı:**
  - Gün sonunda %30, itibar > 70 ise %40 olasılıkla gelir. Aynı anda en çok 2.
  - İlan alanları: `walkIn: true`, `cityPlate = homeCity`, `expiresDay = day + 1..2`.
  - `honest` olasılığı normal ilandan düşük; satıcıların yarısının `sellerMood` değeri `"acil"`.
  - Genel ilan üst sınırına sayılmaz. `uploadable()` bu ilanları korur.
  - Görüşme ve alım yalnız oyuncu kendi ilindeyken yapılır.
- **Eski kayıt:** `listed` eksikse `true` olur. Yeni alınan araçlar (BUY, mezat) `listed: false` gelir.
- **Kabul ölçütleri** (spec):
  - Danışman, varsayılan fiyatlı (+%8) 4 araçla haftada 1–3 araç satar. Fiyat değerin %40 üstündeyse hiç satmaz.
  - Fiyat değerin %40 üstündeki araca gelen müşteri, değerindeki araca gelenin %15'inden az olur.
  - Varsayılan fiyatta günlük müşteri sayısı bugünküyle aynıdır (±%10).
  - Gelen satıcı: 100 günde 25–45.

## Review Focus

1. **Fiyat düşürme:** müşteri geldikten sonra ilan fiyatı düşürülünce anlaşma yeni fiyatı aşmaz (`CUSTOMER_DEAL` tavanı).
2. **Uyarının bağlamı:** fiyat kutusuna yazılan ve kabul edilecek teklif ikisi de ilanla karşılaştırılır. Senetli satışta da uyarı görünür.
3. **Kendi ilinde değilken:** gelen satıcının kartında görüşme ve alım kapalıdır, reducer da reddeder. İlan süresi dolunca satıcı kaybolur.
4. **Davalı ya da hukuki sorunlu araç:** "İlana koy" görünür ama ilandaki davalı araca müşteri gelmez, danışman da satmaz.
5. **Galeri doluyken:** gelen satıcıdan alım reddedilir ve kartta "Galeride yer yok" yazar.

---

### Task 1: İlan durumu ve müşteri üretimi

**Files:**
- Modify: `src/types.ts` (`OwnedCar.listed?: boolean`)
- Modify: `src/game/customers.ts` (`priceRatio`, `arrivalWeight`, ağırlıklı seçim, tavan)
- Modify: `src/game/state.tsx` (`SET_LISTED` aksiyonu, BUY ve mezatta `listed: false`, `CUSTOMER_DEAL` tavanı, `migrateSave`)
- Create: `scripts/test-listing.ts`
- Modify: `package.json` (`test:listing`, `npm test` zinciri)

**Interfaces:**
- Produces:
  - `priceRatio(state: GameState, o: OwnedCar): number`
  - `arrivalWeight(ratio: number): number`
  - `customerCap(state: GameState, o: OwnedCar): number`: anlaşma anındaki tavan; ilan < değer ise `askingPrice`, değilse `askingPrice`. Her durumda tavan `askingPrice`'tır, fark yalnız oluşturmadadır.
  - Aksiyon `{ type: "SET_LISTED"; carId: string; listed: boolean }`

- [ ] **Step 1: Başarısız testleri yaz** (`scripts/test-listing.ts`):
  - Hiçbir araç ilanda değilken 50 gün `dailyCustomers` sonucu boştur.
  - İlana konunca müşteri gelir.
  - **Fiyat etkisi:** iki aynı araç; biri `askingPrice = değer × 1,40`, diğeri `değer × 1,0`. 2.000 günlük `dailyCustomers` örneklemesinde pahalıya gelen müşteri < ucuza gelenin %15'i.
  - **Varsayılan fiyat:** `değer × 1,08` fiyatlı 4 araçlık galeride ortalama günlük müşteri sayısı, aynı galerinin bugünkü formülüyle hesaplanan ortalamasının ±%10'u içinde. Bugünkü formül: `min(4,n)·0,8·çarpanlar`, beklenen değer.
  - **Tavan:** `generateCustomer` için 1.000 örnekte `maxPay <= askingPrice` ve `openingOffer <= askingPrice × 0,97`.
  - **Ucuz ilan:** ilan < değer ise `maxPay === askingPrice` ve açılış ilanın %90–97'si.
  - **Anlaşma anında tavan:** müşteri geldikten sonra `askingPrice` yarıya düşürülür. `CUSTOMER_DEAL` eski yüksek fiyatla gönderilirse kasa `askingPrice` kadar artar, fazlası değil.
  - **Alım ve eski kayıt:**
    - BUY ile alınan araç `listed === false`.
    - `listed` alanı olmayan eski kayıtta `migrateSave` sonrası `listed === true`.
    - `SET_LISTED` çalışır.
- [ ] **Step 2:** `npm run test:listing` → FAIL.
- [ ] **Step 3: Uygula.**
  - `dailyCustomers`: yalnız `o.listed` araçlar. Kaç müşteri geleceği bugünkü formülle; ancak `min(4, n)` yerine ilandaki araçların ağırlık toplamı (en çok 4) kullanılır. Her müşterinin aracı ağırlığa göre seçilir.
  - `generateCustomer`: tavan ve ucuz ilan kuralları.
  - `CUSTOMER_DEAL`: `action.price` önce `min(action.price, o.askingPrice)` ile sınırlanır. **Ruling:** oyuncu ilan fiyatının üstünde pazarlıkla anlaşsa bile müşteri ilandan fazla ödemez.
- [ ] **Step 4:** `npm test` → hepsi geçer.
- [ ] **Step 5: Commit** — `feat: ilan durumu, fiyata gore musteri akisi ve ilan tavani`

### Task 2: Ortak satış yardımcısı ve danışman satışı

**Files:**
- Modify: `src/game/state.tsx` (`completeSale` çıkarımı, `END_DAY` danışman adımı)
- Modify: `src/types.ts` (`STAFF_DEFS.danisman.desc`)
- Modify: `scripts/test-listing.ts`

**Interfaces:**
- Consumes: Task 1'deki `priceRatio`.
- Produces:
  - `function completeSale(s: GameState, oi: number, price: number, opts: { buyerName: string; senet?: 4 | 8 | 12; via: "musteri" | "danisman"; buyerStyle?: CustomerStyle }): void`
    - Bugünkü `CUSTOMER_DEAL` gövdesinin para, istatistik, itibar, gizli arıza, hukuki dava, log, XP ve başarım kısmı.
  - `export const DANISMAN_BASE` (başlangıç 0,30; simülasyonla ayarlanır)
  - `danismanSaleChance(ratio: number): number`

- [ ] **Step 1: Başarısız testleri yaz:**
  - **Kabul ölçütü:** danışmanlı, varsayılan fiyatlı 4 araçlık galeri. 4 hafta `END_DAY`, her satılan aracın yerine aynı tip bir araç ilana eklenir; 200 tekrar. Haftalık ortalama satış 1–3.
  - Fiyat `değer × 1,40` iken 4 haftada 0 satış.
  - **Hukuki sorun:** `legal` taşıyan araç hiç satılmaz.
  - **Atölye:** işi süren araç o gün satılmaz.
  - **Prim:** satışta `totalSpent` %2 prim kadar artar, kasa `askingPrice` kadar artar. Kâr istatistiği `price − totalSpent (prim dahil)`.
  - **Diğer müşteriler:** danışman satışından sonra o araca bakan müşteriler kalkar.
  - **Davranış korunur:** `CUSTOMER_DEAL`, `completeSale`'e çıkarıldıktan sonra mevcut `test-legal-senet` ve `test-nego` testleri değişmeden geçer.
- [ ] **Step 2:** `npm run test:listing` → FAIL.
- [ ] **Step 3: Uygula.**
  - `completeSale` çıkarılır, `CUSTOMER_DEAL` onu çağırır.
  - `END_DAY`, müşteri üretiminden **önce**: danışman varsa uygun ilanlı araçları karıştırır ve ilk başarılı olasılıkta `completeSale(..., via: "danisman")`. Prim, maliyete eklenir ve log'a yazılır.
  - `DANISMAN_BASE` kabul ölçütü tutana kadar ayarlanır; her ayar ledger'a.
  - Danışman açıklaması: "Galeriye daha fazla müşteri gelir; ilandaki makul fiyatlı araçları kendisi ilan fiyatından satar (%2 prim)."
- [ ] **Step 4:** `npm test` → hepsi geçer.
- [ ] **Step 5: Commit** — `feat: satis danismani ilan fiyatindan kendi satar`

### Task 3: Araç bozdurmaya gelen satıcı

**Files:**
- Modify: `src/types.ts` (`Listing.walkIn?: boolean`)
- Modify: `src/game/carFactory.ts` (`generateWalkIn(day, homeCity)`)
- Modify: `src/game/state.tsx` (`END_DAY` üretim, BUY guard, `stockListings` sayımı)
- Modify: `src/game/cloudLogic.ts` (`uploadable` walkIn'leri korur)
- Modify: `scripts/test-listing.ts`, `scripts/test-cloud-logic.ts`

**Interfaces:**
- Produces:
  - `generateWalkIn(day: number, homeCity: number): Listing`
  - `walkInChance(reputation: number): number` (0,30 ya da 0,40)

- [ ] **Step 1: Başarısız testleri yaz:**
  - **Sıklık:** 100 gün `END_DAY` (200 tekrar) → ortalama gelen satıcı 25–45; hiçbir gün 2'den fazla bekleyen yok.
  - **İlanın biçimi:**
    - `walkIn` ilanı `cityPlate === homeCity` ve `expiresDay - day ∈ {1, 2}`.
    - Ruh hallerinin yaklaşık yarısı `"acil"` (1.000 örnekte %35–65).
    - `honest` oranı `generateListing`'den düşük.
  - **Alım:**
    - Oyuncu kendi ilindeyken BUY: nakliye 0, `inTransitUntilDay` yok, `listed === false`.
    - Başka ildeyken walkIn BUY reddedilir (state aynı döner).
  - **Bulut:** `uploadable()` sonucu yalnız walkIn ilanları içerir.
  - **Sınır:** `stockListings` walkIn ilanlarını üst sınıra saymaz.
- [ ] **Step 2:** `npm test` → yeni testler FAIL.
- [ ] **Step 3: Uygula.**
  - `END_DAY`'de ilan budamasından sonra üretim yapılır ve log yazılır: "🚗 {ad}, {yıl marka model} aracını satmak için galerinize geldi."
  - BUY: `l.walkIn && s.currentCity !== s.homeCity` → reddet.
- [ ] **Step 4:** `npm test` → hepsi geçer.
- [ ] **Step 5: Commit** — `feat: galeriye aracini satmaya gelen musteriler`

### Task 4: Arayüz

**Files:**
- Modify: `src/components/Showroom.tsx` (ilan düğmesi ve ilan rozeti)
- Modify: `src/components/Customers.tsx` (ilan fiyatı satırı, çubuk, uyarı, "Aracını satmaya gelenler" bölümü)
- Modify: `src/components/Market.tsx` ("Galerinde" etiketi; walkIn kartında il şartı)
- Modify: `src/components/Tour.tsx` (müşteri adımı metninde ilan)
- Modify: `src/styles.css`

**Interfaces:**
- Consumes: `SET_LISTED`, `priceRatio`, `Listing.walkIn`, `OwnedCar.listed`.

- [ ] **Step 1: Galeri kartı.**
  - Fiyat alanının yanında "📢 İlana koy" düğmesi (ilanda değilse) ya da "📢 İlanda · İlandan kaldır".
  - Fiyat oranına göre küçük ipucu: "uygun fiyat — çok müşteri" / "piyasa fiyatı" / "pahalı — az müşteri" / "çok pahalı — müşteri gelmez".
- [ ] **Step 2: Pazarlık penceresi.**
  - Üstte "📢 İlan fiyatı: X ₺".
  - Fiyat kutusunun altında çubuk: ilan fiyatı işareti ve müşterinin son teklifi işareti.
  - Girilen fiyat ya da kabul edilecek teklif ilanın altındaysa sarı uyarı: "⚠️ İlan fiyatının %Y altındasın (Z ₺ eksik)".
  - Kabul düğmesinde fark yazar. Anlaşma sonrası ödeme seçeneklerinde de aynı uyarı görünür.
- [ ] **Step 3: Gelen satıcılar.**
  - Müşteriler sekmesinin üstünde "🚗 Aracını satmaya gelenler" bölümü.
  - Kartta: araç, istenen fiyat, ruh hali, kalan süre ve "İncele / Pazarlık" düğmesi. Düğme Market'teki ilan detayını aynı bileşenle açar.
  - Kendi ilinde değilse: "Galerine dönünce görüşebilirsin". Galeri doluysa: "Galeride yer yok".
  - Market'te walkIn ilanlarında "🏠 Galerinde" etiketi.
- [ ] **Step 4: Tarayıcıda doğrula.**
  - Geçici, commit edilmeyen bir test sayfası kullanılır: ilanlı ve ilansız araçlar, iki gelen satıcı ve bir müşteri yüklenir.
  - Kontroller:
    - ilana koyma çalışıyor,
    - pazarlıkta ilanın altında uyarı çıkıyor,
    - gelen satıcı kartından alım yapılabiliyor,
    - 375×812 ve 812×375'te taşma yok.
  - Sonra `npm test && npm run build`.
- [ ] **Step 5: Commit** — `feat: ilan dugmesi, pazarlikta ilan fiyati, gelen saticilar ekrani`

### Task 5: Doğrulama, inceleme, APK

- [ ] **Step 1:** `npm test` ve `npm run build` → geçer.
- [ ] **Step 2:** Bu planın commit'leri için en yetenekli modelle bağımsız inceleme. Review Focus maddeleri istekte olur. Önemli bulgular RED→GREEN düzeltilir.
- [ ] **Step 3:** `npx cap sync android`, debug APK, kullanıcıya gönder. Main'e birleştirme kullanıcı onayıyla.
