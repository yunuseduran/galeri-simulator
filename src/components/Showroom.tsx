import { useState } from "react";
import type { OwnedCar } from "../types";
import { fmtMoney, rentDailyRate, useGame } from "../game/state";
import { LEGAL_LABELS } from "../types";
import { carValue, perceivedValue } from "../game/valuation";
import { priceRatio } from "../game/customers";
import { CarSpecs } from "./CarSpecs";
import { CarPhoto } from "./CarPhoto";
import { Modal, MoneyInput } from "./ui";
import { ShowroomScene } from "./scenes/TabScenes";

export function Showroom() {
  const { state, dispatch } = useGame();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [wholesaleId, setWholesaleId] = useState<string | null>(null);

  const detail = detailId ? state.inventory.find((o) => o.car.id === detailId) : null;
  const wholesale = wholesaleId ? state.inventory.find((o) => o.car.id === wholesaleId) : null;

  return (
    <div>
      <div className="card scene-banner" style={{ padding: 8, marginBottom: 12 }}>
        <ShowroomScene />
      </div>
      <div className="row between" style={{ marginBottom: 12 }}>
        <strong>
          Vitrin: {state.inventory.length}/{state.gallerySlots} araç
        </strong>
        <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
          Kapasite artırmak için: 🏗️ Tesis sekmesi → Vitrin / Ek Otopark
        </span>
      </div>

      {state.inventory.length === 0 && (
        <div className="empty">
          Vitrin bomboş... 🛒 İlanlar sekmesinden Türkiye'nin dört bir yanındaki araçlara göz atın,
          beğendiğiniz ile gidip pazarlık edin!
        </div>
      )}

      <div className="grid">
        {state.inventory.map((o) => (
          <OwnedCard
            key={o.car.id}
            owned={o}
            onDetail={() => setDetailId(o.car.id)}
            onWholesale={() => setWholesaleId(o.car.id)}
          />
        ))}
      </div>

      {detail && (
        <Modal
          title={`${detail.car.year} ${detail.car.brand} ${detail.car.model}`}
          onClose={() => setDetailId(null)}
          wide
        >
          <CarSpecs car={detail.car} fullInfo />
          <div className="card" style={{ background: "var(--bg2)", marginTop: 10 }}>
            <div className="row between" style={{ fontSize: 13.5 }}>
              <span>Alış: {fmtMoney(detail.boughtPrice)}</span>
              <span>Toplam maliyet: {fmtMoney(detail.totalSpent)}</span>
              <span>
                Piyasa değeri (alıcı gözünden):{" "}
                <strong style={{ color: "var(--accent2)" }}>
                  {fmtMoney(perceivedValue(detail.car, state.marketModifiers, state.day))}
                </strong>
              </span>
            </div>
          </div>
          <div className="close-row">
            <button onClick={() => setDetailId(null)}>Kapat</button>
          </div>
        </Modal>
      )}

      {wholesale && (
        <Modal title="🚛 Toptancıya Sat" onClose={() => setWholesaleId(null)}>
          <p style={{ fontSize: 14 }}>
            Toptancı aracı <strong>hemen, nakit</strong> alır ama gerçek değerinin ~%78'ini öder
            (gizli kusurlar dahil her şeyi görür, kandıramazsınız).
          </p>
          <p className="price">
            Teklif:{" "}
            {fmtMoney(
              Math.round((carValue(wholesale.car, state.marketModifiers, state.day) * 0.78) / 1000) * 1000
            )}
          </p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button onClick={() => setWholesaleId(null)}>Vazgeç</button>
            <button
              className="danger"
              onClick={() => {
                dispatch({ type: "WHOLESALE", carId: wholesale.car.id });
                setWholesaleId(null);
              }}
            >
              Toptancıya Ver
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function OwnedCard({
  owned,
  onDetail,
  onWholesale,
}: {
  owned: OwnedCar;
  onDetail: () => void;
  onWholesale: () => void;
}) {
  const { state, dispatch } = useGame();
  const car = owned.car;
  const pv = perceivedValue(car, state.marketModifiers, state.day);
  const interested = state.customers.filter((c) => c.carId === car.id).length;
  const inTransit = owned.inTransitUntilDay && owned.inTransitUntilDay > state.day;
  const rented = owned.rental && owned.rental.untilDay > state.day ? owned.rental : null;
  const rate = rentDailyRate(state, owned);
  const [price, setPrice] = useState(owned.askingPrice);

  return (
    <div className="card">
      <CarPhoto car={car} variant="thumb" />
      <h3>
        {car.year} {car.brand} {car.model}
      </h3>
      <div className="sub">
        Alış: {fmtMoney(owned.boughtPrice)} · Maliyet: {fmtMoney(owned.totalSpent)}
      </div>
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="tag">{car.km.toLocaleString("tr-TR")} km</span>
        <span className="tag yellow">Değer: {fmtMoney(pv)}</span>
        {inTransit && <span className="tag blue">🚚 Nakliyede (yarın gelir)</span>}
        {rented && (
          <span className="tag blue">
            🔑 Kirada · gün {rented.untilDay}'e kadar · {fmtMoney(rented.dailyRate)}/gün
          </span>
        )}
        {owned.legal && (
          <span className="tag red">
            {owned.legalDeadline === undefined
              ? `⚖️ ${LEGAL_LABELS[owned.legal]} — dava sürüyor, satılamaz`
              : `⚖️ ${LEGAL_LABELS[owned.legal]} — ${Math.max(0, owned.legalDeadline - state.day)} gün içinde Avukat'a!`}
          </span>
        )}
        {car.knownFaults.length > 0 && (
          <span className="tag red">⚠️ {car.knownFaults.length} arıza</span>
        )}
        {car.hiddenFaults.length === 0 && car.knownFaults.length === 0 && (
          <span className="tag green">Sorunsuz görünüyor</span>
        )}
        {interested > 0 && <span className="tag green">👥 {interested} ilgili müşteri</span>}
      </div>
      <div className="row" style={{ marginBottom: 8 }}>
        <span style={{ fontSize: 12.5, color: "var(--muted)" }}>İlan fiyatı:</span>
        <MoneyInput value={price} onChange={setPrice} step={5000} style={{ width: 140 }} ariaLabel="İlan fiyatı" />
        <button
          className="small"
          disabled={price === owned.askingPrice || price <= 0}
          onClick={() => dispatch({ type: "SET_ASKING", carId: car.id, price })}
        >
          Güncelle
        </button>
      </div>
      <ListingRow owned={owned} />
      <div className="row">
        <button className="small" onClick={onDetail}>
          📋 Detay
        </button>
        <button className="small danger" onClick={onWholesale} disabled={!!inTransit || !!rented || !!owned.legal}>
          🚛 Toptancıya Sat
        </button>
      </div>
      {!inTransit && !rented && (
        <div className="row" style={{ marginTop: 8 }}>
          <span style={{ fontSize: 12.5, color: "var(--muted)" }}>🔑 Kirala ({fmtMoney(rate)}/gün):</span>
          {([10, 20, 30] as const).map((d) => (
            <button
              key={d}
              className="small"
              onClick={() => dispatch({ type: "START_RENT", carId: car.id, days: d })}
            >
              {d} gün
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const PRICE_HINTS: { max: number; text: string; cls: string }[] = [
  { max: 0.95, text: "uygun fiyat — çok müşteri", cls: "green" },
  { max: 1.1, text: "piyasa fiyatı", cls: "blue" },
  { max: 1.2, text: "pahalı — az müşteri", cls: "yellow" },
  { max: 1.35, text: "çok pahalı — nadir müşteri", cls: "red" },
  { max: Infinity, text: "fahiş — müşteri gelmez", cls: "red" },
];

/** İlana koy / kaldır ve fiyatın müşteriye etkisi */
function ListingRow({ owned }: { owned: OwnedCar }) {
  const { state, dispatch } = useGame();
  const hint = PRICE_HINTS.find((h) => priceRatio(state, owned) <= h.max)!;
  return (
    <div className="row listing-row" style={{ marginBottom: 8 }}>
      {owned.listed ? (
        <>
          <span className="tag green">📢 İlanda</span>
          <button className="small" onClick={() => dispatch({ type: "SET_LISTED", carId: owned.car.id, listed: false })}>
            İlandan kaldır
          </button>
        </>
      ) : (
        <button className="small primary" onClick={() => dispatch({ type: "SET_LISTED", carId: owned.car.id, listed: true })}>
          📢 İlana koy
        </button>
      )}
      <span className={`tag ${hint.cls}`}>{hint.text}</span>
      {!owned.listed && <span style={{ fontSize: 12, color: "var(--muted)" }}>İlanda olmayan araca müşteri gelmez.</span>}
    </div>
  );
}
