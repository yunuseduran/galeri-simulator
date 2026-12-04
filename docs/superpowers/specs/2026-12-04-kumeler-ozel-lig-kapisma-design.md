# Kümeler, özel lig ve bireysel kapışma

Tarih: 2026-12-04 · Durum: onay bekliyor (okuyucu kontrolü tamam) · Önceki aşama: `2026-12-04-bulut-kayit-canli-lig-design.md`

## Amaç ve neden

Bulut ligi çalışıyor ve kullanıcı telefonda denedi. Sıradaki hedef, oyuncuyu geri getiren rekabet:
- Kademeli kümelerle her an hissedilen bir ilerleme.
- Arkadaşlarla kurulan küçük ligler ve WhatsApp'tan paylaşılan davet linki.
- Rastgele rakiple bire bir kapışma.

## Hedefler

1. **Kupa puanı ve kümeler:** Amatör 1-3, Usta 1-3, Profesyonel 1-3, Efsane. Her küme 300 puan (Amatör 1: 0-299 … Profesyonel 3: 2400-2699, Efsane: 2700+). Puan 0'ın altına inmez.
2. **Genel lig:** iki görünüm. "Tümü" (bugünkü gibi toplam kâr) ve "Kümem" (aynı kümedekiler, kupa puanına göre).
3. **Bireysel kapışma:**
   - "Rakip Bul" kendi kümenden rastgele bir rakip seçer. Rakibin o an oynuyor olması gerekmez.
   - Kapışma 24 saat sürer. Bu sürede daha çok kâr eden kazanır.
   - Kazanan +30, kaybeden −20 puan alır. Beraberlikte puan değişmez.
   - Günde en çok 3 puanlı kapışma başlatılır (Türkiye günü). Aynı anda en çok 1 puanlı kapışma açık olabilir.
   - Kümede uygun oyuncu yoksa rakip, kümeye göre ayarlı bir yapay zekâ galericisidir.
4. **Özel lig:**
   - Oyuncu ad vererek lig kurar ve moderatör olur. En çok 12 üye. Bir oyuncu en çok 5 lige üye olabilir.
   - Sıralama haftalık kâra göre yapılır. Hafta pazartesi 00:00'da (Türkiye saati) başlar.
   - Hafta bitince son 3 oyuncu "düşme hattı"nda işaretlenir. Moderatör, yeni hafta boyunca yalnızca bu 3 kişiyi ligden çıkarabilir.
   - Üye istediğinde ligden ayrılabilir. Moderatör ligi kapatabilir.
   - Ligdeki arkadaşa "Kapış" denebilir: puansız dostluk kapışması, sayılmaz.
5. **Davet linki:**
   - Lig ekranındaki "Davet Et", telefonun paylaşma menüsünü açar (WhatsApp dahil).
   - Paylaşılan metin: "Galeri Simülatörü'nde ‹lig adı› ligime katıl: https://‹site›/davet/ABC123".
   - Oyun yüklüyse link uygulamayı açar ve katılma ekranına götürür. Yüklü değilse aynı adres indirme bilgisi ve davet kodunu gösteren bir sayfa açar.
   - Kod uygulamada elle de girilebilir.

## Hedef olmayanlar

- Anlık (eş zamanlı) oyun ve sohbet.
- Sezon ödülleri, puan sıfırlama.
- iPhone evrensel linkleri: şimdilik yalnız Android.
- Oyunun web sürümünü yayına almak.
- Satın alma ve oyun dengesi.

## Başarısızlık sayılacaklar

- İşaretli (hileli) oyuncu kapışmaya girebilir ya da puan kazanabilirse.
- Moderatör düşme hattı dışındaki birini çıkarabilirse.
- Bir oyuncu başkasının kapışmasını ya da üyesi olmadığı ligin üyelerini görebilir, değiştirebilirse.
- WhatsApp'tan gelen link uygulama yüklüyken uygulamayı açmazsa.

## Yaklaşımlar

| Yol | Artı | Eksi |
|---|---|---|
| **1. Her şey veritabanı fonksiyonlarında (seçildi)** | Yeni servis yok, kayıt denetimiyle aynı yerde, testi kolay | Oynamayan oyuncunun haftası bakılınca hesaplanır |
| 2. Zamanlanmış görevler (pg_cron) | Sonuçlar tam zamanında | Zamanlayıcı kurulumu, sessiz hata riski |
| 3. Edge Functions | Esnek | Yeni çalışma ortamı, dağıtım ve anahtar yönetimi |

Kullanıcı 1'i seçti.

## Tasarım

### Hafta
- Hafta kimliği: `date_trunc('week', now() at time zone 'Europe/Istanbul')::date` (pazartesi).
- `saves` tablosuna `week_id`, `week_start_profit`, `last_week_id`, `last_week_profit` eklenir. `submit_save` hafta değişince:
  - `last_week_id ← eski week_id`
  - `last_week_profit ← önceki kârı − week_start_profit`
  - `week_start_profit ← önceki kayıttaki kâr`
  - `week_id ← bu hafta`
- Haftalık kâr = kâr − week_start_profit. O hafta hiç kayıt yoksa 0 sayılır.
- Geçen haftanın kârı, `last_week_id` gerçekten geçen haftaysa kullanılır, değilse 0.
- Bu alanlar `league` tablosuna da yazılır (özel lig sıralaması okunsun diye).

### Kupa puanı
- `league` tablosuna `trophies` (0), `wins`, `losses` eklenir.
- Küme puandan hesaplanır, saklanmaz. İstemcide `tierOf(trophies)` ile; sunucuda aynı aralıklar `tier_of(trophies)` ile.

### Kapışma
- `duels` tablosu:
  - kim (A), rakip (B ya da yapay zekâ adı), puanlı mı, küme, başlangıç ve bitiş zamanı
  - A ve B'nin başlangıç ve son kârları
  - yapay zekânın 24 saat hedef kârı
  - durum, kazanan, puan değişimleri
- `submit_save`, oyuncunun bitmemiş kapışmalarındaki "son kâr" değerini günceller. Bitişten sonra gelen kayıtlar kapışmayı etkilemez.
- `find_duel()`:
  - İşaretli oyuncu, günlük sınırı dolan ya da açık puanlı kapışması olan reddedilir.
  - Rakip: aynı kümeden, son 7 günde kayıt göndermiş, işaretsiz, kendisi olmayan, şu an açık puanlı kapışması olmayan biri rastgele seçilir.
  - Yoksa yapay zekâ rakip seçilir. 24 saatlik hedef kârı Amatör 1'de 300.000 ₺'dir. Her küme 1,5 katı ile büyür ve ±%30 rastgeledir. Yapay zekânın kârı süre boyunca doğrusal artar.
- `challenge_friend(user_id)`: ortak bir özel ligdeki oyuncuya puansız kapışma açar. Kabul beklemez.
- `resolve_duels()`:
  - Oyuncunun süresi dolmuş kapışmalarını sonuçlandırır. Lig ekranı açılınca ve `find_duel` başında çağrılır. Satır kilidiyle aynı kapışma iki kez sonuçlanmaz.
  - Puanlıysa kazanan +30, kaybeden −20 (en az 0).
  - İnsan rakibin puanı da güncellenir. Rakip bu arada işaretlendiyse kaybetmiş sayılır.

### Özel lig
- Tablolar:
  - `private_leagues`: kimlik, ad (3-24 karakter), moderatör, davet kodu, kuruluş zamanı, kapalı mı.
  - `league_members`: lig, oyuncu, katılma zamanı.
- Davet kodu 6 karakter, karışmayan harf ve rakamlardan: `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- Fonksiyonlar:
  - `create_league(name)`
  - `preview_league(code)`: ad, üye sayısı, dolu mu. Üye olmayan da görebilir.
  - `join_league(code)`: 12 üye ve 5 lig sınırı, kapalı lig reddi.
  - `leave_league(id)`: moderatör ayrılırsa moderatörlük en eski üyeye geçer; tek kişiyse lig kapanır.
  - `kick_member(id, user)`
  - `close_league(id)`
- **Düşme hattı:**
  - Geçen haftanın kârına göre sıralanır.
  - Yalnızca geçen haftanın başından önce katılmış üyeler bu sıralamaya girer; yeni gelen korunur.
  - En düşük 3 kişi düşme hattındadır. Moderatör kendisi değildir.
  - `kick_member` sadece bu 3 kişiye ve yalnızca bu hafta izin verir.
- **Erişim:** lig ve üyeler yalnızca üyelere görünür. Tüm yazma fonksiyonlardan geçer.

### Davet linki ve uygulama
- **Küçük web sitesi** (Vercel ücretsiz alt alan adı; kullanıcı hesap açar). İçeriği:
  - `/.well-known/assetlinks.json`: Android imza parmak izi. Şimdilik test (debug) anahtarı; mağaza sürümünde yayın anahtarı eklenir.
  - `/davet/‹kod›`: oyun yüklü değilse açılan sayfa. Davet kodu, "Oyunu indir" (şimdilik APK bağlantısı ya da "yakında mağazada"), kodun elle nasıl girileceği.
- **Android:** `AndroidManifest.xml`'e `autoVerify` bayraklı `https://‹site›/davet/*` intent-filter eklenir. `@capacitor/app` paketi gelen linki (`appUrlOpen`) okur.
- **Katılma akışı:**
  - Linkten ya da elle kodla gelen kod saklanır.
  - Oturum yoksa giriş/kayıt sonrası katılma ekranı açılır.
  - Ekran lig adını ve üye sayısını gösterir, "Katıl" ile katılınır.
- **Paylaşma:** `navigator.share`; desteklenmezse panoya kopyalama.

### Arayüz
- Lig paneli sekmeleri: **Genel** (Tümü / Kümem), **Özel Ligler**, **Kapışma**. Yapay zekâ rakipler sekmesi kalır.
- **Özel Ligler:**
  - Liglerin listesi, "Lig Kur" ve "Kodla Katıl".
  - Lig içinde haftalık sıralama, düşme hattı (kırmızı) ve hafta bitişine kalan süre.
  - "Davet Et" ve moderatöre "Çıkar" düğmesi.
  - Üye satırında "Kapış".
- **Kapışma:**
  - Kümen ve puanın; bir sonraki kümeye kalan puan çubuğu.
  - "Rakip Bul" ve günlük kalan hak.
  - Açık kapışmada sen ve rakibin kârı ile kalan süre.
  - Son 10 kapışmanın sonucu.
- Alt tuşlardaki Lig rozeti `#sıra` yerine küme kısaltmasını gösterir: A1, U2, P3, E.
- Kapışma sonuçlanınca bir bildirim (mevcut toast) gösterilir.

## Doğrulama

- **Saf fonksiyon testleri (`npm test`):** `tierOf` sınırları, davet kodu biçimi, linkten kod çıkarma.
- **Veritabanı testleri (`npm run test:cloud-db`):** zaman, saklanan zaman damgaları doğrudan geriye çekilerek denenir.
  - Hafta devri ve haftalık kâr.
  - Düşme hattı: yeni üyenin korunması; moderatörün yalnızca 3 kişiyi çıkarabilmesi.
  - 12 üye ve 5 lig sınırları.
  - Kapışma: rakip seçimi aynı kümeden; günlük sınır; puan değişimi; puanın 0'ın altına inmemesi; yapay zekâ rakip; işaretli oyuncunun reddi; aynı kapışmanın iki kez sonuçlanmaması.
  - Erişim: başkasının kapışmasını ve üyesi olmadığı ligi görememe.
- **Tarayıcı:** lig kur, kodla katıl, haftalık sıralama, Rakip Bul (yapay zekâ), sonuçlanma (zaman veritabanından ileri alınarak).
- **Telefon:** WhatsApp'tan gelen linkin uygulamayı açması. Bunu ancak kullanıcı telefonunda doğrulayabilir.

## Uygulayıcının kararları (okuyucu kontrolünden sonra)

- **Kupa puanı yeni oyunda kaybolmaz.**
  - Puan, galibiyet ve mağlubiyet ayrı bir `ratings` tablosunda tutulur; `reset_save` bunlara dokunmaz.
  - Yeni oyun başlatmak açık puanlı kapışmayı kaybettirir.
  - O haftanın kâr tabanı 0'a çekilir; haftalık kâr ve kapışma kârı eksiye düşmez.
- **Hile işaretini sıfırlayıp kapışmaya girmek engellenir.** Yeni oyundan sonraki ilk 24 saat puanlı kapışma başlatılamaz.
- **Rakip seçilmek, seçilen oyuncunun hakkından düşmez.**
  - "Aynı anda 1 açık kapışma" ve "günde 3" sınırları yalnızca oyuncunun kendi başlattığı kapışmalar için geçerlidir.
  - Bir oyuncu aynı anda en çok 2 kapışmada rakip olarak seçilebilir.
  - Kapışma ekranı oyuncunun tüm açık kapışmalarını listeler.
- **Rakip havuzu son 48 saatte kayıt göndermiş oyunculardır.** 24 saat boyunca hiç oynamayan rakip normal şekilde kaybeder; oynamak teşviktir. Havuz boşsa rakip yapay zekâ olur.
- **İşaretlenen oyuncu:**
  - Kapışmada işaretli taraf kaybeder; ikisi de işaretliyse puan değişmez.
  - Özel ligde "⚠️ denetimde" diye görünür ve haftalık sıralamada en altta sayılır (düşme hattına girer).

## Düşme hattının kenar durumları (kullanıcı onayladı)

- Düşme hattı yalnızca geçen haftanın başından beri ligde olan en az 6 üye varsa uygulanır.
- Moderatör sıralamada sayılır ama çıkarılamaz. Son 3 içindeyse o hafta hat 2 kişiye iner.
- Çıkarılan oyuncu o lige 7 gün katılamaz (`league_bans` kaydı).

## Kullanıcıdan gerekenler

- Uygulama aşamasında bir Vercel hesabı açıp bağlantı vermesi.
- Mağaza sürümünde imza parmak izinin güncellenmesi.

## Uygulayana bırakılanlar

Yapay zekâ rakip adları, ekran yerleşimi, renkler, bildirim metinleri, kapışma geçmişinin görünümü.
