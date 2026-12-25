import { MODELS } from "../data/cars";
import { OLD_CAR_NAMES } from "../data/oldCarNames";

const PHRASES = new Map(Object.entries(OLD_CAR_NAMES).map(([o, n]) => [o.replace("|", " "), n.replace("|", " ")]));
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// uzun adlar önce: biri diğerinin başlangıcı olabilir
const OLD_TEXT = new RegExp([...PHRASES.keys()].sort((a, b) => b.length - a.length).map(escape).join("|"), "g");

/** Eski kayıttaki gerçek marka/model adlarını (araçlar ve günlük metinleri) yerinde çevirir. Tekrarlanabilir. */
export function renameOldCars(node: unknown): void {
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (typeof o.brand === "string" && typeof o.model === "string") {
    const next = OLD_CAR_NAMES[`${o.brand}|${o.model}`];
    if (next) {
      [o.brand, o.model] = next.split("|");
      const year = o.year;
      if (typeof o.chassis === "string" && typeof year === "number") {
        const def = MODELS.find((m) => m.brand === o.brand && m.model === o.model);
        o.chassis = def?.chassis?.find((c) => year >= c.minYear && year <= c.maxYear)?.code;
      }
    }
  }
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === "string") {
      const t = v.replace(OLD_TEXT, (m) => PHRASES.get(m)!);
      if (t !== v) o[k] = t;
    } else renameOldCars(v);
  }
}
