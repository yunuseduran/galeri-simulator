/** Açılış ekranı ne zaman kalkar. Çalıştırma: npm run test:splash */
import { SPLASH_MIN_MS, splashDone } from "../src/game/splash";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

assert(SPLASH_MIN_MS >= 1200 && SPLASH_MIN_MS <= 2200, "logo 1,2–2,2 sn görünür");
assert(!splashDone({ ready: false, elapsed: 99_999, skipped: false }), "bağlantı bitmeden kalkmaz");
assert(!splashDone({ ready: false, elapsed: 0, skipped: true }), "dokunmak bağlantıyı beklemeyi atlamaz");
assert(!splashDone({ ready: true, elapsed: SPLASH_MIN_MS - 1, skipped: false }), "süre dolmadan kalkmaz");
assert(splashDone({ ready: true, elapsed: SPLASH_MIN_MS, skipped: false }), "hazır ve süre dolunca kalkar");
assert(splashDone({ ready: true, elapsed: 10, skipped: true }), "hazırken dokununca hemen geçer");
console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
