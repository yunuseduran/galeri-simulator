// Dava dosyası kuralları (saf fonksiyonlar). Rastgelelik dışarıdan verilir: testler belirlenimli.
// Ekonomi bugünkü hukuk kurallarıyla aynı büyüklükte tutulur (bkz. tasarım belgesi).

import type { CaseKind, EvidenceResult, GameState, LegalCase, OwnedCar } from "../types";
import { BANKS, CASE_TEMPLATES, ek, EVIDENCE_TEXTS, fill, JUDGE_OPENINGS, PEOPLE } from "./caseTemplates";
import { carValue } from "./valuation";

export type Rand = () => number;

export const MAX_OPEN_CASES = 3;
const HEARING_IN: Record<CaseKind, number> = { musteri: 2, arac: 3, senet: 4 };

// ---------- avukat ve ücretler (state.tsx bunları buradan kullanır) ----------

export function hasLawyer(s: GameState): boolean {
  return s.staff.some((x) => x.role === "avukat");
}

export function legalCost(s: GameState, base: number): number {
  return hasLawyer(s) ? Math.round(base / 2) : base;
}

const round1000 = (n: number) => Math.round(n / 1000) * 1000;

export function settleCost(s: GameState, o: OwnedCar): number {
  return round1000(carValue(o.car, s.marketModifiers, s.day) * (hasLawyer(s) ? 0.08 : 0.12));
}

export function lawyerLevel(s: GameState): number {
  if (!hasLawyer(s)) return 0;
  return Math.min(5, 1 + Math.floor((s.lawyerXp ?? 0) / 4));
}

export function lawyerName(s: GameState): string | null {
  return s.staff.find((x) => x.role === "avukat")?.name ?? null;
}

// ---------- açma ----------

export function openCases(s: GameState): LegalCase[] {
  return (s.cases ?? []).filter((c) => c.status === "acik");
}

/** Araç ya da senet için açık dosya var mı */
export function hasCase(s: GameState, ref: { carId?: string; noteId?: string }): boolean {
  return openCases(s).some((c) => (ref.carId !== undefined && c.carId === ref.carId) || (ref.noteId !== undefined && c.noteId === ref.noteId));
}

export function canOpenCase(s: GameState): boolean {
  return openCases(s).length < MAX_OPEN_CASES;
}

/** Duruşma günü: türe göre 2-4 gün sonra; aynı güne düşen açık duruşma varsa birer gün kaydırılır */
export function hearingDayFor(s: GameState, kind: CaseKind, from = s.day): number {
  let day = from + HEARING_IN[kind];
  const taken = new Set(openCases(s).map((c) => c.hearingDay));
  while (taken.has(day)) day++;
  return day;
}

const pickR = <T>(arr: T[], rand: Rand): T => arr[Math.min(arr.length - 1, Math.floor(rand() * arr.length))];
const fmt = (n: number) => n.toLocaleString("tr-TR") + " ₺";
let seq = 0;
const newId = () => `case_${Date.now().toString(36)}_${++seq}`;

function build(
  s: GameState,
  kind: CaseKind,
  sub: string,
  rand: Rand,
  vars: Record<string, string | number>,
  extra: Partial<LegalCase>,
  openedDay = s.day
): LegalCase {
  const pool = CASE_TEMPLATES[kind].filter((t) => !t.subs || t.subs.includes(sub));
  const tpl = pickR(pool, rand);
  const lawyer = hasLawyer(s);
  return {
    id: newId(),
    kind,
    sub,
    carLabel: String(vars.arac ?? ""),
    templateId: tpl.id,
    vars,
    openingText: fill(tpl.text, vars),
    openedDay,
    hearingDay: hearingDayFor(s, kind, openedDay),
    postponed: false,
    evidence: {},
    strength: lawyer ? 40 : 30,
    baseAmount: 0,
    status: "acik",
    ...extra,
  };
}

const KURUM: Record<string, string> = { haciz: "Vergi Dairesi", sahte: "Emniyet Müdürlüğü" };

export function newCarCase(s: GameState, carId: string, rand: Rand): LegalCase {
  const o = s.inventory.find((x) => x.car.id === carId)!;
  const sub = o.legal ?? "haciz";
  const arac = `${o.car.year} ${o.car.brand} ${o.car.model}`;
  const vars = {
    arac,
    karsi: pickR(PEOPLE, rand),
    kurum: sub === "rehin" ? pickR(BANKS, rand) : KURUM[sub] ?? "İcra Dairesi",
    tutar: fmt(settleCost(s, o) * 2),
  };
  return build(s, "arac", sub, rand, vars, { carId, baseAmount: settleCost(s, o) });
}

export function newNoteCase(s: GameState, noteId: string, rand: Rand): LegalCase {
  const n = s.notes.find((x) => x.id === noteId)!;
  const vars = { arac: n.carLabel, borclu: n.buyerName, tutar: fmt(n.remaining), karsi: n.buyerName };
  return build(s, "senet", "gecikme", rand, vars, { noteId, baseAmount: n.remaining });
}

export function newCustomerCase(
  s: GameState,
  carLabel: string,
  customerName: string,
  baseFine: number,
  openedDay: number,
  rand: Rand,
  sub = "haciz"
): LegalCase {
  const vars = { arac: carLabel, musteri: customerName, karsi: customerName, tutar: fmt(Math.round(baseFine * 1.3)) };
  return build(s, "musteri", sub, rand, vars, { customerName, baseAmount: baseFine }, openedDay);
}

// ---------- deliller ----------

interface EvidenceDef {
  id: string;
  label: string;
  hours: number;
  cost: number;
  needsLawyer: boolean;
  /** iyi / boş olasılıkları (kalanı ters) */
  p: [number, number];
}

const EVIDENCE: Record<CaseKind, EvidenceDef[]> = {
  arac: [
    { id: "eski_sahip", label: "Eski sahibi ara", hours: 2, cost: 0, needsLawyer: false, p: [0.4, 0.42] },
    { id: "noter", label: "Noterden satış kaydı çek", hours: 1, cost: 4000, needsLawyer: false, p: [0.55, 0.35] },
    { id: "kurum", label: "Kurumdan resmî yazı iste", hours: 3, cost: 2000, needsLawyer: false, p: [0.5, 0.4] },
    { id: "bilirkisi", label: "Bilirkişi tut", hours: 6, cost: 12000, needsLawyer: true, p: [0.68, 0.22] },
  ],
  senet: [
    { id: "ihtar", label: "İhtarname gönder", hours: 1, cost: 2000, needsLawyer: false, p: [0.45, 0.4] },
    { id: "adres", label: "Borçlunun adresini ve mal varlığını araştır", hours: 2, cost: 0, needsLawyer: false, p: [0.45, 0.4] },
    { id: "kefil", label: "Kefili ara", hours: 2, cost: 0, needsLawyer: false, p: [0.4, 0.4] },
    { id: "maas", label: "İşyeri ve maaş sorgusu", hours: 3, cost: 6000, needsLawyer: true, p: [0.62, 0.28] },
  ],
  musteri: [
    { id: "sozlesme", label: "Satış sözleşmesini incele", hours: 1, cost: 0, needsLawyer: false, p: [0.4, 0.4] },
    { id: "tanik", label: "Satışta bulunan tanığı bul", hours: 3, cost: 0, needsLawyer: false, p: [0.45, 0.35] },
    { id: "ekspertiz", label: "Satıştaki ekspertiz raporunu getir", hours: 2, cost: 4000, needsLawyer: false, p: [0.45, 0.4] },
    { id: "bilirkisi", label: "Bilirkişi tut", hours: 6, cost: 12000, needsLawyer: true, p: [0.65, 0.25] },
  ],
};

const GOOD = 22;
const BAD = -12;

export interface EvidenceOption {
  id: string;
  label: string;
  hours: number;
  cost: number;
  needsLawyer: boolean;
  available: boolean;
  reason?: string;
}

export function evidenceOptions(s: GameState, c: LegalCase): EvidenceOption[] {
  const lawyer = hasLawyer(s);
  return EVIDENCE[c.kind]
    .filter((e) => !c.evidence[e.id])
    .map((e) => {
      const cost = legalCost(s, e.cost);
      let reason: string | undefined;
      if (c.status !== "acik") reason = "Dosya kapandı";
      else if (e.needsLawyer && !lawyer) reason = "Kadrolu avukat gerekir";
      else if (s.hour + e.hours > 24) reason = "Bugün yeterli saat yok";
      else if (s.money < cost) reason = "Kasada yeterli para yok";
      return { id: e.id, label: e.label, hours: e.hours, cost, needsLawyer: e.needsLawyer, available: !reason, reason };
    });
}

export function collectEvidence(
  s: GameState,
  c: LegalCase,
  evidenceId: string,
  rand: Rand
): { case: LegalCase; result: EvidenceResult; text: string; hours: number; cost: number } {
  const def = EVIDENCE[c.kind].find((e) => e.id === evidenceId)!;
  const bonus = 0.03 * Math.max(0, lawyerLevel(s) - 1);
  const good = Math.min(0.95, def.p[0] + bonus);
  const blank = Math.max(0, def.p[1] - bonus);
  const r = rand();
  const result: EvidenceResult = r < good ? "iyi" : r < good + blank ? "bos" : "ters";
  const texts = EVIDENCE_TEXTS[evidenceId][result];
  const text = fill(pickR(texts, rand), c.vars);
  const delta = result === "iyi" ? GOOD : result === "ters" ? BAD : 0;
  const strength = Math.max(0, Math.min(100, c.strength + delta));
  return {
    case: { ...c, strength, evidence: { ...c.evidence, [evidenceId]: { result, text } } },
    result,
    text,
    hours: def.hours,
    cost: legalCost(s, def.cost),
  };
}

// ---------- duruşma ----------

export type HearingChoice = "itiraz" | "uzlas" | "ertele";

/** Kazanma olasılığı: güce göre %15-%90; "itiraz" güçlü dosyada +%10, zayıfta −%10 */
export function winChance(c: LegalCase, choice?: HearingChoice): number {
  const base = 0.15 + (Math.max(0, Math.min(100, c.strength)) / 100) * 0.75;
  let mod = 0;
  if (choice === "itiraz") mod = c.strength >= 60 ? 0.1 : c.strength < 30 ? -0.1 : 0;
  return Math.max(0.05, Math.min(0.95, base + mod));
}

export function hearingChoices(c: LegalCase, day?: number): { id: HearingChoice; label: string; available: boolean }[] {
  const isDay = day !== undefined && day >= c.hearingDay;
  return [
    { id: "itiraz", label: "⚖️ Delillerle savun", available: c.status === "acik" },
    { id: "uzlas", label: "🤝 Uzlaşma teklif et (kesin sonuç)", available: c.status === "acik" },
    { id: "ertele", label: "⏳ Erteleme iste (+2 gün, bir kez)", available: c.status === "acik" && isDay && !c.postponed },
  ];
}

/** Uzlaşma tutarı: araç/müşteri davasında ödenen, senette tahsil edilen */
export function settlementAmount(s: GameState, c: LegalCase): number {
  const k = Math.max(0, Math.min(100, c.strength)) / 100;
  if (c.kind === "arac") {
    const o = s.inventory.find((x) => x.car.id === c.carId);
    const base = o ? settleCost(s, o) : c.baseAmount;
    return round1000(base * (1.4 - 0.8 * k));
  }
  if (c.kind === "senet") {
    const n = s.notes.find((x) => x.id === c.noteId);
    const remaining = n ? n.remaining : c.baseAmount;
    return Math.min(remaining, Math.max(100, Math.round((remaining * (0.5 + 0.3 * k)) / 100) * 100));
  }
  return round1000(c.baseAmount * (1.0 - 0.4 * k));
}

export interface HearingResult {
  status: "kazanildi" | "kaybedildi" | "uzlasildi";
  /** Oyuncunun kasasına etkisi (+ tahsilat, − ödeme). Araç kaybı state katmanında işlenir. */
  money: number;
  reputation: number;
  text: string;
}

export function resolveHearing(s: GameState, c: LegalCase, choice: "itiraz" | "uzlas", rand: Rand): HearingResult {
  const k = Math.max(0, Math.min(100, c.strength)) / 100;
  if (choice === "uzlas") {
    const amt = settlementAmount(s, c);
    const money = c.kind === "senet" ? amt : -amt;
    const text =
      c.kind === "senet"
        ? `${c.vars.borclu} uzlaşmayı kabul etti ve ${fmt(amt)} ödedi. Senet kapandı.`
        : c.kind === "arac"
          ? `Karşı tarafla ${fmt(amt)} karşılığında uzlaşıldı; ${c.carLabel} üzerindeki sorun kalktı.`
          : `${c.vars.musteri} ile ${fmt(amt)} tazminatla uzlaşıldı.`;
    return { status: "uzlasildi", money, reputation: 0, text };
  }
  const win = rand() < winChance(c, "itiraz");
  if (c.kind === "arac") {
    return win
      ? { status: "kazanildi", money: 0, reputation: 2, text: `Mahkeme iyi niyetli alıcı olduğuna karar verdi. ${c.carLabel} üzerindeki sorun kaldırıldı!` }
      : { status: "kaybedildi", money: 0, reputation: -3, text: `Dava kaybedildi. ${c.carLabel} icra yoluyla elinden alınıyor.` };
  }
  if (c.kind === "senet") {
    const n = s.notes.find((x) => x.id === c.noteId);
    const remaining = n ? n.remaining : c.baseAmount;
    const got = round1000(remaining * (0.8 + 0.2 * k));
    return win
      ? { status: "kazanildi", money: Math.min(remaining, got), reputation: 1, text: `İcra takibi kazanıldı; ${ek(String(c.vars.borclu), "den")} ${fmt(Math.min(remaining, got))} tahsil edildi.` }
      : { status: "kaybedildi", money: 0, reputation: 0, text: `Mahkeme ${ek(String(c.vars.borclu), "in")} itirazını haklı buldu. Senet tahsil edilemedi.` };
  }
  const fine = win ? round1000(c.baseAmount * (0.6 - 0.2 * k)) : round1000(c.baseAmount * (1.3 - 0.5 * k));
  return win
    ? { status: "kazanildi", money: -Math.max(round1000(c.baseAmount * 0.4), fine), reputation: 1, text: `Mahkeme sorumluluğunu sınırlı buldu; yalnız ${fmt(Math.max(round1000(c.baseAmount * 0.4), fine))} ödeyeceksin.` }
    : { status: "kaybedildi", money: -fine, reputation: -4, text: `Dava kaybedildi. ${ek(String(c.vars.musteri), "e")} ${fmt(fine)} tazminat ödenecek.` };
}

export function judgeOpening(rand: Rand): string {
  return pickR(JUDGE_OPENINGS, rand);
}

// ---------- avukat tavsiyesi ----------

/** Deneyimli avukat en iyi delili daha sık gösterir */
export function lawyerAdvice(s: GameState, c: LegalCase, rand: Rand): string {
  const name = lawyerName(s);
  if (!name) return "Kadrolu avukatın yok. Ofis → Ekip'ten bir avukat işe alırsan bilirkişi gibi güçlü delillere ulaşırsın.";
  const opts = evidenceOptions(s, c).filter((o) => o.available);
  if (opts.length === 0) {
    return c.strength >= 60
      ? `${name}: "Dosyamız güçlü. Duruşmada delillerle savunalım."`
      : `${name}: "Dosya zayıf. Duruşmada uzlaşmayı düşünelim."`;
  }
  const defs = EVIDENCE[c.kind];
  const best = [...opts].sort((a, b) => defs.find((d) => d.id === b.id)!.p[0] - defs.find((d) => d.id === a.id)!.p[0])[0];
  const right = rand() < 0.45 + 0.1 * lawyerLevel(s);
  const pick = right ? best : pickR(opts, rand);
  return `${name}: "${pick.label}, bence bu dosyada işe yarar."`;
}
