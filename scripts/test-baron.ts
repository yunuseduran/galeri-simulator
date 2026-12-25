/** Baron ligi, Baron yolu ve telefon hatırlatmaları. Çalıştırma: npm run test:baron */
import { baronRoad, reminders, ROAD_STOPS } from "../src/game/baron";
import { BARON_AT, promotionStep, tierOf, TIER_EMOJI } from "../src/game/tiers";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

// ---- küme ----
const b = tierOf(BARON_AT);
assert(BARON_AT === 3000 && b.group === "Baron" && b.label === "Baron" && b.next === null && b.step === null, "3000 kupa: Baron, üstü yok");
assert(tierOf(2999).group === "Efsane" && tierOf(2700).next === 3000, "Efsane 2700–2999, sonraki durak Baron");
assert(tierOf(99999).group === "Baron", "çok yüksek puan da Baron");
assert(new Set(Object.values(TIER_EMOJI)).size === 5, "her kümenin simgesi farklı");
const up = promotionStep(9, 3010);
assert(up.show && up.tier.group === "Baron", "Efsane → Baron tebriği");
assert(!promotionStep(10, 3040).show, "Baron kalınca tebrik tekrarlanmaz");
assert(!promotionStep(10, 2980).show && promotionStep(9, 3010).show, "Baronluk kaybedilir ve yeniden kazanılır");

// ---- yol ----
const r0 = baronRoad(0);
assert(r0.left === 3000 && r0.wins === 100 && r0.pct === 0 && !r0.baron, "0 kupa: 100 galibiyet kaldı");
const r1 = baronRoad(2130);
assert(r1.left === 870 && r1.wins === 29 && r1.pct === 71, "2130 kupa: 870 kupa, 29 galibiyet, %71");
assert(baronRoad(2999).pct === 99 && baronRoad(2999).wins === 1, "Baron olmadan %100 görünmez");
assert(baronRoad(3200).baron && baronRoad(3200).pct === 100 && baronRoad(3200).left === 0, "Baron: yol tamam");
assert(ROAD_STOPS.map((s) => s.at).join() === "0,900,1800,2700,3000", "yol durakları küme sınırlarıyla aynı");
assert(ROAD_STOPS.every((s) => tierOf(s.at).group === s.group), "her durak doğru kümede");

// ---- hatırlatmalar ----
const now = new Date(2026, 11, 25, 21, 30);
const list = reminders(870, now);
assert(list.length === 6 && new Set(list.map((x) => x.id)).size === 6, "6 hatırlatma, kimlikler ayrı");
assert(list.every((x) => x.at > now && x.at.getHours() === 19), "hepsi ileride ve 19:00'da");
assert(list[0].at.getDate() === 26, "bugün girene bugün bildirim gitmez, ilki yarın");
const gaps = list.map((x) => Math.round((x.at.getTime() - list[0].at.getTime()) / 86400000));
assert(gaps.join() === "0,1,2,4,6,13", "gelmeyen oyuncuya bildirim seyrekleşir ve biter");
assert(list.some((x) => x.body.includes("2.130")), "kalan kupa metinde yazar");
assert(new Set(list.map((x) => x.body)).size >= 5, "metinler birbirinin aynı değil");
assert(list.every((x) => /baron/i.test(x.title + x.body)), "her bildirimde Baron geçer");
assert(reminders(3100, now).every((x) => !/olma yolunda|kupa kaldı/i.test(x.title + x.body)), "Barona 'Baron ol' denmez");
assert(reminders(null, now).every((x) => !/null|NaN|undefined/.test(x.title + x.body)), "puan bilinmezken metin bozulmaz");
