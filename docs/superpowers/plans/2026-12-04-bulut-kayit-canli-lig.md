# Bulut Hesap, Kayıt ve Canlı Lig Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kullanıcı adı + şifreli Supabase hesabı, telefon öncelikli bulut kaydı, sunucu denetimli ve anlık güncellenen lig.

**Architecture:**
- Oyun kuralları telefonda kalır. `localStorage` kaydı asıl kaynaktır.
- `src/game/cloud.ts` açılışta oturumu ve kaydı eşitler (React çizilmeden önce). Sonra her değişikliği 3 sn gecikmeyle `submit_save` sunucu fonksiyonuna gönderir.
- Sunucu servet sınırını denetler, `league` tablosunu kendisi yazar.
- `auth.ts` dışarıya verdiği eşzamanlı `currentUser()` arayüzünü korur.

**Tech Stack:** React 18, TypeScript, Vite 5, `@supabase/supabase-js@2`, Postgres 17 (Supabase), `pg` (yalnızca geliştirme: tablo kurulumu ve test).

**Spec:** `docs/superpowers/specs/2026-12-04-bulut-kayit-canli-lig-design.md`

## Global Constraints

- Uygulamaya yalnızca `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` girer (`.env.local`).
  - Veritabanı bağlantısı `.env.server.local` dosyasında durur: `PGHOST=aws-0-eu-central-1.pooler.supabase.com`, `PGPORT=5432`, `PGUSER=postgres.mavnavbdprlheywasizr`, `PGPASSWORD`.
  - İkisi de git'e girmez (`.gitignore` bunları zaten kapsıyor, doğrulanacak).
  - service_role anahtarı hiçbir yere yazılmaz.
- Kullanıcı adı: 3-16 karakter, `^[\p{L}\p{N}_]+$`, karşılaştırma `toLocaleLowerCase("tr-TR")`. E-posta: `u<UTF-8 hex>@oyuncu.galerisim.app`.
- Servet = `money + Σ inventory[].totalSpent + Σ notes[].remaining + Σ exchange.holdings[].cost − Σ loans[].remaining`.
- Sınır: `taban × 1.5^d + 4_000_000 × d`, `d = max(1, gün − taban_günü)`. İlk taban gün 0, servet 2.500.000.
- İşaret kalıcıdır, yalnızca `reset_save` temizler. İşaretli kayıt yine saklanır.
- Kayıt gecikmesi 3000 ms. Sürüm sayacı (`rev`) büyük olan kazanır; sunucu `rev <= kayıtlı` gönderimi reddeder.
- Ekran metinleri Türkçe. Oyun mantığı (`applyAction`) değişmez.
- Dal: `feat/bulut`, `feat/surus-yatay` ucundan açılır. `scripts/.test-buy-sur.cjs` commit'e girmez.

## Review Focus

1. Oturum açıkken internet yok: oyun telefondaki kayıtla açılmalı; bağlantı gelince bekleyen kayıt gitmeli (Task 3).
2. Aynı hesap iki cihazda: eski cihazdaki gönderim reddedilince buluttaki yeni kayıt alınmalı, oyuncu ilerlemesinin değiştiğini görmeli (Task 2, 3).
3. Dürüst ama hızlı ilerleyen oyuncu (büyük lüks satış, borsa kârı, kredi çekme): işaretlenmemeli (Task 1).
4. Başkasının `saves` satırını okuma/yazma ya da `league` tablosuna doğrudan yazma denemesi: reddedilmeli (Task 1).
5. Panelde "Confirm email" hâlâ açıkken kayıt olunursa: oyuncu anlaşılır bir hata görmeli, sonsuz yükleme olmamalı (Task 2).

---

### Task 1: Veritabanı şeması, güvenlik kuralları, sunucu fonksiyonları

**Files:**
- Create: `.env.server.local`, `.env.local`
- Create: `supabase/migrations/0001_bulut.sql`
- Create: `scripts/db-migrate.cjs`, `scripts/test-cloud-db.cjs`
- Modify: `package.json`, `.gitignore`

**Interfaces:**
- Produces (SQL, `public` şeması):
  - `profiles(id uuid pk → auth.users on delete cascade, username text, username_key text unique, created_at)`
  - `saves(user_id uuid pk → auth.users cascade, data jsonb, rev bigint, day int, wealth numeric, base_day int, base_wealth numeric, flagged bool default false, flag_reason text, updated_at timestamptz)`
  - `league(user_id pk, username, gallery_name, home_city int, total_profit numeric, cars_sold int, reputation int, level int, day int, flagged bool, updated_at)`, `supabase_realtime` yayınına eklenir
- Produces (RPC, `security definer`, `search_path = public`):
  - `claim_username(p_username text) returns void`: profil satırı. Ad alınmışsa `unique_violation`.
  - `submit_save(p_data jsonb, p_rev bigint) returns jsonb`: `{status:'ok'|'stale', rev, flagged, flag_reason, data?}`. `stale` durumunda buluttaki `data` ve `rev` döner.
  - `reset_save() returns void`
  - `delete_account() returns void`: `auth.users` satırını siler (cascade).
- RLS:
  - `saves`: select `user_id = auth.uid()`, insert/update/delete yok.
  - `league`: select `not flagged or user_id = auth.uid()`, yazma yok.
  - `profiles`: select herkes, yazma yok.
  - `app_migrations`: RLS açık, politika yok.

- [ ] **Step 1:** `git switch -c feat/bulut`. `.env.server.local` ve `.env.local` yaz. `git check-ignore` ile ikisinin de yok sayıldığını doğrula.
- [ ] **Step 2:** `scripts/db-migrate.cjs` yaz. `.env.server.local` okur, `app_migrations` tablosunda olmayan `supabase/migrations/*.sql` dosyalarını sırayla tek işlemde çalıştırır. `pg` geliştirme bağımlılığı olarak eklenir. `"db:migrate"` betiği eklenir.
- [ ] **Step 3:** `scripts/test-cloud-db.cjs` yaz (`"test:cloud-db"`, ağ gerektirir, `npm test` zincirine girmez).
  - Test kullanıcılarını doğrudan `auth.users` tablosuna ekler.
  - Her çağrıyı `set local role authenticated; set local request.jwt.claims` ile o kullanıcı gibi yapar.
  - Sonunda test kullanıcılarını siler.
  - İddialar:
    - ilk kayıt gün 1 servet 1.5M → işaretsiz, `league` satırı var
    - sınır gün 1 için 2,5×1,5 + 4 = 7,75M: aynı gün 3 kez 7M kaydetme → hepsi aynı tabana denetlenir, işaretsiz
    - başka bir kullanıcıda gün 1 servet 8M → işaretli
    - ertesi gün kredi çekip kasayı 5M artırma (borç da 5M) → servet değişmez, işaretsiz
    - 30M'lik aracı (envanter maliyeti) 36M'ye satma → işaretsiz
    - gün geriye gitme → işaretli
    - `rev` eski → `stale` ve buluttaki veri döner
    - B kullanıcısı A'nın `saves` satırını göremez
    - kimse `league`a doğrudan insert yapamaz
    - işaretli A, B'nin `league` sorgusunda görünmez, kendi sorgusunda görünür
    - `reset_save` işareti temizler
    - `delete_account` sonrası A'nın `profiles`, `saves`, `league` satırı yok
    - ad çakışması `claim_username` hatası
  - Çalıştır, başarısız olduğunu gör (tablolar yok).
- [ ] **Step 4:** `0001_bulut.sql` yaz.
  - Servet ifadesi JSON içinden `jsonb_array_elements` / `jsonb_each` ile hesaplanır. Eksik alanlar 0 sayılır.
  - Gün değişince `base_day/base_wealth` önceki kaydın `day/wealth` değerine kayar.
  - Lig satırı `data->>'galleryName'`, `homeCity`, `stats.totalProfit`, `stats.carsSold`, `reputation`, `level`, `day` alanlarından yazılır.
  - `npm run db:migrate`, ardından `npm run test:cloud-db` geçsin.
- [ ] **Step 5:** Commit (`.env*` hariç): `feat: supabase semasi, guvenlik kurallari ve kayit denetimi`

### Task 2: İstemci bulut modülü

**Files:**
- Create: `src/game/cloud.ts`, `src/game/cloudLogic.ts`, `scripts/test-cloud-logic.ts`
- Modify: `package.json` (bağımlılık `@supabase/supabase-js@2`, `test:cloud-logic` betiği, `npm test` zincirine eklenir)

**Interfaces:**
- Produces (`cloudLogic.ts`, saf):
  - `validateUsername(name: string): string | null` (hata metni ya da null)
  - `usernameKey(name: string): string`
  - `usernameToEmail(name: string): string`
  - `reconcile(local: { rev: number; hasSave: boolean }, cloud: { rev: number; hasSave: boolean } | null): "push" | "pull" | "none"`
- Produces (`cloud.ts`):
  - `type CloudStatus = "offline" | "syncing" | "synced" | "flagged"`
  - `initCloud(): Promise<void>`: oturumu geri yükler, kaydı eşitler. Hiçbir zaman reddetmez, en çok 6 sn bekler.
  - `cloudRegister(name: string, pass: string): Promise<AuthResult>`, `cloudLogin(name: string, pass: string): Promise<AuthResult>`, `cloudLogout(): Promise<void>`
  - `queueSave(state: GameState): void`, `resetCloudSave(): Promise<void>`, `deleteAccount(): Promise<AuthResult>`
  - `useCloudStatus(): { status: CloudStatus; flagReason: string | null }`
  - `useLeague(): { rows: LeagueRow[]; me: LeagueRow | null; loading: boolean }`, `LeagueRow` = `league` sütunları (camelCase)
- Yerel anahtarlar:
  - `galeri-sim-session-v2` (`{ userId, username }`)
  - `galeri-sim-rev::<usernameKey>` (sayı)
  - kayıt anahtarı bugünkü `galeri-sim-save-v1::<usernameKey>`
  - Eski hesap kaydı aynı anahtarda olduğu için kendiliğinden taşınır.

- [ ] **Step 1:** Testleri yaz, başarısız olduklarını gör:

```ts
assert(validateUsername("ab") !== null && validateUsername("a".repeat(17)) !== null && validateUsername("Ali Veli") !== null, "geçersiz adlar");
assert(validateUsername("Şükrü_34") === null, "Türkçe harf ve alt çizgi geçerli");
assert(usernameKey("İSMAİL") === usernameKey("ismail"), "Türkçe büyük-küçük eşit");
assert(/^u[0-9a-f]+@oyuncu\.galerisim\.app$/.test(usernameToEmail("Şükrü")) && usernameToEmail("ALİ") === usernameToEmail("ali"), "e-posta ASCII ve tek");
assert(reconcile({ rev: 3, hasSave: true }, null) === "push", "bulutta yok, telefonda var: gönder");
assert(reconcile({ rev: 0, hasSave: false }, { rev: 5, hasSave: true }) === "pull", "yeni telefon: al");
assert(reconcile({ rev: 7, hasSave: true }, { rev: 5, hasSave: true }) === "push" && reconcile({ rev: 4, hasSave: true }, { rev: 5, hasSave: true }) === "pull", "büyük sürüm kazanır");
assert(reconcile({ rev: 5, hasSave: true }, { rev: 5, hasSave: true }) === "none", "eşitse dokunma");
```

- [ ] **Step 2:** `cloudLogic.ts` yaz, testler geçsin.
- [ ] **Step 3:** `npm i @supabase/supabase-js@2` ve `cloud.ts` yaz.
  - **Kayıt:** `claim_username` çağrılmadan önce `signUp` yapılır. `signUp` oturum döndürmezse (e-posta doğrulaması açık) şu hata verilir: "Sunucuda e-posta doğrulaması açık; yöneticinin kapatması gerekiyor."
  - **Gönderim:** `queueSave` yalnızca oturum ve `state.started` varken 3 sn sonra son durumu gönderir. Gönderimde `rev` bir artırılır.
  - **Eski sürüm:** `stale` yanıtında buluttaki veri ve sürüm telefona yazılır, ardından `galeri-cloud-pulled` olayıyla sayfa yeniden yüklenir.
  - **Bağlantı yok:** `offline` olur, `online` olayında tekrar denenir.
  - **Lig:** `useLeague` ilk 100 satırı alır, `postgres_changes` ile `league` tablosunu dinler.
  - **Kendi satırın:** işaretli olsa bile ayrıca okunur.

### Task 3: Oyuna bağlama

**Files:**
- Modify: `src/main.tsx`, `src/game/auth.ts`, `src/components/Login.tsx`, `src/game/state.tsx` (kayıt efekti, `RESET`), `src/components/TopBar.tsx`, `src/components/Settings.tsx`, `src/App.tsx` (yalnızca gerekirse)

**Interfaces:**
- Consumes: Task 2'deki tüm `cloud.ts` arayüzü.
- `auth.ts` dışarıya şunları verir:
  - `currentUser(): string | null`: `galeri-sim-session-v2` içinden okunur.
  - `saveKeyFor(name)`
  - `register` / `login` / `logout`: artık `Promise` döner ve `cloud.ts`'ye yönlendirir.
  - `upsertProfile` ve `getLeaderboard` silinir.

- [ ] **Step 1:** `main.tsx`: `initCloud()` bitene kadar (en çok 6 sn) "Bağlanıyor…" ekranı gösterilir, sonra uygulama çizilir.
- [ ] **Step 2:** `Login.tsx` beklemeli çağrıya geçer: düğme kilitlenir, "Bekleyin…" yazar. Ad kuralı hatası sunucuya gitmeden gösterilir. Alttaki ilk 5 listesi `useLeague` ile beslenir.
- [ ] **Step 3:** `state.tsx` kayıt efekti `upsertProfile` yerine `queueSave(state)` çağırır. `RESET` ve `NEW_GAME` sonrası `resetCloudSave()` bir kez çağrılır; `NEW_GAME` kaydından önce tamamlanmalıdır, sırası `cloud.ts` içinde korunur.
- [ ] **Step 4:** `TopBar`: `offline` ise kasa yanında "☁️✕" ve `title="Çevrimdışı — bağlanınca kaydedilecek"`, `flagged` ise "⚠️". Çıkış `await logout()`.
- [ ] **Step 5:** `Settings`: "Hesabı Sil" düğmesi. Kullanıcı adını yazdırarak onay alır, `deleteAccount()` çağırır, yerel kaydı ve sürüm anahtarını temizler, sayfayı yeniler.
- [ ] **Step 6:** `npm test && npm run build`; commit: `feat: oyunu bulut kaydina bagla`

### Task 4: Canlı lig ekranı

**Files:**
- Modify: `src/components/League.tsx`

**Interfaces:**
- Consumes: `useLeague()`, `useCloudStatus()`

- [ ] **Step 1:** `PlayersLeague` bileşeni `useLeague` kullanacak.
  - Tablo bugünkü sütunlarla kalır, satırda senin hesabın vurgulanır.
  - Senin sıran `me` satırından ve ondan büyük kârlı işaretsiz satır sayısından hesaplanır.
  - İşaretliysen kart: "⚠️ Kaydın denetimden geçemedi (neden). Ligde görünmüyorsun; yeni oyun başlatarak tekrar katılabilirsin."
  - Bağlantı yoksa "Lig çevrimdışı" yazar.
  - "Bu cihazda kayıtlı…" metni kaldırılır.
- [ ] **Step 2:** `npm test && npm run build`; commit: `feat: gercek oyuncularla canli lig`

### Task 5: Uçtan uca doğrulama ve APK

- [ ] **Step 1:** Panelde "Confirm email" kapalı mı kontrol et: `GET /auth/v1/settings` içinde `mailer_autoconfirm: true` olmalı. Değilse kullanıcıya söyle ve bekle.
- [ ] **Step 2:** Tarayıcıda iki ayrı hesapla dene.
  - A kaydolur, oynar; B kaydolur. A'nın kârı değişince B'nin lig ekranı yenilemeden güncellenir.
  - A çıkış yapar, başka bir sekmede (temiz `localStorage`) girer ve ilerleme gelir.
  - İnternet kesikken (bağlantı engellenir) A oynar ve `offline` işareti görünür. Bağlantı gelince kayıt gider.
  - Eski yerel hesaptaki kayıt ilk girişte buluta taşınır.
  - Yedekten 1 milyar ₺'lik kayıt yüklenir; işaret gelir ve B'nin liginden düşer.
  - A hesabı siler.
  - Test hesapları sonunda silinir.
- [ ] **Step 3:** `npm test`, `npm run test:cloud-db`, `npm run build`, `npx cap sync android`, APK derlemesi (JAVA_HOME `.tooling/jdk-21.0.11+10`).
