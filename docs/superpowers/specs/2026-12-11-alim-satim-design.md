# 1. aşama: alım satım — tasarım

Durum: **onay bekliyor** (2026-12-11).

## Niyet

Oyuncu galeri türünün sevilen mekaniklerini istiyor: ilan verirken strateji, özel plaka, aranabilir ilan pazarı, hafta sonu oto pazarı. Amaç her gün yapılan alıp satma işini karar dolu hâle getirmek.

**Hedef olmayanlar:** banka, vergi, mülk, şirket, yeni ana ekran (sonraki aşamalar); araç çeşitliliği (fotoğraf indirme onayı ister, ayrı iş); oyuncular arası pazar; gerçek parayla satın alma.

**Yapılmayacak:** başka bir oyunun ekran düzeni, görünümü, metni ya da marka adları. 3B şehir ve lacivert-turuncu tarz kalır.

## Kısıtlar

- Yatay telefon (812×375) asıl ekran; dikey ve masaüstü bozulmaz. Dokunma hedefi en az 44 px.
- Eski kayıtlar `migrateSave` ile açılır. `uploadable` ilanları buluta göndermez.
- Yeni kazanç yolu para basmamalı; her biri simülasyon testiyle sınanır.
- Rastgele sonuçlar bir kez üretilip kayda yazılır; yeniden açmak sonucu değiştirmez.

## Yaklaşımlar

| Konu | Seçenekler | Öneri |
|---|---|---|
| İlan fiyatı | (a) hazır fiyat kartları; (b) sürgülü kadran, canlı tahmin | **b**: her fiyat mümkün, sonucu anında görünür, kendi tarzımız |
| Plaka | (a) araç alınca harf/rakam yaz; (b) noterdeki haftalık plakalar, plaka defteri ve kendi yazdığın plaka | **b**: hem istenen "kendim seçeyim" var, hem fırsat kovalama |
| Oto pazarı | (a) hızlı kararlı tezgâh; (b) gezilebilen 3B alan | **a**: telefonda hızlı, 3B alan çok daha uzun sürer |

## A. İlan verme

Galerideki araçta "İlana koy" ve "Güncelle" yerine tek pencere açılır.

- **Fiyat sürgüsü:** algılanan değerin %85–%140'ı; yanında elle yazma kutusu. Sınır dışı fiyat elle yazılabilir.
- **Canlı tahmin:** satarsan kâr/zarar (`fiyat − totalSpent`) ve satış süresi aralığı. Süre, `customers.ts` kurallarından hesaplanır; metin kaydırdıkça değişir. Danışman ve kahve bonusları dâhildir.
- **Ekstralar:**
  - 📷 Profesyonel fotoğraf: değerin %0,3'ü (2.000–15.000 ₺), araç başına bir kez, geliş ağırlığı ×1,25.
  - 📣 Öne çıkar: değerin %0,25'i (2.000–12.000 ₺), 7 gün, geliş ağırlığı ×1,5. Süre bitmeden yenilenmez.
  - Ücret `totalSpent`'e eklenir. Ağırlık günlük üst sınırları (4 araç, 5 müşteri) aşmaz. İlandan kaldırınca iade yok.
- Danışman olasılığı değişmez.

`OwnedCar` yeni alanlar: `photo?: boolean`, `boostUntil?: number`. Eylem: `PUBLISH_LISTING {carId, price, photo, boost}`; para yetmezse ekstra düğmeleri kapalıdır ve eylem reddedilir.

## B. Özel plaka

- Her araçta bir plaka görünür. Sıradan plaka araç kimliğinden türetilir, değeri yoktur, kayda yazılmaz.
- **Noter** (Ofis paneli): her hafta 6 plaka gelir. 2'si fırsattır (değerinin %75–95'i), 4'ü %100–120.
- **Kendi plakanı yaz:** il kodu, harf, rakam; fiyatı değerinin %115'i + 5.000 ₺ işlem. Böylece fırsat kovalamak kârlı, kendi plakanı yazmak keyif işidir.
- **Plaka defteri:** alınan plaka saklanır (en çok 10). Araca takılınca plakanın maliyeti aracın `totalSpent`'ine eklenir; sökülüp deftere alınabilir (3.000 ₺), maliyet geri düşer. Plaka araçla birlikte gider.
- **Değer:** az harf, tekrar eden (7777), ardışık (1234), aynalı (121) rakam ve il/rakam uyumu puan verir; 5.000–250.000 ₺. Araca eklenen değer en çok aracın değerinin %8'i.
- **Biçim:** il 01–81; 1 harf → 4 rakam, 2 harf → 3–4, 3 harf → 2–3. Ç Ğ İ Ö Ş Ü Q W X yok; `000` yok; küçük bir küfür listesi reddedilir.

`Car.plate?: {city, letters, digits, value, cost}`. `GameState.plates`, `plateOffers {week, items}`. Değer `carValue` içinde eklenir, bütün satış yolları aynı değeri görür.

## C. İlan pazarı

- Üstte arama kutusu ve hızlı süzgeçler: Yeni (bugün), Fiyatı düştü, Acil, Yakınımda (≤300 km), Bütçeme uygun, Favorilerim. Ayrıntılı süzgeç: marka, yıl, km, fiyat, yakıt, vites. Sıralama: yakın, ucuz, yeni, az km.
- Süzgeç yokken bugünkü raflar görünür; varken sonuç listesi (ilk 40, "daha fazla").
- **Fiyatı düşenler:** satılmayan ilan her gün %12 (acil satıcı %25) olasılıkla %4–9 ucuzlar, en çok 2 kez. Gizli taban fiyat aynı oranda iner; lüks tabanın (10 mn ₺) altına inmez. Kartta eski fiyat çizili görünür. Galeriye gelen satıcıya uygulanmaz.
- **Favori:** yıldız. İlan satılınca/süresi dolunca favori düşer ve deftere haber yazılır. Favoriler (en çok 20) bulut kaydına ilanla birlikte gider.

`Listing` yeni alanlar: `listedDay`, `firstPrice?`, `drops?`, `fav?`. Süzme saf işlev: `filterListings(listings, query, ctx)`.

## D. Hafta sonu oto pazarı

- Üst çubukta haftanın günü görünür: 1. gün pazartesi. Cumartesi (gün mod 7 = 6) ve pazar (= 0) pazar açıktır; **hafta sonu başına bir kez** girilir.
- Giriş: kendi ilinde olmak, saat 14.00'ten önce; gün 18.00'e gelir. İlan pazarında ve şehirde "Oto Pazarı açık" kartı.
- **Tezgâh:** satılabilir en çok 3 araç, araç başına 2.500 ₺. Araç ilanda olmak zorunda değil ama fiyatı olmalı; hukuki sorunlu, davalı, kirada, yolda, tamirde olan giremez.
- **Alıcılar:** sırayla araç başına 2 + (0–1) alıcı. Her biri teklif verir: *Sat*, *Biraz daha iste* (bir kez; %55 kabul, %25 son teklifinde kalır, %20 gider), *Gönder*. Nakit; senet yok. En yüksek ödeme değerin %82–%100'ü, ilan fiyatını aşmaz. Yani galeride beklemekten biraz ucuza ama bugün satılır.
- **Alım:** pazarda 6 satılık araç; değerinin %80–98'i. Yalnız o gün; ekspertiz ve pazarlık var, test sürüşü ve hukuki sorgu yok (%6'sı sorunlu çıkabilir).
- Satış `completeSale` ile yapılır: itibar, XP, rozet aynı kurallarla.

`GameState.bazaar: {day, carIds, buyers, index} | null`, `lastBazaarWeek`. Pazar araçları `listings` içinde `bazaar: true` ile durur, gün bitince silinir. Eylemler: `BAZAAR_OPEN`, `BAZAAR_SELL`, `BAZAAR_ASK`, `BAZAAR_PASS`. Yarıda kapatılırsa kaldığı yerden sürer; gün bitince kapanır.

## Testler

- **A:** tahmin edilen gün, 2.000 denemelik simülasyonun ortancasına %35'ten yakın; ekstra iki kez alınamaz.
- **B:** biçim doğrulama, değer sınırları, %8 tavan, tak/sök para basmaz.
- **C:** süzgeçler, düşüş sayısı ve lüks taban, favorinin buluta gidip gelmesi.
- **D:** yalnız hafta sonu ve bir kez; teklif ilanı aşmaz; para yetmezse girilmez; 60 haftalık oyunda pazarı kullanan galerinin geliri kullanmayanın en çok 1,4 katı.
- Eski kayıt yüklenir; `npm test` yeşil; 812×375 ve 375×812'de taranır.

## Yapım sırası

A → C → B → D. Her biri ayrı commit; hepsi bitince bağımsız inceleme ve APK.

## Yapımcıya bırakılan

Bileşen adları, kesin metinler, plaka puan tablosunun ayrıntısı, simülasyonla ince ayar (oranlar ±%20 oynayabilir).
