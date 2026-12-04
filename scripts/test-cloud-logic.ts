/** Bulut eşitleme ve kullanıcı adı kuralları. Çalıştırma: npm run test:cloud-logic */
import { reconcile, uploadable, usernameKey, usernameToEmail, validateUsername } from "../src/game/cloudLogic";
import type { GameState } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

// ---- kullanıcı adı ----
assert(validateUsername("ab") !== null && validateUsername("a".repeat(17)) !== null && validateUsername("Ali Veli") !== null, "geçersiz adlar");
assert(validateUsername("Şükrü_34") === null && validateUsername("IĞDIRlı") === null, "Türkçe harf ve alt çizgi geçerli");
assert(validateUsername("Ωmega") !== null && validateUsername("аli") !== null, "Türkçe dışı harfler (taklit için) reddedilir");
assert(usernameKey("İSMAİL") === "ismail" && usernameKey("IŞIK") === "ışık" && usernameKey("ÇĞÖŞÜ") === "çğöşü", "Türkçe küçültme elle eşlenir");
const longest = usernameToEmail("ŞŞŞŞŞŞŞŞŞŞŞŞŞŞŞŞ");
assert(longest.split("@")[0].length <= 64, "16 Türkçe harfli adın e-postası sınırı aşmaz");
assert(/^[a-z0-9_-]+@oyuncu\.galerisim\.invalid$/.test(usernameToEmail("Şükrü")), "e-posta ASCII ve kimsenin alamayacağı alanda");
assert(usernameToEmail("ALİ") === usernameToEmail("ali") && usernameToEmail("ali") !== usernameToEmail("alı"), "e-posta tek ve i/ı ayrı");

// ---- açılış eşitlemesi ----
const L = (rev: number, hasSave = true, dirty = false) => ({ rev, hasSave, dirty });
assert(reconcile(L(3), null) === "push", "bulutta yok, telefonda var: gönder");
assert(reconcile(L(0, false), { rev: 5, hasSave: true }) === "pull", "yeni telefon: al");
assert(reconcile(L(7), { rev: 5, hasSave: true }) === "push" && reconcile(L(4), { rev: 5, hasSave: true }) === "pull", "büyük sürüm kazanır");
assert(reconcile(L(5), { rev: 5, hasSave: true }) === "none", "eşit ve gönderilmemiş değişiklik yok: dokunma");
assert(reconcile(L(5, true, true), { rev: 5, hasSave: true }) === "push", "çevrimdışı oynandıysa (eşit sürüm) gönder");
assert(reconcile(L(4, true, true), { rev: 5, hasSave: true }) === "pull-conflict", "çevrimdışı oynandı ama başka cihaz daha yeni: al ve haber ver");
assert(reconcile(L(0, false), null) === "none", "ikisinde de yok");

// ---- gönderilecek kayıt ----
const big = { day: 3, listings: [{ id: "x" }], money: 5 } as unknown as GameState;
const up = uploadable(big) as unknown as Record<string, unknown>;
assert(Array.isArray(up.listings) && (up.listings as unknown[]).length === 0 && up.money === 5, "ilanlar gönderilmez (yeniden üretilir)");
assert((big.listings as unknown[]).length === 1, "oyundaki ilanlar değişmez");
const withWalk = { day: 3, listings: [{ id: "x" }, { id: "w", walkIn: true }], money: 5 } as unknown as GameState;
const upW = uploadable(withWalk) as unknown as { listings: { id: string }[] };
assert(upW.listings.length === 1 && upW.listings[0].id === "w", "galeriye gelen satıcı ilanı buluta gider");
