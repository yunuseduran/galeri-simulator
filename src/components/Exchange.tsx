import { useRef, useState } from "react";
import {
  ASSETS,
  buyQuote,
  portfolioValue,
  REGIME_LABEL,
  RELIABILITY_LABEL,
  SECTOR_LABELS,
  sellQuote,
  type AssetDef,
  type AssetKind,
  type Sector,
} from "../game/exchange";
import { fmtMoney, useGame } from "../game/state";
import { sfx } from "../game/sound";
import type { MarketNews } from "../types";
import { EstateTab } from "./Estate";
import { DepositTab, InvestSummary, TaxiTab } from "./Finance";
import { MoneyInput } from "./ui";

const KIND_LABEL: Record<AssetKind, string> = { hisse: "📊 Hisse", kripto: "🪙 Kripto", doviz: "💱 Döviz & Altın" };
type Tab = AssetKind | "ozet" | "mevduat" | "taksi" | "emlak";
const TAB_LABEL: Record<Tab, string> = {
  ozet: "📋 Özet",
  ...KIND_LABEL,
  mevduat: "🏦 Mevduat",
  taksi: "🚕 Taksi plakası",
  emlak: "🏠 Emlak",
};
const RISK_LABEL: Record<AssetDef["risk"], { cls: string; text: string }> = {
  saglam: { cls: "green", text: "Sağlam" },
  orta: { cls: "blue", text: "Orta risk" },
  spekulatif: { cls: "red", text: "Spekülatif" },
};
const REL_CLS = { kesin: "green", guclu: "yellow", soylenti: "" } as const;

function Spark({ data, up }: { data: number[]; up: boolean }) {
  const w = 110;
  const h = 34;
  if (data.length < 2) return <svg width={w} height={h} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = Math.max(1e-9, max - min);
  const pts = data
    .map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(1)}`)
    .join(" ");
  return (
    <svg width={w} height={h} role="img" aria-label="30 günlük fiyat grafiği">
      <polyline points={pts} fill="none" stroke={up ? "#3ecf8e" : "#ff5c5c"} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function fmtPrice(n: number): string {
  if (n >= 1000) return fmtMoney(Math.round(n));
  return n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: n < 1 ? 4 : 2 }) + " ₺";
}

function regimeLeft(days: number): string {
  if (days <= 3) return "birkaç gün daha";
  if (days <= 10) return "1-2 hafta daha";
  return "uzun süre";
}

function newsTargetKey(n: MarketNews): string | undefined {
  return n.assetKey ?? ASSETS.find((a) => a.sector === n.sector)?.key;
}

export function Exchange({ initialTab }: { initialTab?: string }) {
  const { state, dispatch } = useGame();
  const [kind, setKind] = useState<Tab>(initialTab && initialTab in TAB_LABEL ? (initialTab as Tab) : "ozet");
  const [sector, setSector] = useState<Sector | "tum">("tum");
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [newsOpen, setNewsOpen] = useState(true);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const ex = state.exchange;

  const pv = portfolioValue(state);
  const invested = Object.values(ex.holdings).reduce((s, h) => s + h.cost, 0);
  const pnl = pv - invested;
  const news = [...(ex.news ?? [])].reverse();
  const totalEx = state.stats.exchangeProfit ?? 0;

  function goTo(n: MarketNews) {
    const key = newsTargetKey(n);
    if (!key) return;
    const a = ASSETS.find((x) => x.key === key)!;
    setKind(a.kind);
    if (a.kind === "hisse") setSector("tum");
    window.setTimeout(() => cardRefs.current[key]?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  const list = ASSETS.filter((a) => a.kind === kind && (kind !== "hisse" || sector === "tum" || a.sector === sector));

  return (
    <div className="subview">
      <div className="seg-tabs">
        {(Object.keys(TAB_LABEL) as Tab[]).map((k) => (
          <button key={k} className={kind === k ? "primary" : ""} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {TAB_LABEL[k]}
          </button>
        ))}
      </div>
      {kind === "ozet" && <InvestSummary />}
      {kind === "mevduat" && <DepositTab />}
      {kind === "taksi" && <TaxiTab />}
      {kind === "emlak" && <EstateTab />}

      {kind !== "ozet" && kind !== "mevduat" && kind !== "taksi" && kind !== "emlak" && (
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div>
            <h3 style={{ margin: 0 }}>📈 Piyasalar</h3>
            <div className="regime-badge" data-regime={ex.regime}>
              {REGIME_LABEL[ex.regime]} · {regimeLeft(ex.regimeUntilDay - state.day)}
            </div>
            <div className="sub" style={{ marginBottom: 0 }}>
              Fiyatlar her gün sonunda değişir. Alış ve satış arasında fark var; sık al-sat kaybettirir.
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>PORTFÖY</div>
            <div style={{ fontSize: 20, fontWeight: 900 }}>{fmtMoney(Math.round(pv))}</div>
            <div style={{ fontSize: 12.5, color: pnl >= 0 ? "var(--green)" : "var(--red)" }}>
              {pnl >= 0 ? "▲" : "▼"} {fmtMoney(Math.round(Math.abs(pnl)))} {invested > 0 ? `(%${Math.abs((pnl / invested) * 100).toFixed(1)})` : ""}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>
              Toplam yatırım kârı: <span style={{ color: totalEx >= 0 ? "var(--green)" : "var(--red)" }}>{fmtMoney(totalEx)}</span>
              <br />
              (lige sayılmaz)
            </div>
          </div>
        </div>
      </div>

      )}

      {kind !== "mevduat" && kind !== "taksi" && kind !== "emlak" && (
      <div className="card news-panel" style={{ marginBottom: 12 }}>
        <button className="news-head" onClick={() => setNewsOpen((v) => !v)} aria-expanded={newsOpen}>
          <strong>📰 Piyasa haberleri</strong>
          <span style={{ color: "var(--muted)", fontSize: 12 }}>{newsOpen ? "▲ gizle" : `▼ ${news.length} haber`}</span>
        </button>
        {newsOpen &&
          (news.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--muted)", padding: "6px 0" }}>Bugün kayda değer bir haber yok.</div>
          ) : (
            <ul className="news-list">
              {news.slice(0, 5).map((n) => (
                <li key={n.id}>
                  <button className="news-item" onClick={() => goTo(n)}>
                    <span className={`tag ${REL_CLS[n.reliability]}`}>{RELIABILITY_LABEL[n.reliability]}</span>
                    <span className="news-text">
                      {n.direction > 0 ? "🟢" : "🔴"} {n.text}
                    </span>
                    <span className="news-state">
                      {n.resolved ? (n.cameTrue ? "✅ doğrulandı" : "❌ yalanlandı") : "⏳ yarın belli olur"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
      </div>
      )}


      {kind === "hisse" && (
        <div className="chip-row" role="group" aria-label="Sektör filtresi">
          {(["tum", ...Object.keys(SECTOR_LABELS)] as (Sector | "tum")[]).map((s) => (
            <button key={s} className={`chip ${sector === s ? "active" : ""}`} aria-pressed={sector === s} onClick={() => setSector(s)}>
              {s === "tum" ? "Tümü" : SECTOR_LABELS[s]}
            </button>
          ))}
        </div>
      )}

      <div className="grid">
        {list.map((a) => {
          const mid = ex.prices[a.key];
          const hist = ex.history[a.key] ?? [mid];
          const prev = hist.length > 1 ? hist[hist.length - 2] : mid;
          const chg = prev > 0 ? ((mid - prev) / prev) * 100 : 0;
          const hold = ex.holdings[a.key];
          const value = hold ? hold.qty * mid : 0;
          const hp = hold ? value - hold.cost : 0;
          const used = ex.dayVolume?.[a.key] ?? 0;
          const exit = hold ? sellQuote(a, mid, hold.qty, used).proceeds : 0;
          const relistIn = ex.relistDay?.[a.key] !== undefined ? ex.relistDay[a.key] - state.day : null;
          const amount = amounts[a.key] ?? 50000;
          const q = buyQuote(a, mid, amount, used);
          const risk = RISK_LABEL[a.risk];
          return (
            <div className="card asset-card" key={a.key} ref={(el) => (cardRefs.current[a.key] = el)}>
              <div className="row between">
                <h3 style={{ margin: 0 }}>
                  {a.emoji} {a.name} <span style={{ color: "var(--muted)", fontSize: 12 }}>{a.key}</span>
                </h3>
                <Spark data={hist} up={mid >= hist[0]} />
              </div>
              <div className="row" style={{ gap: 6, margin: "2px 0 4px", flexWrap: "wrap" }}>
                {a.sector && <span className="tag">{SECTOR_LABELS[a.sector]}</span>}
                <span className={`tag ${risk.cls}`}>{risk.text}</span>
                {relistIn !== null && (
                  <span className="tag red">♻️ {relistIn} gün sonra yeniden yapılanma — eldeki silinir</span>
                )}
              </div>
              <div className="row between" style={{ margin: "4px 0" }}>
                <span className="price">{fmtPrice(mid)}</span>
                <span style={{ color: chg >= 0 ? "var(--green)" : "var(--red)", fontWeight: 700 }}>
                  {chg >= 0 ? "▲" : "▼"} %{Math.abs(chg).toFixed(1)}
                </span>
              </div>
              <div className="quote-row">
                <span>
                  Alırsan <strong>{fmtPrice(mid * (1 + a.spread / 2))}</strong>
                </span>
                <span>
                  Satarsan <strong>{fmtPrice(mid * (1 - a.spread / 2))}</strong>
                </span>
              </div>
              <div className="sub">{a.desc}</div>
              {hold && (
                <div style={{ fontSize: 13, marginBottom: 6 }}>
                  Elinizde: <strong>{hold.qty.toLocaleString("tr-TR", { maximumFractionDigits: 4 })}</strong> adet · {fmtMoney(Math.round(value))}{" "}
                  <span style={{ color: hp >= 0 ? "var(--green)" : "var(--red)" }}>
                    ({hp >= 0 ? "+" : "−"}
                    {fmtMoney(Math.round(Math.abs(hp)))})
                  </span>
                  <div style={{ color: "var(--muted)", fontSize: 12 }}>Şimdi satarsan ≈ {fmtMoney(exit)}</div>
                </div>
              )}
              <div className="row" style={{ flexWrap: "wrap" }}>
                <MoneyInput
                  value={amount}
                  step={10000}
                  onChange={(n) => setAmounts((m) => ({ ...m, [a.key]: n }))}
                  style={{ width: 130 }}
                  ariaLabel={`${a.name} alım tutarı`}
                />
                <button
                  className="small success"
                  disabled={state.money < amount || amount < 100 || q.qty <= 0}
                  onClick={() => {
                    sfx.buy();
                    dispatch({ type: "EX_BUY", key: a.key, amount });
                  }}
                >
                  Al
                </button>
                {hold && (
                  <>
                    <button className="small danger" onClick={() => dispatch({ type: "EX_SELL", key: a.key, fraction: 0.5 })}>
                      %50 Sat
                    </button>
                    <button
                      className="small danger"
                      onClick={() => {
                        sfx.cash();
                        dispatch({ type: "EX_SELL", key: a.key, fraction: 1 });
                      }}
                    >
                      Hepsini Sat
                    </button>
                  </>
                )}
              </div>
              <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 4 }}>
                ≈ {q.qty.toLocaleString("tr-TR", { maximumFractionDigits: 4 })} adet · ortalama {fmtPrice(q.avgPrice)} · komisyon %{(a.fee * 100).toFixed(1)}
              </div>
              {q.impactPct > 0.01 && (
                <div className="slip-warn">⚠️ Bu tutar fiyatı ortalama %{(q.impactPct * 100).toFixed(1)} kaydırır (bugünkü işlemler dahil). Daha küçük tutar ya da başka gün dene.</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
