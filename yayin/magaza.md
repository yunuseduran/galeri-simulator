# Oto Baron: Google Play formu

## Metinler
**Uygulama adı:** Oto Baron

**Kısa açıklama (en çok 80 karakter):**
Araç al, tamir et, pazarlıkla sat. Galerini büyüt, ligde Baron ol!

**Tam açıklama:**
Küçük bir galeriyle başla, Türkiye'nin 81 ilinde ticaret yap ve ligin zirvesine çık.

🚗 ALIM SATIM
İlanları tara, ekspertize sok, pazarlık et. Aracı tamir edip ilana koy, müşteriyle masaya otur.

🏗️ GALERİNİ KUR
3D şehrinde vitrin, atölye, oto yıkama ve daha fazlasını aç. Çalışan al, şube kur.

📈 PARANI YÖNET
Oyun parasıyla yatırım yap, arsa al, vergi ve kredilerini takip et.

⚖️ HER GÜN YENİ BİR OLAY
Mezatlar, hafta sonu oto pazarı, ihracat, senetler ve davalar seni bekliyor.

👑 BARON OL
Diğer oyuncularla kapış, kupa topla, özel lig kurup arkadaşlarını davet et. 3.000 kupaya ulaşan Baron olur.

Oyundaki para, yatırım ve borsa tamamen sanaldır; gerçek para kazandırmaz.

## Görseller
- Simge: `simge-512.png`
- Kapak: `kapak-1024x500.png`
- Telefon ekranları: `ekranlar/`

## Form cevapları
- Tür: Oyun, Simülasyon. Ücretsiz. Reklam yok. Uygulama içi satın alma yok.
- Hedef yaş: 13 ve üstü (çocuklara yönelik değil).
- Gizlilik politikası: `https://otobaron.site/gizlilik.html`
- Hesap silme adresi: `https://otobaron.site/hesap-silme.html`
- Uygulama erişimi: giriş gerekir. İnceleyen kişi için oyunda bir deneme hesabı aç ve bilgilerini forma yaz.
- Veri güvenliği: kullanıcı kimliği (kullanıcı adı) ve uygulama etkinliği (oyun ilerlemesi, lig sonuçları) toplanır.
  Amaç: uygulama işlevi ve hesap yönetimi. Aktarımda şifrelenir, kullanıcı silebilir, reklam için paylaşılmaz.
- İçerik derecelendirmesi: anketi oyuna göre doldur. Şiddet ve gerçek parayla kumar yok; oyuncular birbirinin adını görür.

## Sıra
1. Siteyi yayınla (gizlilik ve hesap silme sayfaları açılmalı).
2. `scripts/store-key.ps1` ile yükleme anahtarını oluştur ve yedekle.
3. `npm run build:store` → `yayin/oto-baron.aab`
4. Play Console'da uygulamayı aç, paketi kapalı teste yükle.
5. Play Console'daki "Uygulama imzalama" SHA-256 değerini `public/.well-known/assetlinks.json` dosyasına ekle ve siteyi yayınla
   (davet linkleri uygulamada açılsın diye).
6. Her yeni pakette `android/app/build.gradle` içindeki `versionCode` bir artırılır.
