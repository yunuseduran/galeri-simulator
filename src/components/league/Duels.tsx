import { useEffect, useState } from "react";
import { findDuel, useCompete, type DuelView } from "../../game/compete";
import { useCloudStatus } from "../../game/cloud";
import { fmtMoney } from "../../game/state";
import { TIER_EMOJI, tierOf } from "../../game/tiers";
import { BaronRoad } from "./BaronRoad";
import { sfx } from "../../game/sound";

function left(ms: number): string {
  if (ms <= 0) return "bitti, sonuçlanıyor…";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${h} sa ${String(m).padStart(2, "0")} dk ${String(s).padStart(2, "0")} sn`;
}

function ActiveDuel({ d, now }: { d: DuelView; now: number }) {
  const a = Math.max(0, d.me);
  const b = Math.max(0, d.them);
  const myShare = a + b === 0 ? 50 : Math.round((a / (a + b)) * 100);
  return (
    <div className="card duel-card">
      <div className="row between">
        <strong>
          {d.ranked ? "⚔️ Puanlı kapışma" : "🤝 Dostluk kapışması"} · {d.isBot ? "🤖 " : "👤 "}
          {d.opponent}
        </strong>
        <span className="sub" style={{ margin: 0 }}>
          ⏱️ {left(d.endsAt.getTime() - now)}
        </span>
      </div>
      <div className="duel-bar">
        <div className="duel-me" style={{ width: `${myShare}%` }} />
      </div>
      <div className="row between" style={{ fontSize: 13.5 }}>
        <span style={{ color: "var(--green)", fontWeight: 700 }}>Sen: {fmtMoney(d.me)}</span>
        <span style={{ color: "var(--red)", fontWeight: 700 }}>
          {d.opponent}: {fmtMoney(d.them)}
        </span>
      </div>
      <div className="sub" style={{ marginBottom: 0, marginTop: 4 }}>
        Kapışma başladığından beri yaptığın kâr sayılır. Kayıtların buluta gittikçe güncellenir.
      </div>
    </div>
  );
}

export function Duels() {
  const cs = useCompete();
  const cloud = useCloudStatus();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const active = cs.duels.filter((d) => d.status === "active");
  const done = cs.duels.filter((d) => d.status === "done").slice(0, 10);
  const myOpen = active.some((d) => d.ranked && d.started);
  const t = cs.tier;
  const progress = t.next === null ? 100 : Math.round(((cs.trophies - t.min) / (t.next - t.min)) * 100);

  async function find() {
    setBusy(true);
    setMsg(null);
    const r = await findDuel();
    setBusy(false);
    if (r.ok) {
      sfx.click();
      cs.reload();
    } else setMsg(r.error);
  }

  if (cloud.status === "offline") {
    return <div className="card" style={{ color: "var(--muted)" }}>☁️✕ Kapışma için internet bağlantısı gerekiyor.</div>;
  }

  return (
    <div>
      <div className="card tier-card">
        <div className="row between">
          <div>
            <div className="sub" style={{ margin: 0 }}>KÜMEN</div>
            <div className="tier-name">
              {TIER_EMOJI[t.group]} {t.label}
            </div>
            <div className="sub" style={{ margin: 0 }}>
              🏆 {cs.trophies} kupa · {cs.wins} galibiyet · {cs.losses} mağlubiyet
            </div>
          </div>
          <button className="primary" disabled={busy || cs.loading || cs.todayStarted >= 3 || myOpen} onClick={find}>
            {busy ? "⏳ Aranıyor…" : "⚔️ Rakip Bul"}
          </button>
        </div>
        <div className="partbar" style={{ marginTop: 10 }}>
          <div className="track">
            <div className="fill" style={{ width: `${progress}%`, background: "var(--accent)" }} />
          </div>
        </div>
        <div className="sub" style={{ marginBottom: 0, marginTop: 4 }}>
          {t.next === null ? "Zirvedesin: Baron!" : `${tierOf(t.next).label} kümesine ${t.next - cs.trophies} kupa`} · Aynı anda 1, günde en çok 3
          puanlı kapışma · Kazan +30, kaybet −20
        </div>
        {myOpen && <div className="sub" style={{ marginBottom: 0 }}>Açık puanlı kapışman bitince yenisini başlatabilirsin.</div>}
        {msg && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 6 }}>{msg}</div>}
      </div>

      {!cs.loading && <BaronRoad trophies={cs.trophies} />}

      {active.map((d) => (
        <ActiveDuel key={d.id} d={d} now={now} />
      ))}

      {done.length > 0 && (
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="city-table">
            <thead>
              <tr>
                <th>Sonuç</th>
                <th>Rakip</th>
                <th>Sen</th>
                <th>Rakip</th>
                <th>Kupa</th>
              </tr>
            </thead>
            <tbody>
              {done.map((d) => (
                <tr key={d.id}>
                  <td>{d.result === "win" ? "✅ Kazandın" : d.result === "loss" ? "❌ Kaybettin" : "➖ Berabere"}</td>
                  <td>
                    {d.isBot ? "🤖 " : "👤 "}
                    {d.opponent}
                    {!d.ranked && " (dostluk)"}
                  </td>
                  <td>{fmtMoney(d.me)}</td>
                  <td>{fmtMoney(d.them)}</td>
                  <td style={{ color: (d.delta ?? 0) > 0 ? "var(--green)" : (d.delta ?? 0) < 0 ? "var(--red)" : undefined }}>
                    {d.delta ? (d.delta > 0 ? `+${d.delta}` : d.delta) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
