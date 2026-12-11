import { canSpend } from "../game/finance";
import { useState } from "react";
import type { Listing } from "../types";
import { fmtMoney, useGame } from "../game/state";
import { BAZAAR_FEE, BAZAAR_MAX_CARS, bazaarBlock, daysToBazaar, isWeekend, stallBlock, weekdayName } from "../game/bazaar";
import { sfx } from "../game/sound";
import { CarPhoto } from "./CarPhoto";

/** İlan pazarındaki giriş kartı */
export function BazaarCard({ onOpen }: { onOpen: () => void }) {
  const { state } = useGame();
  const inside = state.bazaar?.day === state.day;
  const block = inside ? null : bazaarBlock(state);
  const left = daysToBazaar(state.day);
  return (
    <div className={`card bazaar-card${!block ? " open" : ""}`}>
      <span className="big">🏪</span>
      <div>
        <strong>Hafta Sonu Oto Pazarı</strong>
        <small>
          {inside
            ? `Pazardasın · ${state.bazaar!.sold} satış`
            : !isWeekend(state.day)
              ? `Bugün ${weekdayName(state.day)} · pazar ${left} gün sonra`
              : block ?? "Pazar kuruldu! Araçlarını bugün nakit sat, ucuz araç yakala."}
        </small>
      </div>
      {!block && (
        <button className="primary" onClick={onOpen}>
          {inside ? "Pazara dön" : "Pazara git"}
        </button>
      )}
    </div>
  );
}

export function Bazaar({ onListing }: { onListing: (l: Listing) => void }) {
  const { state } = useGame();
  return state.bazaar?.day === state.day ? <Stall onListing={onListing} /> : <Setup />;
}

/** Tezgâha konacak araçları seçme */
function Setup() {
  const { state, dispatch } = useGame();
  const [sel, setSel] = useState<string[]>([]);
  const block = bazaarBlock(state);
  const fee = sel.length * BAZAAR_FEE;
  if (block) return <div className="empty">{block}</div>;
  return (
    <div>
      <h3 style={{ margin: "0 0 4px" }}>🏪 Tezgâhına araç seç</h3>
      <p className="hint">
        En çok {BAZAAR_MAX_CARS} araç, araç başına {fmtMoney(BAZAAR_FEE)}. Alıcılar galeridekinden biraz az verir ama aynı gün
        nakit öder. Pazar günün saat 18.00'e kadarını alır; bu hafta sonu bir kez gidebilirsin.
      </p>
      <div className="bazaar-pick">
        {state.inventory.map((o) => {
          const why = stallBlock(state, o);
          const on = sel.includes(o.car.id);
          return (
            <button
              key={o.car.id}
              className={on ? "on" : ""}
              aria-pressed={on}
              disabled={!!why || (!on && sel.length >= BAZAAR_MAX_CARS)}
              onClick={() => setSel(on ? sel.filter((x) => x !== o.car.id) : [...sel, o.car.id])}
            >
              <CarPhoto car={o.car} variant="thumb" />
              <strong>
                {on ? "✅ " : ""}
                {o.car.year} {o.car.brand} {o.car.model}
              </strong>
              <small>{why ? `Olmaz: ${why}` : `İlan ${fmtMoney(o.askingPrice)} · maliyet ${fmtMoney(o.totalSpent)}`}</small>
            </button>
          );
        })}
        {state.inventory.length === 0 && <div className="hint">Satacak aracın yok ama pazarı gezip araç alabilirsin.</div>}
      </div>
      <button
        className="primary"
        style={{ width: "100%", minHeight: 44, marginTop: 10 }}
        disabled={!canSpend(state, fee)}
        onClick={() => {
          sfx.click();
          dispatch({ type: "BAZAAR_OPEN", carIds: sel });
        }}
      >
        {sel.length > 0 ? `Tezgâhı aç (${fmtMoney(fee)})` : "Sadece gezmeye git"}
      </button>
    </div>
  );
}

/** Sıradaki alıcı ve o güne özel araçlar */
function Stall({ onListing }: { onListing: (l: Listing) => void }) {
  const { state, dispatch } = useGame();
  const [note, setNote] = useState("");
  const bz = state.bazaar!;
  const b = bz.buyers[0];
  const o = b && state.inventory.find((x) => x.car.id === b.carId);
  const cars = state.listings.filter((l) => l.bazaar);

  return (
    <div className="bazaar-stall">
      <section>
        <div className="row between">
          <strong>🤝 Tezgâhın</strong>
          <span className="tag green">
            {bz.sold} satış{bz.income > 0 ? ` · ${fmtMoney(bz.income)}` : ""}
          </span>
        </div>
        {note && (
          <div className="hint" role="status">
            {note}
          </div>
        )}
        {b && o && (
          <div className="card bazaar-buyer" key={b.id}>
            <div className="row between">
              <strong>
                {b.emoji} {b.name}
              </strong>
              <small>{bz.buyers.length === 1 ? "son alıcı" : `sırada ${bz.buyers.length - 1} kişi`}</small>
            </div>
            <small>
              {o.car.year} {o.car.brand} {o.car.model} · ilan {fmtMoney(o.askingPrice)}
            </small>
            <div className="bazaar-offer">{fmtMoney(b.offer)}</div>
            <small style={{ color: b.offer >= o.totalSpent ? "var(--green)" : "var(--red)" }}>
              {b.offer >= o.totalSpent ? "Kârın" : "Zararın"} {fmtMoney(Math.abs(b.offer - o.totalSpent))}
            </small>
            <div className="row">
              <button
                className="success"
                onClick={() => {
                  sfx.cash();
                  setNote(`${b.name} aracı aldı: ${fmtMoney(b.offer)}.`);
                  dispatch({ type: "BAZAAR_SELL", buyerId: b.id });
                }}
              >
                Sat
              </button>
              <button
                disabled={b.asked}
                onClick={() => {
                  sfx.click();
                  setNote(
                    b.mood === "git"
                      ? `${b.name}: "Olmadı o zaman." dedi ve gitti.`
                      : b.mood === "kal"
                        ? `${b.name}: "Son sözüm bu."`
                        : `${b.name}: "Hadi biraz daha vereyim."`
                  );
                  dispatch({ type: "BAZAAR_ASK", buyerId: b.id });
                }}
              >
                {b.asked ? "Son teklifi" : "Biraz daha iste"}
              </button>
              <button
                className="danger"
                onClick={() => {
                  setNote("");
                  dispatch({ type: "BAZAAR_PASS", buyerId: b.id });
                }}
              >
                Gönder
              </button>
            </div>
          </div>
        )}
        {b && !o && (
          <button onClick={() => dispatch({ type: "BAZAAR_PASS", buyerId: b.id })}>Sıradaki alıcı</button>
        )}
        {!b && <div className="hint">Tezgâhında bekleyen alıcı yok. Gezinip araç bakabilirsin.</div>}
      </section>
      <section>
        <strong>🚗 Pazardaki araçlar</strong>
        <div className="hint">Yalnız bugün. Test sürüşü ve hukuki sorgu yok; ekspertiz yaptırabilirsin.</div>
        <div className="bazaar-pick">
          {cars.map((l) => (
            <button key={l.id} onClick={() => onListing(l)} disabled={l.negotiationDead}>
              <CarPhoto car={l.car} variant="thumb" />
              <strong>
                {l.car.year} {l.car.brand} {l.car.model}
              </strong>
              <small>
                {Math.round(l.car.km / 1000)} bin km · {l.negotiationDead ? "satıcı vazgeçti" : fmtMoney(l.askingPrice)}
              </small>
            </button>
          ))}
        </div>
        {cars.length === 0 && <div className="hint">Pazardaki araçlar tükendi.</div>}
      </section>
    </div>
  );
}
