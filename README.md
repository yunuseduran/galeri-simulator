# 🚗 Galeri Simülatörü

Türkiye temalı ikinci el araba galerisi simülasyonu. Tarayıcıda çalışır, ilerleme otomatik kaydedilir.

## Nasıl Çalıştırılır

```
npm install   (sadece ilk seferde)
npm run dev
```

Sonra tarayıcıda **http://localhost:5180** adresini açın.

## Oyun Özellikleri

- **81 il pazarı** — Türkiye'nin her ilinden ilanlar; aracı incelemek için o ile gitmek gerekir (yol masrafı + saat). Mesafeler gerçek koordinatlardan hesaplanır.
- **Ekspertiz & gizli arızalar** — Bazı satıcılar tramer gizler; ekspertiz gerçeği ortaya çıkarır. Ekspertizsiz alınan araç eve gelince arıza çıkarabilir!
- **3 dakikalık test sürüşü** (mini oyun) — Ok tuşları/WASD ile sür. Arızalı araç sürüşte kendini ele verir: direksiyon çekmesi, zayıf fren, motor teklemesi, hararet, mavi duman... Kaza yaparsan satıcıya hasar ödersin.
- **Pazarlık sistemi** — Hem satıcıyla hem müşteriyle tur bazlı teklif/karşı teklif. Çok düşük teklif satıcıyı masadan kaldırır; sabır biter, fırsat kaçar.
- **Atölye** — Parça tamiri (motor, şanzıman, fren...), arıza giderme, detaylı temizlik, koltuk kılıfı, jant, multimedya, cam filmi, seramik kaplama. Hepsi aracın değerini artırır ama gün sürer.
- **Müşteri tipleri** — Aceleci (yüksek öder), sıkı pazarlıkçı, titiz (gizli arızayı yakalarsa itibarını yakar!).
- **Günlük döngü** — Her gün yeni ilanlar, yeni müşteriler, piyasa dalgalanmaları, rastgele arızalar. Haftada bir kira ödenir.
- **İtibar** — Sorunsuz satışlar itibar kazandırır → daha çok, daha cömert müşteri. Arızalı araç kakalarsan itibarın düşer.
- **Toptancı** — Nakde sıkışırsan aracı anında değerinin ~%78'ine satabilirsin.
- **SVG Türkiye haritası** — Seyahat ekranında tıklanabilir harita; ilan olan iller yeşil rozetle görünür.
- **Ses efektleri** — WebAudio ile sentezlenmiş sesler: satış zili, mezat tokmağı, test sürüşünde hıza göre değişen motor sesi, kaza... Üst bardan kapatılabilir (🔊/🔇).
- **Banka (🏦 Ofis)** — 3 kredi paketi (büyükleri itibar ister). Taksitler her gün sonu otomatik çekilir; erken kapatma itibar kazandırır, kasayı eksiye düşürmek itibar yakar.
- **Mezat günleri** — Her 5 günde bir rastgele bir ilde banka mezadı. Bir gün önceden duyurulur; açılış fiyatları piyasanın yarısı ama ekspertiz/test sürüşü yok ve rakip galericiler canlı teklif yükseltir.
- **Ekip** — Usta (atölye %15 ucuz + 1 gün hızlı), Satış Danışmanı (daha çok ve daha cömert müşteri), Detaycı (araçlar tozlanmaz, her gün parlar). Maaşlar haftalık ödenir.
- **🏆 Galericiler Ligi** — 8 yapay zekâlı rakip galeri her gün alıp satar; sıralama toplam kâra göredir. Lig sekmesinde tablo, sekme rozetinde anlık sıranız. 1 numaraya çıkınca büyük kutlama!
- **Görsel efektler** — Satışta konfeti yağmuru, animasyonlu para sayacı ve uçan +/- tutarlar, gün geçiş ekranı, önemli olaylar için köşe bildirimleri (toast), yumuşak modal/kart animasyonları.
- **🎖️ Sonsuz kariyer** — Oyun bitmez! Her eylem XP verir (alım +40, satış +60 ve kâra göre bonus, mezat +60, tamir +15...). Seviyeler sonsuzdur; her seviye büyüyen para ödülü, unvan ("Çaylak" → "Oto Baronu" → "Otomotiv Efsanesi N") ve belirli seviyelerde **kalıcı ayrıcalıklar** getirir: ucuz ekspertiz (S3), yakıt indirimi (S5), cömert müşteriler (S8), sanayi indirimi (S10), ünlü galeri (S12), mezat nakliyesi yarı fiyat (S15), vergi indirimi (S20).
- **Kademeli başarımlar** — Satış Ustası, Koleksiyoncu, Kâr Makinesi, Anadolu Gezgini (81 il), Mezat Kurdu, Usta Eller, Yol Canavarı... Her kademe para + XP öder; eşikler sonsuza kadar büyür, ödüller de öyle.

- **🏗️ Tesis sistemi (BenelOil tarzı, CANLI SAHNE)** — Galeri artık hareketli bir oyun sahnesidir: yoldan trafik akar, pompaya müşteri yanaşıp yakıt alır, yıkamada köpükler uçuşur, atölyede iş varsa kıvılcım çıkar, müşteriler vitrine yürür, bulutlar süzülür ve saat ilerledikçe gün batar, ışıklar yanar. Vitrindeki araçlar gerçek envanterinizdir. Binaya tıklayıp yönetirsiniz: her dükkanı ayrı ayrı inşa edip yükseltirsiniz. **Vitrin** (araç kapasitesi), **Tamirhane** (yoksa dış sanayi %30 zamlı; Sv.2 %10, Sv.3 %20 indirim + 1 gün hız), **Oto Yıkama** (günlük gelir + araçları her gün parlatır), **Yedek Parça** (gelir + tamir indirimi), **Kafeterya** (müşteri cömertliği + sabrı), **Akaryakıt Pompası** (en yüksek gelir + yol masrafı indirimi), **Ek Otopark** (+1'er kapasite). Dükkan cirosu her gün sonunda kasaya girer; "Tesis Kralı" başarımı toplam seviyeye ödül verir.
- **🌍 3D OYUN DÜNYASI (ana arayüz)** — Oyun artık Three.js ile gerçek bir 3D dünyadan yönetilir: galeri kompleksiniz üç boyutlu binalarla yükselir, kamerayı sürükleyerek döndürür, tekerlek/iki parmakla yakınlaşırsınız. **Binalara tıklamak ilgili ekranı panel olarak sahnenin üzerine kaydırır** (Vitrin→Galerim, Tamirhane→Atölye, reklam panosu→İlanlar, bayrak→Lig, Ofis kulübesi→Ofis; diğer dükkanlar→Tesis). Dünya canlıdır: yoldan 3D trafik akar, pompaya müşteri yanaşıp "+₺" bırakır, yıkamada köpükler yükselir, atölyede iş varsa kıvılcım fışkırır, müşteriler kaldırımda gezinir, bayrak dalgalanır; oyun saatine göre gün batar, gece bina camları ışıldar. Bina seviyeleri yükseldikçe 3D modeller büyür. Sekme çubuğu yerine oyun tarzı alt HUD (rozetli) vardır.
- **🎮 Tam ekran oyun arayüzü (diegetik HUD)** — 3D dünya tüm ekranı kaplar; kasa/gün/itibar çubuğu ve oyun tuşları sahnenin içinde yarı saydam HUD olarak durur. Bir binaya, müşteriye ya da tuşa dokununca **kamera oraya uçar** ve ilgili ekran mobil oyun kartı gibi sahnenin üstünde açılır; kapatınca kamera genel görünüme süzülür.
- **🛒 Raf düzeninde ilan pazarı** — İlanlar yatay kaydırılan raflarda: 🔥 Fırsat rafı (acil satılıklar), 📍 Bulunduğun il, 🚗 Yakın iller (≤300 km), 🗺️ Uzak iller. Karta dokununca modal yerine ekran içinde kayarak detaya geçilir ("← Raflara Dön").
- **🚗 Kendin sürerek getirme** — Pazarlık bitince seçim: 🚚 Nakliyeyle gönder (ücretli, uzaksa yarın gelir) ya da **🚗 Kendin Sür (3D)**: nakliye bedava, mesafeye göre 15–60 saniyelik 3D yolculuk (kalan km göstergesiyle), araç hemen vitrinde ve siz galeriye dönmüş olursunuz. Riskler sizde: gizli arızalı araç yolda kalabilir (çekici ücreti + arıza ortaya çıkar), trafiğe çarparsanız hasar bedeli ve parça yıpranması. Sürüşte fark ettiğiniz arızalar bilinen arıza olur. Reducer testi: `npm run test:buy-sur`.
- **⚖️ Avukat / Hukuk Bürosu** — 3D dünyada sütunlu avukat binası (ve dock'ta ⚖️ tuşu). İlanlarda %9 ihtimalle gizli hukuki sorun (haciz / banka rehni / sahte evrak) vardır; bu araçlar cazip fiyatla ilan edilir. **⚖️ Hukuki Sorgu** (2.500 ₺) satın almadan önce tespit eder. Sorunlu aracı alırsanız 3 gün içinde Avukat panelinden **Uzlaş** (kesin çözüm, değerin %12'si) ya da **Dava Aç** (%65 kazanma) çözmelisiniz, yoksa araç **icradan alınır**. Çözmeden müşteriye satarsanız alıcı dava açar (tazminat + itibar kaybı); toptancı da almaz. Ofis → Ekip'ten **kadrolu avukat** (haftalık 35.000 ₺) tutarsanız tüm hukuk ücretleri yarıya iner, davalar %85 kazanılır, senet temerrüdü azalır, kira hasarında tazminat alınır.
- **🧾 Senetle (taksitli) satış** — Müşteriyle fiyatta anlaşınca ödeme seçilir: Peşin ya da **Senetli 4/8/12 hafta** (%25 peşinat + haftalık taksit, vade farkı +%5/+%11/+%18). Taksitler gün sonunda otomatik tahsil edilir; müşteri tipine göre ödemeyen çıkar (aceleci riskli, titiz güvenilir). Gecikmişte **İhtar** (%65) ya da **İcra Takibi** (%70) çekilir; 3 gecikmede senet batar. Avukat panelinde tüm senetler ilerleme çubuğuyla izlenir.
- **🏷️ Kasa kodlu üst segment** — Üst segment araçlar model yılına göre kasa (nesil) kodu taşır: BMW 3 (E90/F30/G20), BMW 5 (E60/F10/G30/G60), Mercedes C (W204/W205/W206), E (W212/W213/W214), **G 63 AMG (G-Kasa W463/W463A)**, Audi A4 (B8/B9), Passat, Volvo S60, Superb. İlan kartında, detayda ve özelliklerde görünür; İlanlar'da "💎 Üst segment" rafı vardır.
- **👑 Lüks galeri (10 mn ₺+)** — Kasası 10 milyon ₺'yi aşan oyuncuya her zaman en az 12 lüks ilan çıkar (Porsche 911, Range Rover, Maybach, Bentley, Urus, Ferrari Roma, Rolls-Royce Ghost). Bu ilanlarda istenen fiyat **ve** satıcının pazarlık tabanı hiçbir koşulda 10 milyon ₺'nin altına inmez. Kasa eşiğin altındaysa İlanlar'daki 👑 raf kilitli görünür; normal ilanlara lüks araç karışmaz. Lüks araçlar ihracatta Katar alıcılarına da gider. Test: `npm run test:luxury`.
- **🧰 Cilalama / kalite** — Tüm para alanları (teklif, etiket fiyatı, borsa tutarı) artık tamamen silinebilir, binlik ayraçla gösterilir, Enter ile gönderilir, ↑/↓ ile ayarlanır. Pazarlık sohbetleri yeni mesajda otomatik en alta kayar. **Hata düzeltmesi:** müşterinin sabrı bitince sizin sorduğunuzdan düşük fiyata (örn. 785k sorulmuşken 765k) otomatik anlaşma yapılıyordu; artık müşteri "son sözüm bu" der ve karar sizdedir, ayrıca müşteri hiçbir zaman sorulan fiyatın altına inmez. ⚙️ **Ayarlar**: ses, tur, kayıt yedeği kopyala/yükle, güvenli sıfırlama. Hata yakalayıcı (beyaz ekran yerine kurtarma ekranı), Esc ile pencere/ekran kapatma, gün sonu "Dün net: ±X ₺" özeti, tarayıcı sekme ikonu. `npm test` tüm test paketlerini çalıştırır.
- **🎓 Onboarding turu** — Yeni oyuncu ilk açılışta 13 adımlık tura girer: kamera sırayla İlanlar, Galerim, Atölye, Müşteriler, Tesis, Ofis, Avukat, Borsa, İhracat, Lig, Kariyer binalarına uçar, her adımda ofisin ne işe yaradığı ve ipuçları anlatılır. "Ekranı Gör" o ofisin ekranını açar (kapatınca tur kaldığı adımdan sürer), ilgili dock tuşu yanıp söner. Üst çubuktaki **🎓 Turu Başlat** ile istediğin zaman yeniden başlatılır; "Turu Kapat" ile bırakılır (hesap başına bir kez otomatik).
- **📱 Mobil tam sürüm** — Telefonda tüm özellikler açıktır: sıkıştırılmış üst HUD, kaydırılabilir alt dock, dikey ekranda kamerayı uzaklaştıran uçuşlar, tam ekran paneller, tur kartı. Android APK: `android/app/build/outputs/apk/debug/app-debug.apk`.
- **📈 Borsa, kripto, döviz** — 3D dünyada cam Borsa kulesi (dock'ta 📈). 4 hisse (Anadolu Holding, Oto Sanayi, Enerji, Bankacılık), 3 kripto (Bitkoin, Etheri, DogeKurt — çok oynak) ve Dolar/Euro; tamamı kurgusal isimli. Fiyatlar her gün sonunda rastgele yürüyüşle değişir (nadir şok/haber olayları deftere düşer), 30 günlük mini grafik, TL tutarıyla al, %50/hepsini sat, komisyon (hisse %0,4 / kripto %1 / döviz %0,2). Gerçekleşen kâr toplam kâra ve lige yansır.
- **🚢 İhracat Ofisi** — Limandaki 3D depo/konteyner binası (dock'ta 🚢). Yurt dışı alıcılar (Almanya, Irak, Katar…) segment/model/km şartıyla piyasanın %10–30 üstünde öder (%3 komisyon). Alıcının ekspertizi gizli arızayı bulursa ihracat reddedilir ve 6.000 ₺ ekspertiz ücreti kaybedilir; bilinen arızalı veya hukuki sorunlu araç ihraç edilemez. Talepler 3–8 gün açık kalır, hep ≥4 talep bulunur.
- **🔑 Araç kiralama** — Vitrindeki araçları 10/20/30 günlüğüne kiraya verin (günlük ≈ değerin %0,34'ü); kirada araç satılamaz/tamir edilemez, dönüşte %25 hasar riski.
- **🗺️ Her ilde en az 5 ilan** — 81 ilin her birinde her zaman ≥5 araç vardır (başlangıçta ~465 ilan, her gün ~30-50 yeni ilan eklenir); raflar en yakın 30 aracı gösterir.
- **🏎️ 3D test sürüşü** — Test sürüşü artık üç boyutlu: arkadan kamera, 3 şeritli otoyol, yol kenarı ağaçları, gerçek trafik. Arızalar 3D sürüş hissine yansır: rot çekmesi araç sağa kayar, zayıf fren geç durdurur, motor teklemesi kamerayı titretir, yağ yakan motor arkada duman bırakır, hararet göstergesi yükselir. Çarpışma = kaza + hasar tazminatı. Klavye (ok/WASD) veya ekrandaki iki başparmak pedalları.
- **🛣️ Yolculuk sineması** — Başka ile giderken tam ekran araba içi geçiş oynar: ön camdan akan yol, kayan tepeler, direksiyon sallanır, hız ibresi titrer, yaklaşan yeşil tabelada hedef şehir ve kalan km yazar; gece yolculuklarında farlar yolu aydınlatır. Süre mesafeye göre uzar (Geç ⏭ ile atlanabilir) ve HER seyahatte otomatik tetiklenir (harita, ilan, mezat).
- **🏗️ 3D inşaat animasyonu** — Tesiste bir dükkan kurunca/yükseltince bina 3D dünyada toz bulutları arasında yerden yükselir, üstünde çekiç sallanır. Kaldırımdaki yürüyen müşteriler artık tıklanabilir (Müşteriler panelini açar) ve yürüme salınımıyla hareket eder — mobilde dokunmatik dahil.
- **🎬 Her sekmede canlı sahne** — Tüm sekmelerin tepesinde oyun durumuna bağlı animasyonlu bir sahne oynar: Galerim'de spot ışıklı showroom (gerçek envanteriniz podyumda, fiyat etiketleri sallanır), İlanlar'da gerçek ilanları dönen dev reklam panolu cadde, Atölye'de liftte tamir edilen araç ve kıvılcımlar (iş yoksa usta çay içer), Müşteriler'de kapı önünde volta atan gerçek müşteriler (düşünce balonlarıyla; kimse yoksa çöl çalısı yuvarlanır), Ofis'te canlı grafikli bilgisayar + kasayla orantılı para destesi + çalışan masaları, Lig'de **kâra göre konumlanan yarış pisti**, Kariyer'de XP'yle zirveye tırmanan araç, Defter'de yazılan muhasebe defteri + KÂRDA/ZARARDA damgası.
- **👤 Hesap & giriş** — Kullanıcı adı + şifreyle kayıt ol / giriş yap. Oturum tarayıcıda saklanır; tarayıcıyı kapatsan bile açık kalır ve **kaldığın yerden devam edersin**. Her kullanıcının ilerlemesi ayrı kaydedilir.
- **👥 Oyuncular Ligi** — Aynı cihazda kayıtlı tüm oyuncular toplam kâra göre sıralanır. Lig sekmesinde "Oyuncular Ligi" (gerçek hesaplar) ve "Yapay Zekâ Rakipler" olarak iki görünüm; galeri, merkez, seviye, satış, kâr ve itibar detaylarıyla.

## 📱 Android (APK)

Oyun Capacitor ile Android uygulamasına sarılmıştır ve dokunmatik ekrana uyarlanmıştır
(44px+ dokunma hedefleri, tek sütun düzen, test sürüşünde iki başparmak pedal kontrolü).

```
npm run build          # web derlemesi
npx cap sync android   # dist'i Android projesine kopyalar
cd android
java -classpath gradle\wrapper\gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain assembleDebug
```

- Çıktı: `android/app/build/outputs/apk/debug/app-debug.apk` — telefona kopyalayıp kurun
  (kurulumda "bilinmeyen kaynaklara izin ver" gerekir).
- Capacitor 8, Java 21 ister. Proje içinde `.tooling/jdk-21.0.11+10` altında taşınabilir
  Temurin JDK 21 vardır; `android/gradle.properties` → `org.gradle.java.home` oraya bakar.
  (`gradlew.bat` PowerShell'de "classpath" hatası verirse yukarıdaki java komutunu kullanın.)
- Android Studio kuruluysa `npx cap open android` deyip Run tuşuyla da telefona yükleyebilirsiniz.

## 🎮 Unity'ye Geçiş

`unity-export/` klasöründe Unity'ye hazır paket vardır: `data.json` (81 il, 34 model, arızalar,
krediler, başarımlar ve tüm denge sabitleri) + C# portları (`GameData.cs`, `Valuation.cs`,
`Negotiation.cs`). Kurulum adımları: `unity-export/README.md`. Veri değişince yenilemek için:
`npm run export:unity`.

## Teknoloji

Vite + React + TypeScript. Kayıt: tarayıcı localStorage (otomatik, hesap bazlı).
Mobil sarmalayıcı: Capacitor 8 (Android).

## 3D modeller

Şehirdeki modeller [Kenney](https://kenney.nl) paketlerindendir (CC0). Ayrıntı: `public/models/LICENSES.md`.
