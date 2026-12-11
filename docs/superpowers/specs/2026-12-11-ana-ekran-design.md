# 4. aşama: ana ekran — tasarım

Durum: **onay bekliyor** (2026-12-11).

## Niyet

İlk üç aşamayla oyuna çok sistem geldi; 12 düğmenin hangisine bakılacağı belli değil. Oyuncu ana ekrana bakınca **bugün ne yapacağını** görsün ve önemli bir işi kaçırmasın.

**Hedef olmayanlar:** sohbet, günlük çark, mağaza, gerçek parayla teklif; yeni oyun sistemi.

**Yapılmayacak:** başka bir oyunun iki sütunlu ana ekranı, kartları ya da görselleri. 3B şehir tam ekran kalır.

## Yaklaşımlar

- **(a) Şehrin üstünde açılır-kapanır "Bugün" paneli — öneri.** Şehir görünür kalır, tek dokunuşla küçülür.
- (b) Şehrin yerine kart ekranı: daha çok bilgi sığar ama oyunun kendine özgü tarafını siler.
- (c) Yalnız rozetler: yer kaplamaz ama ne olduğu yazmaz (bugünkü durum).

## A. "Bugün" paneli

- Sağda, üst çubuğun altında; 250 px geniş, en çok 4 satır görünür, gerisi kayar. Başlığa dokununca tek satıra küçülür; tercih cihazda saklanır. Dikeyde varsayılan kapalı.
- Panel ya da tur açıkken gizlenir. Şehri sürüklemeyi yalnız kendi alanında engeller.
- Her satır: simge, kısa iş, yanında sayı ya da kalan gün. Dokununca ilgili ekran **doğru sekmede** açılır.
- Boşsa: "Bugün acil işin yok" ve bir öneri (araç al / ilana koy / günü bitir).

| Sıra | İş | Açılan yer |
|---|---|---|
| Acil (kırmızı) | Bugün duruşma · vergi ya da kart son gün / gecikmiş · icra süresi dolan araç · kasa ekside | Avukat / Ofis / Ofis |
| Önemli (turuncu) | Bekleyen müşteri · galeriye gelen satıcı · oto pazarı açık · fuar açık · bugünkü mezat · karar bekleyen inşaat | Müşteri / İlanlar / Şirket / Emlak |
| Fırsat | İlanda olmayan satılabilir araç · bilinen arızalı araç (işi yoksa) · 3 gün içinde vergi, kart, duruşma · bu hafta alınmamış fırsat plakası | Galerim / Atölye / Ofis |

Aynı türden birden çok iş tek satırda toplanır ("3 müşteri bekliyor"). En çok 10 satır.

## B. "Günü bitir" uyarısı

Gün bitirme onayında, bugün yapılmazsa **kaybedilecek** işler listelenir: duruşma, vergi / kart son günü, bugün gidecek müşteriler, son günündeki oto pazarı ve fuar. Her biri "Şimdi yap" ile ilgili ekranı açar. Engellemez.

## C. Gün özeti

Gün bitince çıkan ekrana üç satır eklenir: kasadaki değişim (zaten var), en büyük gelir ve en büyük gider. Dokununca kapanır; süresi değişmez.

## D. Küçük düzeltmeler

- Müşterileri gösteren ipucu yazısı ("Sürükle: döndür…") ilk üç günden sonra çıkmaz.
- Duyarlı tasarım geçişi: 812×375, 667×375 ve 375×812'de her panel gezilir; taşma ve 40 px'ten küçük düğme düzeltilir.

## Teknik

- `src/game/today.ts`: `todayItems(state): TodayItem[]` — saf işlev, `{key, level, icon, text, badge?, target: {panel, tab?, facility?}}`.
- `lostTonight(state)`: B için süzülmüş liste.
- Sekme açma: `openPanel(panel, {tab})`; Ofis, Yatırım, Tesis ve Kariyer `initialTab` alır. Üst çubuk için `galeri-open` olayı.
- Kayıt değişmez; eski kayıtlar etkilenmez.

## Testler

Her iş türü için doğru durumda çıkar, yanlış durumda çıkmaz; sıralama; toplama; `lostTonight` yalnız o gün biten işleri verir; yeni oyunda liste boş değil (öneri).

## Yapım sırası

today.ts → panel → gün bitirme → özet → duyarlı geçiş → APK.
