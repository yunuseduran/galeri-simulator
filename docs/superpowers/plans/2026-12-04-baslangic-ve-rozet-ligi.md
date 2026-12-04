# Başlangıç Sadeleştirme ve Haftalık Rozet Ligi — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Herkes 2.000.000 ₺ ile zorluk seçmeden başlar; başlangıçta lig koduyla özel lige katılır; özel lig bu hafta kazanılan rozete göre sıralanır.

**Architecture:**
- İstemci tarafı: `newGameState` / `NEW_GAME` ve `NewGame.tsx` değişir.
- Sunucu tarafı: yeni göç `0006_rozet_ligi.sql`.
  - `submit_save`, rozeti kayıttaki `achievements` toplamından hesaplar ve haftalık kâr gibi devreder.
  - `league_standings` ve `relegation_set` rozete göre sıralar.
- Arayüz: `compete.ts` ve `PrivateLeagues.tsx` yeni alanları gösterir.

**Tech Stack:** React 18 + TypeScript, Supabase Postgres (plpgsql RPC), esbuild ile Node testleri, `pg` ile canlı DB testleri.

**Spec:** `docs/superpowers/specs/2026-12-04-baslangic-ve-rozet-ligi-design.md`

## Global Constraints

- Başlangıç parası: **2.000.000 ₺**. Yeni oyunların `difficulty` değeri `"normal"`.
- Eski kayıtların `difficulty` değeri değişmez (`migrateSave` dokunmaz).
- Örnek metinler: ad alanı `"Adınız"`, galeri `"ör. Yıldız Otomotiv"`. Kişisel ad geçmez.
- Rozet = `sum(jsonb_each_text(p_data->'achievements').value::int)`, 0–500 arasına sıkıştırılır.
- Özel lig sıralaması: işaretli en sonda → `week_badges` azalan → `week_profit` azalan.
- Düşme hattı: işaretli önce → geçen hafta rozeti artan → geçen hafta kârı artan → `joined_at` azalan.
- Göç geriye uyumlu: yalnız sütun ekler. `league_standings` yeni sütunları sona ekler, böylece main'deki eski istemci çalışmaya devam eder.
- DB testleri canlı veritabanında yalnız test kullanıcılarıyla çalışır (`db-test-helpers.cjs`). Gerçek hesaba dokunulmaz.
- service_role anahtarı ve DB şifresi hiçbir dosyaya ya da çıktıya yazılmaz.

## Review Focus

1. **Lig kodu yanlış ya da lig dolu:** oyun yine başlar, hata bildirimi görünür, kod alanı sıfırlanır. Aynı davet tekrar sorulmaz.
2. **Davet linkiyle gelen oyuncu:** kod alanı dolu gelir. Oyun başlayınca `App.tsx`'teki `JoinInvite` penceresi ikinci kez açılmaz (davet `takePendingInvite` ile tüketilir).
3. **Kaydında `achievements` olmayan ya da sayı olmayan değer içeren kayıt:** `submit_save` hata vermez, rozet 0 sayılır.
4. **Oyunu sıfırlayıp yeni oyuna başlayan oyuncu:** geçen haftanın rozet sonucu korunur (`carry_week_badges`), haftalık rozet eksiye düşmez.
5. **Main'deki eski istemci yeni göçle:** `league_standings` alan adları korunur, eski istemci bozulmaz.

---

### Task 1: Standart başlangıç ve lig kodu alanı

**Files:**
- Modify: `src/game/state.tsx:98` (NEW_GAME aksiyonu), `:200-215` (`newGameState`), `:382` (reducer)
- Modify: `src/components/NewGame.tsx`
- Create: `scripts/test-start.ts`
- Modify: `package.json` (`test:start` betiği, `npm test` zincirine ekle)

**Interfaces:**
- Produces:
  - `newGameState(playerName: string, galleryName: string, homeCity: number, difficulty?: Difficulty): GameState`
    - `difficulty` varsayılanı `"normal"`. Para her zorlukta `START_MONEY`. Testler için parametre kalır.
  - `export const START_MONEY = 2_000_000`
  - Aksiyon `{ type: "NEW_GAME"; playerName: string; galleryName: string; homeCity: number }`.

- [ ] **Step 1: Başarısız testi yaz** — `scripts/test-start.ts`:
  ```ts
  const s = newGameState("A", "B", 34);
  assert(s.money === 2_000_000 && START_MONEY === 2_000_000 && s.difficulty === "normal", "yeni oyun 2M, normal");
  assert(newGameState("A", "B", 34, "zor").money === 2_000_000, "zorluk parayı değiştirmez");
  const n = applyAction(emptyStateFor(), { type: "NEW_GAME", playerName: "A", galleryName: "B", homeCity: 6 });
  assert(n.started && n.money === 2_000_000 && n.homeCity === 6, "NEW_GAME zorluksuz başlar");
  const old = { ...newGameState("A", "B", 34), difficulty: "kolay" };
  assert(migrateSave(JSON.parse(JSON.stringify(old)))!.difficulty === "kolay", "eski kaydın zorluğu korunur");
  ```
  `emptyStateFor()` yerine `applyAction`'a `newGameState` sonucunu `started:false` yaparak ver. Yeni bir dışa aktarım ekleme.
- [ ] **Step 2:** `npm run test:start` → FAIL (`START_MONEY` tanımsız).
- [ ] **Step 3: Uygula**
  - `state.tsx`: `START_MONEY` ekle, `newGameState` başlangıç parasını ona bağla, NEW_GAME tipinden `difficulty`'yi kaldır. Reducer `newGameState(..., "normal")` çağırsın.
  - `NewGame.tsx`:
    - `DIFFS` ve zorluk kartlarını sil.
    - Ad state'i `currentUser() ?? ""` ile başlasın (`../game/auth`).
    - Örnek metinler Global Constraints'teki gibi.
    - Yeni alan "Lig kodu (isteğe bağlı)": büyük harfe çevir, en çok 8 karakter, `peekPendingInvite() ?? ""` ile dolsun.
    - "Galeriyi Aç" sırası:
      1. `takePendingInvite()` ile daveti tüket.
      2. `NEW_GAME` gönder.
      3. Kod doluysa `joinLeague(kod)` çağır, sonucu `window.dispatchEvent(new CustomEvent("galeri-toast", { detail: { text, kind } }))` ile bildir:
         - başarı: `"🏁 Lige katıldın! Lig sekmesinden sıralamaya bakabilirsin."`, kind `"olay"`
         - hata: `"🏁 Lige katılınamadı: " + hata`, kind `"uyari"`
  - "Nasıl Oynanır"da zorluk geçen cümle varsa güncelle.
  - **Ruling:** Bildirimi gösteren `FxLayer`, `NewGame` ekranında monte değilse bildirim kaybolabilir. Bu yüzden `joinLeague` sonucu `NEW_GAME`'den sonra beklenir; o sırada uygulama oyun ekranına geçmiş olur. Gerekirse kısa gecikme (`setTimeout 600ms`) kullan.
- [ ] **Step 4:** `npm run test:start` → PASS; `npm test` → hepsi geçer; `npx tsc --noEmit` temiz.
- [ ] **Step 5: Commit** — `feat: herkes 2M ile zorluksuz baslar, baslangicta lig kodu`

### Task 2: Haftalık rozet göçü (sunucu)

**Files:**
- Create: `supabase/migrations/0006_rozet_ligi.sql`
- Modify: `scripts/db-test-helpers.cjs` (`save()` seçeneğine `badges` ekle → `achievements: { satis: badges }`)
- Modify: `scripts/test-league-db.cjs`

**Interfaces:**
- Consumes: `submit_save` (0004'teki son hâli), `reset_save` (0005'teki son hâli), `relegation_set`, `league_standings` (0004), `last_week_of` (0003).
- Produces:
  - Sütunlar:
    - `saves.badges`, `saves.week_start_badges`, `saves.last_week_badges` (int, default 0)
    - `league.badges`, `league.week_badges`, `league.last_week_badges` (int, default 0)
    - `ratings.carry_week_badges` (int, default 0)
  - `public.badges_of(p_data jsonb) returns int` (immutable)
  - `public.last_week_badges_of(l league) returns int`: `last_week_of` ile aynı mantık
  - `league_standings` dönüş sütunları: mevcutlar + `week_badges int, last_week_badges int, total_badges int` (sonda)

- [ ] **Step 1: Başarısız DB testlerini yaz** (`test-league-db.cjs`, "hafta" bölümünün sonuna):
  - `save(1,{badges:2})`, sonra `save(2,{badges:5})` → `league.week_badges === 3` ve `league.badges === 5`. İlk kayıtta haftanın başlangıcı o anki rozet sayısıdır (2).
  - `saves.week_id - 7` yap, sonra `save(3,{badges:6})` → `last_week_badges === 3`, `week_badges === 1`.
  - `reset_save`, sonra `save(1,{badges:0})` → `week_badges === 0`, `last_week_badges === 3`.
  - `achievements: {x: "abc"}` içeren kayıt hata vermez, rozet 0.
  - Düşme hattı: mevcut `lastWeek(n, profit)` yardımcısını `lastWeek(n, badges, profit)` yap; `last_week_badges` de yazsın.
    - Rozetler `{m1:1, m2:3, m3:4, m4:5, m5:6, m6:7, o:2}` olsun, kârlar ters sırada (m1 en yüksek kâr).
    - Beklenen hat yine `[m1, m2]`. Böylece rozetin kârı yendiği gösterilir.
  - Sıralama: `league_standings` satırları `week_badges` azalan sırada; eşitlikte `week_profit` azalan.
- [ ] **Step 2:** `npm run test:league-db` → yeni testler FAIL (sütun yok).
- [ ] **Step 3: Göçü yaz** `0006_rozet_ligi.sql`:
  - `alter table` ile sütunları ekle.
  - `badges_of`: `coalesce(sum(case when value ~ '^\d+$' then value::int else 0 end),0)` (`jsonb_each_text`; `achievements` nesne değilse 0), `least(500, …)`.
  - `submit_save`: 0004'teki gövdeyi kopyala ve haftalık kâr değişkenlerinin yanına rozet eşlerini ekle (`bg`, `wsb`, `lwb`):
    - Var olan kayıtta: `wsb := case when s.week_id is null then s.badges else s.week_start_badges end`, `lwb := s.last_week_badges`.
    - Hafta devrinde: `lwb := s.badges - wsb; wsb := bg`.
    - Yeni oyunda (kayıt yok):
      - `wsb := bg`
      - `lwb := coalesce(carry_week_badges, 0)`; bu, `carry_week_id` ile aynı sorgudan okunur.
    - `saves` insert/update'ine `badges, week_start_badges, last_week_badges` ekle.
    - `league` insert/update'ine `badges = bg`, `week_badges = greatest(0, bg - wsb)`, `last_week_badges = lwb` ekle. `is distinct from` karşılaştırmasına da ekle.
  - `reset_save`: 0005 gövdesi + `carry_week_badges = case when s.week_id = tr_week() then s.last_week_badges when s.week_id = tr_week() - 7 then s.badges - s.week_start_badges else 0 end`.
  - `last_week_badges_of(l league)`: `last_week_of` gibi; `last_week_badges` / `week_badges`.
  - `relegation_set`: 0004'teki gövde; `order by` → `coalesce(s.flagged,false) desc, coalesce(last_week_badges_of(lg),0) asc, coalesce(last_week_of(lg),0) asc, m.joined_at desc`.
  - `league_standings`:
    - `drop function` + `create`, çünkü dönüş tipi değişiyor. Yetkiler (`grant execute … to authenticated`) yeniden verilir.
    - Yeni sütunlar sonda.
    - `order by` → `flagged, week_badges desc, week_profit desc`. `week_badges` bu haftanın değilse 0 sayılır.
  - Fonksiyon yetkileri 0004'teki `revoke`/`grant` satırlarıyla aynı kalır.
- [ ] **Step 4:** `npm run db:migrate`, sonra `npm run test:league-db` ve `npm run test:cloud-db` → hepsi PASS.
- [ ] **Step 5: Commit** — `feat: ozel lig haftalik rozete gore siralanir (0006)`

### Task 3: Lig tablosu arayüzü

**Files:**
- Modify: `src/game/compete.ts:212-262` (`Standing`, `leagueStandings`)
- Modify: `src/components/league/PrivateLeagues.tsx` (tablo ve alt bilgi)
- Modify: `scripts/test-compete-logic.ts` (yalnız saf eşleme test edilebiliyorsa; yoksa tarayıcı doğrulaması yeterli)

**Interfaces:**
- Consumes: Task 2'deki `league_standings` sütunları.
- Produces: `Standing` alanlarına eklenenler: `weekBadges: number; lastWeekBadges: number; totalBadges: number`.

- [ ] **Step 1:** `compete.ts` eşlemesine üç alanı ekle (`Number(x.week_badges ?? 0)` vb.).
- [ ] **Step 2:** `PrivateLeagues.tsx` tablosu:
  - Sütunlar: `#`, Oyuncu, `🏅 Bu hafta`, `🏅 Toplam`, `Haftalık kâr`, `🏅 Geçen h.`
  - Geçen haftanın kâr sütunu kalkar.
  - Dar ekranda (`max-width: 480px`) "Toplam" sütunu gizlenir (CSS sınıfı).
  - Alt bilgi: "Geçen haftanın rozetine göre en alttaki 3 üye düşme hattındadır".
- [ ] **Step 3:**
  - Tarayıcıda Lig sekmesini aç ve tabloyu 375×812 ile 812×375'te kontrol et.
  - Hesap gerektiriyorsa: test kullanıcısıyla değil, `leagueStandings` sonucunu taklit eden geçici bir test sayfasıyla kontrol et. Sayfa commit edilmez.
  - `npm test && npm run build`.
- [ ] **Step 4: Commit** — `feat: lig tablosunda haftalik rozet`

### Task 4: Doğrulama, inceleme, APK

- [ ] **Step 1:** `npm test`, `npm run test:league-db`, `npm run test:cloud-db`, `npm run build` → hepsi geçer.
- [ ] **Step 2:** Dalın tamamı için en yetenekli modelle bağımsız inceleme. Review Focus maddeleri inceleme isteğine eklenir. Önemli bulgular RED→GREEN ile düzeltilir.
- [ ] **Step 3:** `npx cap sync android` ve debug APK (`assembleDebug`). APK kullanıcıya gönderilir. Main'e birleştirme kullanıcı onayıyla yapılır.
