# Sürüş kontrolleri, pazarlık tuşları ve yatay ekran (kısa tasarım)

Tarih: 2026-12-04 · Durum: onay bekliyor

## Neden

Telefonda "kendin sür" sırasında gaz, fren ve yön tuşları ekranın dışına düşüyor. Dikey ekran sıkışık. Pazarlıkta fiyat yalnızca elle yazılıyor. Telefon yan çevrilince oyun kullanılamıyor: 812x375'te üst çubuk üç satıra çıkıyor, açılan ekrana yaklaşık 40 px kalıyor.

## Hedefler

1. Sürüş tam ekran açılır. Gaz sağ kenarda, fren sol kenarda, büyük ve her zaman görünür.
2. Telefonda direksiyon telefonu sağa-sola yatırarak yapılır. Ekrandaki ok tuşları seçenek olarak kalır.
3. Alış teklifinde ve satış karşı teklifinde fiyat %1, 3, 5, 10, 20 oranında artırılıp azaltılabilir.
4. Oyunun tamamı yatay telefonda kullanılabilir.

## Hedef olmayanlar

Sunucu, hile koruması, avukat senaryosu, canlı rekabet ve satın alma. Sürüş fiziği ve arıza mantığı değişmez.

## Yaklaşımlar

| Yol | Artı | Eksi |
|---|---|---|
| **A. Sürüşte yatayı önermek, kilitlememek (seçilen)** | Yeni paket yok, her iki yönde çalışır | Oyuncu telefonu kendisi çevirir |
| B. Sürüşte ekranı yataya kilitlemek | Her zaman doğru yön | Ek Capacitor eklentisi gerekir, web sürümünde çalışmaz |
| C. Tüm oyunu yataya kilitlemek | Tek düzen | Dikey oynayanları zorlar |

A seçildi: dikeyde de oynanır, dikeyde "daha rahat sürüş için telefonu yan çevir" ipucu çıkar.

## Tasarım

- **Sürüş ekranı:** test sürüşü ve teslimat sürüşü panelden çıkıp tam ekran açılır. 3D görüntü bütün ekranı kaplar. Hız, mesafe veya süre ve motor sıcaklığı üstte ince bir şeritte görünür. Sürüş notları görüntünün üstünde küçük baloncuklar olarak çıkar.
- **Pedallar:** ekranın alt köşelerinde. Fren solda, gaz sağda, en az 88x88 px, başparmak boşluğu bırakılır. Basılıyken renk değiştirir.
- **Eğim direksiyonu:** dokunmatik cihazda varsayılan olarak açık.
  - Başlangıçta o anki eğim sıfır kabul edilir.
  - Yaklaşık ±25° tam dönüş, ortada ±3° ölü bölge.
  - Ekran yönü değişince doğru eksen kullanılır.
  - iPhone'da sürüş başlarken izin istenir; reddedilirse ok tuşlarına geçilir.
  - Üstteki şeritte "Eğim / Tuş" düğmesi seçimi değiştirir ve seçim hatırlanır.
  - Masaüstünde klavye aynen kalır.
- **Pazarlık tuşları:** fiyat kutusunun altında iki sıra yer alır: `−%20 −%10 −%5 −%3 −%1` ve `+%1 +%3 +%5 +%10 +%20`. Oran kutudaki güncel tutara uygulanır ve sonuç 1.000 ₺'ye yuvarlanır. İlan pazarında alış teklifinde ve müşteri ekranında satış karşı teklifinde bulunur. Hesap tek bir yardımcı fonksiyondadır ve testlenir.
- **Yatay telefon (yükseklik ≤ 500 px):**
  - Üst çubuk dikeydeki gibi tek satıra iner; diğer tuşlar ☰ menüsündedir.
  - Alt tuş çubuğu alçalır.
  - Açılan ekranlar neredeyse tam yükseklik kullanır.
  - Pazarlık ekranı iki sütun olur: solda sohbet, sağda fiyat ve tuşlar.

## Doğrulama

- Testler ve derleme geçer.
- Tarayıcıda 375x812, 812x375, 360x740 ve 740x360 boyutlarında sürüş, alış ve satış ekranları denenir; tuşların ekranda kaldığı ölçülür.
- Eğim tarayıcıda taklit edilen yön verisiyle denenir. Gerçek his ancak telefonda denenince kesinleşir.
- APK yenilenir.

## Uygulayana bırakılanlar

Renkler, ikonlar, ipucu metinleri, ölü bölge ve hassasiyetin ince ayarı.
