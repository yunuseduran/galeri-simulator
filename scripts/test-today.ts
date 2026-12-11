/** "Bugün" listesi. Çalıştırma: npm run test:today */
import { newGameState } from "../src/game/state";
import { generateCustomer } from "../src/game/customers";
import { generateListing, generateWalkIn } from "../src/game/carFactory";
import { generateAuction } from "../src/game/auction";
import { lostTonight, todayItems } from "../src/game/today";
import type { GameState, LegalCase, OwnedCar } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}
const base = (): GameState => ({ ...newGameState("T", "Test", 34), day: 3, plateOffers: { week: 0, items: [] } });
function car(listed = true): OwnedCar {
  const c = generateListing(1, 34).car;
  c.hiddenFaults = [];
  c.knownFaults = [];
  return { car: c, boughtPrice: 1, boughtDay: 1, totalSpent: 1, askingPrice: 500000, listed };
}
const keys = (s: GameState) => todayItems(s).map((i) => i.key);
const lost = (s: GameState) => lostTonight(s).map((i) => i.key);
const get = (s: GameState, k: string) => todayItems(s).find((i) => i.key === k);

{
  const s = base();
  assert(todayItems(s).length === 1 && todayItems(s)[0].text === "İlk aracını al", "yeni oyunda ilk öneri");
  s.inventory = [car()];
  assert(get(s, "oneri")?.panel === "pazar", "iş yoksa yeni araç önerir");
  s.gallerySlots = 1;
  assert(get(s, "oneri")?.panel === undefined, "galeri doluysa günü bitirmeyi önerir");
  s.inventory[0].listed = false;
  assert(keys(s).join() === "ilan", "ilanda olmayan araç");
  s.inventory[0].inTransitUntilDay = 9;
  assert(!keys(s).includes("ilan"), "yoldaki araç için ilan önerilmez");
}
{
  const s = base();
  const o = car();
  s.inventory = [o];
  o.car.knownFaults = [{ id: "f", part: "motor", label: "x", repairCost: 1, valueHit: 1, drivable: false, driveHint: "" }];
  assert(keys(s).includes("ariza"), "arızalı araç");
  s.jobs = [{ id: "j", carId: o.car.id, type: "repair", label: "", cost: 1, daysLeft: 1 }];
  assert(!keys(s).includes("ariza"), "tamirdeki araç yazılmaz");
  s.customers = [{ ...generateCustomer(s, o), leavesDay: 9 }, { ...generateCustomer(s, o), leavesDay: 9 }];
  assert(get(s, "musteri")?.text === "2 müşteri bekliyor" && !lost(s).includes("musteri"), "müşteriler tek satırda");
  s.customers[0].leavesDay = 4;
  assert(lost(s).includes("musteri"), "bu gece gidecek müşteri uyarılır");
  s.listings.push({ ...generateWalkIn(3, 34), expiresDay: 4 });
  assert(keys(s).includes("satici") && lost(s).includes("satici"), "galeriye gelen satıcı");
}
{
  const s = base();
  s.inventory = [car()];
  const c = { id: "c", kind: "arac", status: "acik", openedDay: 1, hearingDay: 3, carId: "x" } as LegalCase;
  s.cases = [c];
  assert(todayItems(s)[0].key === "durusma" && lost(s)[0] === "durusma", "bugünkü duruşma en üstte");
  c.hearingDay = 4;
  assert(keys(s).includes("durusma-yarin") && lost(s).length === 0, "yarınki duruşma bilgi");
  c.openedDay = 9;
  assert(!keys(s).some((k) => k.startsWith("durusma")), "henüz açılmamış dava yazılmaz");
  s.cases = [];
  s.inventory[0].legal = "haciz";
  s.inventory[0].legalDeadline = 4;
  assert(get(s, "icra")?.level === "acil" && lost(s).includes("icra"), "bu gece icralık araç");
  s.inventory[0].legalDeadline = 6;
  assert(get(s, "icra")?.level === "onemli" && !lost(s).includes("icra"), "icraya süre varsa acil değil");
}
{
  const s = base();
  s.money = -5;
  assert(get(s, "eksi")?.level === "acil", "kasa ekside");
  s.tax.due = { amount: 10, base: 10, dueDay: 3 };
  assert(get(s, "vergi")?.level === "acil" && get(s, "vergi")?.tab === "vergi" && lost(s).includes("vergi"), "verginin son günü");
  s.tax.due.dueDay = 6;
  assert(get(s, "vergi")?.level === "firsat" && !lost(s).includes("vergi"), "vergi yaklaşıyor");
  s.tax.due.dueDay = 12;
  assert(!keys(s).includes("vergi"), "uzak vergi yazılmaz");
  s.card = { limit: 1e5, on: true, spent: 0, carry: 0, statement: { amount: 100, paid: 0, dueDay: 3, fresh: 100 }, locked: false };
  assert(lost(s).includes("kart"), "kartın son günü");
}
{
  const s = base();
  s.inventory = [car()];
  s.day = 6;
  assert(keys(s).includes("pazar") && !lost(s).includes("pazar"), "cumartesi oto pazarı");
  s.day = 7;
  assert(lost(s).includes("pazar"), "pazar günü son şans");
  s.lastBazaarWeek = 0;
  assert(!keys(s).includes("pazar"), "gidilmiş pazar yazılmaz");
  s.bazaar = { day: 7, buyers: [{ id: "b", name: "B", emoji: "", carId: "x", offer: 1, max: 1, mood: "kal", asked: false }], sold: 0, income: 0 };
  assert(get(s, "pazar")?.text.includes("1 alıcı") && lost(s).includes("pazar"), "tezgâhtaki alıcılar");
  s.day = 84;
  assert(lost(s).includes("fuar"), "fuarın son günü");
  s.day = 82;
  assert(keys(s).includes("fuar") && !lost(s).includes("fuar"), "fuar açık");
  s.auction = generateAuction(82);
  assert(lost(s).includes("mezat"), "bugünkü mezat");
  s.auction.resolved = s.auction.cars.map((x) => x.id);
  assert(!keys(s).includes("mezat"), "biten mezat yazılmaz");
}
{
  const s = base();
  s.inventory = [car()];
  s.properties = [
    { id: "a", kind: "insaat", city: 34, value: 1, boughtPrice: 1, build: { mode: "kendi", quality: 1, stage: 0 } },
    { id: "b", kind: "apartman", city: 34, value: 1, boughtPrice: 1, flats: 4, rentedFlats: 1, flatValue: 1 },
  ];
  assert(get(s, "insaat")?.tab === "emlak" && get(s, "daire")?.text.startsWith("3 "), "inşaat kararı ve boş daireler");
  s.properties[0].build!.endDay = 9;
  assert(!keys(s).includes("insaat"), "süren inşaat yazılmaz");
  const lv = todayItems({ ...s, money: -1, tax: { monthProfit: 0, due: { amount: 1, base: 1, dueDay: 3 } } }).map((i) => i.level);
  const rank = { acil: 0, onemli: 1, firsat: 2 };
  assert(lv.every((x, i) => i === 0 || rank[lv[i - 1]] <= rank[x]), "önemliden önemsize sıralı");
}
console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
