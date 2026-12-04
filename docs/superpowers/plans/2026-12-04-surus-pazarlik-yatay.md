# Sürüş, Pazarlık Tuşları ve Yatay Ekran Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Telefonda sürüşü tam ekran ve eğimle oynanır yapmak, pazarlığa yüzde tuşları eklemek, oyunu yatay telefonda kullanılır kılmak.

**Architecture:** Hesaplar saf fonksiyonlardadır ve node'da test edilir: fiyat dürtme ve eğimden direksiyon. `TestDrive3D` portal ile `document.body` içinde tam ekran açılır. Yatay telefon, mevcut mobil CSS kurallarının `(max-height: 500px)` koşuluna da genişletilmesiyle çözülür.

**Tech Stack:** React 18, TypeScript, three 0.186, Vite 5, Capacitor 8, esbuild + node test betikleri.

**Spec:** `docs/superpowers/specs/2026-12-04-surus-pazarlik-yatay-design.md`

## Global Constraints

- Yeni npm paketi yok. Ekran yönü kilitlenmez.
- Yüzde tuşları: `−%20 −%10 −%5 −%3 −%1` ve `+%1 +%3 +%5 +%10 +%20`. Sonuç 1.000 ₺'ye yuvarlanır.
- Pedallar en az 88x88 px, fren solda, gaz sağda.
- Eğim: ±25° tam dönüş, ±3° ölü bölge, başlangıç eğimi sıfır sayılır. Seçim `localStorage` anahtarı `galeri-sim-steer` (`"tilt"` veya `"keys"`), dokunmatikte varsayılan `"tilt"`.
- Yatay telefon tanımı: yükseklik ≤ 500 px.
- Sürüş fiziği, arıza mantığı ve oyun durumu değişmez. Ekran metinleri Türkçe.
- Dal: `feat/surus-yatay`, `feat/3d-sehir` ucundan açılır (o iş henüz `main`de değil). `scripts/.test-buy-sur.cjs` commit'e eklenmez.

## Review Focus

1. Eğim izni reddedilir veya cihazda yön sensörü yoktur: sürüş ok tuşlarıyla oynanabilir kalmalı.
2. Sürüş sırasında telefon döndürülür: tuval yeni boyuta uymalı, pedallar ekranda kalmalı, direksiyon ters dönmemeli.
3. Pedala basılıyken parmak pedaldan kayar ya da ikinci parmak eklenir (gaz + yön): tuş takılı kalmamalı, iki pedal birlikte çalışmalı.
4. Fiyat kutusu boşken (0) yüzde tuşuna basılır: fiyat 0'ın altına düşmemeli, anlamsız değer çıkmamalı.
5. Yatay telefonda üst çubuktaki modallar (Günü Bitir, Seyahat, ☰) açılır: tıklanabilir ve ekrana sığar kalmalı.

---

### Task 1: Pazarlıkta yüzde tuşları

**Files:**
- Create: `src/components/priceNudge.ts`, `src/components/PriceNudges.tsx`
- Modify: `src/components/Market.tsx` (teklif satırı, ~363), `src/components/Customers.tsx` (fiyat satırı, ~246), `src/styles.css`, `scripts/test-hub.ts`

**Interfaces:**
- Produces: `nudgePrice(value: number, pct: number): number` (`pct` işaretli, ör. `-5`)
- Produces: `PriceNudges({ value, onChange }: { value: number; onChange: (n: number) => void })`, iki sıra `.nudges` tuşu

- [ ] **Step 1:** `git switch -c feat/surus-yatay`. Testi ekle ve başarısız olduğunu gör:

```ts
assert(nudgePrice(1_000_000, 5) === 1_050_000 && nudgePrice(1_000_000, -20) === 800_000, "yüzde uygulanır");
assert(nudgePrice(123_456, 1) === 125_000, "1.000 ₺'ye yuvarlanır");
assert(nudgePrice(0, 10) === 0 && nudgePrice(0, -10) === 0, "boş kutu boş kalır");
assert(nudgePrice(2_000, -20) === 1_000, "1.000 ₺'nin altına inmez");
```

- [ ] **Step 2:** `nudgePrice` ve `PriceNudges` yaz. Market'te teklif kutusunun, Customers'ta fiyat kutusunun hemen altına koy. Tuşlar `MoneyInput` değerini `onChange` ile günceller. Testler geçsin.
- [ ] **Step 3:** Tarayıcıda 360x740'ta iki ekranda da on tuş taşmadan görünsün; `+%10` sonrası kutudaki tutar doğru olsun.
- [ ] **Step 4:** `npm test && npm run build`; commit: `feat: pazarlikta yuzde tuslari`

### Task 2: Tam ekran sürüş, büyük pedallar, eğim direksiyonu

**Files:**
- Create: `src/components/drive/tilt.ts`
- Modify: `src/components/TestDrive3D.tsx`, `src/styles.css`, `scripts/test-hub.ts`

**Interfaces:**
- Produces: `tiltDegrees(e: { beta: number | null; gamma: number | null }, screenAngle: number): number | null` (sağa yatış pozitif). Eksen eşlemesi: açı 0 → `gamma`, 90 → `beta`, 180 → `-gamma`, 270 → `-beta`. Değer yoksa `null` döner.
- Produces: `steerFromTilt(deg: number, neutral: number): number`; sonuç −1..1, ölü bölge 3°, tam dönüş 25°.
- `TestDrive3D` dış arayüzü (`car`, `onDone`, `deliveryKm`, `homeName`) değişmez.

- [ ] **Step 1:** Testleri ekle, başarısız olduklarını gör:

```ts
assert(steerFromTilt(2, 0) === 0 && steerFromTilt(-2.9, 0) === 0, "ölü bölge");
assert(steerFromTilt(25, 0) === 1 && steerFromTilt(-40, 0) === -1, "tam dönüş ve sınır");
assert(Math.abs(steerFromTilt(14, 0) - 0.5) < 1e-9, "ölü bölgeden sonra doğrusal");
assert(steerFromTilt(30, 10) === steerFromTilt(20, 0), "başlangıç eğimi sıfır sayılır");
assert(tiltDegrees({ beta: 5, gamma: 12 }, 0) === 12 && tiltDegrees({ beta: 5, gamma: 12 }, 90) === 5, "dikey gamma, yatay beta");
assert(tiltDegrees({ beta: 5, gamma: 12 }, 180) === -12 && tiltDegrees({ beta: 5, gamma: 12 }, 270) === -5, "ters yönler");
assert(tiltDegrees({ beta: null, gamma: null }, 0) === null, "sensör yoksa null");
```

- [ ] **Step 2:** `tilt.ts` yaz, testler geçsin.
- [ ] **Step 3:** `TestDrive3D` görünümünü `createPortal` ile `document.body` içine `.drive-full` olarak taşı.
  - Katman: `position: fixed; inset: 0; z-index: 260`.
  - Tuval tüm alanı kaplar; mevcut `ResizeObserver` boyutu izler.
  - Üst şeritte hız, km veya süre, motor sıcaklığı, "Eğim / Tuş" düğmesi ve test sürüşündeyse "Sürüşü Bitir" yer alır.
  - Sürüş notları sağ üstte en fazla 3 baloncuk olarak görünür.
  - Pedallar alt köşelerde: fren solda, gaz sağda. Tuş modunda ok tuşları pedalların iç yanında durur.
  - Dikey ekranda "daha rahat sürüş için telefonu yan çevir" ipucu 4 sn görünür.
  - Market'teki başlıklar yerinde kalabilir, sürüş zaten üstte açılır.
- [ ] **Step 4:** Direksiyonu bağla.
  - Klavye veya ok tuşu basılıysa onlar geçerlidir.
  - Aksi hâlde eğim modunda `targetVx = steerFromTilt(...) * 5.2 * grip`.
  - `deviceorientation` dinleyicisi ilk geçerli okumada `neutral` değerini alır.
  - iPhone'da `DeviceOrientationEvent.requestPermission` var ise ilk dokunuşta istenir. Reddedilirse veya 1,5 sn içinde veri gelmezse tuş moduna geçilir ve kısa bir uyarı gösterilir.
  - Seçim `galeri-sim-steer` anahtarına yazılır.
- [ ] **Step 5:** Tarayıcıda 375x812 ve 812x375'te pedallar görünür ve en az 88 px olsun. Konsoldan `deviceorientation` olayı göndererek araç sağa ve sola gitsin. İki parmak (pointer) aynı anda çalışsın. Test sürüşü ve teslimat sürüşü baştan sona bitsin.
- [ ] **Step 6:** `npm test && npm run build`; commit: `feat: tam ekran surus, buyuk pedallar ve egimle direksiyon`

### Task 3: Yatay telefon düzeni

**Files:**
- Modify: `src/styles.css`, `src/components/Market.tsx`, `src/components/Customers.tsx`

**Interfaces:**
- Consumes: `PriceNudges` (Task 1)

- [ ] **Step 1:** `styles.css` içindeki `@media (max-width: 640px)` bloklarını `@media (max-width: 640px), (max-height: 500px)` yap (☰ menüsü, tek satır üst çubuk, `only-m`). `max-width: 380px` bloğuna dokunma.
- [ ] **Step 2:** `@media (max-height: 500px)` ile alt tuş çubuğunu ve `.screen-overlay` üst boşluğunu küçült; `.screen-card` yüksekliği `calc(100% - 56px)` olsun.
- [ ] **Step 3:** Pazarlık bölümlerini `.nego-layout` içine al: sohbet + fiyat satırı + `PriceNudges`. `@media (orientation: landscape) and (max-height: 500px)` ile iki sütun olsun: solda sohbet, sağda fiyat ve tuşlar.
- [ ] **Step 4:** Tarayıcıda 812x375 ve 740x360'ta doğrula.
  - Üst çubuk tek satır ve ≤ 60 px.
  - Açılan ekran en az 260 px yükseklikte.
  - Pazarlık iki sütun.
  - Günü Bitir, Seyahat ve ☰ pencereleri açılıp kapanıyor.
  - 1280x800 değişmemiş.
- [ ] **Step 5:** `npm test && npm run build`; commit: `feat: yatay telefon duzeni`

### Task 4: Son doğrulama ve APK

- [ ] **Step 1:** `npm test && npm run build`. Review Focus maddelerini tarayıcıda tek tek dene.
- [ ] **Step 2:** `npx cap sync android`, ardından `android/` içinde `java -classpath gradle\wrapper\gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain assembleDebug` (JAVA_HOME `.tooling/jdk-21.0.11+10`). Eğim yönü ve hassasiyeti kullanıcı telefonda deneyene kadar "doğrulanmadı" sayılır.
