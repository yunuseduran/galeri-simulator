# Borsa gerçekçiliği: piyasa havası, sektörler ve haberler — tasarım

Onaylanan yön: 2026-12-04. Büyük istek listesinin 2. alt projesi (1. başlangıç ve rozet ligi tamam).

## Amaç ve neden

Oyuncu "Borsa kısmında çok kolay para kazanılıyor, daha gerçekçi olsun, daha fazla hisse ve coin olsun" dedi. Borsanın oyundaki yeri **yan gelir** (kullanıcının seçimi A):

- Asıl para galericilikten gelir.
- Borsada ortalama oyuncu başa baş ya da hafif zararda kalır.
- Haberi iyi okuyan ılımlı kazanır.
- Kumar oynayan (meme coin, düşeni körü körüne alma) sık sık kaybeder.

Yaklaşım olarak 2 seçildi: piyasa havası (boğa/ayı), sektör hareketi ve önceden düşen haber/söylentiler.

## Bugünkü durum (değişecek olan)

`src/game/exchange.ts` her varlık için `drift + vol·gauss` uyguluyor. Kolay paranın kaynakları şunlar:

- Tüm `drift` değerleri artıda.
- Fiyat başlangıcın %15'inin altına inince yukarı itiliyor (`ratio < 0.15`) ve %2'nin altına inmiyor. Çökeni almak neredeyse garanti kazanç.
- Ani hareketler asimetrik: en çok −%45, en çok +%60.
- Alış ile satış fiyatı arasında fark yok, emir büyüklüğünün etkisi yok, komisyon düşük.
- `EX_SELL` kârı `stats.totalProfit`'e ekliyor. Bu kâr lige ve "Kâr Makinesi" rozetine sayılıyor.

Varlıklar: 4 hisse, 3 kripto, 2 döviz. İsimler kurgusal.

## Hedefler

1. **Ölçülebilir denge.** Binlerce oyunluk simülasyonda:
   - rastgele alıp satan ortalamada zarar eder,
   - "düşeni al" stratejisi ortalamada kazanmaz,
   - al-tut hafif artı ya da başa baştır,
   - haberleri takip eden ılımlı kazanır.
   Sayılar aşağıdaki Kabul Ölçütleri'nde.
2. **Daha fazla varlık:** 12 hisse (sektörlere ayrılmış), 10 kripto, 3 döviz/emtia. Hepsi kurgusal isimli.
3. **Piyasa havası:** haftalarca süren boğa / yatay / ayı dönemleri. Ekranda görünür.
4. **Sektörler:** aynı sektördeki hisseler birlikte hareket eder. Otomotiv sektörü oyundaki araba piyasası değiştiricileriyle (`marketModifiers`) bağlantılıdır.
5. **Haberler ve söylentiler:** bazı olaylar bir gün önceden haber olarak düşer, her zaman doğru çıkmaz. Bazıları habersiz gelir.
6. **Gerçek riskler:** küçük şirket konkordato ilan edebilir, meme coin sıfırlanabilir. Çöken varlığı yukarı iten yapay destek yoktur.
7. **Alım-satım sürtünmesi:** alış ile satış fiyatı arasında fark ve büyük emirde fiyat kayması. Milyonları tek varlığa basmak verimsizdir.
8. **Borsa kârı lige ve rozete sayılmaz.**

## Hedef dışı

- Gün içinde akan fiyatlar, emir defteri, açığa satış, kaldıraç, opsiyon.
- Gerçek şirket ya da coin isimleri (marka sorunu).
- Oyuncular arası borsa (ortak fiyat). Her oyunun piyasası kendine aittir.

## Anti-hedefler (çalışsa bile başarısızlık sayılır)

- Borsanın galericilikten daha kolay ve hızlı zengin etmesi.
- Haberlerin her zaman doğru çıkması: borsa "bedava para" olur.
- Oyuncunun parayı borsaya yatırıp unutup zenginleşebilmesi.
- Eski kayıtlarda oyuncunun elindeki varlıkların kaybolması ya da değerinin anında değişmesi.

## Tasarım

### Varlıklar

Mevcut anahtarlar korunur: ANAH, OTOS, ENRJ, BANK, BTK, ETR, DGK, USD, EUR. Fiyatları ve oyuncunun elindekiler aynen kalır. Yeni varlıklar eklenir ve her `AssetDef` şu alanları kazanır:

- `sector` (hisseler için): `otomotiv | banka | enerji | holding | teknoloji | perakende | ulasim | insaat`
- `beta`: piyasaya duyarlılık
- `spread`: alış/satış farkı oranı
- `liquidity`: ₺ cinsinden günlük derinlik, fiyat kayması için
- `risk`: `"saglam" | "orta" | "spekulatif"` (konkordato / sıfırlanma olasılığı)

Hisseler (12, örnek isimler; kurucu isimleri değiştirebilir ama kurgusal kalmalı):

| Anahtar | İsim | Sektör |
|---|---|---|
| ANAH | Anadolu Holding | holding |
| OTOS | Oto Sanayi A.Ş. | otomotiv |
| LSTK | Lastik Sanayi | otomotiv |
| ENRJ | Enerji A.Ş. | enerji |
| PTRL | Petrol Rafineri | enerji |
| BANK | Bankacılık A.Ş. | banka |
| KTLM | Katılım Bankası | banka |
| TKNO | Tekno Yazılım | teknoloji |
| MRKT | Market Zinciri | perakende |
| UCAK | Hava Yolları | ulasim |
| YAPI | Yapı İnşaat | insaat |
| GNSM | Genç Girişim A.Ş. | teknoloji (spekülatif küçük şirket) |

- Kripto (10): BTK, ETR, DGK, SLR (Solaris), ZNC (Zincir), ADA (Ada Token), KRTL (Kartal Coin), PPK (PepeKedi, meme), LRS (LiraStabil, sabit coin), MTV (Metaverse Token).
  - Meme ve spekülatif olanlar (sıfırlanabilir): DGK, PPK, MTV.
  - LRS sabit coindir, dolara bağlı. Ufak sapma yapar ve nadiren "bağ kopması" (de-peg) yaşar.
- Döviz/emtia (3): USD, EUR, ALTN (Gram Altın).
  - Liranın yavaş değer kaybını yansıtan küçük bir artı eğilimleri var.
  - Bu eğilim alış/satış farkıyla birlikte düşünüldüğünde kısa vadeli al-sat kazandırmaz.
  - Uzun tutmak mevduat benzeri ılımlı bir getiri verir: yılda en çok yaklaşık %25.

### Günlük fiyat modeli (`stepExchange`)

Her gün sonunda şu sırayla:

1. **Piyasa havası:** `exchange.regime` (`boga | yatay | ayi`) ve `regimeUntilDay`. Süre dolunca yeni hava seçilir.
   - Süre: 8–25 oyun günü.
   - Olasılık: yatay %45, boğa %30, ayı %25.
   - Hava; piyasa eğilimini ve oynaklığı değiştirir. Ayıda oynaklık artar.
2. **Piyasa faktörü:** `m = havaEğilimi + piyasaOynaklığı·gauss`. Hisseler ve kripto için ayrı birer faktör üretilir; kripto daha oynaktır.
3. **Sektör faktörü:** her sektör için `sec = sektörOynaklığı·gauss`. Otomotiv sektörüne, o gün aktif araba piyasası değiştiricilerinin ortalama etkisi küçük bir eğilim olarak eklenir. Örneğin araba fiyatları %10 yukarıysa otomotiv hisselerine günde yaklaşık +%0,2.
4. **Varlık getirisi:** `r = beta·m + sec + varlıkOynaklığı·gauss + haberEtkisi`. Ani hareket (şok) **simetriktir** ve getiri ±%50 ile sınırlanır.
5. **Yapay destek yoktur.** `ratio < 0.15` itmesi ve `start·0.02` taban kalkar. En düşük fiyat yalnız sıfıra bölünmeyi önleyen teknik bir sınırdır (ör. 0,01 ₺).
6. **Riskler:**
   - Spekülatif hisse, ayı havasında ve fiyatı başlangıcının %40'ının altındayken düşük olasılıkla **konkordato** ilan eder: tek günde −%85 ile −%95. Sonra o seviyeden normal işlem görmeye devam eder; geri itilmez.
   - Meme coin her gün düşük olasılıkla **sıfırlanır** ("rug pull"): −%90 ile −%98.
   - Olasılıklar, simülasyonda yılda yaklaşık 1–2 olay görülecek şekilde ayarlanır.
7. **Haber etkisi:** aşağıda.
8. Geçmiş 30 gün tutulur (bugünkü gibi).

Modelin rastgeleliği dışarıdan verilir (`rand: () => number`), böylece simülasyon testi belirlenimli olur. Oyun içinde `Math.random` kullanılır.

### Haberler ve söylentiler

`exchange.news`: o günün haberleri listesi. Her haber şunları taşır:

- `id`, `day`, `assetKey` ya da `sector`
- `kind`
- `text`
- `reliability` (oyuncuya gösterilen güvenilirlik: "kesin", "güçlü söylenti", "söylenti")
- `direction` (+/−)
- `resolveDay`

**Türler (örnek):** bilanço beklentisi, ihale kazanma, regülasyon/vergi, faiz kararı (banka sektörü), petrol fiyatı (enerji), borsaya kote olma / listeden çıkma (kripto), hack (kripto), araba piyasası haberi (otomotiv; oyundaki `marketModifiers` olayıyla **aynı gün, önceden değil** yazılır — galericiliğe bir gün önceden bilgi sızdırmasın; *tasarımcının kararı*).

**Akış:**
- Her gün 0–2 yeni haber çıkar. Haber bir sonraki gün sonunda (`resolveDay`) sonuçlanır.
- Gerçekleşme olasılığı güvenilirliğe göre değişir:
  - kesin: yaklaşık %90
  - güçlü söylenti: yaklaşık %70
  - söylenti: yaklaşık %50
- Gerçekleşirse yönünde bir sıçrama olur:
  - hisse: %3–12
  - kripto: %6–25
- Gerçekleşmezse ters yönde küçük bir hareket olur ("söylenti yalanlandı").
- Ayrıca her gün düşük olasılıkla **habersiz şok** gelir: önceden haber yoktur, sadece o gün yazılır.
- Fiyat haberden önce kısmen fiyatlanır: söylenti çıktığı gün fiyat beklenen etkinin yaklaşık %25'i kadar oynar. Bu, "haberi gören hemen alır, bedava kazanır" durumunu sınırlar.

**Deftere yazım:**
- Önemli haberler oyun defterine "olay" olarak yazılır. Bugünkü "fırladı/çöktü" haberleri kalır.
- Borsa ekranında bugünün haberleri ayrı bir panelde gösterilir.

### Alım-satım (`EX_BUY` / `EX_SELL`)

- **Alış fiyatı** = orta fiyat × (1 + spread/2). **Satış fiyatı** = orta fiyat × (1 − spread/2).
  - hisse: yaklaşık %0,3–0,8
  - büyük kripto: yaklaşık %1
  - meme coin: yaklaşık %3
  - döviz/altın: yaklaşık %0,8–1,2
- **Fiyat kayması:** emir tutarı varlığın `liquidity` değerine göre fiyatı aleyhe kaydırır, kayma = `0,5 · tutar / liquidity`. Ekranda "tahmini ortalama fiyat" olarak gösterilir.
  - Kayma yalnız o emri etkiler, piyasa fiyatını kalıcı değiştirmez.
- Komisyon kalır: hisse %0,4, kripto %1, döviz %0,2.
- Aynı gün alıp satma serbesttir; fiyat yalnız gün sonunda değiştiği için kazandırmaz.
- **Borsa kârı ayrı tutulur:** `EX_SELL` artık `stats.totalProfit`'i değiştirmez, yeni `stats.exchangeProfit` alanına yazar.
  - Lig (sunucu `stats.totalProfit`'i okur), "Kâr Makinesi" rozeti ve kapışmalar borsa kârını görmez.
  - Oyuncunun parası ve serveti (sunucunun `wealth_of` hesabı portföyü sayar) etkilenmez.
  - Eski kayıtlarda bugüne kadar toplam kâra yazılmış borsa kârı **geri alınmaz**. Geriye dönük düzeltme mümkün değil, çünkü ayrı tutulmamıştı.

### Değerleme ve XP *(tasarımcının kararları)*

- `exchange.prices` **orta fiyattır**. Portföy değeri ve kâr/zarar orta fiyatla gösterilir; sunucunun `wealth_of` hesabı da orta fiyatı kullandığı için tutarlı kalır ve eski kayıtlarda değer anında düşmez. Kartta ayrıca "Şimdi satarsan ≈ X ₺" (fark ve kayma dahil) yazar.
- Borsa işlemi kâra göre XP vermez: her alım/satım sabit +3 XP. `EX_SELL` artık `checkMilestones` çağırmaz (borsa kârı hiçbir başarımı etkilemez). Böylece borsa seviye yoluyla da lige sızmaz.

### Ekran (`src/components/Exchange.tsx`)

- **Üst kart:**
  - portföy değeri ve kâr/zarar (bugünkü gibi)
  - **piyasa havası rozeti** ("🐂 Boğa piyasası · ~6 gün daha" / "🐻 Ayı" / "➖ Yatay"; kalan süre yalnız yaklaşık gösterilir)
  - toplam borsa kârı (`exchangeProfit`)
- **Haber paneli:** bugünün haberleri. Her haberde güvenilirlik etiketi ve ilgili varlık ya da sektör var. Habere dokununca ilgili varlığa kaydırır.
- **Sekmeler:** Hisse · Kripto · Döviz & Altın. Hisse sekmesinde sektör filtresi çipleri var.
- **Varlık kartı:**
  - alış ve satış fiyatı ayrı ayrı
  - günlük değişim
  - 30 günlük çizgi grafik
  - sektör ve risk etiketi ("spekülatif" kırmızı)
  - elindeki miktar ve kâr/zarar
  - tutar girişi ve tahmini ortalama fiyat / kayma uyarısı ("bu tutar fiyatı %2,1 kaydırır")
- **Telefon:** kartlar tek sütun; haber paneli katlanabilir; dikey 375×812 ve yatay 812×375 düzgün görünmeli.

### Kayıt uyumu (`ensureExchange`, `migrateSave`)

- Eksik varlıklar başlangıç fiyatıyla eklenir (bugünkü gibi).
- `regime`, `regimeUntilDay`, `news` yoksa varsayılanla oluşturulur: yatay, `day + 10`, boş liste.
- `stats.exchangeProfit` yoksa 0.
- Mevcut fiyatlar ve oyuncunun elindekiler değişmez.

## Kabul ölçütleri (simülasyon testi)

`scripts/test-exchange-sim.ts`, belirlenimli rastgelelikle (sabit tohum) en az 2.000 bağımsız 120 günlük piyasa üretir. Her piyasada 1.000.000 ₺ ile şu stratejileri gerçek alış/satış kurallarıyla (fark, kayma, komisyon) çalıştırır:

| Strateji | Tanım | Beklenen ortalama getiri (120 gün) |
|---|---|---|
| Rastgele al-sat | Her gün rastgele bir varlığa %20 al ya da elindekini sat | **< −%3** |
| Düşeni al | Günde %10+ düşen varlığa %20 yatır, 10 gün tut | **≤ %0** |
| Al-tut (hisse sepeti) | 1. gün 12 hisseye eşit dağıt, 120. gün sat | **−%5 ile +%8 arası** |
| Meme kumarı | Tüm parayı DGK, PPK, MTV'ye eşit dağıt, 120. gün sat | ortalama **< %0** ve oyunların **en az %25'inde −%50'den kötü** |
| Haber takipçisi | "kesin" ve "güçlü söylenti" olumlu haberlerde, o anki nakdin **%20'si** ile ilgili varlığı (sektör haberinde o sektörün ilk hissesini) al, haber sonuçlanınca sat; olumsuz haberde elde varsa sat, yoksa bir şey yapma | **+%3 ile +%20 arası** ve al-tuttan yüksek |
| Döviz/altın tut | USD/ALTN tut | **0 ile +%9 arası** |

Ayrıca:
- Hiçbir stratejide ortalama getiri 120 günde +%25'i geçmez. Galericilikten kolay olmamalı.
- Olay sıklığı ayrı ayrı sayılır (120 günlük piyasa başına ortalama): spekülatif hisse konkordatosu 0,1–0,6; meme coin sıfırlanması (DGK, PPK, MTV toplam) 0,3–1,2. *(tasarımcının kararı)*

Kurucu parametreleri bu tabloyu tutturacak şekilde ayarlar. Tablo sağlanamıyorsa model değil parametreler değişir.

## Yaklaşımlar

- **2 — Piyasa havası, sektörler ve haberler (seçilen).** "Haberi okuyan kazanır" duygusunu verir, oyundaki araba piyasasıyla bağ kurar, simülasyonla ölçülebilir.
- **1 — Sadece rastgele modeli ayarlamak.** Daha az iş ama borsa kumar gibi kalır; beceri yoktur.
- **3 — Gün içi akan fiyat ve emir defteri.** Oyunun gün temposuyla çelişir, çok iş. Reddedildi.

## Kurucuya bırakılanlar

- Tüm sayısal parametreler (oynaklık, beta, spread, likidite, olasılıklar), kabul tablosunu tutturacak şekilde.
- Haber metinleri. Türkçe olmalı, en az 25 şablon, değişkenli (`{varlik}`, `{sektor}`).
- Haber panelinin ve sektör çiplerinin görünümü, mevcut kart stiliyle uyumlu.
- Yeni varlıkların başlangıç fiyatları (gerçekçi ölçekte; ör. hisse 15–400 ₺, büyük kripto yüz binler–milyonlar).
