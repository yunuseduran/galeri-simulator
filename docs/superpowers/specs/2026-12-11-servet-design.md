# 3. aşama: servet — tasarım

Durum: **onay bekliyor** (2026-12-11).

## Niyet

Oyuncunun isteği (8 maddelik listeden): *"Para kazandıkça mülk alma olsun, satmada"* ve *"Arsa alıp mesela kat karşılığı müteahhite veya kendin yapmayı da ekle"*. Son mesajında ayrıca itibarın "sadece araba alıp satmayla değil" artmasını ve bir şirket ekranını istedi. Oyunun ileri döneminde kazanılan paranın harcanacak ve gösterilecek bir yeri olsun.

**Hedef olmayanlar:** yeni ana ekran (4. aşama); oyuncular arası emlak; gerçek parayla satın alma; yüzlerce parçalık koleksiyon.

**Yapılmayacak:** başka bir oyunun kategori listesi, eşya görselleri, unvanları ya da düzeni.

## Kısıtlar

- Alt çubuk dolu (12 düğme): yeni düğme yok, mevcut panellere sekme eklenir.
- Emlak ve prestij geliri **lige sayılmaz** (`exchangeProfit`).
- Servet `properties[].value` alanına yazılır; sunucu bunu 0008'den beri sayıyor. **Yeni veritabanı değişikliği yok.**
- Yatay telefon asıl ekran; eski kayıtlar açılır; rastgele sonuçlar kayda yazılır.

## Yaklaşımlar

| Konu | Seçenekler | Öneri |
|---|---|---|
| İnşaat | (a) para ver, süre bitince daire al; (b) aşamalı, her aşamada karar | **b**: "kendin yap" ile "müteahhit" arasında gerçek fark olur |
| Prestij | (a) çok parçalı koleksiyon; (b) az sayıda, her biri işe yarayan varlık | **b**: her alım oyunda bir şey değiştirir |
| Şube | (a) ikinci galeri (ayrı stok); (b) o ilde temsilci | **b**: 81 ille oynanan seyahati kısaltır, stok yönetimini ikiye katlamaz |

## A. Emlak (Yatırım → 🏠 Emlak)

Her ay 6 ilan gelir (2 konut, 2 dükkân, 2 arsa; kendi ilin ve büyük iller). Fiyat haftada −%1…+%1,5 oynar; satışta %4 masraf. En çok 8 mülk.

| Tür | Fiyat | Haftalık kira |
|---|---|---|
| Daire | 2–8 milyon ₺ | değerin %0,25'i |
| Dükkân | 4–15 milyon ₺ | %0,40'ı; %8 olasılıkla o hafta boş |
| Arsa | 3–12 milyon ₺ | yok; inşaat yapılabilir |

Daire ve dükkânda oturmak/taşınmak yok; yalnız kira ve değer artışı. Satış hemen olur.

## B. Arsaya inşaat

Aynı anda en çok 2 inşaat. Arsanın büyüklüğüne göre 6–12 daire çıkar. Daire bedeli, arsa değerinden hesaplanır (arsa, toplam daire değerinin yaklaşık %35'idir).

**Kat karşılığı müteahhit**
- 3 teklif gelir: sana kalan pay **%38–52**, süre **8–12 hafta**, müteahhidin güvenilirliği ★–★★★. Yüksek pay veren genelde daha az güvenilirdir.
- Senden para çıkmaz. Güvenilirliğe göre gecikme (2–4 hafta) ya da yarım bırakma (%2 / %7 / %15) olabilir. Kadrolu avukat yarım bırakma riskini yarıya indirir.
- Yarım kalırsa arsa sende kalır, yeni teklif alırsın.

**Kendin yap**
- Dört aşama: **temel → kaba → ince iş → teslim**; her biri 2 hafta. Toplam maliyet, daire değerinin yaklaşık %42'si; aşama başında ödenir. Para yoksa inşaat bekler, batmaz.
- Her aşamada küçük bir karar: *ucuz usta* (−%15 maliyet; %25 olasılıkla o aşama 1 hafta uzar ve dairelerin değeri %3 düşer), *normal*, *kaliteli malzeme* (+%15 maliyet, değer +%6).
- **Topraktan satış:** kaba aşamadan sonra daire, değerinin %85'ine önceden satılıp inşaata para bulunabilir.

Teslimde daireler tek kalem "apartman" olur: daire daire **sat** (%4 masraf) ya da **kiraya ver** (haftalık %0,25). Böylece 8 mülk sınırını doldurmaz.

## C. Prestij (Kariyer → 💎 Prestij)

12 varlık; her birinden bir tane. Satınca parasının %75'i döner. Her biri prestij puanı ve küçük bir fayda verir:

| Varlık | Fiyat | Puan | Faydası |
|---|---|---|---|
| Mekanik kol saati | 400 bin | 4 | pazarlıkta müşteri sabrı +1 |
| Ismarlama takım elbise | 250 bin | 3 | gelen müşteri +%2 |
| Tespih koleksiyonu | 150 bin | 2 | gelen satıcı olasılığı +%5 |
| Klasik makam aracı | 3 mn | 8 | gelen müşteri +%4 |
| Ofis sanat koleksiyonu | 1,5 mn | 6 | müşteri +%0,5 fazla öder |
| Şehir kulübü üyeliği | 2 mn | 7 | mezatta araçlar %2 ucuz başlar |
| Yayla evi | 6 mn | 10 | her pazartesi itibar +1 (80'e kadar) |
| Sahil yazlığı | 15 mn | 14 | müşteri +%0,5 fazla öder |
| Yarış atı | 8 mn | 10 | ayda bir yarış: küçük ödül ya da hiç |
| Sürat teknesi | 12 mn | 12 | ihracat alıcısı +1 |
| Yat | 40 mn | 20 | müşteri +%1 fazla öder |
| Çocuk yurdu bağışı | 5 mn | 12 | itibar +5 (bir kez); satılamaz |

Toplam 108 puan. Unvan: Mahalleli → Tanınan Esnaf (15) → Saygın İş İnsanı (35) → Şehrin Eşrafı (60) → Cemiyet Lideri (90). Müşterinin fazladan ödediği toplam en çok **%2**.

## D. Şirket (Tesis → 🏢 Şirket)

**Şube:** en çok 3, başka bir ilde. Kuruluş 1,5 / 3 / 5 milyon ₺; haftalık gider 30.000 ₺.
- Şubenin ilindeki ilanlarda **oraya gitmeden** ekspertiz, sorgu ve pazarlık yapılır (test sürüşü için gitmek gerekir).
- O ilden nakliye yarı fiyatına; araç yine galeriye gelir.
- Kapatılabilir; para dönmez.

**Karne:** bu ay ve geçen ay ciro, satılan araç, araç kârı, ortalama kâr; büyüme oku; en iyi satış.

**Oto fuarı:** 84 günde bir (3 ay), 3 gün açık. Bir araçla katılırsın (20.000 ₺). Puan: araç durumu, temizlik, kozmetik, özel plaka ve biraz şans. Altın / gümüş / bronz: 150 / 80 / 40 bin ₺ ve itibar +6 / +4 / +2; altın alırsa 7 gün gelen müşteri +%25.

## Veri

`properties: Property[]` (`kind: "daire" | "dukkan" | "arsa" | "insaat" | "apartman"`, `city`, `value`, `boughtPrice`, `build?`, `flats?`, `rented?`), `estateOffers: {month, items}`, `contractorOffers` (arsaya bağlı), `luxuries: string[]`, `branches: number[]`, `expo: {round, done, medal?}`, `fameUntil`.

İnşaat sürerken `value` = arsa + ödenen maliyet; topraktan satılan dairelerin bedeli düşülür.

## Testler

- Emlak: fiyat, kira, masraf, sınırlar; al-sat para basmaz.
- İnşaat: üç teklifin sınırları, yarım kalma, dört aşama, para yokken bekleme, topraktan satışın iki kez sayılmaması, apartmanın daire daire satılması.
- Prestij: her varlık bir kez, %2 tavan, bağışın itibarı bir kez.
- Şube: ilan yetkisi yalnız o ilde, nakliye, sınır. Fuar: zamanında ve bir kez.
- **Denge (12 ay):** 60 milyon ₺ ile emlak ve inşaat yapan, aynı süre 4 araçlık galeri işletenin en çok %60'ı kadar kazanır. Müteahhit ile kendin yap arasındaki fark en çok 2 kat.
- Sunucu: inşaat tesliminde değer artışı denetim sınırının altında kalır.

## Yapım sırası

A → B → D → C. Her biri ayrı commit; sonunda inceleme ve APK.
