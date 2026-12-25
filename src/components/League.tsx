import { useEffect, useState } from "react";
import { cityByPlate, cityName } from "../data/cities";
import { playerRank } from "../game/rivals";
import { tierLeague, useCloudStatus, useLeague, type LeagueRow } from "../game/cloud";
import { titleFor } from "../game/career";
import { fmtMoney, useGame } from "../game/state";
import { LeagueScene } from "./scenes/TabScenes";
import { BaronRoad } from "./league/BaronRoad";
import { Duels } from "./league/Duels";
import { PrivateLeagues } from "./league/PrivateLeagues";
import { tierOf } from "../game/tiers";

function PlayersLeague({ onDuel }: { onDuel: () => void }) {
  const { rows: allRows, me, myRank, total, loading, error } = useLeague();
  const [scope, setScope] = useState<"all" | "tier">("all");
  const myTier = tierOf(me?.trophies ?? 0);
  // Kümem: aynı kümedekiler kupa puanına göre (sunucudan, puan aralığıyla)
  const [tierRows, setTierRows] = useState<LeagueRow[]>([]);
  useEffect(() => {
    if (scope !== "tier") return;
    let alive = true;
    void tierLeague(myTier.min, myTier.next).then((r) => alive && r && setTierRows(r));
    return () => {
      alive = false;
    };
  }, [scope, myTier.min, myTier.next, allRows]);
  const rows = scope === "all" ? allRows : tierRows;
  const cloud = useCloudStatus();
  const myId = me?.userId;
  const medal = (i: number) => (i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`);

  return (
    <div>
      {!loading && cloud.status !== "offline" && <BaronRoad trophies={me?.trophies ?? 0} onDuel={onDuel} />}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row between">
          <div>
            <h3 style={{ margin: 0 }}>👥 Oyuncular Ligi</h3>
            <div className="sub" style={{ marginBottom: 0 }}>
              {scope === "all"
                ? "Tüm gerçek oyuncular toplam kâra göre sıralanır, liste canlı güncellenir."
                : `${myTier.label} kümesindekiler kupa puanına göre.`}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>SIRANIZ</div>
            <div className={myRank === 1 ? "rank-1" : ""} style={{ fontSize: 30, fontWeight: 900 }}>
              {myRank === null ? "—" : myRank === 1 ? "🥇 1" : `#${myRank}`}
              <span style={{ fontSize: 14, color: "var(--muted)", fontWeight: 600 }}> / {total || 1}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="row" style={{ gap: 8, marginBottom: 12 }}>
        <button className={scope === "all" ? "primary small" : "small"} onClick={() => setScope("all")}>
          🌍 Tümü
        </button>
        <button className={scope === "tier" ? "primary small" : "small"} onClick={() => setScope("tier")}>
          🏅 Kümem ({myTier.short})
        </button>
      </div>

      {me?.flagged && (
        <div className="card" style={{ borderColor: "var(--red)", marginBottom: 14 }}>
          ⚠️ Kaydın denetimden geçemedi{cloud.flagReason ? ` (${cloud.flagReason})` : ""}. Ligde görünmüyorsun;
          yeni oyun başlatarak tekrar katılabilirsin.
        </div>
      )}

      {loading ? (
        <div className="card" style={{ color: "var(--muted)" }}>
          Lig yükleniyor…
        </div>
      ) : error || cloud.status === "offline" ? (
        <div className="card" style={{ color: "var(--muted)" }}>
          ☁️✕ Lig çevrimdışı. İnternete bağlanınca gerçek oyuncuların sıralaması burada görünecek.
        </div>
      ) : rows.length === 0 ? (
        <div className="card" style={{ color: "var(--muted)" }}>
          Henüz ligde oyuncu yok. İlk satışını yap, listenin başına sen geç!
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="city-table">
            <thead>
              <tr>
                <th>Sıra</th>
                <th>Oyuncu</th>
                <th>Galeri</th>
                <th>Merkez</th>
                <th>Seviye</th>
                <th>Satış</th>
                <th>Toplam Kâr</th>
                <th>Küme</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.userId} className={(r.userId === myId ? "league-row-me " : "") + (tierOf(r.trophies).group === "Baron" ? "baron-row" : "")}>
                  <td className={i === 0 ? "rank-1" : ""} style={{ whiteSpace: "nowrap" }}>
                    {medal(i)}
                  </td>
                  <td>
                    {r.userId === myId ? "⭐ " : "👤 "}
                    {r.username}
                    {r.userId === myId ? " (SİZ)" : ""}
                  </td>
                  <td>{r.galleryName ?? "—"}</td>
                  <td>{cityName(r.homeCity)}</td>
                  <td title={titleFor(r.level)}>Lv {r.level}</td>
                  <td>{r.carsSold} araç</td>
                  <td style={{ color: r.totalProfit >= 0 ? "var(--green)" : "var(--red)", fontWeight: 700 }}>
                    {fmtMoney(r.totalProfit)}
                  </td>
                  <td>
                    {tierOf(r.trophies).group === "Baron" ? "👑 Baron" : tierOf(r.trophies).short} · {r.trophies}🏆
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

export function League({ initialTab }: { initialTab?: string }) {
  const { state } = useGame();
  // davetle katılınca doğrudan Özel Ligler açılır (bir kez; ekran açıldıktan sonra temizlenir)
  const [view, setView] = useState<"players" | "private" | "duels" | "rivals">(() =>
    sessionStorage.getItem("galeri-league-tab") === "private" ? "private" : initialTab === "duels" ? "duels" : "players"
  );
  useEffect(() => {
    sessionStorage.removeItem("galeri-league-tab");
  }, []);

  const rows = [
    {
      id: "me",
      me: true,
      emoji: "⭐",
      name: `${state.galleryName} (SİZ)`,
      cityPlate: state.homeCity,
      carsSold: state.stats.carsSold,
      wealth: state.stats.totalProfit,
      reputation: state.reputation,
      lastDelta: null as number | null,
    },
    ...state.rivals.map((r) => ({
      id: r.id,
      me: false,
      emoji: r.emoji,
      name: r.name,
      cityPlate: r.cityPlate,
      carsSold: r.carsSold,
      wealth: r.wealth,
      reputation: r.reputation,
      lastDelta: r.lastDelta as number | null,
    })),
  ].sort((a, b) => b.wealth - a.wealth);

  const myRank = playerRank(state);
  const medal = (i: number) => (i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`);

  return (
    <div>
      <div className="card scene-banner" style={{ padding: 8, marginBottom: 12 }}>
        <LeagueScene />
      </div>
      <div className="league-tabs">
        {(
          [
            ["players", "👥 Genel"],
            ["private", "🏁 Özel Ligler"],
            ["duels", "⚔️ Kapışma"],
            ["rivals", "🤖 Yapay Zekâ"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} className={view === k ? "primary" : ""} onClick={() => setView(k)}>
            {label}
          </button>
        ))}
      </div>

      {view === "players" && <PlayersLeague onDuel={() => setView("duels")} />}
      {view === "private" && <PrivateLeagues />}
      {view === "duels" && <Duels />}

      {view === "rivals" && (
        <>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row between">
          <div>
            <h3 style={{ margin: 0 }}>🏆 Galericiler Ligi</h3>
            <div className="sub" style={{ marginBottom: 0 }}>
              Sıralama toplam kâra göredir. Rakipler her gün alıp satıyor — boş durmayın!
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>SIRANIZ</div>
            <div className={myRank === 1 ? "rank-1" : ""} style={{ fontSize: 30, fontWeight: 900 }}>
              {myRank === 1 ? "🥇 1" : `#${myRank}`}
              <span style={{ fontSize: 14, color: "var(--muted)", fontWeight: 600 }}>
                {" "}
                / {rows.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="city-table">
          <thead>
            <tr>
              <th>Sıra</th>
              <th>Galeri</th>
              <th>Merkez</th>
              <th>Satış</th>
              <th>Toplam Kâr</th>
              <th>Dün</th>
              <th>İtibar</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className={r.me ? "league-row-me" : ""}>
                <td className={i === 0 ? "rank-1" : ""} style={{ whiteSpace: "nowrap" }}>
                  {medal(i)}
                </td>
                <td>
                  {r.emoji} {r.name}
                </td>
                <td>{cityByPlate(r.cityPlate).name}</td>
                <td>{r.carsSold} araç</td>
                <td style={{ color: r.wealth >= 0 ? "var(--green)" : "var(--red)", fontWeight: 700 }}>
                  {fmtMoney(r.wealth)}
                </td>
                <td>
                  {r.lastDelta === null ? (
                    <span style={{ color: "var(--muted)" }}>—</span>
                  ) : r.lastDelta >= 0 ? (
                    <span style={{ color: "var(--green)" }}>▲ {fmtMoney(r.lastDelta)}</span>
                  ) : (
                    <span style={{ color: "var(--red)" }}>▼ {fmtMoney(Math.abs(r.lastDelta))}</span>
                  )}
                </td>
                <td>{r.reputation}/100</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 12 }}>
        💡 İpucu: Ligde 1 numaraya çıktığınızda büyük kutlama sizi bekliyor. Rakiplerden bazıları
        usta satıcıdır (günlük kârlarına bakın) — onları geçmek için ucuza alıp pahalıya satmak
        yetmez, hacim de gerekir.
      </p>
        </>
      )}
    </div>
  );
}
