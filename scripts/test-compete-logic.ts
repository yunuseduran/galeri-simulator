/** Küme ve davet kuralları. Çalıştırma: npm run test:compete-logic */
import { weekEndsAt } from "../src/game/compete";
import { codeFromUrl, inviteText, isInviteCode } from "../src/game/invite";
import { tierOf } from "../src/game/tiers";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

const t0 = tierOf(0);
assert(t0.label === "Amatör 1" && t0.short === "A1" && t0.next === 300 && t0.min === 0, "0 puan: Amatör 1, sonraki küme 300");
assert(tierOf(299).short === "A1" && tierOf(300).short === "A2" && tierOf(899).short === "A3", "Amatör sınırları");
assert(tierOf(900).label === "Usta 1" && tierOf(1800).label === "Profesyonel 1" && tierOf(2699).short === "P3", "Usta ve Profesyonel");
const e = tierOf(2700);
assert(e.label === "Efsane" && e.short === "E" && e.next === null && e.step === null, "2700+: Efsane, üstü yok");
assert(tierOf(-5).short === "A1", "eksi puan Amatör 1 sayılır");

assert(isInviteCode("ABC234") && !isInviteCode("ABC123") && !isInviteCode("ABC23O") && !isInviteCode("abc234") && !isInviteCode("ABCD1"), "davet kodu biçimi");
assert(codeFromUrl("https://galerisim.vercel.app/davet/abc234") === "ABC234", "linkten kod (büyük harfe)");
assert(codeFromUrl("https://galerisim.vercel.app/baska/ABC234") === null && codeFromUrl("çöp") === null, "başka adres kod vermez");
assert(codeFromUrl("galerisim://davet/XYZ789?x=1") === "XYZ789", "sorgu parametresi kodu bozmaz");
const text = inviteText("Kanka Ligi", "ABC234");
assert(text.includes("Kanka Ligi") && text.includes("ABC234"), "davet metni lig adını ve kodu içerir");

const fri = weekEndsAt(new Date("2026-12-04T12:00:00Z"));
assert(fri.toISOString() === "2026-12-06T21:00:00.000Z", "hafta pazartesi 00:00 Türkiye saatinde biter");
const sunLate = weekEndsAt(new Date("2026-12-06T20:59:00Z"));
const monEarly = weekEndsAt(new Date("2026-12-06T21:00:00Z"));
assert(sunLate.toISOString() === "2026-12-06T21:00:00.000Z" && monEarly.toISOString() === "2026-12-13T21:00:00.000Z", "pazar gecesi / pazartesi sınırı");
