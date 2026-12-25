/** Dava dosyalarının oyun durumuna bağlanması. Çalıştırma: npm run test:cases-state */
import { applyAction, migrateSave, newGameState } from "../src/game/state";
import { generateListing } from "../src/game/carFactory";
import type { Customer, GameState, LegalCase, Senet } from "../src/types";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

const s0 = newGameState("T", "Test", 34, "normal");
s0.money = 5_000_000;
s0.hour = 8;

function withLegalListing(base: GameState): GameState {
  const s = clone(base);
  const l = s.listings.find((x) => x.cityPlate === s.homeCity) ?? s.listings[0];
  l.cityPlate = s.homeCity;
  l.legal = "haciz";
  s.inventory = [];
  return s;
}
const buy = (s: GameState) => {
  const l = s.listings.find((x) => x.legal)!;
  return applyAction(s, { type: "BUY", listingId: l.id, price: l.askingPrice, deliver: "nakliye" });
};

// ---- araç dosyası ----
const sb = withLegalListing(s0);
const bought = buy(sb);
const carId = bought.inventory[0]?.car.id;
const carCase = bought.cases.find((c) => c.carId === carId);
assert(!!carCase && carCase.kind === "arac" && carCase.status === "acik", "hacizli araç alınınca dava dosyası açılır");
assert(bought.inventory[0].legalDeadline === undefined, "dosyalı araçta eski 3 günlük süre yok");
assert(applyAction(bought, { type: "WHOLESALE", carId }) === bought, "dosyalı araç toptancıya verilemez");
const cust: Customer = { id: "c1", name: "Ali Veli", emoji: "🧔", carId, style: "acele", maxPay: 9_000_000, patience: 4, openingOffer: 600000, leavesDay: bought.day + 3, lastOffer: null, gone: false };
const withCust = clone(bought);
withCust.customers = [cust];
assert(applyAction(withCust, { type: "CUSTOMER_DEAL", customerId: "c1", price: 700000 }) === withCust, "dosyalı araç müşteriye satılamaz");
assert(applyAction(bought, { type: "LEGAL_SETTLE", carId }) === bought && applyAction(bought, { type: "LEGAL_SUE", carId }) === bought, "eski kısa yol dosyalı araçta çalışmaz");

const early = applyAction(bought, { type: "CASE_SETTLE_EARLY", caseId: carCase!.id });
assert(early.cases.find((c) => c.id === carCase!.id)?.status === "uzlasildi", "erken uzlaşma dosyayı kapatır");
assert(early.inventory[0].legal === undefined && early.money < bought.money, "erken uzlaşma ücreti ödenir, sorun kalkar");
assert(early.inventory[0].totalSpent > bought.inventory[0].totalSpent, "uzlaşma bedeli aracın maliyetine eklenir");

// delil: saat ve para
const ev = applyAction(bought, { type: "CASE_EVIDENCE", caseId: carCase!.id, evidenceId: "eski_sahip" });
const evCase = ev.cases.find((c) => c.id === carCase!.id)!;
assert(!!evCase.evidence.eski_sahip && ev.hour === bought.hour + 2, "delil toplanır, oyun saati ilerler");
const lateHour = clone(bought);
lateHour.hour = 23;
assert(applyAction(lateHour, { type: "CASE_EVIDENCE", caseId: carCase!.id, evidenceId: "eski_sahip" }) === lateHour, "saat yetmezse delil toplanamaz");
assert(applyAction(ev, { type: "CASE_EVIDENCE", caseId: carCase!.id, evidenceId: "eski_sahip" }) === ev, "aynı delil iki kez toplanamaz");
assert(applyAction(bought, { type: "CASE_EVIDENCE", caseId: carCase!.id, evidenceId: "bilirkisi" }) === bought, "avukatsız bilirkişi yok");

// duruşma günü
assert(applyAction(bought, { type: "CASE_HEARING", caseId: carCase!.id, choice: "itiraz" }) === bought, "duruşma gününden önce duruşmaya girilemez");
let hd = bought;
while (hd.day < carCase!.hearingDay) hd = applyAction(hd, { type: "END_DAY" });
assert(hd.log.some((e) => e.text.includes("duruşma")), "duruşma uyarısı deftere düşer");
const hd24 = clone(hd);
hd24.hour = 24;
const entered = applyAction(hd24, { type: "CASE_HEARING", caseId: carCase!.id, choice: "uzlas" });
assert(entered.cases.find((c) => c.id === carCase!.id)?.status === "uzlasildi", "saat 24'te de duruşmaya girilir (uzlaşma)");
const post = applyAction(hd, { type: "CASE_HEARING", caseId: carCase!.id, choice: "ertele" });
const pc = post.cases.find((c) => c.id === carCase!.id)!;
assert(pc.postponed && pc.hearingDay === hd.day + 2, "erteleme +2 gün");
assert(applyAction(post, { type: "CASE_HEARING", caseId: carCase!.id, choice: "ertele" }) === post, "erteleme bir kez");
const itiraz = applyAction(hd, { type: "CASE_HEARING", caseId: carCase!.id, choice: "itiraz" });
const ic = itiraz.cases.find((c) => c.id === carCase!.id)!;
assert(ic.status === "kazanildi" ? itiraz.inventory.length === 1 && itiraz.inventory[0].legal === undefined : ic.status === "kaybedildi" && itiraz.inventory.length === 0, "itiraz: kazanınca sorun kalkar, kaybedince araç gider");

// gıyabi kayıp
const skipped = applyAction(hd, { type: "END_DAY" });
const sc = skipped.cases.find((c) => c.id === carCase!.id)!;
assert(sc.status === "kaybedildi" && skipped.inventory.length === 0, "duruşma günü geçilirse gıyabi kayıp, araç icradan alınır");

// ---- senet dosyası ----
function withNote(base: GameState, patch: Partial<Senet>): GameState {
  const s = clone(base);
  s.inventory = [];
  const n: Senet = {
    id: "n1", buyerName: "Ahmet Kaya", carLabel: "2015 Fidan Körfez", total: 400000, remaining: 300000, installment: 50000,
    count: 8, paidCount: 2, intervalDays: 7, nextDueDay: s.day + 1, principalRatio: 0.85, risk: 1, missed: 0,
    status: "aktif", takenDay: 1, ...patch,
  } as Senet;
  s.notes = [n];
  return s;
}
let ns = withNote(s0, {});
for (let i = 0; i < 40 && !ns.cases.some((c) => c.noteId === "n1"); i++) ns = applyAction(ns, { type: "END_DAY" });
const noteCase = ns.cases.find((c) => c.noteId === "n1");
assert(!!noteCase && noteCase.kind === "senet" && ns.notes[0].status === "gecikmis", "geciken senet için dosya açılır");
const missedAt = ns.notes[0].missed;
let fz = ns;
for (let i = 0; i < 3; i++) fz = applyAction(fz, { type: "END_DAY" });
assert(fz.notes[0].missed === missedAt && fz.notes[0].status === "gecikmis", "dosyası açık senette taksit takvimi donar");
assert(applyAction(ns, { type: "SENET_SUE", noteId: "n1" }) === ns && applyAction(ns, { type: "SENET_NOTICE", noteId: "n1" }) === ns, "dosyalı senette eski ihtar/icra çalışmaz");
let nh = ns;
while (nh.day < noteCase!.hearingDay) nh = applyAction(nh, { type: "END_DAY" });
const nUz = applyAction(nh, { type: "CASE_HEARING", caseId: noteCase!.id, choice: "uzlas" });
assert(nUz.notes[0].status === "tamam" && nUz.money > nh.money && nUz.money - nh.money <= nh.notes[0].remaining, "senet uzlaşması: tahsil edilir, senet kapanır, en çok kalan kadar");
const nLost = applyAction(nh, { type: "END_DAY" });
assert(nLost.notes[0].status === "zarar" && nLost.cases.find((c) => c.id === noteCase!.id)?.status === "kaybedildi", "senet duruşmasına gidilmezse senet batık");
const active = withNote(s0, { status: "aktif", missed: 0, risk: 0 });
assert(applyAction(active, { type: "SENET_SUE", noteId: "n1" }) === active, "gecikmemiş senede icra yok");

// ---- müşteri davası ----
{
  const s = clone(s0);
  const car = generateListing(s.day, 34).car;
  car.hiddenFaults = [];
  s.inventory = [{ car, boughtPrice: 500000, boughtDay: 1, totalSpent: 500000, askingPrice: 700000, legal: "rehin", legalDeadline: s.day + 3 }];
  s.customers = [{ ...cust, carId: car.id }];
  s.reputation = 50;
  const sold = applyAction(s, { type: "CUSTOMER_DEAL", customerId: "c1", price: 700000 });
  const mc = sold.cases.find((c) => c.kind === "musteri");
  assert(!!mc && mc.openedDay >= s.day + 1 && mc.openedDay <= s.day + 3, "kısa yoldaki hukuki aracı satınca 1-3 gün sonra müşteri davası");
  assert(sold.money >= s.money + 700000 && sold.reputation <= 50 - 8 + 6, "satışta anında tazminat kesilmez, itibar -8");
  let w = sold;
  while (w.day < mc!.openedDay) w = applyAction(w, { type: "END_DAY" });
  assert(w.log.some((e) => e.text.includes("dava açtı")), "dava açıldığı gün deftere düşer");
  const tooSoon = applyAction(sold, { type: "CASE_EVIDENCE", caseId: mc!.id, evidenceId: "sozlesme" });
  assert(mc!.openedDay === sold.day || tooSoon === sold, "dava açılmadan delil toplanamaz");
}

// ---- 3 dosya sınırı ----
{
  const s = withLegalListing(s0);
  const dummy = (i: number): LegalCase => ({ ...carCase!, id: "d" + i, carId: "yok" + i, hearingDay: s.day + 10 + i });
  s.cases = [dummy(1), dummy(2), dummy(3)];
  const b = buy(s);
  assert(b.cases.length === 3 && b.inventory[0].legalDeadline === s.day + 3, "3 dosya doluyken yeni hukuki araç eski 3 günlük yoldan gider");
  let st = b;
  for (let i = 0; i < 3; i++) st = applyAction(st, { type: "END_DAY" });
  void st;
}

// ---- eski kayıt göçü ----
{
  const s = clone(s0) as Partial<GameState> & GameState;
  s.inventory = [];
  for (let i = 0; i < 5; i++) {
    const car = generateListing(s.day, 34).car;
    s.inventory.push({ car, boughtPrice: 1, boughtDay: 1, totalSpent: 1, askingPrice: 1, legal: "haciz", legalDeadline: s.day + 2 });
  }
  delete (s as Partial<GameState>).cases;
  delete (s as Partial<GameState>).lawyerXp;
  const m = migrateSave(clone(s))!;
  assert(m.cases.length === 3 && m.lawyerXp === 0, "göç: 5 hukuki araçtan 3'ü dosyaya dönüşür");
  assert(m.inventory.filter((o) => o.legalDeadline !== undefined).length === 2, "göç: kalan 2 araç eski süresini korur");
}

console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");

// ---- inceleme düzeltmeleri ----
import { dailyCustomers } from "../src/game/customers";
import { settlementAmount } from "../src/game/cases";
{
  // göç yalnız eski kayıtta: kısa yoldaki araç yeniden yüklemede dosyaya dönüşmez
  const s = clone(s0);
  const car = generateListing(s.day, 34).car;
  s.inventory = [{ car, boughtPrice: 1, boughtDay: 1, totalSpent: 1, askingPrice: 1, legal: "haciz", legalDeadline: s.day + 1 }];
  s.cases = [];
  const m = migrateSave(clone(s))!;
  assert(m.cases.length === 0 && m.inventory[0].legalDeadline === s.day + 1, "göç yeni kayıtta kısa yoldaki aracı değiştirmez");
}
{
  // avukat deneyimi yalnız kazanılan davada
  const s = clone(bought);
  s.staff = [{ id: "a", name: "Av", role: "avukat", weeklySalary: 1, hiredDay: 1 }];
  let d = s;
  while (d.day <= carCase!.hearingDay) d = applyAction(d, { type: "END_DAY" });
  assert(d.lawyerXp === 0, "gıyabi kayıp avukata deneyim kazandırmaz");
}
{
  // davalı araca müşteri gelmez
  const s = clone(bought);
  s.inventory[0].inTransitUntilDay = undefined;
  s.inventory[0].listed = true;
  let n = 0;
  for (let i = 0; i < 30; i++) n += dailyCustomers(s).filter((c) => c.carId === carId).length;
  const ctrl = clone(s);
  ctrl.cases = [];
  ctrl.inventory[0].legal = undefined; // karşılaştırma: sorunsuz araç
  let m = 0;
  for (let i = 0; i < 30; i++) m += dailyCustomers(ctrl).filter((c) => c.carId === carId).length;
  assert(n === 0 && m > 0, `davası süren araca müşteri gelmez (davasız: ${m})`);
}
{
  // senet uzlaşması kalan borcu aşmaz
  const s = withNote(s0, { remaining: 700, status: "gecikmis" });
  const nc = { ...noteCase!, strength: 100, noteId: "n1" };
  const amt = settlementAmount(s, nc);
  assert(amt > 0 && amt <= 700, `senet uzlaşması kalanı aşmaz (${amt})`);
}
