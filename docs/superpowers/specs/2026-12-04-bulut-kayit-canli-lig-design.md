# Bulut hesap, bulut kaydı ve canlı lig (Aşama A)

Tarih: 2026-12-04 · Durum: onay bekliyor

## Amaç ve neden

Oyun mağazaya çıkacak ve "gerçek zamanlı" olmalı. Bugün hesap, kayıt ve lig tamamen telefonun içinde: telefon değişince ilerleme kaybolur, lig yalnızca aynı cihazdaki hesapları gösterir, "Yedeği Yükle" ile para yazılabilir. Bu aşama, canlı mezat ve oyuncu pazarı gibi sonraki çevrimiçi özelliklerin temelidir.

## Hedefler

1. Kullanıcı adı + şifre ile gerçek hesap (Supabase Auth). Giriş ekranı bugünkü gibi kalır.
2. Bulut kaydı: oyun önce telefona, internet varsa birkaç saniye içinde buluta kaydeder. İnternetsiz oynanır, bağlantı gelince eşitlenir. Başka telefondan girince kaldığı yerden devam eder.
3. Telefondaki eski kayıt, o kullanıcı adıyla ilk bulut girişinde buluta taşınır.
4. Canlı lig: gerçek oyuncular toplam kâra göre sıralanır, liste anlık güncellenir.
5. Hile denetimi: sunucu her kaydı bir öncekiyle karşılaştırır, mantıksız olanı işaretler. İşaretli oyuncu oynamaya devam eder ama ligde görünmez.
6. Hesabı silme (App Store ve Google Play zorunluluğu).

## Hedef olmayanlar

Canlı mezat, oyuncu pazarı, satın alma, e-posta ile şifre kurtarma, oyun dengesi ve zorluk. Bunlar sonraki aşamalardır. Oyun kuralları telefonda çalışmaya devam eder; sunucuya taşınmaz.

## Başarısızlık sayılacaklar

- service_role anahtarı ya da veritabanı şifresi uygulamaya veya git'e girerse.
- Dürüst oynayan biri ligden düşürülürse.
- İnternet yokken oyun açılmazsa ya da ilerleme kaybolursa.
- Bir oyuncu başkasının kaydını okuyabilir ya da değiştirebilirse.

## Yaklaşımlar

| Yol | Artı | Eksi |
|---|---|---|
| **A1. Kayıt telefonda, sunucu denetler (seçilen)** | Mevcut oyun kodu aynen kalır, internetsiz oynanır | Hile tamamen engellenmez, yalnızca ligden ayıklanır |
| A2. Oyun kuralları sunucuda | Hile çok zorlaşır | Tüm oyun mantığının yeniden yazılması, internetsiz oynanamaz |

Giriş: kullanıcı adı + şifre (kullanıcı seçti). E-posta ve Google girişi sonraya kaldı.

## Tasarım

### Hesap
- Kullanıcı adı 3-16 karakter (harf, rakam, `_`; Türkçe harfler dahil). Büyük-küçük harf farkı gözetilmez.
- Supabase e-posta ister. Kullanıcı adı, gerçek olmayan bir e-postaya dönüştürülür: `u<küçük harfli adın UTF-8 onaltılık kodu>@oyuncu.galerisim.app`. Oyuncu bunu hiç görmez.
- Panelde "Confirm email" kapatılır (bunu kullanıcı yapar).
- Oturum telefonda saklanır; uygulama kapanıp açılınca giriş istenmez.

### Veritabanı (Supabase Postgres, `supabase/migrations/` altında SQL)
- `profiles`: kullanıcı kimliği, görünen ad, benzersiz küçük harfli ad, oluşturma zamanı.
- `saves`: oyuncu başına tek satır.
  - Kayıt içeriği (JSON), gün, servet, sürüm sayacı.
  - Günün başındaki gün ve servet (karşılaştırma tabanı).
  - İşaret ve işaret nedeni, güncellenme zamanı.
- `league`: lig satırı (ad, galeri adı, il, toplam kâr, satış, itibar, seviye, gün, işaret, zaman). Yalnızca sunucu fonksiyonları yazar. Canlı güncelleme yayınına eklenir.
- **Erişim:** herkes yalnızca kendi `saves` satırını okur. Doğrudan yazma yoktur, kayıt yalnızca sunucu fonksiyonuyla olur. `league` tablosunun işaretsiz satırlarını herkes okur.

### Sunucu fonksiyonları
- `submit_save(data, rev)`: kaydı denetler ve yazar.
  - Servet = kasa + envanterdeki araçların toplam maliyeti + senet alacakları + borsa maliyeti − kredi borcu.
  - Gün geriye giderse işaretlenir.
  - Gün değişince "günün başı" tabanı güncellenir. Aynı gün içindeki her kayıt aynı tabana karşı denetlenir; böylece çok kez kaydederek sınır aşılamaz.
  - Servet sınırı: `taban × 1,5^(geçen gün) + 4.000.000 ₺ × geçen gün` (geçen gün en az 1). Aşan kayıt işaretlenir.
  - İlk kayıtta taban: gün 0, servet 2.500.000 ₺ (en kolay başlangıç).
  - Sürüm sayacı eskiyse kayıt reddedilir ve istemciye "buluttaki daha yeni" yanıtı döner.
  - Kayıt her durumda saklanır; işaret kalıcıdır.
- `reset_save()`: yeni oyun. Kayıt ve işaret silinir, taban sıfırlanır.
- `delete_account()`: oyuncunun tüm verisi ve hesabı silinir.

### İstemci
- `src/game/cloud.ts`: Supabase istemcisi, giriş, kayıt, eşitleme, lig aboneliği.
- Mevcut `auth.ts` arayüzü korunur, içi buluta bağlanır.
- Kaydetme:
  - Her değişiklikte telefona hemen yazılır (bugünkü gibi).
  - Buluta 3 sn bekleyip en son hâli gönderilir.
  - Sürüm sayacı her gönderimde artar.
  - Gönderilemezse sonra tekrar denenir.
- **Açılışta bulut ve telefon karşılaştırılır.** Sürüm sayacı büyük olan kazanır. Telefondaki daha yeniyse buluta gönderilir, buluttaki daha yeniyse telefona yazılır.
- İnternet yokken oyun telefondaki kayıtla açılır. Üst çubukta küçük bir "çevrimdışı" işareti görünür.
- **Eski hesaplar:** girişte bulutta kayıt yoksa ve telefonda aynı adla kayıt varsa, o kayıt ilk kayıt olarak gönderilir.
- **Lig ekranı:**
  - İlk 100 oyuncu ve senin sıran gösterilir.
  - Liste anlık güncellenir.
  - İşaretli oyuncu kendi ekranında "ligden çıkarıldın" uyarısını ve nedenini görür.
- Ayarlar'a "Hesabı Sil" eklenir (iki kez onay ister).
- "Yedeği Kopyala/Yükle" kalır. Yüklenen yedek de aynı denetimden geçer.

### Gizli bilgiler
- Uygulamaya yalnızca `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` girer (`.env.local`, git'e girmez).
- Veritabanı şifresi yalnızca tabloları kurmak için `.env.server.local` dosyasında durur (git'e girmez).
- service_role anahtarı kullanılmaz.

## Doğrulama

- Mevcut testler ve derleme geçer.
- Denetim kuralları için gerçek veritabanına karşı test betiği çalışır: sınır içi kayıt geçer, sınırı aşan işaretlenir, aynı gün tekrar kaydetme sınırı aşmaz, gün geri gidişi işaretlenir, eski sürüm reddedilir, başkasının kaydı okunamaz ve yazılamaz.
- Tarayıcıda iki ayrı hesapla: kayıt, çıkış, başka tarayıcıdan giriş ve ilerlemenin gelmesi, ligin anlık güncellenmesi, internet kesikken oynama ve sonra eşitlenme, hesap silme.
- APK yenilenir.

## Uygulayana bırakılanlar

Tablo ve sütun adlarının ayrıntısı, hata mesajlarının metni, "çevrimdışı" işaretinin görünüşü, lig ekranının düzeni.
