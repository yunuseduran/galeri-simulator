import { nudgePrice } from "./priceNudge";

const STEPS = [20, 10, 5, 3, 1];

/** Fiyat kutusunun altında yüzde artırma/azaltma tuşları */
export function PriceNudges({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const button = (pct: number) => (
    <button
      key={pct}
      type="button"
      className={pct < 0 ? "minus" : "plus"}
      disabled={value <= 0}
      onClick={() => onChange(nudgePrice(value, pct))}
    >
      {pct < 0 ? "−" : "+"}%{Math.abs(pct)}
    </button>
  );
  return (
    <div className="nudges" aria-label="Fiyatı yüzde ile değiştir">
      <div className="nudge-row">{STEPS.map((p) => button(-p))}</div>
      <div className="nudge-row">{[...STEPS].reverse().map((p) => button(p))}</div>
    </div>
  );
}
