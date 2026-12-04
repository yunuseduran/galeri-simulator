# 3D şehri gerçekçi ve akıcı hale getirme (Aşama 1)

Tarih: 2026-12-04 · Durum: onaylandı (2026-12-04)

## Amaç ve neden

Oyun mağazaya çıkacak. Hedef, "Piyasa Kurdu: Galerici Oyunu" ayarında, daha gerçekçi ve telefonda daha akıcı bir his. Oynanıştaki bekleme süreleri sorun değil. Ana ekran 3D şehir olarak kalacak.

## Bugünkü durum

- Şehir tamamen kodla üretiliyor (`src/components/Hub3D.tsx`): düz renkli kutular, silindirler, küreler. Hazır model veya kaplama yok.
- Gölge yok; bir yarımküre ışığı ve bir güneş ışığı var.
- Tabelalar emojili metin. Bazı emojiler Windows 10'da boş kutu görünüyor.
- Dikey ekranda genel görünüm kamerası ayarlanmıyor (yalnızca bina yakınlaşmaları ayarlanıyor). Telefonda sahne köşeli ve boş arsa ağırlıklı görünüyor.
- Üst ve alt çubuklar telefonda sahnenin önemli bir kısmını kaplıyor.
- Panel açıkken 3D çizim durmuyor.

## Hedefler

1. Arabalar, binalar, yol, çevre ve insanlar tanınabilir 3D modeller olsun.
2. Işık ve gölge sahneye derinlik versin; gündüz, akşam, gece geçişi korunsun.
3. Telefonda dikey ekranda açılışta galeri (vitrin, atölye, yol) kadraja otursun.
4. Boş arsalar bakımlı ve "satın alınabilir arsa" gibi görünsün.
5. Üst ve alt çubuklar küçülsün, sahneye yer açılsın.
6. Panel açıkken ve uygulama arka plandayken 3D çizim dursun.

## Hedef olmayanlar

Sonraki aşamalara kalanlar: ilan kartlarındaki araç görselleri, sohbetli pazarlık, uydurma marka adları, kayıt performansı, mağaza hazırlığı. Oyun mantığı, denge ve kayıt biçimi bu aşamada değişmez. Test sürüşü ve diğer sahneler değişmez.

## Başarısızlık sayılacaklar

- Orta seviye telefonda sahne takılıyorsa.
- Farklı paketlerden gelen modeller birbirine uymuyorsa.
- Bugün tıklanabilen herhangi bir şey tıklanamaz hale geldiyse.
- Lisansı ticari kullanıma açık olmayan bir dosya projeye girdiyse.
- Rakibin adı, görselleri veya tasarımı kopyalandıysa.

## Yaklaşımlar

| Yol | Artı | Eksi |
|---|---|---|
| 1. Mevcut şekilleri güzelleştirmek | İndirme ve lisans yok, hızlı | Arabalar ve binalar kutu kalır |
| **2. Hazır CC0 model paketleri (seçildi)** | Belirgin fark, telefonda hafif | Fotoğraf gerçekçiliği yok |
| 3. Gerçeğe yakın detaylı modeller | En gerçekçi | Büyük dosya, takılma riski, tutarlı ve lisanslı model bulmak zor |

Sen 2'yi seçtin; hem gerçekçilik hem akıcılık istediğin için. 1'deki ışık ve gölge iyileştirmeleri de dahil.

## Modeller

Tek bir görsel dil için ana kaynak Kenney (lisans sayfalarında "CC0 License" yazıyor):

| Paket | Kullanım |
|---|---|
| [Car Kit](https://kenney.nl/assets/car-kit) | yol trafiği, vitrin, otopark, pompa müşterisi |
| [City Kit (Commercial)](https://kenney.nl/assets/city-kit-commercial) | ofis, avukat, borsa, galeri çevresi |
| [City Kit (Industrial)](https://kenney.nl/assets/city-kit-industrial) | atölye, yedek parça, ihracat deposu |
| [City Kit (Roads)](https://kenney.nl/assets/city-kit-roads) | yol, kaldırım, sokak öğeleri |
| [City Kit (Suburban)](https://kenney.nl/assets/city-kit-suburban) | arka plan, ağaç ve çit (varsa) |
| [Mini Characters](https://kenney.nl/assets/mini-characters) | yürüyen müşteriler ("Animated" etiketli) |

Henüz doğrulanmayanlar: paketlerin dosya biçimi, indirme boyutu ve tek tek içeriği sayfalarda yazmıyor. Her indirmeden önce dosya adı, kaynak ve boyut sana sorulur; indirince içerik kontrol edilir. Benzin istasyonu, galeri vitrini gibi hazır modeli çıkmayan yapılar, paket parçaları ve basit şekillerle birleştirilerek kurulur. glTF/GLB çıkmazsa durup seçenekleri sana getiririm.

## Nasıl kurulacak

- **Dosyalar:** yalnızca kullanılan modeller `public/models/` altında, GLB olarak. Uygulamayla paketlenir, internet gerektirmez. Kaynak ve lisans `public/models/LICENSES.md` dosyasına yazılır.
- **Kod:** `Hub3D.tsx` (948 satır) bölünür: model yükleme ve önbellek, sahne ve ışık, binalar, hareketli aktörler, kamera ve dokunma. Dışarıya verdiği arayüz (`onOpen`, `flyTo`, `PanelKey`) aynı kalır.
- **Yükleme:** modeller açılışta bir kez yüklenir, sonra kopyalanır. Yüklenirken kısa bir yükleme göstergesi çıkar. Bir model yüklenemezse bugünkü basit şekil gösterilir, oyun açılmaya devam eder.
- **Davranışlar korunur:** seviyeye göre büyüyen binalar, inşaat animasyonu, envanterdeki araçların görünmesi, atölye kıvılcımı, yıkama köpüğü, pompa döngüsü, saat bazlı gökyüzü, tur uçuşları.
- **Işık:** tek güneşten yumuşak gölge, ton eşleme, gece pencere ışıkları. Zayıf cihazda kare hızı düşerse önce gölge, sonra çözünürlük kısılır.
- **Tabelalar:** emoji yerine her cihazda aynı görünen, arka planlı yazı etiketleri.
- **Kamera:** dikey ekran için ayrı genel görünüm.
- **Boş arsa:** çitli arsa, "Satılık arsa" tabelası, dokununca bugünkü gibi tesis paneli.
- **Çubuklar:** telefonda üstte tek satır (kasa, gün/saat, itibar, Günü Bitir); diğer tuşlar bir menüye. Altta daha alçak tuş çubuğu.
- **Durdurma:** panel açılıp kamera uçuşu bitince ve sekme gizliyken çizim durur; kapanınca devam eder.

## Ölçülebilir sınırlar (benim önerim)

- Orta seviye Android telefonda en az 30 kare/sn, hedef 60.
- Modellerin uygulamaya eklediği boyut 5 MB'ın altında.
- Sahne aşamadan önce ve sonra aynı yöntemle ölçülür (kare süresi, çizim çağrısı sayısı).

## Doğrulama

- `npm run build` ve `npm test` geçer.
- Tarayıcıda telefon ve masaüstü boyutunda: her bina ve müşteri tıklanır, tur baştan sona gezilir, bir tesis inşa edilir, gece saatine bakılır.
- Gerçek telefonda kare hızı ancak senin cihazında APK ile denenebilir; bu yapılana kadar telefon performansı doğrulanmış sayılmaz.

## Uygulayana bırakılanlar

Hangi bina için hangi model parçası, parsel içi yerleşim, renk tonları, ışık değerleri, dosya adları.
