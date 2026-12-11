import { canSpend } from "../game/finance";
import { useState } from "react";
import type { OwnedCar } from "../types";
import { isAvailable } from "../types";
import { CITIES } from "../data/cities";
import { fmtMoney, useGame } from "../game/state";
import { carValue } from "../game/valuation";
import {
  customPlatePrice,
  ordinaryPlate,
  ownsPlate,
  PLATE_BOOK_MAX,
  PLATE_DETACH_FEE,
  plateBonus,
  plateLabel,
  plateValue,
  validatePlate,
  type PlateText,
} from "../game/plates";
import { sfx } from "../game/sound";

/** Plaka görseli; special: özel plaka (turuncu çerçeve) */
export function PlateView({ plate, special, small }: { plate: PlateText; special?: boolean; small?: boolean }) {
  return (
    <span className={`plate${special ? " special" : ""}${small ? " small" : ""}`} aria-label={`Plaka ${plateLabel(plate)}`}>
      <i>TR</i>
      <b>{plateLabel(plate)}</b>
    </span>
  );
}

/** Araçtaki plaka: özel varsa o, yoksa sıradan */
export function CarPlate({ car, city, small }: { car: OwnedCar["car"]; city: number; small?: boolean }) {
  return <PlateView plate={car.plate ?? ordinaryPlate(car.id, city)} special={!!car.plate} small={small} />;
}

/** Araç detayında plaka takma ve sökme */
export function PlateSlot({ owned }: { owned: OwnedCar }) {
  const { state, dispatch } = useGame();
  const car = owned.car;
  const bare = carValue({ ...car, plate: undefined, hiddenFaults: [] }, state.marketModifiers, state.day);
  const free = isAvailable(owned, state.day);
  const bookFull = state.plates.length >= PLATE_BOOK_MAX;
  return (
    <div className="card" style={{ background: "var(--bg2)", marginTop: 10 }}>
      <div className="row between">
        <span className="row">
          <CarPlate car={car} city={state.homeCity} />
          {car.plate && (
            <span className="tag green">Araca +{fmtMoney(Math.round(plateBonus(car.plate.value, bare)))}</span>
          )}
        </span>
        {car.plate && (
          <button
            disabled={!free || bookFull || !canSpend(state, PLATE_DETACH_FEE)}
            onClick={() => dispatch({ type: "PLATE_DETACH", carId: car.id })}
          >
            {bookFull ? "Defter dolu" : `Sök (${fmtMoney(PLATE_DETACH_FEE)})`}
          </button>
        )}
      </div>
      {!car.plate && state.plates.length === 0 && (
        <div className="hint">Özel plaka aracın değerini artırır. Ofis ekranındaki noterden alabilirsin.</div>
      )}
      {!car.plate && state.plates.length > 0 && (
        <div className="plate-list">
          {state.plates.map((p) => {
            const add = Math.round(plateBonus(p.value, bare));
            return (
              <button key={p.id} className="plate-pick" disabled={!free} onClick={() => dispatch({ type: "PLATE_ATTACH", plateId: p.id, carId: car.id })}>
                <PlateView plate={p} special small />
                <small>
                  Tak: araca +{fmtMoney(add)}
                  {add < p.value ? " (bu araca pahalı)" : ""}
                </small>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Noter: haftalık plakalar, kendi plakanı yazma ve plaka defteri */
export function Notary() {
  const { state, dispatch } = useGame();
  const [city, setCity] = useState(state.homeCity);
  const [letters, setLetters] = useState("");
  const [digits, setDigits] = useState("");
  const full = state.plates.length >= PLATE_BOOK_MAX;
  const items = state.plateOffers?.items ?? [];
  const draft: PlateText = { city, letters, digits };
  const typed = letters.length > 0 && digits.length > 0;
  const error = typed ? validatePlate(draft) ?? (ownsPlate(state, draft) ? "Bu plaka zaten sende." : null) : null;
  const price = typed && !error ? customPlatePrice(draft) : 0;

  return (
    <>
      <div className="section-title">🔖 Noter ve plakalar</div>
      <p className="hint">
        Özel plaka takıldığı aracın değerini en çok %8 artırır ve araçla birlikte satılır. Az harf, tekrarlı ya da sıralı
        rakam daha değerlidir. Noterdeki plakalar her pazartesi yenilenir.
      </p>
      <div className="plate-list">
        {items.map((p) => (
          <div className="card plate-offer" key={p.id}>
            <PlateView plate={p} special />
            <div className="row between">
              <small>Değeri {fmtMoney(p.value)}</small>
              {p.bargain && <span className="tag green">Fırsat</span>}
            </div>
            <button
              className="primary"
              disabled={full || !canSpend(state, p.price)}
              onClick={() => {
                sfx.cash();
                dispatch({ type: "PLATE_BUY", offerId: p.id });
              }}
            >
              {fmtMoney(p.price)}
            </button>
          </div>
        ))}
        {items.length === 0 && <div className="hint">Bu haftanın plakaları bitti.</div>}
      </div>

      <div className="card plate-custom">
        <strong>✍️ Kendi plakanı yaz</strong>
        <div className="row">
          <select value={city} onChange={(e) => setCity(Number(e.target.value))} aria-label="İl kodu">
            {CITIES.map((c) => (
              <option key={c.plate} value={c.plate}>
                {String(c.plate).padStart(2, "0")} {c.name}
              </option>
            ))}
          </select>
          <input
            value={letters}
            maxLength={3}
            placeholder="Harf"
            aria-label="Plaka harfleri"
            onChange={(e) => setLetters(e.target.value.toUpperCase().replace(/[^A-ZÇĞİÖŞÜ]/g, "").slice(0, 3))}
          />
          <input
            value={digits}
            maxLength={4}
            inputMode="numeric"
            placeholder="Rakam"
            aria-label="Plaka rakamları"
            onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").slice(0, 4))}
          />
          <PlateView plate={{ city, letters: letters || "ABC", digits: digits || "12" }} special={typed && !error} />
          <button
            className="primary"
            disabled={!price || full || !canSpend(state, price)}
            onClick={() => {
              sfx.cash();
              dispatch({ type: "PLATE_CUSTOM", ...draft });
              setLetters("");
              setDigits("");
            }}
          >
            {price ? fmtMoney(price) : "Çıkart"}
          </button>
        </div>
        {error && <div style={{ color: "var(--red)", fontSize: 13 }}>{error}</div>}
        {price > 0 && (
          <div className="hint">
            Plakanın değeri {fmtMoney(plateValue(draft))}. Kendin yazınca işlem ücretiyle biraz pahalıya gelir.
          </div>
        )}
        {full && <div style={{ color: "var(--red)", fontSize: 13 }}>Plaka defterin dolu ({PLATE_BOOK_MAX}).</div>}
      </div>

      <div className="card plate-custom">
        <strong>
          📒 Plaka defterin ({state.plates.length}/{PLATE_BOOK_MAX})
        </strong>
        {state.plates.length === 0 ? (
          <div className="hint">Aldığın plakalar burada durur.</div>
        ) : (
          <div className="row">
            {state.plates.map((p) => (
              <PlateView key={p.id} plate={p} special />
            ))}
          </div>
        )}
        {state.plates.length > 0 && <div className="hint">Takmak için Galerim ekranında aracın Detay düğmesine bas.</div>}
      </div>
    </>
  );
}
