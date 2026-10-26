/** Lüks araç kuralı: kasası 10 mn ₺'yi aşan oyuncuya hep ≥10 mn ₺'lik ilanlar çıkar. Çalıştırma: npm run test:luxury */
import { applyAction, newGameState, LUXURY_MIN_LISTINGS } from "../src/game/state";
import { generateListing, LUXURY_FLOOR, LUXURY_UNLOCK_MONEY } from "../src/game/carFactory";
import { sellerRespond, startSellerNego } from "../src/game/negotiation";
import type { GameState } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

const lux = (s: GameState) => s.listings.filter((l) => l.car.segment === "luks");

// 1) Fakir oyuncuya lüks ilan yok
const poor = newGameState("T", "T", 34, "normal");
assert(lux(poor).length === 0, "1,5 mn ₺ kasada lüks ilan yok");
let p = poor;
for (let i = 0; i < 10; i++) p = applyAction(p, { type: "END_DAY" });
assert(p.money < LUXURY_UNLOCK_MONEY && lux(p).length === 0, "eşik altında günler geçse de lüks ilan çıkmıyor");

// 2) Kasa 10 mn'yi geçince her gün en az 12 lüks ilan
const rich = JSON.parse(JSON.stringify(poor)) as GameState;
rich.money = 25_000_000;
let r = applyAction(rich, { type: "END_DAY" });
assert(lux(r).length >= LUXURY_MIN_LISTINGS, `zengin oyuncuda ≥${LUXURY_MIN_LISTINGS} lüks ilan (${lux(r).length})`);
for (let i = 0; i < 15; i++) r = applyAction(r, { type: "END_DAY" });
assert(lux(r).length >= LUXURY_MIN_LISTINGS, "15 gün sonra da lüks ilan sayısı korunuyor");

// 3) Hiçbir lüks ilan 10 mn ₺ altında değil: istenen fiyat ve pazarlık tabanı
let minAsk = Infinity;
let minFloor = Infinity;
for (let i = 0; i < 3000; i++) {
  const l = generateListing(1, 34, true);
  minAsk = Math.min(minAsk, l.askingPrice);
  minFloor = Math.min(minFloor, l.minPrice);
  if (l.car.segment !== "luks") { assert(false, "lüks üretimde lüks olmayan araç çıktı"); break; }
}
assert(minAsk >= LUXURY_FLOOR, `3000 lüks ilanın en ucuzu ${minAsk.toLocaleString("tr-TR")} ₺ (≥10 mn)`);
assert(minFloor >= LUXURY_FLOOR, `en düşük pazarlık tabanı ${minFloor.toLocaleString("tr-TR")} ₺ (≥10 mn)`);

// 4) Pazarlıkta da satıcı 10 mn altına inmez
let underFloor = 0;
for (let i = 0; i < 2000; i++) {
  const l = generateListing(1, 34, true);
  let st = startSellerNego(l);
  for (let k = 0; k < 6; k++) {
    const res = sellerRespond(l, st, Math.round(l.minPrice * 0.9));
    st = res.state;
    if (res.result.type === "accept" && res.result.price < LUXURY_FLOOR) underFloor++;
    if (res.result.type === "accept" || res.result.type === "walkaway") break;
    if (res.result.type === "counter" && res.result.price < LUXURY_FLOOR) underFloor++;
  }
}
assert(underFloor === 0, "pazarlıkta satıcının kabul/karşı teklifi hiç 10 mn altına düşmedi");

// 5) Normal ilan üretiminde lüks karışmaz
let leak = 0;
for (let i = 0; i < 3000; i++) if (generateListing(1, 34).car.segment === "luks") leak++;
assert(leak === 0, "normal ilanlara lüks araç sızmıyor");

console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
