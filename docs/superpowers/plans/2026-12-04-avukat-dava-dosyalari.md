# Avukat Dava Dosyaları Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sorunlu araç, gecikmiş senet ve müşteri davasını; delil toplama, duruşma ve kararlı, avukat karakterli dava dosyalarına çevirmek.

**Architecture:**
- Kurallar `src/game/cases.ts` içinde saf fonksiyonlardır ve rastgelelik dışarıdan verilir (`rand: () => number`), böylece testler belirlenimlidir.
- Metin şablonları `src/game/caseTemplates.ts`.
- Reducer (`state.tsx`) yeni aksiyonları bu fonksiyonlara yönlendirir. `END_DAY` dosya açar, takvimi dondurur, gıyabi kaybı işler.
- Arayüz `src/components/Lawyer.tsx` ve `src/components/legal/*`.

**Tech Stack:** React 18 + TS, reducer tabanlı oyun durumu, esbuild + node test betikleri.

**Spec:** `docs/superpowers/specs/2026-12-04-avukat-dava-dosyalari-design.md`

## Global Constraints

- **Dosya sınırı:** aynı anda en çok 3 açık dosya. Fazlası "kısa yol"dur: bugünkü `LEGAL_SETTLE`/`LEGAL_SUE`/3 günlük icra süresi, `SENET_NOTICE`/`SENET_SUE`, anında müşteri cezası. Bu aksiyonlar yalnız dosyası olmayan kalemler için çalışır.
- **Duruşma:** türe göre açılıştan 2-4 gün sonra. Aynı güne düşen duruşma bir gün kaydırılır. Erteleme yalnız duruşma günü ve bir kez, +2 gün.
- **Gıyabi kayıp:** yalnız duruşma günü `END_DAY` ile geçilirse. Bir gün önce ve o sabah defter uyarısı çıkar; Günü Bitir penceresi açık duruşmayı hatırlatır.
- **Deliller:**
  - Yalnız oyun saati harcar (1-8). Saat 24'ü aşacaksa o gün toplanamaz.
  - Maliyet 0-15.000 ₺; kadrolu avukat varsa yarı fiyat (`legalCost`).
  - Bazı deliller avukat ister. Bir delil bir kez toplanır.
- **Kazanma olasılığı:** dosya gücüne göre %15-%90, duruşma seçimiyle ±%10. Uzlaşma her zaman kesin sonuç verir.
- **Ekonomi:**
  - **Araç:** uzlaşma `settleCost`'un %60-140'ı (güç düştükçe pahalı). Kaybedince araç icraya gider. Dosyası açık araç satılamaz, toptancıya ve ihracata verilemez. "Erken uzlaş" her an kullanılabilir.
  - **Senet:**
    - Dosya açıkken taksit takvimi durur (kaçırma sayılmaz, 3 kaçırmada batık olmaz).
    - "İhtarname" bir delildir; iyi sonuçlanırsa gecikmiş taksit ödenir.
    - Kazanınca kalanın %80-100'ü, uzlaşmada %50-80'i tahsil edilir. Kaybedince batık.
    - Gecikmemiş senede erken icra kaldırılır.
  - **Müşteri:**
    - Satışta −8 itibar kalır.
    - Dava satıştan 1-3 gün sonra açılır.
    - Ceza bugünkünün (%12 avukatlı / %25) %50-130'u; kazanınca en az %40'ı.
- **Avukat deneyimi:** `lawyerXp` = kazanılan dosya sayısı; seviye = `min(5, 1 + floor(xp/4))`. İyi delil olasılığına seviye başına +%3 eklenir.
- **Kayıt:** sürüm değişmez. `migrateSave` `cases: []`, `lawyerXp: 0` doldurur. Eski `legal`+`legalDeadline` araçlar ve `gecikmis` senetler (3 sınırına kadar) dosyaya çevrilir.
- Masraflar bugünkü gibi `totalSpent`'e ve `stats.totalProfit`'e yazılır. Ekran metinleri Türkçe.
- **Dal:** `feat/avukat`. `main`'e yalnız kullanıcı telefonda onaylayınca alınır (Vercel otomatik yayınlar).

## Review Focus

1. Açık dosyalı senet, takvim donmuşken dosya kapanınca (kazanç/uzlaşma/kayıp) doğru duruma geçmeli. Taksit geri başlarsa çift tahsilat olmamalı (Task 2).
2. Duruşma günü saat 24'teyken oyuncu yine duruşmaya girebilmeli; gıyabi kayıp haksız tetiklenmemeli (Task 2).
3. 4. sorun geldiğinde kısa yol çalışmalı ve açık 3 dosyayı bozmamalı (Task 2).
4. Eski kayıtta 5 hukuki sorunlu araç varsa ilk 3'ü dosya, kalanı kısa yol olmalı; oyun açılmalı (Task 2).
5. Dosyası açık araç için müşteri ve atölye işleri: satış teklifi verilemez, atölye işi sürebilir (Task 2, 3).

---

### Task 1: Kurallar ve şablonlar (saf)

**Files:**
- Create: `src/game/cases.ts`, `src/game/caseTemplates.ts`, `scripts/test-cases.ts`
- Modify: `src/types.ts` (`LegalCase`, `CaseKind`, `CaseStatus`, `GameState.cases`, `GameState.lawyerXp`), `package.json` (`test:cases`, `npm test` zincirine)

**Interfaces:**
- **types.ts:**
  - `type CaseKind = "arac" | "senet" | "musteri"`
  - `type CaseStatus = "acik" | "kazanildi" | "kaybedildi" | "uzlasildi"`
  - `interface LegalCase { id; kind; sub: string; carId?: string; noteId?: string; customerName?: string; templateId: string; vars: Record<string,string|number>; openedDay; hearingDay; postponed: boolean; evidence: Record<string,"iyi"|"bos"|"ters">; strength: number; baseAmount: number; status: CaseStatus; outcomeText?: string; closedDay?: number }`
- **cases.ts:**
  - `MAX_OPEN_CASES = 3`
  - `openCases(s): LegalCase[]`
  - `canOpenCase(s): boolean`
  - `hearingDayFor(s, kind): number`: 2/3/4 gün; çakışırsa +1.
  - `newCarCase(s, carId, rand): LegalCase`
  - `newNoteCase(s, noteId, rand): LegalCase`
  - `newCustomerCase(s, carLabel, customerName, baseFine, day, rand): LegalCase`
  - `evidenceOptions(s, c): EvidenceOption[]`, `EvidenceOption = { id; label; hours; cost; needsLawyer; available: boolean; reason?: string }`
  - `collectEvidence(s, c, evidenceId, rand): { case: LegalCase; result: "iyi"|"bos"|"ters"; text; hours; cost }`
  - `winChance(c, choiceId): number`
  - `hearingChoices(c): { id: "itiraz"|"uzlas"|"ertele"; label; available }[]`
  - `settlementAmount(s, c): number`: araç ve müşteri için ödenen, senet için tahsil edilen.
  - `resolveHearing(s, c, choiceId, rand): { status; money: number; reputation: number; text }`: `money` oyuncuya göre işaretli.
  - `lawyerLevel(s): number`
  - `lawyerAdvice(s, c, rand): string`

- [ ] **Step 1:** `scripts/test-cases.ts` yaz (`test-exchange.ts` kalıbı, `newGameState` + elle kurulan araç/senet; `rand` sabit diziden döner). İddialar:
  - Açılış: `canOpenCase` 3 açık dosyada false. `hearingDayFor` çakışmayı kaydırır.
  - Deliller:
    - Avukatsızken avukat isteyen delil `available:false`.
    - Saat yetmeyince `available:false`.
    - Toplanmış delil tekrar sunulmaz.
    - `rand=0` iyi sonuç ve gücü artırır; `rand=0.99` ters ve azaltır. Güç 0-100 arası kalır.
  - Kazanma olasılığı: `winChance` güç 0'da ≥0.15 ve ≤0.25; güç 100'de ≤0.90; "itiraz" ile fark ≤0.10.
  - Uzlaşma:
    - Uzlaşma kesin sonuç verir.
    - Araç uzlaşması `settleCost`'un 0.6-1.4 katı ve güç arttıkça azalır.
    - Senet uzlaşması kalanın 0.5-0.8'i.
  - Müşteri davası: kazanınca ceza ≥ baz × 0.4; kaybedince ≤ baz × 1.3.
  - Erteleme: duruşma günü değilse ya da daha önce ertelendiyse sunulmaz.
  - Avukat: `lawyerLevel` 0 xp → 1, 16 xp → 5, 40 xp → 5.
  - Şablonlar: her tür için ≥3 şablon; her delil sonucunun metni boş değil ve `{...}` yer tutucusu kalmamış.
- [ ] **Step 2:** Çalıştır, başarısız olduğunu gör.
- [ ] **Step 3:** `caseTemplates.ts` ve `cases.ts` yaz, testler geçsin.
- [ ] **Step 4:** Commit: `feat: dava dosyasi kurallari ve sablonlari`

### Task 2: Oyun durumuna bağlama

**Files:**
- Modify: `src/game/state.tsx` (aksiyonlar, BUY, CUSTOMER_DEAL, WHOLESALE, EXPORT_SELL, END_DAY, migrateSave, newGameState), `scripts/test-legal-senet.ts`, `scripts/test-cases.ts`

**Interfaces:**
- **Yeni aksiyonlar:**
  - `{ type: "CASE_EVIDENCE"; caseId: string; evidenceId: string }`
  - `{ type: "CASE_HEARING"; caseId: string; choice: "itiraz" | "uzlas" | "ertele" }`
  - `{ type: "CASE_SETTLE_EARLY"; caseId: string }`
- **Kısa yol uygunluğu:** `hasCase(s, { carId?, noteId? }): boolean`. Eski aksiyonlar dosyası olan kalem için `state`'i değiştirmeden döner.

- [ ] **Step 1:** Testler ekle, başarısız olduklarını gör.
  - **Araç:**
    - Hacizli ilanı (sorgusuz) BUY → dosya açılır, `legalDeadline` yok.
    - Aynı araç WHOLESALE ve müşteriye satış reddedilir.
    - CASE_SETTLE_EARLY → sorun kalkar, para düşer.
  - **Senet:**
    - Gecikmeye düşen senet (risk 1) → dosya açılır.
    - Sonraki 3 END_DAY'de `missed` artmaz, batık olmaz.
    - Kazanınca senet `tamam`, uzlaşınca `tamam`, kaybedince `zarar`.
  - **Müşteri:** sorunlu aracı (3 dosya doluyken ya da kısa yol çözümü sonrası) satınca 1-3 gün içinde müşteri dosyası açılır; satışta −8 itibar.
  - **Duruşma:**
    - Duruşma günü END_DAY → gıyabi `kaybedildi`, araç icra.
    - Duruşma günü saat 24'te CASE_HEARING kabul edilir.
    - CASE_HEARING "ertele" bir kez çalışır.
    - Saat yetmezken CASE_EVIDENCE reddedilir; geçerlide saat ilerler, masraf düşer.
  - **Kısa yol:** 3 dosya açıkken 4. hacizli araç → eski 3 günlük süre ve `LEGAL_SETTLE` çalışır.
  - **Eski kayıt:** 5 hacizli araçlı kayıt `migrateSave` → 3 dosya, 2 eski süre.
  - **Sınırlar:** en iyi dava sonucu, kayıt denetiminin gün içi servet artışı sınırını aşmaz (`wealth` artışı ≤ 4.000.000 ₺).
- [ ] **Step 2:** `state.tsx` değişikliklerini yap.
  - Eski testlerde yeni akışa uymayanları (3 gecikmede batık, 3 günde icra, anında müşteri cezası, erken icra) yeni davranışa göre güncelle; kısa yol testlerini "3 dosya dolu" kurulumuyla koru.
  - `npm test` geçsin.
- [ ] **Step 3:** Commit: `feat: dava dosyalarini oyuna bagla`

### Task 3: Arayüz

**Files:**
- Modify: `src/components/Lawyer.tsx`, `src/App.tsx` (Avukat rozeti), `src/components/TopBar.tsx` (Günü Bitir uyarısı), `src/components/Tour.tsx` (avukat adımı metni), `src/styles.css`
- Create: `src/components/legal/CaseDetail.tsx`, `src/components/legal/Hearing.tsx`

**Interfaces:**
- Consumes: Task 1 ve 2'deki tüm fonksiyonlar ve aksiyonlar.

- [ ] **Step 1:** Avukat paneli.
  - Üstte avukat kartı (ad, seviye yıldızları, tavsiye) ya da "kadrolu avukat yok" bilgisi.
  - Sonra "Bugün/yarın duruşma", açık dosyalar (tür, karşı taraf, duruşmaya kalan gün, güç çubuğu), kısa yol kalemleri (bugünkü kartlar) ve kapanmış son 10 dosya.
- [ ] **Step 2:** `CaseDetail`.
  - Açılış metni, güç çubuğu, delil listesi (saat, maliyet, avukat şartı, toplandıysa sonuç metni), avukat balonu.
  - "Erken uzlaş" (araç ve senet), duruşma günü "⚖️ Duruşmaya gir".
- [ ] **Step 3:** `Hearing`.
  - Hâkimin açılış cümlesi, seçimler (her birinin tahmini etkisi avukat seviyesi ≥3 ise gösterilir), karar ekranı.
  - Kazanınca konfeti (mevcut `burst`), kaybedince toast.
- [ ] **Step 4:** Avukat rozeti = bugün ya da yarın duruşması olan dosya sayısı (yoksa açık dosya sayısı). Günü Bitir penceresinde bugün duruşma varsa kırmızı uyarı.
- [ ] **Step 5:** Tarayıcıda her türden bir dosya baştan sona oynanır (test için durum `LOAD_SAVE` ile hazırlanır); 375x812 ve 812x375. `npm test && npm run build`; commit: `feat: avukat dava dosyasi ekranlari`

### Task 4: Doğrulama ve APK

- [ ] **Step 1:** `npm test`, `npm run build`, `npx cap sync android`, APK derlemesi.
- [ ] **Step 2:** Bağımsız inceleme; önemli bulgular test önce düzeltilir.
- [ ] **Step 3:** APK kullanıcıya gönderilir. `main`'e alma ve Vercel yayını kullanıcı onayıyla.
