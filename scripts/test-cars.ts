/** Uydurma marka/model adları ve eski kayıtların çevrilmesi. Çalıştırma: npm run test:cars */
import { MODELS } from "../src/data/cars";
import { OLD_CAR_NAMES } from "../src/data/oldCarNames";
import { renameOldCars } from "../src/game/carNames";
import { applyAction, migrateSave, newGameState } from "../src/game/state";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}
const key = (m: { brand: string; model: string }) => `${m.brand}|${m.model}`;
const REAL =
  /tofaş|renault|volkswagen|mercedes|maybach|\bfiat\b|skoda|peugeot|\bopel\b|hyundai|\bford\b|dacia|\bbmw\b|volvo|toyota|\btogg\b|rolls-royce|range rover|porsche|nissan|lamborghini|\bkia\b|honda|ferrari|bentley|\baudi\b|\bAMG\b|\bT[FD]?SI\b|\bTCe\b|PureTech/i;

const keys = MODELS.map(key);
assert(new Set(keys).size === 44, "44 model, adları birbirinden farklı");
assert(!MODELS.some((m) => REAL.test(`${m.brand} ${m.model} ${m.chassis?.map((c) => c.code).join(" ") ?? ""}`)), "katalogda gerçek marka yok");
const olds = Object.keys(OLD_CAR_NAMES);
assert(olds.length === 44 && new Set(Object.values(OLD_CAR_NAMES)).size === 44, "her eski adın kendi yeni adı var");
assert(Object.values(OLD_CAR_NAMES).every((n) => keys.includes(n)), "her yeni ad katalogda var");

// ---- kayıt çevirme ----
const old = {
  car: { brand: "BMW", model: "3.20i", chassis: "F30", year: 2015, km: 5 },
  log: ["🤝 2015 BMW 3.20i satın alındı", "Fiat Egea Cross 1.5 Hybrid ve Fiat Egea 1.4 Fire", "Av. Elif Şahin aradı", null, 3],
  notes: [{ carLabel: "2019 Mercedes-Maybach S 580" }],
};
renameOldCars(old);
assert(old.car.brand === "Bavera" && old.car.model === "B3 2.0" && old.car.chassis === "2. nesil", "araç ve kasası çevrilir");
assert(old.car.year === 2015 && old.car.km === 5, "aracın diğer bilgileri değişmez");
assert(old.log[0] === "🤝 2015 Bavera B3 2.0 satın alındı", "günlük metni çevrilir");
assert(old.log[1] === "Fidan Körfez Cross 1.5 ve Fidan Körfez 1.4", "benzer adlar karışmaz");
assert(old.log[2] === "Av. Elif Şahin aradı" && old.log[3] === null && old.log[4] === 3, "kişi adları ve diğer değerler değişmez");
assert(old.notes[0].carLabel === "2019 Sternberg Royal R8 Uzun", "senet etiketi çevrilir");
const once = JSON.stringify(old);
renameOldCars(old);
assert(JSON.stringify(old) === once, "ikinci kez çevirmek bir şey değiştirmez");

// ---- gerçek bir kayıt, eski adlarla ----
let s = newGameState("Deneme", "Deneme Oto", 34);
s = { ...s, money: 90_000_000 };
const l = s.listings.find((x) => x.cityPlate === s.currentCity)!;
s = applyAction(s, { type: "BUY", listingId: l.id, price: l.askingPrice, deliver: "nakliye" } as never);
s = applyAction(s, { type: "END_DAY" });
let raw = JSON.stringify(s);
for (const [o, n] of Object.entries(OLD_CAR_NAMES)) {
  const [ob, om] = o.split("|");
  const [nb, nm] = n.split("|");
  raw = raw.split(`"brand":"${nb}","model":"${nm}"`).join(`"brand":"${ob}","model":"${om}"`).split(`${nb} ${nm}`).join(`${ob} ${om}`);
}
assert(REAL.test(raw), "(deneme kaydı eski adları içeriyor)");
const back = migrateSave(JSON.parse(raw));
assert(back !== null && !REAL.test(JSON.stringify(back)), "eski kayıt açılınca gerçek marka kalmaz");
assert(back?.money === s.money && back?.inventory.length === s.inventory.length && back?.day === s.day, "para, araçlar ve gün korunur");
assert(back?.inventory.every((o) => keys.includes(key(o.car))), "eldeki her araç katalogda bulunur");
console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
