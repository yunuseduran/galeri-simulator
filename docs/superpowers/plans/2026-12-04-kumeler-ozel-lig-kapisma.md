# Kümeler, Özel Lig ve Kapışma Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kupa puanlı kümeler, 24 saatlik bireysel kapışma, haftalık sıralamalı 12 kişilik özel ligler ve uygulamayı açan WhatsApp davet linki.

**Architecture:**
- Tüm kurallar Postgres fonksiyonlarında çalışır; zamanlanmış görev yoktur.
- Hafta devri ve kapışma ilerlemesi `submit_save` içinde işlenir. Kapışma sonuçları bakılınca `resolve_duels()` ile hesaplanır.
- İstemci `src/game/compete.ts` üzerinden çağırır.
- Davet linki için `site/` klasöründe küçük bir statik site (Vercel) bulunur. Android, App Link ile linki uygulamaya yönlendirir; `@capacitor/app` linki okur.

**Tech Stack:** Postgres 17 (Supabase), `@supabase/supabase-js@2`, React 18 + TS, Capacitor 8 + `@capacitor/app@8`, Vercel statik site.

**Spec:** `docs/superpowers/specs/2026-12-04-kumeler-ozel-lig-kapisma-design.md`

## Global Constraints

- **Kümeler:** her küme 300 puan. Sıra: Amatör 1-3 (0-899), Usta 1-3 (900-1799), Profesyonel 1-3 (1800-2699), Efsane (2700+). Kısaltmalar: A1…A3, U1…U3, P1…P3, E.
- **Kapışma kuralları:**
  - 24 saat sürer. Kazanan +30, kaybeden −20, beraberlik 0. Puan en az 0.
  - Oyuncu günde 3 puanlı kapışma başlatabilir (Türkiye günü), aynı anda 1 açık olabilir.
  - Bir oyuncu aynı anda en çok 2 kapışmada rakip olarak seçilebilir.
  - Rakip havuzu son 48 saatte kayıt göndermişlerdir.
  - Yeni oyundan sonraki 24 saat puanlı kapışma başlatılamaz. Yeni oyun açık puanlı kapışmayı kaybettirir.
- **Yapay zekâ rakip:** 24 saatlik hedef kâr Amatör 1'de 300.000 ₺, her kümede ×1,5, ±%30 rastgele. Kârı süre boyunca doğrusal artar.
- **Özel lig:**
  - Ad 3-24 karakter. En çok 12 üye; bir oyuncu en çok 5 lig.
  - Davet kodu 6 karakter, `ABCDEFGHJKMNPQRSTUVWXYZ23456789` harflerinden.
- **Hafta:** pazartesi 00:00, Europe/Istanbul: `date_trunc('week', now() at time zone 'Europe/Istanbul')::date`.
- **Düşme hattı:**
  - Geçen haftanın kârına göre belirlenir; geçen hafta başından önce katılan üyelerden en az 6 kişi gerekir.
  - Son 3 kişi hattadır. Moderatör çıkarılamaz; son 3 içindeyse hat 2 kişiye iner.
  - İşaretli üye en altta sayılır.
  - Çıkarma yalnız bu hafta yapılabilir. Çıkarılan oyuncu o lige 7 gün katılamaz.
- **Kupa puanı** `ratings` tablosunda tutulur, `reset_save` silmez. Yeni oyunda haftanın kâr tabanı 0'a çekilir.
- **Site:** Vercel'de, adres kullanıcının hesabı açılınca belli olur. O zamana kadar `VITE_INVITE_ORIGIN` boştur; uygulama yalnız kod paylaşır.
- **Android App Link:**
  - `com.duran.galerisimulator`
  - test anahtarı SHA256 `87:18:B9:F1:FB:3E:F8:12:35:E7:68:5E:A1:81:F1:29:1C:C8:3D:77:AE:DB:0B:2B:D8:4C:44:E4:7F:A7:5B:AF`
- **Gizli bilgiler:** service_role kullanılmaz, `.env*` dosyaları commit'e girmez.
- **Dal:** `feat/lig-kapisma`, `feat/bulut` ucundan açılır.

## Review Focus

1. Yeni oyun başlatılıp aynı hafta içinde oynanınca haftalık kâr ve kapışma kârı eksiye düşmemeli (Task 1).
2. İki oyuncu aynı kapışmanın sonucuna aynı anda bakınca puan iki kez değişmemeli (Task 1).
3. 12. üyeden sonra ya da 7 günlük yasak içinde aynı kodla katılmak reddedilmeli (Task 1).
4. Oturum açık değilken davet linkiyle gelinirse kayıt veya girişten sonra katılma ekranı açılmalı (Task 4).
5. Oyun yokken linke tıklanırsa sayfa kodu göstermeli, uygulama açıkken linke tıklanırsa uygulama aynı oturumda katılma ekranına gitmeli (Task 4).

---

### Task 1: Veritabanı: puan, hafta, kapışma, özel lig

**Files:**
- Create: `supabase/migrations/0003_lig_kapisma.sql`, `scripts/test-league-db.cjs`
- Modify: `package.json` (`"test:league-db"`)

**Interfaces:**
- **Tablolar:**
  - `ratings(user_id pk → auth.users cascade, trophies int ≥0 default 0, wins int, losses int, last_reset_at timestamptz)`
  - `saves` + `week_id date, week_start_profit numeric, last_week_id date, last_week_profit numeric`
  - `league` + `trophies int, week_id date, week_profit numeric, last_week_id date, last_week_profit numeric`
  - `duels(id uuid pk, a uuid, b uuid null, bot_name text null, bot_target numeric null, ranked bool, tier int, starts_at, ends_at, a_start numeric, a_last numeric, b_start numeric, b_last numeric, status text check in ('active','done'), winner uuid null, a_delta int, b_delta int)`
  - `private_leagues(id uuid pk, name text, owner uuid, code text unique, created_at, closed bool)`
  - `league_members(league_id, user_id, joined_at, pk(league_id,user_id))`
  - `league_bans(league_id, user_id, until timestamptz, pk)`
- **SQL fonksiyonları** (security definer, `search_path = public, pg_temp`, yalnız `authenticated`):
  - `tier_of(trophies int) returns int`: 0…9; 9 = Efsane
  - `find_duel() returns uuid`
  - `challenge_friend(p_user uuid) returns uuid`
  - `resolve_duels() returns int` (sonuçlanan sayı)
  - `create_league(p_name text) returns jsonb {id, code}`
  - `preview_league(p_code text) returns jsonb {name, members, full}`
  - `join_league(p_code text) returns uuid`
  - `leave_league(p_id uuid) returns void`
  - `kick_member(p_id uuid, p_user uuid) returns void`
  - `close_league(p_id uuid) returns void`
  - `league_standings(p_id uuid) returns table(user_id, username, gallery_name, week_profit, last_week_profit, trophies, flagged, joined_at, relegation bool, is_owner bool)`: yalnız üyeye
  - `my_leagues() returns table(id, name, code, members, is_owner)`
- **`submit_save` değişiklikleri:**
  - Hafta devri.
  - Bitmemiş kapışmalarda `a_last/b_last ← prof`.
  - `league.trophies ← ratings`.
- **`reset_save` değişiklikleri:**
  - `last_reset_at = now()`.
  - Açık puanlı kapışmalar oyuncunun aleyhine sonuçlanır.
  - Bu kapışmaların ve haftanın kâr tabanı 0 olur.
- **RLS:**
  - `duels`: `a = uid or b = uid` okunur.
  - `ratings`: yalnız kendi satırı.
  - `private_leagues` ve `league_members`: yalnız üye olunan lig.
  - `league_bans`: okunmaz.
  - Doğrudan yazma yoktur.

- [ ] **Step 1:** `git switch -c feat/lig-kapisma`.
- [ ] **Step 2:** `scripts/test-league-db.cjs` yaz (`test-cloud-db.cjs`'teki kullanıcı açma ve `as()` kalıbı; ortak yardımcıyı `scripts/db-test-helpers.cjs`'e taşı). Zaman, saklanan damgalar `postgres` olarak geri çekilerek ilerletilir.
  - **Puan:**
    - `tier_of`: 0→0, 299→0, 300→1, 899→2, 900→3, 2699→8, 2700→9, 9999→9.
  - **Hafta:**
    - Kâr 1M iken hafta geri çekilir, sonra kâr 1,4M ile kayıt → `week_profit` 400k, `last_week_profit` önceki haftanınki.
    - Yeni oyun sonrası aynı hafta kâr 50k → `week_profit` 50k (eksi değil).
  - **Kapışma:**
    - Havuzda kimse yoksa `find_duel` yapay zekâ rakip açar.
    - Aynı kümede 48 saat içinde oynamış B varsa B seçilir. 3 gün önce oynamış C seçilmez. 1200 puanlı D seçilmez.
    - İkinci puanlı kapışma açıkken `find_duel` reddedilir. 4. günlük deneme reddedilir.
    - B'yi seçen 3. kişi B'yi alamaz (2 sınırı).
    - A 200k, B 100k kâr eder, süre geriye çekilir, `resolve_duels` → A +30, B −20 (B 10 puandaysa 0'a iner).
    - İki oturumdan art arda `resolve_duels` → puan bir kez değişir.
    - Süre bittikten sonra gönderilen kayıt sonucu değiştirmez.
    - İşaretli oyuncu `find_duel` alamaz. Kapışma sırasında işaretlenen taraf kaybeder.
    - Yeni oyun açık kapışmayı kaybettirir; sonraki 24 saat `find_duel` reddedilir.
    - Yapay zekâ rakibe karşı 24 saatte hedefin üstünde kâr → galibiyet.
  - **Özel lig:**
    - `create_league` 6 karakterlik kodu doğru harflerden üretir.
    - 12. üyeden sonra `join_league` reddedilir. 6. lig reddedilir.
    - Üye olmayan `league_standings` alamaz, `private_leagues`/`league_members` satırı göremez.
    - 7 eski üye, geçen hafta kârları 1..7M, moderatör 2M: hat 1M ve 3M olur (moderatör hat sayısını 2'ye indirir).
    - Moderatör yalnız bunları çıkarabilir; 5M'yi çıkarmak reddedilir.
    - Çıkarılan 7 gün katılamaz, gün geri çekilince katılır.
    - 5 eski üyede hat yoktur. Yeni katılan sıralamaya girmez.
    - Moderatör ayrılınca en eski üye moderatör olur. Son üye ayrılınca lig kapanır.
    - Arkadaş kapışması ortak lig yoksa reddedilir; puanı değiştirmez.
  - Çalıştır, başarısız olduğunu gör.
- [ ] **Step 3:** `0003_lig_kapisma.sql` yaz.
  - `npm run db:migrate`, sonra `npm run test:league-db` ve `npm run test:cloud-db` geçsin.
  - Test kullanıcıları silinmiş olsun (`auth.users` sayımı 0).
- [ ] **Step 4:** Commit: `feat: kupa puani, kapisma ve ozel lig veritabani`

### Task 2: İstemci kuralları ve sunucu çağrıları

**Files:**
- Create: `src/game/tiers.ts`, `src/game/invite.ts`, `src/game/compete.ts`, `scripts/test-compete-logic.ts`
- Modify: `package.json` (`test:compete-logic`, `npm test` zincirine)

**Interfaces:**
- `tiers.ts`:
  - `tierOf(trophies: number): { index: number; group: "Amatör" | "Usta" | "Profesyonel" | "Efsane"; step: 1 | 2 | 3 | null; label: string; short: string; min: number; next: number | null }`
- `invite.ts`:
  - `isInviteCode(s: string): boolean`
  - `codeFromUrl(url: string): string | null`: `/davet/ABC123` biçimi, büyük harfe çevirir.
  - `inviteUrl(code: string): string | null`: `VITE_INVITE_ORIGIN` yoksa null.
  - `inviteText(leagueName: string, code: string): string`
- `compete.ts` (tümü `Promise`, hata Türkçe metinle döner):
  - `findDuel()`, `challengeFriend(userId)`, `resolveDuels()`
  - `myDuels(): DuelView[]`
  - `createLeague(name)`, `previewLeague(code)`, `joinLeague(code)`, `leaveLeague(id)`, `kickMember(id, userId)`, `closeLeague(id)`
  - `myLeagues()`, `leagueStandings(id)`
  - `useRating(): { trophies, wins, losses, tier }` (canlı)
- `DuelView = { id, ranked, opponent: string, isBot, endsAt: Date, me: number, them: number, status, result: "win" | "loss" | "draw" | null, delta: number | null }`

- [ ] **Step 1:** Testleri yaz, başarısız olduklarını gör.
  - `tierOf`: 0 → "Amatör 1"/"A1"; 299 → A1; 300 → A2; 899 → A3; 900 → "Usta 1"; 2700 → "Efsane"/"E" ve `next` null; Amatör 1'de `next` 300.
  - `isInviteCode`: "ABC123" geçerli; "ABC12O" (O harfi) ve "abc123" geçersiz.
  - `codeFromUrl`: `https://x.vercel.app/davet/abc123` → "ABC123"; `.../baska/ABC123` → null.
  - `inviteText` kodu ve lig adını içerir.
- [ ] **Step 2:** Dosyaları yaz, testler geçsin. `npm test && npx tsc --noEmit -p .`
- [ ] **Step 3:** Commit: `feat: kume, davet kodu ve rekabet istemci fonksiyonlari`

### Task 3: Arayüz

**Files:**
- Modify: `src/components/League.tsx` (sekmelere böl), `src/App.tsx` (Lig rozeti), `src/styles.css`
- Create: `src/components/league/GeneralLeague.tsx`, `src/components/league/PrivateLeagues.tsx`, `src/components/league/Duels.tsx`

**Interfaces:**
- Consumes: Task 2'deki her şey.
- `useLeague` (`cloud.ts`) satırlarına `trophies` eklenir; "Kümem" görünümü istemcide `tierOf` ile süzülür ve puana göre sıralanır.

- [ ] **Step 1:** Lig panelinde sekmeler: Genel / Özel Ligler / Kapışma / Yapay Zekâ Rakipler.
  - Genel'de "Tümü / Kümem" düğmesi.
  - Oturum yoksa ya da çevrimdışıysa bugünkü uyarılar.
- [ ] **Step 2:** Kapışma sekmesi.
  - Küme kartı ve bir sonraki kümeye kalan puan çubuğu.
  - "Rakip Bul" ve kalan günlük hak.
  - Açık kapışmalar: sen ve rakip kârı, kalan süre (her saniye).
  - Son 10 sonuç. Açılışta `resolveDuels()`.
- [ ] **Step 3:** Özel Ligler sekmesi.
  - Liglerim, "Lig Kur" (ad), "Kodla Katıl" (önce `previewLeague` ile ad ve üye sayısı).
  - Lig ayrıntısı: haftalık sıralama, düşme hattı kırmızı, "⚠️ denetimde", hafta bitişine kalan süre.
  - "Davet Et": `navigator.share`, desteklenmezse panoya kopyala ve kodu göster.
  - Moderatöre hattaki üyede "Çıkar" (onaylı); herkese "Ayrıl", moderatöre "Ligi Kapat".
  - Üye satırında "Kapış".
- [ ] **Step 4:** Alt tuştaki Lig rozeti `tierOf(trophies).short`. Kapışma sonucu ilk görüldüğünde toast: "🏆 Kapışmayı kazandın! +30" / "Kapışmayı kaybettin −20".
- [ ] **Step 5:** Tarayıcıda (veritabanında test hesaplarıyla):
  - lig kur, kodla katıl
  - yapay zekâya karşı kapış, süre veritabanından geri çekilince sonuç ve toast
  - 375x812 ve 812x375'te taşma yok
- [ ] **Step 6:** `npm test && npm run build`; commit: `feat: kumeler, kapisma ve ozel lig ekranlari`

### Task 4: Davet linki: site ve uygulamaya yönlendirme

**Files:**
- Create: `site/index.html`, `site/davet.html`, `site/.well-known/assetlinks.json`, `site/vercel.json`, `src/game/pendingInvite.ts`, `src/components/JoinInvite.tsx`
- Modify: `android/app/src/main/AndroidManifest.xml`, `src/App.tsx`, `src/components/Login.tsx` (kodla gelindiyse bilgi), `package.json` (`@capacitor/app@8`), `.env.local` (`VITE_INVITE_ORIGIN`)

**Interfaces:**
- `pendingInvite.ts`:
  - `capturePendingInvite(): void`: açılışta `location.href` ve `App.addListener("appUrlOpen")` ile kodu `localStorage["galeri-sim-pending-invite"]`'e yazar, `galeri-invite` olayı yayar.
  - `takePendingInvite(): string | null`
- `vercel.json`: `/davet/:code` → `/davet.html` yeniden yazma; `/.well-known/assetlinks.json` için `Content-Type: application/json`.

- [ ] **Step 1:** Statik site.
  - `davet.html` kodu yoldan okur ve büyük gösterir. "Oyunu indir" (şimdilik `APK_URL` boşsa "Yakında Google Play'de"), "Oyun yüklüyse: Lig → Özel Ligler → Kodla Katıl" yazar.
  - Android'de "Uygulamada aç" düğmesi aynı https linki.
  - `assetlinks.json` yukarıdaki paket adı ve SHA256 ile.
- [ ] **Step 2:** `AndroidManifest.xml`'e `android:autoVerify="true"`, `https`, host `${INVITE_HOST}`, pathPrefix `/davet/` intent-filter. Host `android/app/build.gradle` içindeki `manifestPlaceholders` ile `.env.local`'deki adresten gelir; boşsa intent-filter yine derlenir.
- [ ] **Step 3:** `npm i @capacitor/app@8`, `pendingInvite.ts`.
  - `App.tsx`: oturum ve oyun açıkken bekleyen kod varsa `JoinInvite` penceresi açar (önizleme, Katıl / Vazgeç). Oturum yoksa kod saklanır, girişten sonra açılır.
  - `galeri-invite` olayı uygulama açıkken de pencereyi açar.
- [ ] **Step 4:** Tarayıcıda `http://localhost:5180/davet/KOD` adresiyle gelince, oturum yoksa girişten sonra, varsa hemen katılma penceresi. `npm test && npm run build`.
- [ ] **Step 5:** Commit: `feat: davet linki, statik site ve uygulamaya yonlendirme`

### Task 5: Yayın ve doğrulama

- [ ] **Step 1:** Kullanıcıdan Vercel hesabı ve proje adı iste, `site/` klasörünü yayınlat.
  - Ya kullanıcı panelden klasörü yükler, ya da `npx vercel` ile; giriş kullanıcıya kalır.
  - Adres `.env.local` `VITE_INVITE_ORIGIN`'a yazılır.
  - `https://‹site›/.well-known/assetlinks.json` 200 ve JSON dönmeli.
- [ ] **Step 2:** `npm test`, `npm run test:cloud-db`, `npm run test:league-db`, `npm run build`, `npx cap sync android`, APK derlemesi.
- [ ] **Step 3:** Kullanıcıya telefonda denenecekleri ver: WhatsApp'tan linke tıklayınca uygulama açılıyor mu, lig kur/katıl, kapışma.
