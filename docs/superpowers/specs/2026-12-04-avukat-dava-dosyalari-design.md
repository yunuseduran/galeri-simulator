# Avukat: dava dosyaları

Tarih: 2026-12-04 · Durum: onay bekliyor (okuyucu kontrolü tamam)

## Amaç ve neden

Kullanıcı oyunun "avukat kurgusu ve senaryosuyla daha sürükleyici" olmasını istiyor.

Bugün hukuk tarafı tek düğmelik zar atışları:
- uzlaş ya da %65/%85 ihtimalle dava aç
- ihtar ya da icra
- sorunlu aracı satınca anında ceza

Karakter, seçim ve olay örgüsü yok. Hedef, her hukuki sorunu oyuncunun karar verdiği, kısa ama hikâyeli bir dava dosyasına çevirmek.

## Hedefler

1. **Üç durum dava dosyası olur:**
   - **Sorunlu araç** (haciz, rehin, sahte evrak): bugünkü "3 gün içinde çöz yoksa icra" süresinin yerine geçer.
   - **Ödenmeyen senet:** ihtar ve icra düğmelerinin yerine geçer.
   - **Müşteri davası:** sorunlu aracın satışından sonraki anında cezanın yerine geçer.
2. **Dosya akışı: açılış → delil toplama → duruşma → karar.**
   - **Açılış:** kısa olay metni ve karşı tarafın adı.
   - **Delil toplama:**
     - Türüne göre 3-4 seçenek; her biri para ve oyun saati (ya da gün) harcar.
     - Sonuçlar: işe yarar (dosya gücü artar), boş çıkar ya da ters teper (azalır).
     - Bir delil bir kez toplanır.
   - **Duruşma:**
     - Dosyanın açıldığı günden birkaç oyun günü sonra (türe göre 2-4).
     - O gün Avukat ekranında açılır ve 1-2 karar anı içerir: uzlaşma teklifi, delille itiraz, erteleme isteme.
     - Erteleme yalnız bir kez yapılabilir, duruşmayı 2 gün kaydırır.
   - **Karar:** kazanma şansı dosya gücü ve seçimlerle belirlenir, küçük bir şans payı kalır.
     - Kazanırsan: sorun kalkar, para kurtulur, itibar artar.
     - Kaybedersen: ceza ödenir, araç icraya gidebilir, itibar düşer.
   - Duruşmaya gelinmezse (oyuncu o gün dosyayı açmadan günü bitirirse) dosya gıyabında kaybedilir; bir gün önceden uyarılır.
3. **Avukat karakteri:**
   - Kadrolu avukatın adı ve deneyim seviyesi (1-5) vardır.
   - Her adımda kısa bir tavsiye verir; deneyim arttıkça tavsiyesi doğru delili daha sık gösterir.
   - Deneyim, kazanılan dosyalarla artar.
   - Avukatsız da oynanır: bazı deliller (bilirkişi, noter) avukat ister, duruşmada şans düşer.
4. **Çeşitlilik:**
   - Metinler değişkenli şablonlardan üretilir: karşı taraf adı, kurum, borç türü, tutar, delil sonuçları.
   - Her tür için en az 3 açılış senaryosu; her delilin olası sonuçlarına farklı metinler.
5. **Avukat ekranı** tek yerde gösterir:
   - açık dosyalar (yaklaşan duruşma en üstte)
   - dosya ayrıntısı
   - kapanmış dosyaların özeti

## Hedef olmayanlar

- Uzun bölümlü hikâye ve tekrar eden kötü karakterler. A'nın üzerine sonra eklenebilir.
- Sunucuda dava.
- Yeni hukuki sorun türleri (kilometre düşürme, tramer gizleme vb. sonraki adım).
- Şablonları ayrı içerik dosyalarına taşımak.

## Başarısızlık sayılacaklar

- Doğru hamleler sonucu belirgin değiştirmiyorsa (seçimler anlamsız kalırsa).
- Dosyalar oyunun temposunu boğuyorsa: tek dosya birkaç dakikadan uzun sürmemeli, oyuncu aynı anda en çok birkaç dosyayla uğraşmalı.
- Eski kayıtlardaki açık hukuki sorunlar ve senetler bozulursa.
- Dava sonuçları bulut denetiminde dürüst oyuncuyu işaretlerse.

## Yaklaşımlar

| Yol | Artı | Eksi |
|---|---|---|
| **1. Oyunda, şablonlar kodda (seçildi)** | İnternetsiz, mevcut kayıt ve denetimle uyumlu, test edilebilir | Yeni şablon için güncelleme gerekir |
| 2. Şablonlar ayrı içerik dosyalarında | Kod bilmeden düzenleme | Şimdilik gereksiz katman |
| 3. Sunucuda | Hile zorlaşır | İnternetsiz oynanmaz, büyük iş |

## Tasarım

### Veri
- `GameState.cases: LegalCase[]` ve `GameState.lawyerXp: number`. Kadrolu avukatın adı mevcut `Staff.name` alanından gelir.
- `LegalCase` alanları:
  - kimlik, tür (`arac` | `senet` | `musteri`), alt tür (haciz/rehin/sahte/…)
  - ilgili araç ya da senet kimliği
  - şablon kimliği ve değişkenleri (karşı taraf adı, kurum, tutar)
  - açılış günü, duruşma günü, ertelendi mi
  - toplanan deliller (kimlik → sonuç), dosya gücü (0-100)
  - duruşmadaki seçimler, durum (`acik` | `durusma` | `kazanildi` | `kaybedildi` | `uzlasildi`)
  - sonuç metni
- Kayıt sürümü değişmez; `migrateSave` eksik alanları doldurur.
- Eski kayıttaki `legal` + `legalDeadline` araçlar ve gecikmiş senetler ilk yüklemede dosyaya çevrilir.

### Kurallar (`src/game/cases.ts`, saf fonksiyonlar)
- **Açma:**
  - `openCaseForCar(s, carId)`
  - `openCaseForNote(s, noteId)`: senet gecikmeye düşünce otomatik açılır; ihtar ve icra bu dosyanın içinde.
  - `openCaseForCustomer(s, saleInfo)`: sorunlu araç satılınca 1-3 gün içinde müşteri dava açar.
- **Delil:** `evidenceOptions(s, case)` kullanılabilir seçenekleri, maliyetleri ve avukat şartını verir. `collectEvidence(s, caseId, evidenceId, rng)` sonucu belirler.
  - Her delilin türe göre iyi / boş / ters olasılıkları var.
  - Avukat deneyimi iyi sonuç olasılığını biraz artırır.
- **Duruşma:** `hearingChoices(case)` seçenekleri verir; `resolveHearing(s, caseId, choiceId, rng)` kararı verir.
  - Kazanma olasılığı ≈ dosya gücüne göre %15 ile %90 arasında, seçimle ±%10.
  - **Uzlaşma teklifi** her zaman kesin sonuç verir, maliyeti dosya gücü düştükçe artar.
- **Ekonomi** (bugünküyle aynı büyüklükte kalır; kayıt denetimi şaşmasın):
  - Araç dosyasında uzlaşma bugünkü `settleCost`'un dosya gücüne göre %60-140'ı. Kaybedince araç icraya gider (bugünkü gibi).
  - Senet dosyasında kazanınca kalan alacağın %80-100'ü tahsil edilir. Kaybedince senet batık olur (bugünkü "zarar").
  - Müşteri davasında ceza bugünkü %12/%25'in dosya gücüne göre %50-130'u.
  - Delil maliyetleri 0-15.000 ₺ arası; avukat varsa yarı fiyat (bugünkü `legalCost` kuralı).
- **Gün sonu (`END_DAY`):** duruşma günü gelmiş ama karar verilmemiş dosya gıyabında kaybedilir (bir gün önce defter uyarısı). Yeni senet gecikmelerinden dosya açılır.
- **Avukat deneyimi:** kazanılan dosya +1 puan; seviye = 1 + kazanılan/4 (en çok 5).

### Arayüz
- Avukat paneli: yaklaşan duruşmalar en üstte, sonra açık dosyalar, sonra kapanmışlar (son 10).
- Dosya ayrıntısı:
  - açılış metni
  - dosya gücü çubuğu
  - delil listesi (maliyet, süre, avukat gerekiyor mu, toplandıysa sonucu)
  - avukatın tavsiye balonu
  - duruşma günü gelince "Duruşmaya gir"
- Duruşma ekranı: hâkimin kısa açılışı, 1-2 seçim, karar animasyonu (mevcut toast ve konfeti).
- Alt tuştaki Avukat rozeti: duruşması bugün ya da yarın olan dosya sayısı.
- Tur metni (Tour.tsx) avukat adımı güncellenir.

## Uygulayıcının kararları (okuyucu kontrolünden sonra)

1. **Senet dosyası:**
   - Senet gecikmeye düşünce dosya açılır.
   - Dosya açıkken taksit takvimi durur: yeni kaçırma sayılmaz, 3 kaçırmada batık kuralı işlemez.
   - "İhtarname gönder" bir delildir; iyi sonuçlanırsa borçlu gecikmiş taksiti öder, dosya güçlenir.
   - Kazanınca kalan alacağın %80-100'ü tahsil edilir ve senet kapanır.
   - **Uzlaşma:** borçlu kalan alacağın %50-80'ini (dosya gücü düştükçe az) tek seferde öder.
   - Kaybedince senet batık olur.
   - Gecikmemiş senede "İcra Takibi" ile erken %90 tahsil (bugünkü davranış) kaldırılır.
2. **Araç dosyası:**
   - Duruşmayı beklemeden her an "Erken uzlaş" yapılabilir; maliyeti o anki dosya gücüne göre hesaplanır. Bu, bugünkü anında uzlaşmanın yerini alır.
   - Dosyası açık araç satılamaz, toptancıya ve ihracata verilemez (bugün de hukuki sorunlu araç toptancı ve ihracatta reddediliyor). Satış için sorun çözülmeli.
   - Hukuki sorgusu yapılmamış araç satın alınınca dosya açılır.
3. **Müşteri davası:**
   - Satış anındaki −8 itibar kalır.
   - Kazanmak cezayı kaldırmaz, düşürür: en az bugünkü cezanın %40'ı ödenir.
   - Böylece sorunlu aracı bile bile satmak hiçbir zaman kârlı olmaz.
4. **Aynı anda en çok 3 açık dosya:**
   - Fazlası "kısa yol"la çözülür: araç için bugünkü 3 günlük süre ve anında uzlaş/dava düğmeleri; senet için bugünkü ihtar/icra; müşteri için anında ceza.
   - Aynı güne düşen duruşmalar birer gün kaydırılır.
5. **Zaman:**
   - Deliller yalnız oyun saati harcar (1-8 saat). Saat yetmiyorsa o delil o gün toplanamaz.
   - Duruşma günü de delil toplanabilir. Duruşmaya girmek saat harcamaz.
   - Erteleme yalnız duruşma günü ve bir kez yapılabilir.
   - Gıyabi kayıp yalnız duruşma günü "Günü Bitir" ile geçilirse olur. Bir gün önce ve o sabah defterde uyarı çıkar; Günü Bitir penceresi de açık duruşmayı hatırlatır.
6. Dosya masrafları bugünkü gibi aracın `totalSpent` değerine ya da senet kâr hesabına yazılır.

## Doğrulama

- **Saf fonksiyon testleri (`npm run test:legal`):**
  - her türde dosya açılması
  - delil olasılık sınırları ve maliyetler, aynı delilin ikinci kez toplanamaması
  - avukat şartı
  - güç → kazanma olasılığı aralıkları
  - uzlaşmanın kesinliği
  - erteleme sınırı
  - gıyabında kayıp
  - eski kayıttan dönüşüm
  - ekonomi büyüklükleri (en kötü ve en iyi durumda para değişimi bugünkü aralıklarda)
- Mevcut testler (senet, kayıt) güncellenir ve geçer. Bulut denetimine karşı: en iyi dava sonucunun para artışı servet sınırını aşmaz.
- Tarayıcıda her türden bir dosya baştan sona oynanır; 375x812 ve 812x375'te ekran.

## Uygulayana bırakılanlar

Şablon metinleri ve adları, olasılıkların ince ayarı, ekran düzeni, avukat adı havuzu.
