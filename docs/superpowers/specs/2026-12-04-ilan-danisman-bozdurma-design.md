# İlan, satış danışmanı ve araç bozdurmaya gelen müşteri — tasarım

Onaylanan yön: 2026-12-04. Kullanıcının 8 maddelik yeni listesinin A + B grubu (maddeler 1, 2, 6, 7). Sonraki gruplar: araç çeşitliliği, hafta sonu oto pazarı, mülk/arsa.

## Kullanıcının istekleri (kendi sözleri)

1. "İlana girmeden müşteri gelmesin"
2. "Müşteri araba bozdurmaya gelsin"
6. "Satışçı satış yapsın ilan fiyatından"
7. "Pazarlık yaparken ilan fiyatı işareti koy, ilanın altına düşmeyelim"

Kullanıcının kararı: satış danışmanı **kendi başına** satar. Her gün, fiyat makulse ilandaki bir aracı ilan fiyatından satar ve %2 prim alır.

## Neden

Satış tarafı gerçekçi ve oyuncunun kararına bağlı olmalı:

- Fiyatı kendin koyarsın; pahalı koyarsan müşteri gelmez.
- Pazarlık yapmak istemediğin günlerde danışman satar.
- Araç almak için her seferinde başka ile gitmek gerekmez: bazen satıcı kapına gelir.

## Bugünkü durum

- `OwnedCar.askingPrice` (etiket fiyatı) var. Alınca otomatik olarak değerin %8 üstüne konur, galeride `SET_ASKING` ile değişir. Ama müşteri üretimi (`src/game/customers.ts`) bu fiyata hiç bakmıyor: gelen müşteri sayısı ve `maxPay` yalnız değer, itibar, danışman ve kafeteryaya bağlı.
- `dailyCustomers`, galerideki satılabilir **her** araca müşteri üretiyor. Nakliyedeki ve davalı araçlar hariç.
- Satış danışmanı (`danisman`) müşteri sayısını ×1,4, `maxPay`'i +%4 yapıyor; kendisi satış yapmıyor.
- Pazarlık (`Customers.tsx` → `buyerRespond`) etiket fiyatını göstermiyor.
- Araç almak için `s.listings` içindeki ilanlar var. İlan `cityPlate`, `expiresDay`, ekspertiz, test sürüşü ve satıcı pazarlığı (`sellerRespond`) taşıyor; alım `BUY` ile yapılıyor.

## Hedefler

1. **İlan durumu.**
   - `OwnedCar.listed: boolean`. Galeride her araçta "📢 İlana koy" / "İlandan kaldır" düğmesi olur; ilan fiyatı `askingPrice`'tır.
   - Yeni alınan araç **ilanda olmadan** gelir: oyuncu fiyatı görüp yayınlar.
   - Müşteri yalnız ilandaki araçlara gelir.
2. **Fiyatın müşteriye etkisi.** Fiyat oranı = `askingPrice / perceivedValue`.
   - **Gelme ağırlığı:** müşterinin hangi araca geleceği bu ağırlıkla seçilir. Toplam müşteri sayısı ilandaki araç sayısına ve ortalama ağırlığa bağlıdır.

     | Fiyat oranı | Ağırlık |
     |---|---|
     | ≤ 0,95 | 1,3 |
     | ≤ 1,10 | 1,0 |
     | ≤ 1,20 | 0,6 |
     | ≤ 1,35 | 0,25 |
     | > 1,35 | 0,05 |

     *Tasarımcının kararı:* varsayılan ilan fiyatı bugünkü gibi değerin %8 üstüdür ve 1,0 bandındadır. Fiyatına dokunmayan oyuncu bugünkü kadar müşteri görür. Ucuz fiyat daha çok müşteri getirir, ama günlük üst sınırlar (en çok 4 araç sayılır, günde en çok 5 müşteri) aynı kalır.

   - **Müşteri ilan fiyatından fazlasını ödemez:** `maxPay = min(maxPay, askingPrice)`.
     - Bu kural müşteri oluşurken **ve** anlaşma anında uygulanır. Müşteri geldikten sonra fiyat düşürülürse yeni fiyat geçerlidir.
   - **Açılış teklifi:** `openingOffer = min(openingOffer, askingPrice × 0,97)`.
   - **Ucuz ilanda** (ilan < algılanan değer): müşteri fırsatı kaçırmak istemez.
     - En yüksek ödeyeceği tutar ilan fiyatına çıkar: `maxPay = askingPrice`.
     - Açılış teklifi ilan fiyatının %90–97'si olur.
     - Yani ucuz fiyat, ilan fiyatına yakın hızlı satış demektir; marjı oyuncu kendi seçer. *(tasarımcının kararı)*
3. **Pazarlık ekranında ilan fiyatı işareti.**
   - Pazarlık penceresinin üstünde "📢 İlan fiyatı: X ₺" satırı görünür.
   - Oyuncunun fiyat kutusunun altında ince bir çubuk olur, ilan fiyatı üzerinde işaretli.
   - **Uyarı:** oyuncunun girdiği fiyat ya da kabul etmek üzere olduğu müşteri teklifi ilanın altındaysa sarı uyarı çıkar: "⚠️ İlan fiyatının %Y altındasın (Z ₺ eksik)". Engellemez.
   - "Teklifi kabul et" düğmesinde, teklif ilanın altındaysa fark yazar.
4. **Satış danışmanı kendi başına satar** (her gün sonunda, `END_DAY`):
   - **Kimler:** kadroda danışman varsa, satılabilir ve ilandaki araçlar. Nakliyede, kirada, davalı ya da hukuki sorunlu olmayan araçlar; hukuki sorunluyu satıp dava yemez.
   - **Satış olasılığı:** her araç için `taban × fiyatÇarpanı`. Fiyat çarpanı, oran ≤ 1,10 ise 1; ≤ 1,20 ise 0,5; ≤ 1,35 ise 0,15; daha yüksekse 0. Taban olasılık simülasyonla ayarlanır, başlangıç değeri 0,30.
   - **Atlanan araçlar:** atölyede işi süren araç satılmaz.
   - **Sınır:** günde en çok 1 araç (danışman tek kişi).
   - **Fiyat ve prim:** satış `askingPrice`'tan olur. Danışmana satışın **%2'si** prim ödenir; prim aracın toplam maliyetine eklenir, böylece kârdan ve istatistiklerden düşer.
   - **Etkiler:** itibar, gizli arıza riski ve istatistikler normal müşteri satışıyla aynı kurallarla işler. Peşin satıştır, senet yok.
   - **Defter kaydı:** "👨‍💼 Danışmanınız {araç} aracını ilan fiyatından sattı: X ₺ (prim Y ₺)".
   - O araca bakan diğer müşteriler ayrılır (bugünkü satış davranışı).
   - Danışmanın bugünkü bonusları (müşteri ×1,4, `maxPay` +%4) kalır.
5. **Araç bozdurmaya gelen müşteri (B).**
   - **Ne zaman gelir:** her gün sonunda %30 olasılıkla, itibar 70'in üstündeyse %40 ile galeriye bir **satıcı** gelir. Aynı anda en çok 2 bekleyen satıcı olur.
   - **İlanı:** satıcı, `s.listings` içinde `walkIn: true` işaretli bir ilan olur. `cityPlate` oyuncunun ili, `expiresDay` 1–2 gün sonra. Böylece mevcut ekspertiz, test sürüşü, pazarlık ve `BUY` akışları değişmeden çalışır.
   - **Kayıt ve sınır:** buluta yüklenen kayıtta bu ilanlar korunur (bugün `cloudLogic.ts` → `uploadable()` bütün ilanları boşaltıyor; `walkIn` olanlar istisna olur). Genel ilan üst sınırına sayılmaz.
   - **Fiyat:** satıcıların yarısı "acil" ruh halindedir ve daha ucuz ister. Ama `honest` olasılığı normal ilanlardan düşüktür: gizli kusurlu araç bırakmaya çalışan da gelir.
   - **Nerede görünür:** Müşteriler sekmesinde, alıcıların üstünde "🚗 Aracını satmaya gelenler" bölümü. Ayrıca İlanlar sekmesinde kendi ilinde "Galerinde" etiketiyle.
   - **Şart:** oyuncu kendi ilinde değilse "Galerine dönünce görüşebilirsin" yazar. Alım için galeride yer olması gerekir (bugünkü kural).
   - **Nakliye:** satıcı aracı galeriye getirdiği için nakliye 0 ve teslim aynı gün.
   - **Bildirim:** satıcı geldiğinde defterde "🚗 {ad}, {araç} aracını satmak için galerinize geldi" (olay).
6. **Eski kayıt.**
   - Mevcut kayıtlardaki araçlar `listed: true` olur (yalnız alan eksikse).
   - Mezattan ya da başka yoldan gelen yeni araçlar da ilanda olmadan gelir. Müşteri akışı aniden kesilmesin; oyuncu isterse kaldırır.
   - Mevcut ilanlarda `walkIn` alanı yoktur, yani yanlıştır.

## Hedef dışı

- Online ilan sitesi taklidi (gerçek site adı ya da görünümü yok).
- Danışmanın pazarlık yapması ya da indirim vermesi. Yalnız ilan fiyatından satar.
- Takas (müşterinin aracını verip senin aracını alması). Sonraya bırakıldı.
- Birden fazla danışman.

## Anti-hedefler

- **Danışmanın galeriyi otomatik para makinesine çevirmesi.** Fiyat yüksekse satamaz; prim ve maaş var. Ortalama haftalık satış, oyuncunun kendi pazarlıkla yapabileceğinden az olmalı.
- **Oyuncunun ilan fiyatını keyfi yüksek koyup pazarlıkla aynı kârı alması.** Müşteri ilan fiyatından fazla ödemez; yüksek fiyat daha az müşteri demektir.
- **Eski oyuncunun güncellemeden sonra hiç müşteri görmemesi.**

## Yaklaşım

Tek makul yol, mevcut yapıların üstüne kurmaktır:

- `askingPrice` zaten var; ona işlev kazandırılır.
- Kapıya gelen satıcı ayrı bir sistem değil, `walkIn` işaretli bir ilandır. Böylece ekspertiz, test sürüşü, pazarlık ve alım kodu tekrar yazılmaz.
- Danışman satışı, müşteri satışının ortak bir yardımcısını (`completeSale`) kullanır. Kural farkı oluşmaz: itibar, gizli arıza, istatistik ve başarımlar aynı işler.

Ayrı bir "satıcı müşteri" türü yazmak reddedildi: ekspertiz, test sürüşü ve pazarlığın kopyası olurdu.

## Kurucuya bırakılanlar

- "İlana koy" düğmesinin galeri kartındaki yeri ve görünümü. Mevcut fiyat değiştirme alanının yanında olmalı.
- Fiyat çubuğunun çizimi (ilan fiyatı işareti, müşterinin son teklifi işareti).
- Satıcı geliş metinleri ve ruh hali dağılımı, hedeflerdeki oranlar içinde.
- Danışman olasılıklarının ince ayarı. Kabul ölçütü: aşağıdaki simülasyon.

## Kabul ölçütleri

- **Müşteri gelişi:** ilanda olmayan araca müşteri gelmez.
  - 200 günlük testte ilan fiyatı değerin %40 üstündeki araca gelen müşteri sayısı, değerinde fiyatlı araca gelenin %15'inden az olur.
- **Müşterinin teklifi:** müşteri, ilan fiyatından yüksek bir teklifi hiçbir koşulda kabul etmez ya da önermez.
- **Danışman:** ilanda varsayılan fiyatlı (değer +%8) 4 araç ile 4 hafta oynandığında haftada ortalama 1–3 araç satar.
  - Fiyat değerin %40 üstündeyse hiç satmaz.
- **Fiyatına dokunmayan oyuncu:** varsayılan fiyatlı ilanlarda günlük müşteri sayısı bugünküyle aynıdır, ±%10.
  - Prim kârdan düşer.
  - Hukuki sorunlu araç satmaz.
- **Bozdurmaya gelen satıcı:** 100 günde ortalama 25–45 satıcı gelir; aynı anda en çok 2 bekler.
  - Alındığında nakliye 0'dır ve araç aynı gün galeridedir.
- **Eski kayıt:** mevcut araçlar ilanda kalır.
