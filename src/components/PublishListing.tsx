import { canSpend } from "../game/finance";
import { useState } from "react";
import type { OwnedCar } from "../types";
import { fmtMoney, useGame } from "../game/state";
import { carValue, perceivedValue } from "../game/valuation";
import { BOOST_DAYS, boostCost, dailySaleChance, photoCost, saleDaysText } from "../game/listingPlan";
import { sfx } from "../game/sound";
import { Modal, MoneyInput } from "./ui";

/** İlan verme: fiyat sürgüsü, canlı kâr ve satış süresi tahmini, ücretli ekstralar */
export function PublishListing({ owned, onClose }: { owned: OwnedCar; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const car = owned.car;
  const pv = perceivedValue(car, state.marketModifiers, state.day);
  const value = carValue({ ...car, hiddenFaults: [] }, state.marketModifiers, state.day);
  const [price, setPrice] = useState(owned.askingPrice);
  const [photo, setPhoto] = useState(false);
  const [boost, setBoost] = useState(false);

  const boosted = (owned.boostUntil ?? 0) > state.day;
  const pCost = photoCost(value);
  const bCost = boostCost(value);
  const cost = (photo ? pCost : 0) + (boost ? bCost : 0);
  const profit = price - owned.totalSpent - cost;
  const step = pv < 150000 ? 1000 : 5000;
  const min = Math.round((pv * 0.85) / step) * step;
  const max = Math.round((pv * 1.4) / step) * step;
  const pct = Math.round((price / pv - 1) * 100);
  const p = dailySaleChance(state, owned, price, photo, boost);
  const unsellable = !!owned.legal || (!!owned.rental && owned.rental.untilDay > state.day);
  const days = price <= 0 ? "fiyat gir" : p === 0 ? (unsellable ? "şu an satılamaz" : "araç gelince başlar") : saleDaysText(p);

  return (
    <Modal title={`📢 ${car.year} ${car.brand} ${car.model}`} onClose={onClose}>
      <div className="publish">
        <div>
          <div className="row between">
            <MoneyInput value={price} onChange={setPrice} step={step} style={{ width: 170 }} ariaLabel="İlan fiyatı" />
            <span className={`tag ${pct <= 10 ? "green" : pct <= 20 ? "yellow" : "red"}`}>
              {pct === 0 ? "Değerinde" : `Değerinin %${Math.abs(pct)} ${pct > 0 ? "üstü" : "altı"}`}
            </span>
          </div>
          <input
            className="publish-range"
            type="range"
            min={min}
            max={max}
            step={step}
            value={Math.max(min, Math.min(max, price))}
            onChange={(e) => setPrice(Number(e.target.value))}
            aria-label="İlan fiyatı sürgüsü"
          />
          <div className="row between publish-ends">
            <span>Çabuk satılır</span>
            <span>Çok kazandırır</span>
          </div>
          <div className="publish-result">
            <div>
              <span>{profit >= 0 ? "Bu fiyata kârın" : "Bu fiyata zararın"}</span>
              <strong style={{ color: profit >= 0 ? "var(--green)" : "var(--red)" }}>{fmtMoney(Math.abs(profit))}</strong>
            </div>
            <div>
              <span>Tahmini satış</span>
              <strong>{days}</strong>
            </div>
          </div>
        </div>
        <div className="publish-extras">
          <Extra
            on={photo}
            done={!!owned.photo}
            label="📷 Profesyonel fotoğraf"
            note={owned.photo ? "Çekildi" : `${fmtMoney(pCost)} · %25 daha çok ilgi`}
            onToggle={() => setPhoto(!photo)}
          />
          <Extra
            on={boost}
            done={boosted}
            label={`📣 ${BOOST_DAYS} gün öne çıkar`}
            note={boosted ? `${owned.boostUntil! - state.day} gün daha önde` : `${fmtMoney(bCost)} · %50 daha çok ilgi`}
            onToggle={() => setBoost(!boost)}
          />
        </div>
      </div>
      <div className="close-row">
        {owned.listed && (
          <button
            onClick={() => {
              dispatch({ type: "SET_LISTED", carId: car.id, listed: false });
              onClose();
            }}
          >
            İlandan kaldır
          </button>
        )}
        <button onClick={onClose}>Vazgeç</button>
        <button
          className="primary"
          disabled={price <= 0 || (!canSpend(state, cost))}
          onClick={() => {
            sfx.click();
            dispatch({ type: "PUBLISH_LISTING", carId: car.id, price, photo, boost });
            onClose();
          }}
        >
          {!canSpend(state, cost)
            ? "Kasada para yetmiyor"
            : `${owned.listed ? "Güncelle" : "Yayınla"}${cost > 0 ? ` (${fmtMoney(cost)})` : ""}`}
        </button>
      </div>
    </Modal>
  );
}

function Extra({ on, done, label, note, onToggle }: { on: boolean; done: boolean; label: string; note: string; onToggle: () => void }) {
  return (
    <button className={`publish-extra${on || done ? " on" : ""}`} disabled={done} aria-pressed={on || done} onClick={onToggle}>
      <span>
        <strong>{label}</strong>
        <small>{note}</small>
      </span>
      <span className="mark" aria-hidden>{on || done ? "✓" : "+"}</span>
    </button>
  );
}
