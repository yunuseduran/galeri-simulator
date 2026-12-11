# 2. aşama: para — tasarım

Durum: **onay bekliyor** (2026-12-11).

## Niyet

Oyuncunun parası bugün ya araçta ya kasada duruyor; borsa dışında seçenek yok, gider takvimi de görünmüyor. Bu aşama iki soruyu oyuna sokar: **"ödemem ne zaman, hazır mıyım?"** ve **"boştaki param nerede dursun?"**

**Hedef olmayanlar:** mülk, arsa, şube (3. aşama); gerçek parayla satın alma; kredi kurallarını değiştirmek.

**Yapılmayacak:** başka bir oyunun ekran düzeni, kart görselleri ya da metinleri. Lacivert-turuncu tarz ve mevcut paneller kalır.

## Bugünkü durum

- Ofis: 3 kredi (günlük taksit), personel, noter; tek uzun sayfa.
- Her 7 günde kira ve maaş ödenir. Vergi yok.
- Borsa: 25 varlık; **dolar, euro ve gram altın zaten var**. Borsa kârı lige sayılmaz (`stats.exchangeProfit`).
- Sunucudaki hile denetimi (`wealth_of`) kasa + araç + senet + borsa − kredi toplamına bakar; bir günde çok artarsa hesabı işaretler.

## Kısıtlar

- Yatay telefon (812×375) asıl ekran.
- Yeni gelirler lig kârına ve rozete **sayılmaz**; vergi, kart faizi de lig kârını düşürmez (kira ve maaş gibi).
- Pasif gelir araç ticaretinin yerini tutmamalı: simülasyonla sınanır.
- Eski kayıtta vergi ve kart geriye dönük işlemez; güncellendiği günden başlar.

## Yaklaşımlar

| Konu | Seçenekler | Öneri |
|---|---|---|
| Kart | (a) her ödemede kart/nakit sor; (b) "küçük masraflar kartla" anahtarı | **b**: her tıkta soru sormaz |
| Vergi | (a) satış anında kesinti; (b) ay sonu hesaplanır, 7 gün içinde ödenir | **b**: plan yapmayı gerektirir, takvimi anlamlı kılar |
| Taksi plakası | (a) sabit kira; (b) değeri ve kirası oynayan yatırım | **b**: al-sat zamanı da karar olur |

## Takvim

**1 ay = 28 gün (4 hafta).** Ayın günü `((gün − 1) mod 28) + 1`.

## A. Ticari kart (Ofis → Banka)

- Başvuru: en az 5 satış ve 45 itibar. Limit: `100.000 + itibar × 3.000 + min(satış, 100) × 4.000`, en çok 800.000 ₺. Her ay başında yeniden hesaplanır.
- Anahtar açıkken **küçük masraflar** karta yazılır: atölye, ekspertiz, hukuki sorgu, yol, ilan ekstraları, oto pazarı tezgâhı, noter. Araç, kredi, maaş, vergi ve yatırım karta yazılmaz. Limit yetmezse o masraf nakitten gider.
- **Ekstre** ayın 28'inde kesilir, yeni ayın **7'sinde** son ödeme. Oyuncu istediği an, istediği kadar öder.
  - Tamamı ödenirse faiz yok, harcamanın **%1'i** puan olarak kasaya döner.
  - En az %25 ödenirse kalana %4 faiz eklenir, sonraki ekstreye geçer.
  - Hiç ödenmezse %8 faiz, itibar −3 ve borç kapanana kadar kart kilitlenir.
- Ödeme kendiliğinden çekilmez; 2 gün kala ve son gün uyarı çıkar.

## B. Vergi (Ofis → Vergi)

- Ay sonunda o ayın **araç kârının %8'i** tahakkuk eder (kâr negatifse 0). Son ödeme yeni ayın **14'ü**.
- Gecikirse her gün borcun %1'i eklenir; 7 gün sonra kasadan zorla çekilir ve itibar −4. Kasa yetmezse eksiye düşer (kredi taksiti gibi).
- **Muhasebeci:** yeni personel, haftalık 18.000 ₺; vergiyi %30 azaltır ve son günde kasada para varsa kendisi öder. Ayda yaklaşık 3 milyon ₺ kârın üstünde kendini çıkarır.
- 28 kutulu **ay şeridi**: bugün, kira günleri, kart son ödemesi, vergi son günü, yaklaşan senet ve mevduat vadeleri.

## C. Gelir-gider dökümü (Ofis → Banka)

Bu ay ve geçen ay yan yana: araç kârı, dükkân ve kira geliri, yatırım, kira ve maaş, kredi ve kart, vergi, diğer; altta net. Kayıtlar `log()` yardımcısına eklenen isteğe bağlı kategoriyle toplanır.

## D. Yatırımlar (Borsa paneli)

Sekmeler: **Özet · Hisse · Kripto · Döviz ve altın · Mevduat · Taksi plakası**. Özet, bütün yatırımın dağılımını ve toplam kârı gösterir.

**Vadeli mevduat**

| Vade | Getiri |
|---|---|
| 7 gün | %0,4 |
| 14 gün | %1,0 |
| 28 gün | %2,4 |

En az 100.000 ₺, toplam en çok 20 milyon ₺, aynı anda 3 hesap. Erken bozunca faiz yok. Vadesinde kendiliğinden kasaya döner; faiz `exchangeProfit`'e yazılır.

**Taksi plakası**

| Tür | Başlangıç değeri | Haftalık kira |
|---|---|---|
| Servis | 900.000 ₺ | değerin %0,55'i |
| Minibüs hattı | 2.500.000 ₺ | %0,60'ı |
| Taksi | 4.500.000 ₺ | %0,65'i |

Değer haftada −%2…+%2,4 oynar (başlangıcın 0,6–2,5 katı arasında). Satışta %3 masraf. Kiracı %6 olasılıkla o hafta ödemez. Toplam en çok 5. Kira ve satış kârı `exchangeProfit`'e yazılır.

## Sunucu: hile denetimi (0008)

Mevduattaki para bugünkü denetimde görünmez. Oyuncu 50 milyon ₺ yatırıp vadesinde geri alınca denetim bunu "servet olağan dışı arttı" sanıp **dürüst oyuncuyu ligden düşürür**. Bu yüzden `wealth_of` şunları da sayar: mevduat anaparası, taksi plakası değeri, kart borcu (eksi). 3. aşama için `properties` alanı da şimdiden sayılır.

Değişiklik yalnız işlevi yeniler; hiçbir oyuncunun kaydını değiştirmez, eski sürümler çalışmaya devam eder. Yeni sürüm yayınlanmadan önce uygulanmalıdır. Canlı veritabanı olduğu için **kullanıcı onayıyla** yapılır.

## Veri

`GameState.card: {active, limit, useCard, spent, statement: {amount, paid, dueDay} | null, locked} | null`, `tax: {monthProfit, due: {amount, dueDay} | null}`, `finance: {month, cur, prev}`, `deposits: {id, amount, rate, endDay}[]`, `taxis: {id, kind, boughtPrice, value}[]`. Personel rolü `muhasebeci`.

Eylemler: `CARD_APPLY`, `CARD_TOGGLE`, `CARD_PAY`, `TAX_PAY`, `DEPOSIT_OPEN`, `DEPOSIT_BREAK`, `TAXI_BUY`, `TAXI_SELL`.

## Testler

- Kart: limit, uygun olmayan masraf, tam / kısmi / hiç ödeme, kilit.
- Vergi: kâr ve zarar ayı, gecikme, zorla çekim, muhasebeci; eski kayıt geriye dönük vergilenmez.
- Mevduat ve taksi: vade, erken bozma, sınırlar; al-sat döngüsü para basmaz.
- **Denge:** 12 ay boyunca bütün parası mevduat ve takside duran oyuncu, aynı parayla araç satan oyuncunun en çok %25'i kadar kazanır. Vergi araç satıcısının gelirini en çok %10 düşürür.
- Sunucu: yalnız test hesaplarıyla, mevduat vadesi dürüst oyuncuyu işaretletmez.

## Yapım sırası

0008 (onayla) → D → A → B → C. Her biri ayrı commit; sonunda inceleme ve APK.
