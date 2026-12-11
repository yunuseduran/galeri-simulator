import type { Property } from "../types";
import { cityByPlate } from "../data/cities";
import { fmtMoney, useGame } from "../game/state";
import { monthOf } from "../game/finance";
import {
  buildCount,
  buildFlatValue,
  BUILD_MAX,
  buildStatus,
  daysToNewOffers,
  ESTATE_MAX,
  estateCount,
  estates,
  flatValueOf,
  KIND_INFO,
  netSale,
  PRESELL_RATE,
  QUALITY,
  stageCost,
  STAGES,
  weeklyRent,
  type StageQuality,
} from "../game/estate";
import { sfx } from "../game/sound";

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmtMoney(Math.abs(n))}`;

export function EstateTab() {
  const { state, dispatch } = useGame();
  const mine = estates(state);
  const full = estateCount(state) >= ESTATE_MAX;
  const offers = state.estateOffers?.items ?? [];
  return (
    <>
      {mine.length > 0 && (
        <>
          <div className="section-title">🔑 Mülklerin</div>
          <div className="estate-grid">
            {mine.map((p) => (
              <PropertyCard key={p.id} p={p} />
            ))}
          </div>
        </>
      )}
      <div className="section-title">🏘️ Bu ayın ilanları</div>
      <p className="hint">
        {full
          ? `En çok ${ESTATE_MAX} mülkün olabilir. Almak için birini sat.`
          : `Satarken %4 masraf kesilir. Yeni ilanlar ${daysToNewOffers(state.day)} gün sonra.`}
      </p>
      {offers.length === 0 && <div className="hint">Bu ayın ilanları bitti.</div>}
      <div className="estate-grid">
        {offers.map((o) => {
          const asProp = { ...o, boughtPrice: o.price } as Property;
          const rent = weeklyRent(asProp);
          return (
            <div className="card fin-card" key={o.id}>
              <strong>
                {KIND_INFO[o.kind].emoji} {KIND_INFO[o.kind].label} · {cityByPlate(o.city).name}
              </strong>
              <div className="hint">
                Değeri {fmtMoney(o.value)}
                {o.kind === "arsa"
                  ? ` · ${o.flats} daire çıkar, biri yaklaşık ${fmtMoney(flatValueOf(asProp))}`
                  : ` · haftada ${fmtMoney(rent)} kira`}
              </div>
              <button
                className="primary"
                disabled={full || state.money < o.price}
                onClick={() => {
                  sfx.buy();
                  dispatch({ type: "ESTATE_BUY", offerId: o.id });
                }}
              >
                Al: {fmtMoney(o.price)}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

function PropertyCard({ p }: { p: Property }) {
  const { state, dispatch } = useGame();
  const info = KIND_INFO[p.kind];
  const rent = weeklyRent(p);
  const net = netSale(p.value);
  return (
    <div className={`card fin-card${p.kind !== "daire" && p.kind !== "dukkan" ? " wide" : ""}`}>
      <div className="row between">
        <strong>
          {info.emoji} {info.label} · {cityByPlate(p.city).name}
        </strong>
        <span className="tag yellow">{fmtMoney(p.value)}</span>
      </div>
      {rent > 0 && <div className="hint">Haftada {fmtMoney(rent)} kira</div>}
      {(p.kind === "daire" || p.kind === "dukkan" || p.kind === "arsa") && (
        <div className="row between">
          <span style={{ color: net >= p.boughtPrice ? "var(--green)" : "var(--red)" }}>Satarsan {signed(net - p.boughtPrice)}</span>
          <button
            onClick={() => {
              sfx.cash();
              dispatch({ type: "ESTATE_SELL", id: p.id });
            }}
          >
            Sat: {fmtMoney(net)}
          </button>
        </div>
      )}
      {p.kind === "arsa" && <LandOptions p={p} />}
      {p.kind === "insaat" && <BuildPanel p={p} />}
      {p.kind === "apartman" && <ApartmentPanel p={p} />}
    </div>
  );
}

/** Boş arsa: müteahhit teklifleri ya da kendi inşaatı */
function LandOptions({ p }: { p: Property }) {
  const { state, dispatch } = useGame();
  const busy = buildCount(state) >= BUILD_MAX;
  const fresh = p.contractors?.month === monthOf(state.day) ? p.contractors.items : null;
  const total = flatValueOf(p) * (p.flats ?? 0);
  if (busy) return <div className="hint">Aynı anda en çok {BUILD_MAX} inşaatın olabilir.</div>;
  return (
    <>
      <div className="hint">
        {p.flats} daire çıkar; toplam değeri yaklaşık {fmtMoney(total)}.
      </div>
      <div className="row">
        {!fresh && (
          <button onClick={() => dispatch({ type: "LAND_OFFERS", id: p.id })}>🤝 Müteahhitlerden teklif al</button>
        )}
        <button
          onClick={() => {
            if (confirm(`Kendi inşaatına başlanacak. Toplam maliyet yaklaşık ${fmtMoney(Math.round(total * 0.42))}, dört parçada ödersin. Başlasın mı?`))
              dispatch({ type: "BUILD_START", id: p.id });
          }}
        >
          👷 Kendin yap
        </button>
      </div>
      {fresh && (
        <div className="fin-cols three">
          {fresh.map((o) => (
            <button key={o.id} className="fin-pick" onClick={() => {
                if (confirm(`${o.name} ile anlaşılsın mı? Arsana inşaat başlar, vazgeçilmez.`)) dispatch({ type: "CONTRACT", id: p.id, offerId: o.id });
              }}>
              <strong>{o.name}</strong>
              <small>
                Sana {Math.max(1, Math.round((p.flats ?? 1) * o.share))} daire (%{Math.round(o.share * 100)})
              </small>
              <small>
                {o.weeks} hafta · güven {"★".repeat(o.stars)}
                {"☆".repeat(3 - o.stars)}
              </small>
            </button>
          ))}
        </div>
      )}
      {fresh && <div className="hint">Anlaşmak için bir teklife dokun. Yıldızı az olan gecikebilir ya da işi yarım bırakabilir.</div>}
    </>
  );
}

function BuildPanel({ p }: { p: Property }) {
  const { state, dispatch } = useGame();
  const b = p.build!;
  const stage = b.stage ?? 0;
  return (
    <>
      <div>{buildStatus(state, p)}</div>
      {b.mode === "kendi" && (
        <>
          <div className="build-steps">
            {STAGES.map((name, i) => (
              <span key={name} className={i < stage ? "done" : i === stage ? "now" : ""}>
                {i < stage ? "✓ " : ""}
                {name}
              </span>
            ))}
          </div>
          {b.endDay === undefined && (
            <div className="fin-cols three">
              {(Object.keys(QUALITY) as StageQuality[]).map((q) => {
                const cost = stageCost(p, q);
                return (
                  <button
                    key={q}
                    className="fin-pick"
                    disabled={state.money < cost}
                    onClick={() => {
                      sfx.buy();
                      dispatch({ type: "BUILD_STAGE", id: p.id, quality: q });
                    }}
                  >
                    <strong>
                      {QUALITY[q].label}: {fmtMoney(cost)}
                    </strong>
                    <small>{QUALITY[q].note}</small>
                  </button>
                );
              })}
            </div>
          )}
          {stage >= 2 && (p.flats ?? 0) > (b.presold ?? 0) && (
            <button onClick={() => dispatch({ type: "FLAT_PRESELL", id: p.id })}>
              Topraktan bir daire sat: {fmtMoney(Math.round((buildFlatValue(p) * PRESELL_RATE) / 1000) * 1000)}
            </button>
          )}
          <div className="hint">
            {p.flats} daire, biri yaklaşık {fmtMoney(buildFlatValue(p))}
            {(b.presold ?? 0) > 0 ? ` · ${b.presold} tanesi önceden satıldı` : ""}
          </div>
        </>
      )}
    </>
  );
}

function ApartmentPanel({ p }: { p: Property }) {
  const { dispatch } = useGame();
  const n = p.flats ?? 0;
  const rented = p.rentedFlats ?? 0;
  return (
    <>
      <div className="hint">
        {n} daire · biri {fmtMoney(p.flatValue ?? 0)} · {rented} tanesi kirada
      </div>
      <div className="row">
        <button
          className="success"
          onClick={() => {
            sfx.cash();
            dispatch({ type: "FLAT_SELL", id: p.id });
          }}
        >
          Daire sat: {fmtMoney(netSale(p.flatValue ?? 0))}
        </button>
        <button onClick={() => dispatch({ type: "FLAT_RENT", id: p.id, rented: rented < n ? n : 0 })}>
          {rented < n ? "Hepsini kiraya ver" : "Kiradan çıkar"}
        </button>
      </div>
    </>
  );
}
