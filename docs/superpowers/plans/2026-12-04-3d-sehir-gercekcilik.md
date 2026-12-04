# 3D Şehir Gerçekçilik (Aşama 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ana ekrandaki 3D şehri hazır CC0 modellerle gerçekçi, telefonda akıcı ve dikey ekrana uygun hale getirmek.

**Architecture:** `src/components/Hub3D.tsx` bir React kabuğu olarak kalır; sahne kodu `src/components/hub3d/` altına sorumluluğa göre bölünür. Saf kararlar (kamera, çizim durdurma, kalite düşürme) three.js sahnesinden ayrı fonksiyonlardır ve node'da test edilir. Modeller `public/models/` altından yüklenir; yüklenemeyen her model için bugünkü basit şekil kullanılır.

**Tech Stack:** React 18, TypeScript, three 0.186 (GLTFLoader, SkeletonUtils), Vite 5, Capacitor 8, esbuild + node test betikleri.

**Spec:** `docs/superpowers/specs/2026-12-04-3d-sehir-gercekcilik-design.md`

## Global Constraints

- Orta seviye Android telefonda en az 30 kare/sn, hedef 60.
- Modellerin uygulamaya eklediği boyut (`public/models/` toplamı) 5 MB'ın altında.
- Yalnızca ticari kullanıma açık (CC0) dosyalar; kaynak ve lisans `public/models/LICENSES.md` içinde.
- **Her indirmeden önce** dosya adı, kaynak ve boyut kullanıcıya sorulur, açık onay beklenir.
- glTF/GLB bulunamazsa durulur ve seçenekler kullanıcıya götürülür.
- Modeller uygulamayla paketlenir; çalışma anında internet gerekmez.
- `Hub3D` dış arayüzü korunur: `onOpen(panel, facility?)`, `Hub3DHandle.flyTo(target)`, `PanelKey`, `FlyTarget`.
- Oyun mantığı, denge ve kayıt biçimi değişmez (`src/game/`, `src/types.ts` dokunulmaz). Test sürüşü ve sekme sahneleri değişmez.
- Rakibin adı, görselleri veya tasarımı kopyalanmaz. Ekran metinleri Türkçe.
- Çalışma dalı `feat/3d-sehir`. `scripts/.test-buy-sur.cjs` üretilmiş dosyadır, commit'e eklenmez.

## Dosya yapısı

| Dosya | Sorumluluk |
|---|---|
| `src/components/Hub3D.tsx` | React kabuğu, sahne kurulumu, ana döngü |
| `src/components/hub3d/layout.ts` | `LOTS`, renkler, adlar, tipler |
| `src/components/hub3d/camera.ts` | kamera hazır konumları |
| `src/components/hub3d/render-policy.ts` | çizim durdurma ve kalite kararları (saf) |
| `src/components/hub3d/models.ts` | model listesi, yükleme, kopyalama |
| `src/components/hub3d/fallbacks.ts` | basit şekil araba/insan |
| `src/components/hub3d/labels.ts` | tabela etiketleri |
| `src/components/hub3d/buildings.ts` | tesisler, sabit yapılar, boş arsa |
| `src/components/hub3d/environment.ts` | zemin, yol, çevre, ışık |
| `src/components/hub3d/actors.ts` | trafik, yayalar, efektler, pompa döngüsü |
| `src/components/hub3d/input.ts` | dokunma / tıklama seçimi |
| `scripts/test-hub.ts` | saf fonksiyon ve model dosyası testleri |

## Review Focus

1. Panel açıkken telefon döndürülür ya da pencere boyutu değişir: arkadaki sahne siyah kalmamalı (Task 2).
2. Panel açıkken tesis inşa edilir veya envanter değişir: panel kapanınca sahne güncel olmalı, inşaat animasyonu görülmeli (Task 2, 5).
3. Bir model dosyası eksik veya bozuk: oyun açılmalı, o nesne basit şekille görünmeli, tıklanabilir kalmalı (Task 4).
4. Modeller yüklenirken çıkış yapılır veya bileşen kaldırılır: hata, çift sahne ve sızan döngü olmamalı (Task 4).
5. Telefon arka plana alınıp geri dönülür: sahne kaldığı yerden sürmeli, arabalar sıçramamalı, kalite haksız yere düşmemeli (Task 2).

---

### Task 1: Dalı aç, ölçüm al, Hub3D'yi böl

**Files:**
- Create: `src/components/hub3d/{layout,camera,labels,fallbacks,buildings,environment,actors,input}.ts`, `scripts/test-hub.ts`
- Modify: `src/components/Hub3D.tsx`, `package.json`

**Interfaces:**
- Produces: `layout.ts`: `PanelKey`, `FlyTarget`, `Hit`, `LOTS`, `FACILITY_COLORS`, `FACILITY_NAMES`, `FACILITY_PANEL`, `CAR_COLORS`
- Produces: `camera.ts`: `cameraPreset(target: FlyTarget, aspect: number): { pos: THREE.Vector3; tgt: THREE.Vector3 }`
- `Hub3D.tsx` `PanelKey` ve `FlyTarget` tiplerini yeniden dışa aktarır.
- Produces: `window.__hubStats = { frames, calls, triangles, avgMs, quality }` (`calls`/`triangles` = `renderer.info.render`)

- [ ] **Step 1:** `git switch -c feat/3d-sehir`; `npm test` ve `npm run build` çalıştır. İkisi de geçmeli; geçmiyorsa dur ve bildir.
- [ ] **Step 2:** `Hub3D.tsx` döngüsüne `__hubStats` ekle (`quality: 0`). Tarayıcıda 375x812 ve masaüstünde genel görünümde 10 sn sonra değerleri oku, bu dosyanın sonuna "Ölçümler / önce" olarak yaz.
- [ ] **Step 3:** `scripts/test-hub.ts` yaz (`test-exchange.ts`'teki `assert` kalıbı). Başarısız olduğunu gör.

```ts
const wide = cameraPreset("overview", 1.6);
assert(wide.pos.equals(new THREE.Vector3(16, 15, 24)) && wide.tgt.equals(new THREE.Vector3(0, 0.5, 0)), "yatay genel görünüm değişmedi");
const lot = cameraPreset("atolye", 1.6);
assert(lot.pos.equals(new THREE.Vector3(2.5, 6.5, 13)) && lot.tgt.equals(new THREE.Vector3(-3.5, 1.4, 3)), "atölye yakın planı");
const tall = cameraPreset("atolye", 0.5);
assert(Math.abs(tall.pos.distanceTo(tall.tgt) / lot.pos.distanceTo(lot.tgt) - 2) < 1e-6, "dikey ekranda 2 kat uzak");
```

`package.json`: `"test:hub"` betiği (diğerleriyle aynı esbuild kalıbı, çıktı `scripts/.test-hub.cjs`), `test` zincirine ekle.
- [ ] **Step 4:** Kodu dosya yapısı tablosuna göre taşı. Davranış ve görünüm değişmez; dikey ekran çarpanı `Math.min(2.2, 1 / Math.max(0.45, aspect))` `cameraPreset` içine geçer.
- [ ] **Step 5:** `npm run test:hub && npm run build` geçmeli. Tarayıcıda her binaya tıkla, doğru panel açılmalı.
- [ ] **Step 6:** Commit: `refactor: 3D sehri modullere bol`

### Task 2: Çizimi durdurma ve kalite kararı

**Files:**
- Create: `src/components/hub3d/render-policy.ts`
- Modify: `src/components/Hub3D.tsx`, `src/App.tsx`, `scripts/test-hub.ts`

**Interfaces:**
- Produces: `shouldRender(s: { panelOpen: boolean; flying: boolean; hidden: boolean }): boolean`
- Produces: `type Quality = 0 | 1 | 2` (0: gölge + piksel oranı ≤2; 1: gölgesiz; 2: gölgesiz + piksel oranı 1)
- Produces: `createQualityGovernor(): { sample(frameMs: number): Quality; reset(): void }` — 120 örneklik pencerenin ortalaması 33.4 ms üstündeyse bir kademe düşer, geri çıkmaz; 250 ms üstü örnekler sayılmaz; `reset` pencereyi boşaltır, kademeyi korur.
- `Hub3D` yeni prop: `paused: boolean`; `App.tsx` `paused={panel !== null}` verir.

- [ ] **Step 1:** Testleri ekle, başarısız olduklarını gör.

```ts
assert(shouldRender({ panelOpen: false, flying: false, hidden: false }), "açık sahne çizilir");
assert(!shouldRender({ panelOpen: true, flying: false, hidden: false }), "panel açıkken durur");
assert(shouldRender({ panelOpen: true, flying: true, hidden: false }), "uçuş bitene kadar sürer");
assert(!shouldRender({ panelOpen: false, flying: true, hidden: true }), "gizli sekmede durur");
const g = createQualityGovernor();
const run = (ms: number, n: number) => { let q = g.sample(ms); for (let i = 1; i < n; i++) q = g.sample(ms); return q; };
assert(run(16, 600) === 0, "hızlı cihazda kalite düşmez");
assert(run(50, 120) === 1, "yavaşsa bir kademe düşer");
assert(run(50, 120) === 2, "sonra ikinci kademe");
assert(run(16, 600) === 2, "geri çıkmaz");
const h = createQualityGovernor();
for (let i = 0; i < 500; i++) h.sample(1000);
assert(h.sample(16) === 0, "arka plandan dönüş kaliteyi düşürmez");
```

- [ ] **Step 2:** `render-policy.ts` yaz, testler geçsin.
- [ ] **Step 3:** Döngüye bağla: çizilmeyen karede sahne güncellemesi ve `render` atlanır, saat deltası tüketilir. `resize` her zaman bir kare çizer. Gizlilikten dönüşte `governor.reset()`. Kaliteyi `renderer.shadowMap` ve `setPixelRatio` üzerinden uygula.
- [ ] **Step 4:** Tarayıcıda doğrula: panel açıkken `__hubStats.frames` artmıyor; panel açıkken boyut değiştir, sahne siyah değil; panelden tesis kur, kapatınca inşaat animasyonu görünüyor.
- [ ] **Step 5:** Commit: `perf: panel acikken ve arka planda 3D cizimi durdur`

### Task 3: Modelleri edin

**Files:**
- Create: `public/models/<paket>/…`, `public/models/LICENSES.md`
- Modify: `scripts/test-hub.ts`

**Interfaces:**
- Produces: `public/models/` altında GLB dosyaları, paket başına bir alt klasör (GLB harici doku istiyorsa aynı göreli yolla yanında).

- [ ] **Step 1:** Spec'teki altı Kenney sayfasında (car-kit, city-kit-commercial, city-kit-industrial, city-kit-roads, city-kit-suburban, mini-characters) arşiv adı ve boyutunu bul. Kullanıcıya tek listede sun: dosya adı, kaynak, boyut. **Açık onay olmadan indirme.**
- [ ] **Step 2:** Onaylananları paket başına yeni boş bir scratchpad klasörüne indir ve aç. Sayfadaki lisansın CC0 olduğunu ve GLB bulunduğunu doğrula; GLB yoksa dur.
- [ ] **Step 3:** Testi ekle, başarısız olduğunu gör: `public/models/LICENSES.md` var; her alt klasörün adı içinde geçiyor ve "CC0" yazıyor; `public/models` toplamı `< 5 * 1024 * 1024` bayt; her `.glb` ilk 4 baytı `glTF`; GLB JSON parçasındaki her harici `uri` dosya olarak mevcut.
- [ ] **Step 4:** Yalnızca kullanılacak dosyaları kopyala: en az 5 araba tipi (sedan, hatchback, SUV, spor, ticari), 3 insan, ticari ve sanayi binaları, yol parçaları, ağaç/çit. Paketlerde olmayanları LICENSES.md altına "pakette yok" diye not et.
- [ ] **Step 5:** `npm run test:hub` geçmeli. Commit: `feat: CC0 3D modelleri ekle`

### Task 4: Model yükleyici, arabalar ve insanlar

**Files:**
- Create: `src/components/hub3d/models.ts`
- Modify: `fallbacks.ts`, `actors.ts`, `buildings.ts`, `Hub3D.tsx`, `src/styles.css`, `scripts/test-hub.ts`

**Interfaces:**
- Produces: `MODEL_FILES: Record<ModelKey, string>` (`public/models/` köküne göreli yol)
- Produces: `loadModels(load?: (url: string) => Promise<THREE.Object3D>): Promise<ModelLibrary>`; varsayılan `GLTFLoader`, adresler `import.meta.env.BASE_URL` ile. Hiçbir zaman reddetmez.
- Produces: `ModelLibrary { clone(key: ModelKey): THREE.Group | null; dispose(): void }` (iskeletli modeller `SkeletonUtils.clone`)
- Produces: `fitModel(obj: THREE.Object3D, size: { length?: number; height?: number }): THREE.Group` — taban y=0, x/z merkezde, uzun eksen x; araba uzunluğu 1.9, insan boyu 1.0
- Produces: `makeCar(lib: ModelLibrary | null, index: number): THREE.Group`, `makePerson(lib: ModelLibrary | null, index: number): THREE.Group`

- [ ] **Step 1:** Testleri ekle, başarısız olduklarını gör: her `MODEL_FILES` yolu diskte var; `fitModel(2x1x4 kutu, { length: 1.9 })` sonucunun sınır kutusunda `size.x ≈ 1.9`, `min.y ≈ 0`, merkez x/z ≈ 0; her çağrıda reddeden `load` ile `loadModels` çözülür ve `clone` `null` döner; `makeCar(null, 0).children.length > 0`.
- [ ] **Step 2:** `models.ts` ve `fallbacks.ts` yaz, testler geçsin.
- [ ] **Step 3:** `Hub3D`: sahne hemen kurulur, "Şehir yükleniyor…" göstergesi çıkar; modeller gelince araçlar, yayalar ve tesisler yeniden kurulur, tıklanabilir listesi güncellenir. Bileşen kaldırıldıysa sonuç yok sayılır ve `dispose` edilir. Yayalarda yürüme animasyonu `AnimationMixer` ile (model animasyonsuzsa bugünkü salınım).
- [ ] **Step 4:** Tarayıcıda: modeller görünüyor, konsol hatasız; bir `.glb` adını geçici boz, oyun açılıyor ve nesne tıklanabilir; yükleme sırasında çıkış yap, hata yok. Adı geri al.
- [ ] **Step 5:** `npm run test:hub && npm run build`; commit: `feat: arabalar ve insanlar hazir modellerle`

### Task 5: Binalar, yol, çevre, boş arsa, tabelalar

**Files:**
- Modify: `buildings.ts`, `environment.ts`, `labels.ts`, `actors.ts`, `models.ts`

**Interfaces:**
- Consumes: `ModelLibrary`, `fitModel`, `LOTS`
- Produces: `makeLabel(text: string, scale?: number): THREE.Sprite` — yuvarlak koyu zemin + beyaz yazı, metin emojisiz; zemin genişliği yazıya göre

- [ ] **Step 1:** Yedi tesisi, ofis, avukat, borsa, ihracat, pano ve bayrağı modellerle kur; her yapı kendi parselinin sınırları içinde kalır. Seviye arttıkça yükseklik veya parça sayısı artar. Modeli olmayan yapılar (pompa kanopisi, vitrin camı) paket parçası + basit şekille. Gece pencere ışığı korunur.
- [ ] **Step 2:** Yol, kaldırım ve arka planı (ağaç, çit, uzak binalar) ekle. Arka plan nesneleri tıklanamaz ve tekrarlananlar `InstancedMesh` kullanır.
- [ ] **Step 3:** Boş arsa: çit + "Satılık Arsa · <tesis adı>" etiketi; dokununca bugünkü panel.
- [ ] **Step 4:** Tüm 3D etiketleri `makeLabel`'a çevir. `FACILITY_NAMES` panel başlıklarında kullanılmaya devam edebilir.
- [ ] **Step 5:** Tarayıcıda: her yapı ve boş arsa tıklanıyor, tur 13 adım boyunca doğru yapıya bakıyor, tesis inşa edilince animasyon oynuyor, envanter araçları vitrin/otoparkta, atölye kıvılcımı, köpük, pompa döngüsü çalışıyor.
- [ ] **Step 6:** `npm test && npm run build`; commit: `feat: sehir binalari, cevre ve tabelalar`

### Task 6: Işık ve gölge

**Files:**
- Modify: `environment.ts`, `Hub3D.tsx`

**Interfaces:**
- Consumes: `Quality`, `createQualityGovernor`
- Produces: `createLighting(scene: THREE.Scene): { update(hour: number, dt: number): void; applyQuality(q: Quality): void }`

- [ ] **Step 1:** `ACESFilmicToneMapping`, `PCFSoftShadowMap`, tek yönlü ışıktan gölge (harita 1024, gölge kamerası parseli kapsar), gökyüzü eşikleri bugünkü gibi (17 akşam, 21 gece).
- [ ] **Step 2:** Doğrula: saat 8, 17, 21 ekran görüntüleri; gölgede çizgilenme yok; kalite 1 ve 2'de sahne düzgün.
- [ ] **Step 3:** `npm run build`; commit: `feat: golge ve gunun saatine gore isik`

### Task 7: Telefon kamerası ve küçük çubuklar

**Files:**
- Modify: `camera.ts`, `Hub3D.tsx`, `src/components/TopBar.tsx`, `src/styles.css`, `src/components/Tour.tsx` (yalnızca taşınan tuşlardan bahsediyorsa), `scripts/test-hub.ts`

**Interfaces:**
- Consumes: `cameraPreset(target, aspect)`

- [ ] **Step 1:** Testi ekle, başarısız olduğunu gör.

```ts
const p = cameraPreset("overview", 0.46);
const cam = new THREE.PerspectiveCamera(45, 0.46, 0.1, 200);
cam.position.copy(p.pos); cam.lookAt(p.tgt); cam.updateMatrixWorld();
for (const [x, y, z] of [[-13, 1.5, 2.5], [-3.5, 1.5, 3], [-8, 0, 12]]) {
  const v = new THREE.Vector3(x, y, z).project(cam);
  assert(Math.abs(v.x) <= 0.95 && Math.abs(v.y) <= 0.65 && v.z < 1, `dikey kadrajda ${x},${z}`);
}
assert(p.pos.distanceTo(p.tgt) <= 46, "kontrol uzaklık sınırı içinde");
```

- [ ] **Step 2:** Dikey genel görünümü yaz; boyut yatay↔dikey değişince ve kamera genel görünümdeyken yeniden uygula. Test geçsin.
- [ ] **Step 3:** ≤640px: üstte tek satır (kasa, gün/saat, itibar, "🌙 Günü Bitir", "☰"). "☰" bir `Modal` açar: seviye, konum, ses, ayarlar, tur, seyahat, çıkış. Masaüstü değişmez. `.hud-top .modal-overlay` kuralı bu pencereyi de kapsamalı. `.screen-overlay` üst boşluğunu yeni yüksekliğe göre küçült; alt tuşlar en az 44px dokunma alanında kalsın.
- [ ] **Step 4:** 375x812'de doğrula: üst çubuk ≤60px, menüdeki her tuş çalışıyor, tur akıyor; 1280x800'de çubuk öncekiyle aynı.
- [ ] **Step 5:** `npm test && npm run build`; commit: `feat: telefonda kamera ve kompakt cubuklar`

### Task 8: Son doğrulama

**Files:**
- Modify: bu plan (Ölçümler), `README.md` (model kaynakları satırı)

- [ ] **Step 1:** Task 1'deki yöntemle ölç, "Ölçümler / sonra" yaz. `public/models` boyutunu yaz.
- [ ] **Step 2:** `npm test && npm run build`; Review Focus'un beş maddesini tarayıcıda tek tek yeniden dene.
- [ ] **Step 3:** APK: `npm run build`, `npx cap sync android`, `android/` içinde `java -classpath gradle\wrapper\gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain assembleDebug`. APK yolunu kullanıcıya ver; telefon kare hızı kullanıcı deneyene kadar "doğrulanmadı" yazılır.
- [ ] **Step 4:** Commit: `docs: asama 1 olcumleri`

## Ölçümler

### Önce (2026-12-04, 1280x800, genel görünüm)

- Çizim çağrısı: 75 · üçgen: 1024
- Kare süresi: ölçülemedi. Önizleme paneli görünür olmadığından tarayıcı kareleri kısıyor (8 sn'de 20 kare); bu sayı oyunun hızını göstermez.
- Derlenmiş JS: 917.73 kB (gzip 258.36 kB)

### Sonra (2026-12-04, 1280x800, genel görünüm, yalnızca vitrin kurulu kayıt)

- Çizim çağrısı: 195 · üçgen: 69.044 (tüm tesisler kuruluyken yaklaşık 290 · 81.000)
- Kare süresi: 16,7 ms (masaüstü tarayıcı, panel görünürken). Telefon: doğrulanmadı.
- `public/models`: 3,65 MB
