// Özel plaka: noterden alınır, defterde saklanır, araca takılınca değerine eklenir.
import type { GameState, Plate, PlateOffer } from "../types";
import { chance, pick, rand, randInt, roundMoney, uid } from "./rng";

/** Plakalarda kullanılan harfler (Ç Ğ İ Ö Ş Ü Q W X yok) */
export const PLATE_LETTERS = "ABCDEFGHIJKLMNOPRSTUVYZ";
export const PLATE_BOOK_MAX = 10;
export const PLATE_DETACH_FEE = 3000;
export const PLATE_MIN = 5000;
export const PLATE_MAX = 250000;
/** Araca eklenen değer aracın değerinin en çok bu kadarı */
export const PLATE_CAR_CAP = 0.08;

const BANNED = new Set(["AM", "AMK", "MK", "OC", "SIK", "PIC", "GOT", "PKK", "AMC", "SKM", "SG"]);

export interface PlateText {
  city: number;
  letters: string;
  digits: string;
}

export function plateLabel(p: PlateText): string {
  return `${String(p.city).padStart(2, "0")} ${p.letters} ${p.digits}`;
}

/** Hata metni ya da geçerliyse null */
export function validatePlate(p: PlateText): string | null {
  if (!Number.isInteger(p.city) || p.city < 1 || p.city > 81) return "İl kodu 01 ile 81 arasında olmalı.";
  if (p.letters.length < 1 || p.letters.length > 3) return "1–3 harf yaz.";
  for (const ch of p.letters) if (!PLATE_LETTERS.includes(ch)) return `Plakada "${ch}" harfi kullanılmaz.`;
  if (!/^\d+$/.test(p.digits)) return "Rakamları yaz.";
  const [min, max] = p.letters.length === 1 ? [4, 4] : p.letters.length === 2 ? [3, 4] : [2, 3];
  if (p.digits.length < min || p.digits.length > max)
    return `${p.letters.length} harfle ${min === max ? min : `${min} ya da ${max}`} rakam kullanılır.`;
  if (/^0+$/.test(p.digits)) return "Rakamların hepsi sıfır olamaz.";
  if (BANNED.has(p.letters)) return "Bu harfler plakada kullanılamaz.";
  return null;
}

function digitScore(d: string): number {
  const n = [...d].map(Number);
  if (n.every((x) => x === n[0])) return d.length === 4 ? 100 : d.length === 3 ? 90 : 60;
  const step = n[1] - n[0];
  if (d.length >= 3 && Math.abs(step) === 1 && n.every((x, i) => i === 0 || x - n[i - 1] === step)) return 60;
  if (d === [...d].reverse().join("")) return 45;
  if (d.length === 4 && (d.slice(0, 2) === d.slice(2) || (d[0] === d[1] && d[2] === d[3]))) return 40;
  if (/^[1-9]0+$/.test(d)) return 35;
  return d.length === 2 ? 25 : d.length === 3 ? 10 : 0;
}

function letterScore(l: string): number {
  if (l.length === 1) return 35;
  if ([...l].every((c) => c === l[0])) return l.length === 2 ? 25 : 30;
  return l.length === 2 ? 10 : 0;
}

export function plateValue(p: PlateText): number {
  const c = String(p.city).padStart(2, "0");
  const match = p.digits === c || p.digits === c + c ? 25 : 0;
  const score = Math.min(160, digitScore(p.digits) + letterScore(p.letters) + match);
  return roundMoney(PLATE_MIN + (PLATE_MAX - PLATE_MIN) * (score / 160) ** 2, 1000);
}

/** Kendi yazdığın plakanın fiyatı: değerinden hep pahalı */
export function customPlatePrice(p: PlateText): number {
  return roundMoney(plateValue(p) * 1.15 + 5000, 500);
}

/** Plakanın bu değerdeki araca katkısı */
export function plateBonus(plateVal: number, carVal: number): number {
  return Math.min(plateVal, carVal * PLATE_CAR_CAP);
}

/** Özel plakası olmayan araçta görünen sıradan plaka: araç kimliğinden türetilir, değeri yok */
export function ordinaryPlate(carId: string, city: number): PlateText {
  let h = 2166136261;
  for (let i = 0; i < carId.length; i++) h = Math.imul(h ^ carId.charCodeAt(i), 16777619) >>> 0;
  let letters = "";
  for (let i = 0; i < 2; i++) {
    letters += PLATE_LETTERS[h % PLATE_LETTERS.length];
    h = Math.floor(h / PLATE_LETTERS.length);
  }
  if (BANNED.has(letters)) letters = "KR";
  return { city, letters, digits: String(100 + (h % 900)) };
}

function randomNicePlate(homeCity: number): PlateText {
  const city = chance(0.5) ? homeCity : pick([6, 7, 16, 34, 35, 41]);
  const k = randInt(1, 3);
  const one = pick([...PLATE_LETTERS]);
  const letters = chance(0.35) ? one.repeat(k) : Array.from({ length: k }, () => pick([...PLATE_LETTERS])).join("");
  const len = k === 1 ? 4 : k === 2 ? randInt(3, 4) : randInt(2, 3);
  const d = randInt(1, 9);
  const kind = randInt(0, 5);
  let digits: string;
  if (kind === 0) digits = String(d).repeat(len);
  else if (kind === 1) {
    const st = randInt(1, 10 - len);
    digits = Array.from({ length: len }, (_, i) => st + i).join("");
  } else if (kind === 2) {
    const a = `${d}${randInt(0, 9)}`;
    digits = len === 4 ? a + a : len === 3 ? `${a}${d}` : `${d}${d}`;
  } else if (kind === 3) digits = String(d * 10 ** (len - 1));
  else digits = String(randInt(10 ** (len - 1), 10 ** len - 1));
  return { city, letters, digits };
}

/** Oyuncuda bu plaka var mı (defterde ya da araçta) */
export function ownsPlate(s: GameState, p: PlateText): boolean {
  const t = plateLabel(p);
  return s.plates.some((x) => plateLabel(x) === t) || s.inventory.some((o) => o.car.plate && plateLabel(o.car.plate) === t);
}

/** Her hafta noterdeki 6 plakayı yeniler: ilk 2'si fırsat */
export function ensurePlates(s: GameState): void {
  s.plates = s.plates ?? [];
  const week = Math.floor((s.day - 1) / 7);
  if (s.plateOffers && s.plateOffers.week === week) return;
  const items: PlateOffer[] = [];
  for (let guard = 0; items.length < 6 && guard < 500; guard++) {
    const p = randomNicePlate(s.homeCity);
    if (validatePlate(p) || ownsPlate(s, p) || items.some((x) => plateLabel(x) === plateLabel(p))) continue;
    const bargain = items.length < 2;
    const value = plateValue(p);
    const price = roundMoney(value * (bargain ? rand(0.75, 0.95) : rand(1, 1.2)), 100);
    items.push({ ...p, id: uid("plk"), value, price, bargain });
  }
  s.plateOffers = { week, items };
}

export function makePlate(p: PlateText, cost: number): Plate {
  return { id: uid("plk"), city: p.city, letters: p.letters, digits: p.digits, value: plateValue(p), cost };
}
