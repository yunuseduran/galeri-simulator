# Başlangıç sadeleştirme ve haftalık rozet ligi — kısa tasarım

Onaylandı: 2026-12-04. Daha büyük istek listesinin 1. alt projesi. Sıradakiler: borsa gerçekçiliği, ekspertiz boya şeması, telefon uyumu, gerçek araç görselleri (lisans sorusu açık).

## Amaç ve neden

Oyun mağazaya çıkacak. Herkes aynı koşulda başlamalı ve özel ligde yarışabilmeli. Başlangıç ekranında geliştiricinin adı görünmemeli. Özel lig sıralaması, kâr yerine oyunun her alanını ödüllendiren rozetlere dayanmalı.

## Kararlar (kullanıcının)

- Zorluk seçimi kalkar, herkes 2.000.000 ₺ ile başlar.
- Örnek metinlerdeki kişisel adlar kaldırılır.
- Başlangıçta lig kodu sorulur ve oyuncu o lige katılır.
- Özel lig **bu hafta kazanılan rozet sayısına** göre sıralanır (B seçeneği). Eşitlikte haftalık kâr belirler.

## Tasarım

### Başlangıç ekranı (`src/components/NewGame.tsx`, `src/game/state.tsx`)

- Zorluk kartları kalkar. `NEW_GAME` artık zorluk almaz; yeni oyun `difficulty: "normal"` ve **2.000.000 ₺** ile kurulur.
- Eski kayıtlar kendi `difficulty` değeriyle devam eder. Müşteri ve olay çarpanları onlar için değişmez.
- Ad alanı oturumdaki kullanıcı adıyla dolu gelir ve düzenlenebilir.
- Galeri adının örnek metni genel olur: "ör. Yıldız Otomotiv". Ad alanının örnek metni "Adınız" olur.
- İsteğe bağlı **Lig kodu** alanı eklenir. Davet linkiyle gelen kodla (`pendingInvite`) önceden dolar.
- "Galeriyi Aç" önce oyunu başlatır, sonra kod doluysa `joinLeague(kod)` çağırır.
  - Başarılıysa: "X ligine katıldın" bildirimi.
  - Başarısızsa: hata metni bildirim olarak gösterilir. Oyun yine başlar.
- "Nasıl Oynanır" metnindeki zorluk sözleri güncellenir.

### Haftalık rozet sıralaması (yeni göç `supabase/migrations/0006_rozet_ligi.sql`)

- **Rozet**: oyunun kayıt verisindeki `achievements` nesnesindeki kademelerin toplamıdır. Örneğin `{satis: 2, kar: 1}` = 3 rozet.
  - Sunucu bunu `submit_save` içinde kayıttan kendisi hesaplar. 0 ile 500 arasına sıkıştırılır.
- `saves` tablosuna `badges`, `week_start_badges`, `last_week_badges` sütunları eklenir. `league` tablosuna `badges`, `week_badges`, `last_week_badges` sütunları eklenir.
  - Hafta devri, bugünkü haftalık kârla aynı şekilde yapılır:
    - Hafta değişince `last_week_badges = badges - week_start_badges`.
    - Ardından `week_start_badges = badges`.
    - `week_badges = badges - week_start_badges`.
  - İlk kayıtta başlangıç değeri o anki rozet sayısıdır (`week_start_badges = badges`).
- `league_standings` yeni alanları döner:
  - `week_badges` (bu haftanın değilse 0)
  - `last_week_badges`
  - `total_badges`
  - Sıralama: işaretli (hileli) oyuncular en sonda → `week_badges` azalan → `week_profit` azalan.
- Düşme hattı (`relegation_set`, `last_week_of` ve onların kullandığı geçen hafta sıralaması) geçen haftanın rozetine, eşitlikte geçen haftanın kârına göre belirlenir.
- `reset_save` içindeki "geçen haftanın sonucu yeni oyuna taşınır" mantığı rozet için de taşınır: `carry_week_badges`.
- Genel lig, kupa puanı ve kapışmalar değişmez.

### Arayüz (`src/components/league/PrivateLeagues.tsx`, `src/game/compete.ts`)

- Tablo sütunları: Sıra, Oyuncu, **Bu hafta 🏅**, Toplam 🏅, Haftalık kâr, Geçen hafta 🏅.
- Alt bilgi metni "en düşük 3 (geçen haftanın rozetine göre)" olur.

## Yaklaşımlar

- **Sunucu, rozeti kayıttan hesaplar (seçilen).** Mevcut lig kâr ve serveti zaten böyle hesaplıyor. Hileye karşı aynı koruma geçerli olur.
- İstemci rozet sayısını ayrı gönderir. Daha basittir ama değiştirilmiş istemciyle sahte sıralamaya açıktır. Reddedildi.

## Kapsam dışı

- Borsa, ekspertiz, görseller, genel responsive geçiş (sonraki alt projeler).
- Genel lig sıralamasının değişmesi.

## Kurucuya bırakılanlar

- Bildirimin biçimi: mevcut `galeri-toast` olayı kullanılır.
- Rozet sütunlarının dar ekranda nasıl kısalacağı.
