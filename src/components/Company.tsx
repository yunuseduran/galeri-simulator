import { useState } from "react";
import { CITIES, cityByPlate } from "../data/cities";
import { isAvailable } from "../types";
import { fmtMoney, useGame } from "../game/state";
import {
  BRANCH_COSTS,
  BRANCH_WEEKLY,
  EXPO_FEE,
  EXPO_PRIZES,
  expoBlock,
  expoScore,
  hasBranch,
  hasLuxury,
  LUX_RESALE,
  LUXURIES,
  nextBranchCost,
  nextPrestige,
  prestige,
  prestigeTitle,
} from "../game/company";
import { sfx } from "../game/sound";

/** Şirket: karne, şubeler, oto fuarı */
export function CompanyTab() {
  return (
    <>
      <div className="fin-cols">
        <Report />
        <Expo />
      </div>
      <Branches />
    </>
  );
}

function Report() {
  const { state } = useGame();
  const f = state.finance;
  const cur = f.kpi ?? { sold: 0, profit: 0 };
  const prev = f.kpiPrev;
  const rows: [string, string, string][] = [
    ["Satılan araç", String(cur.sold), prev ? String(prev.sold) : "—"],
    ["Satış geliri", fmtMoney(Math.round(f.cur.satis ?? 0)), prev ? fmtMoney(Math.round(f.prev.satis ?? 0)) : "—"],
    ["Araç kârı", fmtMoney(Math.round(cur.profit)), prev ? fmtMoney(Math.round(prev.profit)) : "—"],
    [
      "Araç başına kâr",
      cur.sold ? fmtMoney(Math.round(cur.profit / cur.sold)) : "—",
      prev?.sold ? fmtMoney(Math.round(prev.profit / prev.sold)) : "—",
    ],
  ];
  return (
    <div className="card fin-card">
      <strong>📈 {state.galleryName} karnesi</strong>
      <table className="fin-table">
        <thead>
          <tr>
            <th scope="col"></th>
            <th scope="col">Bu ay</th>
            <th scope="col">Geçen ay</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, a, b]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{a}</td>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="hint">En iyi satış kârın: {fmtMoney(state.stats.bestFlip)}</div>
    </div>
  );
}

function Expo() {
  const { state, dispatch } = useGame();
  const block = expoBlock(state);
  const cars = state.inventory.filter((o) => !o.legal && isAvailable(o, state.day));
  const [sel, setSel] = useState("");
  const car = cars.find((o) => o.car.id === sel) ?? cars[0];
  const score = car ? Math.round(expoScore(car)) : 0;
  const done = state.expo.round >= 0;
  return (
    <div className="card fin-card">
      <strong>🏆 Oto fuarı</strong>
      <div className="hint">
        3 ayda bir. Bakımlı, temiz, donanımlı ve özel plakalı araç yüksek puan alır. Altına {fmtMoney(EXPO_PRIZES.altin.money)} ve bir hafta
        daha çok müşteri.
      </div>
      {block ? (
        <div>
          {block}
          {done && (
            <div className="hint">
              Son fuar: {state.expo.medal ? EXPO_PRIZES[state.expo.medal].label : "derece yok"} ({state.expo.score} puan)
            </div>
          )}
        </div>
      ) : cars.length === 0 ? (
        <div>Fuar açık ama galerinde uygun araç yok.</div>
      ) : (
        <>
          <select value={car!.car.id} onChange={(e) => setSel(e.target.value)} aria-label="Fuara girecek araç" style={{ minHeight: 44 }}>
            {cars.map((o) => (
              <option key={o.car.id} value={o.car.id}>
                {o.car.year} {o.car.brand} {o.car.model}
              </option>
            ))}
          </select>
          <div className="hint">
            Tahmini puan {score}–{score + 10}. Altın {EXPO_PRIZES.altin.min}, gümüş {EXPO_PRIZES.gumus.min}, bronz {EXPO_PRIZES.bronz.min}.
          </div>
          <button
            className="primary"
            disabled={state.money < EXPO_FEE}
            onClick={() => {
              sfx.click();
              dispatch({ type: "EXPO_ENTER", carId: car!.car.id });
            }}
          >
            Yarıştır ({fmtMoney(EXPO_FEE)})
          </button>
        </>
      )}
    </div>
  );
}

function Branches() {
  const { state, dispatch } = useGame();
  const cost = nextBranchCost(state);
  const options = CITIES.filter((c) => c.plate !== state.homeCity && !hasBranch(state, c.plate));
  const [plate, setPlate] = useState(options[0].plate);
  const chosen = options.some((c) => c.plate === plate) ? plate : options[0].plate;
  return (
    <div className="card fin-card">
      <strong>
        🏢 Şubeler ({state.branches.length}/{BRANCH_COSTS.length})
      </strong>
      <div className="hint">
        Şubenin ilindeki araçlara gitmeden ekspertiz ve pazarlık yaparsın; nakliye yarı fiyatına iner. Haftalık gider {fmtMoney(BRANCH_WEEKLY)}.
      </div>
      {state.branches.map((b) => (
        <div className="row between" key={b}>
          <span>📍 {cityByPlate(b).name}</span>
          <button
            onClick={() => {
              if (confirm(`${cityByPlate(b).name} şubesi kapatılsın mı? Kuruluş parası geri gelmez.`)) dispatch({ type: "BRANCH_CLOSE", plate: b });
            }}
          >
            Kapat
          </button>
        </div>
      ))}
      {cost !== null && (
        <div className="row">
          <select value={chosen} onChange={(e) => setPlate(Number(e.target.value))} aria-label="Şube ili" style={{ minHeight: 44 }}>
            {options.map((c) => (
              <option key={c.plate} value={c.plate}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            className="primary"
            disabled={state.money < cost}
            onClick={() => {
              sfx.buy();
              dispatch({ type: "BRANCH_OPEN", plate: chosen });
            }}
          >
            Şube aç ({fmtMoney(cost)})
          </button>
        </div>
      )}
    </div>
  );
}

/** Prestij varlıkları ve unvan */
export function PrestigeTab() {
  const { state, dispatch } = useGame();
  const pts = prestige(state);
  const next = nextPrestige(pts);
  return (
    <>
      <div className="card fin-card">
        <div className="row between">
          <div>
            <div className="hint">Unvanın</div>
            <div className="fin-big">{prestigeTitle(pts)}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="hint">Prestij</div>
            <div className="fin-big">{pts}</div>
          </div>
        </div>
        {next && (
          <>
            <div className="fin-bar" aria-hidden>
              <span style={{ width: `${Math.min(100, (pts / next.min) * 100)}%` }} />
            </div>
            <div className="hint">
              {next.min - pts} prestij sonra: {next.title}
            </div>
          </>
        )}
      </div>
      <div className="estate-grid">
        {LUXURIES.map((l) => {
          const own = hasLuxury(state, l.key);
          return (
            <div className={`card fin-card${own ? " owned" : ""}`} key={l.key}>
              <div className="row between">
                <strong>
                  {l.emoji} {l.name}
                </strong>
                <span className="tag yellow">+{l.points}</span>
              </div>
              <div className="hint">{l.perk}</div>
              {own ? (
                l.donation ? (
                  <span className="tag green">Yapıldı</span>
                ) : (
                  <button
                    onClick={() => {
                      const back = fmtMoney(Math.round(l.price * LUX_RESALE));
                      if (confirm(`${l.name} ${back} karşılığında satılsın mı?`)) dispatch({ type: "LUX_SELL", key: l.key });
                    }}
                  >
                    ✓ Senin · sat ({fmtMoney(Math.round(l.price * LUX_RESALE))})
                  </button>
                )
              ) : (
                <button
                  className="primary"
                  disabled={state.money < l.price}
                  onClick={() => {
                    sfx.buy();
                    dispatch({ type: "LUX_BUY", key: l.key });
                  }}
                >
                  {l.donation ? "Bağışla" : "Al"}: {fmtMoney(l.price)}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
