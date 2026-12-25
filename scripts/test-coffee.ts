/** Günlük kahve penceresi kuralı. Çalıştırma: npm run test:coffee */
import { coffeeDue, dayStamp } from "../src/game/coffee";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

const morning = new Date(2026, 11, 25, 9, 0);
const night = new Date(2026, 11, 25, 23, 59);
const next = new Date(2026, 11, 26, 0, 1);

assert(dayStamp(new Date(2026, 0, 5, 0, 30)) === "2026-01-05", "gün damgası telefonun yerel tarihidir");
assert(coffeeDue(null, morning, 2), "hiç görmemiş oyuncuya çıkar");
assert(!coffeeDue(dayStamp(morning), night, 5), "aynı gün ikinci kez çıkmaz");
assert(coffeeDue(dayStamp(night), next, 5), "ertesi gün yeniden çıkar");
assert(!coffeeDue(null, morning, 1), "oyunun ilk gününde çıkmaz");
assert(coffeeDue("bozuk", morning, 3), "bozuk kayıt pencereyi engellemez");
