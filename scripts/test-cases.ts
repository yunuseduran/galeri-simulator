/** Dava dosyası kuralları (saf). Çalıştırma: npm run test:cases */
import {
  canOpenCase,
  collectEvidence,
  evidenceOptions,
  hearingChoices,
  hearingDayFor,
  lawyerLevel,
  MAX_OPEN_CASES,
  newCarCase,
  newCustomerCase,
  newNoteCase,
  resolveHearing,
  settleCost,
  settlementAmount,
  winChance,
} from "../src/game/cases";
import { CASE_TEMPLATES, EVIDENCE_TEXTS } from "../src/game/caseTemplates";
import { generateListing } from "../src/game/carFactory";
import { newGameState } from "../src/game/state";
import type { GameState, LegalCase, Senet } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

const R = (v: number) => () => v; // sabit "rastgele"
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

function base(lawyer: boolean, xp = 0): GameState {
  const s = newGameState("T", "Test", 34, "normal");
  s.money = 5_000_000;
  s.hour = 8;
  s.lawyerXp = xp;
  if (lawyer) s.staff = [{ id: "st1", name: "Av. Selin Aydın", role: "avukat", weeklySalary: 40000, hiredDay: 1 }];
  const car = generateListing(s.day, 34).car;
  car.hiddenFaults = [];
  s.inventory = [{ car, boughtPrice: 500000, boughtDay: 1, totalSpent: 500000, askingPrice: 700000, legal: "haciz" }];
  const note: Senet = {
    id: "n1", buyerName: "Ahmet Kaya", carLabel: "2015 Fidan Körfez", total: 400000, remaining: 300000, installment: 50000,
    count: 8, paidCount: 2, intervalDays: 7, nextDueDay: s.day, principalRatio: 0.85, risk: 0.3, missed: 1,
    status: "gecikmis", takenDay: 1,
  } as Senet;
  s.notes = [note];
  return s;
}

const s = base(false);
const carId = s.inventory[0].car.id;
const carCase = newCarCase(s, carId, R(0.1));
assert(carCase.kind === "arac" && carCase.status === "acik" && carCase.hearingDay === s.day + 3, "araç dosyası açılır, duruşma 3 gün sonra");
assert(!/\{[a-z_]+\}/i.test(JSON.stringify(carCase)), "açılış metninde yer tutucu kalmaz");

// ---- açma sınırı ve duruşma çakışması ----
const full = clone(s);
full.cases = [carCase, { ...carCase, id: "x2" }, { ...carCase, id: "x3" }];
assert(MAX_OPEN_CASES === 3 && !canOpenCase(full) && canOpenCase(s), "en çok 3 açık dosya");
const withOne = clone(s);
withOne.cases = [carCase];
assert(hearingDayFor(withOne, "arac") === carCase.hearingDay + 1, "aynı güne düşen duruşma bir gün kaydırılır");

// ---- deliller ----
const noLawyerOpts = evidenceOptions(s, carCase);
const needs = noLawyerOpts.find((o) => o.needsLawyer);
assert(!!needs && !needs.available, "avukatsızken avukat isteyen delil kullanılamaz");
const late = clone(s);
late.hour = 23;
assert(evidenceOptions(late, carCase).filter((o) => o.hours > 1).every((o) => !o.available), "saat yetmeyen delil o gün toplanamaz");
const free = noLawyerOpts.find((o) => o.available)!;
const good = collectEvidence(s, carCase, free.id, R(0.0));
assert(good.result === "iyi" && good.case.strength > carCase.strength, "iyi delil dosyayı güçlendirir");
assert(good.text.length > 10 && !/\{[a-z_]+\}/i.test(good.text), "delil sonucu metni dolu");
const bad = collectEvidence(s, carCase, free.id, R(0.99));
assert(bad.result === "ters" && bad.case.strength < carCase.strength, "ters delil dosyayı zayıflatır");
assert(!evidenceOptions(s, good.case).some((o) => o.id === free.id && o.available), "toplanan delil tekrar sunulmaz");
let c = carCase;
for (let i = 0; i < 10; i++) c = { ...c, strength: Math.min(100, c.strength + 30) };
assert(c.strength <= 100 && collectEvidence(s, { ...carCase, strength: 2 }, free.id, R(0.99)).case.strength >= 0, "güç 0-100 arasında kalır");

// ---- kazanma olasılığı ----
const at = (strength: number) => ({ ...carCase, strength }) as LegalCase;
assert(winChance(at(0)) >= 0.15 && winChance(at(0)) <= 0.25, "güç 0'da şans %15-25");
assert(winChance(at(100)) <= 0.9 && winChance(at(100)) > winChance(at(50)), "güç 100'de şans en çok %90, güçle artar");
assert(Math.abs(winChance(at(70), "itiraz") - winChance(at(70))) <= 0.1 + 1e-9, "seçim şansı en çok ±%10 değiştirir");

// ---- uzlaşma ve kararlar ----
const sc = settleCost(s, s.inventory[0]);
const weak = settlementAmount(s, at(0));
const strong = settlementAmount(s, at(100));
assert(weak <= sc * 1.4 + 1000 && strong >= sc * 0.6 - 1000 && strong < weak, "araç uzlaşması settleCost'un 0.6-1.4 katı, güçle ucuzlar");
const up = resolveHearing(s, at(50), "uzlas", R(0.999));
assert(up.status === "uzlasildi" && up.money === -settlementAmount(s, at(50)), "uzlaşma kesin sonuç verir");
assert(resolveHearing(s, at(100), "itiraz", R(0.0)).status === "kazanildi" && resolveHearing(s, at(0), "itiraz", R(0.99)).status === "kaybedildi", "itiraz şansa göre kazanılır/kaybedilir");

const noteCase = newNoteCase(s, "n1", R(0.2));
assert(noteCase.kind === "senet" && noteCase.hearingDay === s.day + 4, "senet dosyası, duruşma 4 gün sonra");
const nWeak = settlementAmount(s, { ...noteCase, strength: 0 });
const nStrong = settlementAmount(s, { ...noteCase, strength: 100 });
assert(nWeak >= 300000 * 0.5 - 1000 && nStrong <= 300000 * 0.8 + 1000 && nStrong > nWeak, "senet uzlaşması kalanın %50-80'i");
const nWin = resolveHearing(s, { ...noteCase, strength: 100 }, "itiraz", R(0.0));
assert(nWin.status === "kazanildi" && nWin.money >= 300000 * 0.8 - 1000 && nWin.money <= 300000, "senet kazanınca kalanın %80-100'ü tahsil");
assert(resolveHearing(s, { ...noteCase, strength: 0 }, "itiraz", R(0.99)).money === 0, "senet kaybedilince tahsilat yok");

const cust = newCustomerCase(s, "2015 Fidan Körfez", "Ayşe Demir", 100000, s.day + 1, R(0.3));
assert(cust.kind === "musteri" && cust.openedDay === s.day + 1 && cust.hearingDay === s.day + 3, "müşteri davası satıştan sonra açılır, 2 gün sonra duruşma");
const cWin = resolveHearing(s, { ...cust, strength: 100 }, "itiraz", R(0.0));
const cLose = resolveHearing(s, { ...cust, strength: 0 }, "itiraz", R(0.99));
assert(cWin.status === "kazanildi" && -cWin.money >= 100000 * 0.4, "müşteri davası kazanılsa da cezanın en az %40'ı ödenir");
assert(cLose.status === "kaybedildi" && -cLose.money <= 100000 * 1.3 && -cLose.money >= 100000 * 0.5, "kaybedince ceza %50-130");

// ---- erteleme ----
const before = hearingChoices(carCase).find((x) => x.id === "ertele")!;
assert(!before.available, "duruşma günü değilken erteleme yok");
const today = { ...carCase, hearingDay: s.day };
assert(hearingChoices(today, s.day).find((x) => x.id === "ertele")!.available, "duruşma günü erteleme var");
assert(!hearingChoices({ ...today, postponed: true }, s.day).find((x) => x.id === "ertele")!.available, "erteleme bir kez");

// ---- avukat ----
assert(lawyerLevel(base(true, 0)) === 1 && lawyerLevel(base(true, 16)) === 5 && lawyerLevel(base(true, 40)) === 5, "avukat seviyesi 1-5");
assert(lawyerLevel(base(false, 40)) === 0, "avukat yoksa seviye 0");
const lw = base(true, 0);
assert(evidenceOptions(lw, carCase).find((o) => o.needsLawyer)!.available, "avukat varken avukatlı delil açılır");
assert(evidenceOptions(lw, carCase).find((o) => o.cost > 0)!.cost < evidenceOptions(s, carCase).find((o) => o.cost > 0)!.cost, "avukat varken delil yarı fiyat");

// ---- şablonlar ----
for (const kind of ["arac", "senet", "musteri"] as const) {
  assert((CASE_TEMPLATES[kind] ?? []).length >= 3, `${kind}: en az 3 açılış senaryosu`);
}
const allTexts = Object.values(EVIDENCE_TEXTS).flatMap((r) => Object.values(r).flat());
assert(allTexts.length > 0 && allTexts.every((t) => t.trim().length > 5), "her delil sonucunun metni var");

// ---- Türkçe ekler ----
import { ek, fill } from "../src/game/caseTemplates";
assert(ek("Orhan Şen", "in") === "Orhan Şen'in" && ek("Fatma Koç", "e") === "Fatma Koç'a" && ek("Derya Polat", "den") === "Derya Polat'tan", "ünlü uyumlu ekler (in/e/den)");
assert(ek("Ahmet Kaya", "in") === "Ahmet Kaya'nın" && ek("Gül Erdem", "i") === "Gül Erdem'i" && ek("Hasan Çelik", "e") === "Hasan Çelik'e", "ünlüyle biten adlar, ön ünlü");
assert(fill("{karsi:e} ulaşılamadı", { karsi: "Mehmet Kurt" }) === "Mehmet Kurt'a ulaşılamadı", "şablonda ek yazımı");
