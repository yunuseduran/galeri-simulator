# Oto Baron: App Store ve Codemagic

## Kurulum (bir kez)

### 1. Apple: uygulama kimliği
[Identifiers](https://developer.apple.com/account/resources/identifiers/list) → **+** → App IDs → App
- Description: `Oto Baron`
- Bundle ID: **Explicit**, `com.otobaron.app`
- Capabilities: **Associated Domains** kutusunu işaretle (davet linkleri için; işaretlenmezse derleme durur).

### 2. App Store Connect: uygulama kaydı
[Apps](https://appstoreconnect.apple.com/apps) → **+** → New App
- Platform: iOS, Name: `Oto Baron`, Primary Language: Turkish, Bundle ID: `com.otobaron.app`, SKU: `otobaron`, Full Access.

### 3. App Store Connect: API anahtarı
[Users and Access → Integrations](https://appstoreconnect.apple.com/access/integrations/api) → **+**
- Ad: `otobaron`, yetki: **App Manager**.
- Issuer ID ve Key ID değerlerini not al. `.p8` dosyasını indir; **yalnız bir kez iner**. Kimseyle paylaşma, projeye koyma.

### 4. Codemagic
1. codemagic.io'da GitHub ile giriş yap, **kişisel hesapta** kal (ücretsiz dakikalar takım hesabında yok). `galeri-simulator` deposunu ekle.
2. Integrations → **Developer Portal** → anahtar adı tam olarak `otobaron`; Issuer ID, Key ID ve `.p8` dosyasını gir.
3. codemagic.yaml settings → Code signing identities → **iOS certificates** → Generate certificate → tür **Apple Distribution**.
   Açılan dosyayı indir, şifresiyle birlikte aynı ekrana **Upload certificate** ile yükle. Dosya bir kez iner, yedekle.
4. Apple'da [Profiles](https://developer.apple.com/account/resources/profiles/list) → **+** → Distribution: **App Store Connect** → `com.otobaron.app` → yeni sertifika → ad `Oto Baron App Store`.
5. Codemagic → **iOS provisioning profiles** → Fetch profiles → bu profili seç ve indir. Yanında yeşil sertifika işareti görünmeli.
6. Uygulamanın Environment variables bölümünde `otobaron` adlı grupla iki değer ekle (bilgisayardaki `.env.local` dosyasından kopyala):
   `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY`. Başka anahtar ekleme.

### 5. Derleme
Codemagic → Start new build → dal seç → **iPhone TestFlight**. Biten paket App Store Connect'in TestFlight sekmesine düşer.
Kendi iPhone'unda denemek için TestFlight → Internal Testing grubuna kendini ekle.

### 6. Davet linkleri
Apple hesabındaki **Team ID** (Membership details, 10 karakter, gizli değil) gelince
`public/.well-known/apple-app-site-association` dosyası yazılıp siteye konur. O zamana kadar davet kodu elle girilir.

## Mağaza metinleri

**Ad (en çok 30):** Oto Baron

**Alt başlık (en çok 30):** Al, tamir et, sat, Baron ol

**Tanıtım metni (en çok 170):**
Küçük bir galeriyle başla, 81 ilde araç al sat, galerini büyüt ve ligin zirvesindeki Baron unvanını kap!

**Anahtar kelimeler (en çok 100):**
galeri,araba,simülasyon,ticaret,al sat,oto,araç,pazarlık,tamir,işletme,tycoon,lig,mezat,esnaf

**Açıklama:**
Küçük bir galeriyle başla, Türkiye'nin 81 ilinde ticaret yap ve ligin zirvesine çık.

ALIM SATIM
İlanları tara, ekspertize sok, pazarlık et. Aracı tamir edip ilana koy, müşteriyle masaya otur.

GALERİNİ KUR
3D şehrinde vitrin, atölye, oto yıkama ve daha fazlasını aç. Çalışan al, şube kur.

PARANI YÖNET
Oyun parasıyla yatırım yap, arsa al, vergi ve kredilerini takip et.

HER GÜN YENİ BİR OLAY
Mezatlar, hafta sonu oto pazarı, ihracat, senetler ve davalar seni bekliyor.

BARON OL
Diğer oyuncularla kapış, kupa topla, özel lig kurup arkadaşlarını davet et. 3.000 kupaya ulaşan Baron olur.

Oyundaki para, yatırım ve borsa tamamen sanaldır; gerçek para kazandırmaz.

## Form cevapları
- Kategori: Games → Simulation (ikinci: Strategy). Ücretsiz. Uygulama içi satın alma yok.
- Privacy Policy URL: `https://galeri-simulator.vercel.app/gizlilik.html`
- Support URL: iletişim bilgisi bulunan bir sayfa olmalı. Destek için kullanılacak e-posta belli olunca siteye bir destek sayfası eklenir.
- App Privacy: **User ID** (kullanıcı adı) ve **Gameplay Content** (ilerleme, lig sonuçları). İkisi de: amaç App Functionality, kimliğe bağlı: evet, izleme (tracking): hayır.
- Yaş anketi: oyuna göre doldur. Şiddet ve gerçek parayla kumar yok; oyuncular birbirinin kullanıcı ve lig adını görür, mesajlaşma yok.
- App Review → Sign-in required: evet. Oyunda bir deneme hesabı aç, bilgilerini yalnız bu forma yaz.
- App Review notu (İngilizce):
  `Oto Baron is a car dealership simulation. All money, investments and stock prices are virtual and have no real-world value. There are no purchases or ads. Accounts can be deleted in Settings (gear icon) > "Hesabı Sil".`

## Görseller
- iPhone 6.9" yatay (2868 × 1320): `ekranlar-iphone/`
- Simge paketin içinde. iPad sürümü yok (yalnız iPhone).

## İncelemede risk
Oyunda gerçek araba markaları ve fotoğrafları var. Apple, izin belgesi isteyebilir ya da reddedebilir.
